import {
  type ChangePasswordRequest,
  type ErrorCode,
  errorResponseSchema,
  type LoginRequest,
  type MeResponse,
  meResponseSchema,
} from "@wedding/shared";
import { z } from "zod";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | "NETWORK",
    message: string,
  ) {
    super(message);
  }
}

export const okSchema = z.object({ ok: z.literal(true) });
/** Jawaban rute hapus; `undoId` untuk tombol "Urungkan" di notifikasi (lihat main.tsx). */
export const deletedSchema = okSchema.extend({ undoId: z.uuid().nullish() });

/** Kiriman yang masih berjalan, supaya ketukan ganda pada satu tombol tidak terkirim dua kali. */
const inFlight = new Map<string, Promise<unknown>>();

/**
 * Tombol Simpan baru terkunci setelah layar digambar ulang; ketukan kedua yang datang sebelum itu
 * mendapat jawaban kiriman pertama. Isi yang sama setelah jawabannya tiba tetap kiriman baru.
 */
export function request<T>(path: string, schema: z.ZodType<T>, init: RequestInit = {}): Promise<T> {
  const { method = "GET", body } = init;
  if (method === "GET" || (body != null && typeof body !== "string")) {
    return send(path, schema, init);
  }
  const key = `${method} ${path} ${body ?? ""}`;
  const running = inFlight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const sent = send(path, schema, init).finally(() => inFlight.delete(key));
  inFlight.set(key, sent);
  return sent;
}

async function send<T>(path: string, schema: z.ZodType<T>, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      credentials: "same-origin",
      ...init,
      headers:
        init.body instanceof FormData
          ? init.headers
          : { "content-type": "application/json", ...init.headers },
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Tidak bisa terhubung ke server");
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = errorResponseSchema.safeParse(json);
    throw new ApiError(
      res.status,
      parsed.success ? parsed.data.error.code : "INTERNAL",
      parsed.success ? parsed.data.error.message : "Terjadi kesalahan pada server",
    );
  }
  return schema.parse(json);
}

/** Opsi fetch untuk request ber-body JSON. */
export const withBody = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const api = {
  login: (body: LoginRequest) =>
    request("/v1/auth/login", meResponseSchema, withBody("POST", body)),
  logout: () => request("/v1/auth/logout", okSchema, withBody("POST", {})),
  changePassword: (body: ChangePasswordRequest) =>
    request("/v1/auth/change-password", okSchema, withBody("POST", body)),
  /** Mengembalikan null bila belum masuk (401), bukan melempar error. */
  async me(): Promise<MeResponse | null> {
    try {
      return await request("/v1/auth/me", meResponseSchema);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return null;
      throw err;
    }
  },
};

/**
 * Seperti `request` untuk unggahan FormData, tetapi melaporkan kemajuan kirim (0–1) lewat XHR;
 * fetch belum bisa memberi tahu berapa bagian berkas yang sudah terkirim.
 */
export function requestWithProgress<T>(
  path: string,
  schema: z.ZodType<T>,
  body: FormData,
  onProgress: (fraction: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api${path}`);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    };
    xhr.onerror = () => reject(new ApiError(0, "NETWORK", "Tidak bisa terhubung ke server"));
    xhr.onload = () => {
      let json: unknown = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        // Tanggapan bukan JSON (mis. galat proxy); ditangani di bawah.
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        const parsed = errorResponseSchema.safeParse(json);
        reject(
          new ApiError(
            xhr.status,
            parsed.success ? parsed.data.error.code : "INTERNAL",
            parsed.success ? parsed.data.error.message : "Terjadi kesalahan pada server",
          ),
        );
        return;
      }
      try {
        resolve(schema.parse(json));
      } catch (err) {
        reject(err);
      }
    };
    xhr.send(body);
  });
}
