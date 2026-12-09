import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  GUESTBOOK_MAX_MESSAGE,
  GUESTBOOK_MAX_NAME,
  type GuestbookEntry,
  type GuestbookThread,
} from "@wedding/shared";
import { ArrowUp } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { adminApi } from "../../../lib/admin-api.js";
import { publicApi } from "../../../lib/public-api.js";
import { PesanSuara } from "../issue/pesan-suara.js";
import { Judul, useUndangan } from "./data.js";
import { Lbl, setNamaTamu, useCode, useNamaTamu } from "./kit.js";
import { ticketQuery } from "./rsvp.js";

/**
 * Ucapan berjarak rapat ala kolom komentar Instagram (2 Des 2026), tanpa avatar: isi ucapan di
 * atas sebagai fokus, nama pengucap kecil di bawahnya. Tersambung ke server. Tamu bisa saling membalas
 * (satu tingkat), pengunjung umum di halaman `/` menulis dengan nama sendiri, dan di mode mempelai
 * (`/admin/lihat-undangan`) admin bisa membalas sebagai mempelai atau menyembunyikan ucapan.
 */

const PAGE = 10;
const KEY = ["undangan-ucapan"];

const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
/** Waktu singkat ala kolom komentar Instagram: "baru saja", "5 mnt", "3 j", "2 h", "1 mgg", lalu tanggal. */
function when(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "baru saja";
  if (s < 3600) return `${Math.floor(s / 60)} mnt`;
  if (s < 86400) return `${Math.floor(s / 3600)} j`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} h`;
  if (s < 5 * 7 * 86400) return `${Math.floor(s / (7 * 86400))} mgg`;
  return dateFmt.format(new Date(iso));
}

/** Balasan lebih dari ini dilipat di balik "Lihat N balasan", seperti Instagram. */
const FOLD = 2;

function useGuestName() {
  const code = useCode();
  const q = useQuery(ticketQuery(code));
  return q.data?.guest.displayName ?? null;
}

/**
 * Formulir ucapan atau balasan, bergaya secarik kertas: tulisan dulu, lalu nama dan tombol kirim
 * kecil di satu baris. Tamu berkode memakai nama undangannya; pengunjung umum mengisi nama.
 */
function Form({
  parentId,
  compact = false,
  onDone,
}: {
  parentId?: string;
  compact?: boolean;
  onDone?: () => void;
}) {
  const code = useCode();
  const guestName = useGuestName();
  const qc = useQueryClient();
  const id = useId();
  const saved = useNamaTamu();
  const [name, setName] = useState(saved);
  const [editName, setEditName] = useState(!saved);
  // Nama bisa baru diisi di sampul setelah formulir ini terpasang di bawahnya.
  useEffect(() => {
    if (!saved) return;
    setName(saved);
    setEditName(false);
  }, [saved]);
  const [text, setText] = useState("");
  const send = useMutation({
    mutationFn: () =>
      publicApi.postGuestbook({
        code: code || null,
        name: code ? null : name,
        message: text,
        parentId: parentId ?? null,
      }),
    onSuccess: () => {
      setText("");
      if (!code && name.trim() !== saved) setNamaTamu(name);
      setEditName(false);
      void qc.invalidateQueries({ queryKey: KEY });
      onDone?.();
    },
  });
  const ready = !!text.trim() && (!!code || !!name.trim()) && !send.isPending;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) send.mutate();
  };
  return (
    <form className={`u-uc-form ${compact ? "c" : ""}`} onSubmit={submit}>
      <label className="u-sr" htmlFor={`${id}-m`}>
        {parentId ? "Balasan" : "Ucapan"}
      </label>
      <textarea
        id={`${id}-m`}
        className="u-uc-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={parentId ? "Tulis balasan…" : "Tulis ucapan dan doa…"}
        maxLength={GUESTBOOK_MAX_MESSAGE}
        rows={compact ? 2 : 3}
        // biome-ignore lint/a11y/noAutofocus: form balasan dibuka atas ketukan tamu sendiri
        autoFocus={!!parentId}
        required
      />
      {send.isError && (
        <p className="u-uc-err" role="alert">
          {send.error.message}
        </p>
      )}
      <div className="u-uc-bar">
        {code || !editName ? (
          <span className="u-uc-from">
            <b>{code ? (guestName ?? "…") : name}</b>
            {!code && (
              <button type="button" className="u-uc-link" onClick={() => setEditName(true)}>
                Ganti
              </button>
            )}
          </span>
        ) : (
          <>
            <label className="u-sr" htmlFor={`${id}-n`}>
              Nama
            </label>
            <input
              id={`${id}-n`}
              className="u-uc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Anda"
              maxLength={GUESTBOOK_MAX_NAME}
              autoComplete="name"
              required
            />
          </>
        )}
        {onDone && (
          <button type="button" className="u-uc-link" onClick={onDone}>
            Batal
          </button>
        )}
        <button type="submit" className="u-uc-send" disabled={!ready}>
          {send.isPending ? "Mengirim…" : "Kirim"}
          <ArrowUp aria-hidden />
        </button>
      </div>
    </form>
  );
}

/** Balasan mempelai lewat akun admin, hanya di mode mempelai (`/admin/lihat-undangan`). */
function CoupleForm({ entry, onDone }: { entry: GuestbookEntry; onDone: () => void }) {
  const COUPLE = useUndangan().names;
  const qc = useQueryClient();
  const id = useId();
  const [text, setText] = useState(entry.reply ?? "");
  const save = useMutation({
    mutationFn: () => adminApi.guestbook.reply(entry.id, text),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      onDone();
    },
  });
  return (
    <form
      className="u-uc-form c"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <label className="u-sr" htmlFor={id}>
        Balasan {COUPLE}
      </label>
      <textarea
        id={id}
        className="u-uc-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={`Balasan ${COUPLE}…`}
        maxLength={GUESTBOOK_MAX_MESSAGE}
        rows={2}
        // biome-ignore lint/a11y/noAutofocus: dibuka atas ketukan admin
        autoFocus
      />
      {save.isError && (
        <p className="u-uc-err" role="alert">
          {save.error.message}
        </p>
      )}
      <div className="u-uc-bar">
        <span className="u-uc-from">
          <b>{COUPLE}</b>
        </span>
        <button type="button" className="u-uc-link" onClick={onDone}>
          Batal
        </button>
        <button type="submit" className="u-uc-send" disabled={save.isPending}>
          {save.isPending ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </form>
  );
}

/**
 * Satu ucapan: isi ucapan serif sebagai fokus, lalu baris kecil "Nama · waktu · Balas" di bawahnya.
 * Balasan mempelai bergaris clay di kiri. Tampilan bergantung varian (`?uc=a|b|c`, sementara).
 */
function Entry({
  e,
  admin,
  reply = false,
  onReply,
}: {
  e: GuestbookEntry;
  admin: boolean;
  reply?: boolean;
  /** Ada untuk ucapan utama dan balasan: membuka form balasan di bawah ucapan utamanya. */
  onReply: () => void;
}) {
  const COUPLE = useUndangan().names;
  const qc = useQueryClient();
  const [couple, setCouple] = useState(false);
  const hide = useMutation({
    mutationFn: () => adminApi.guestbook.hide(e.id, true),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  return (
    <div className={`u-uc-entry ${reply ? "r" : ""}`}>
      <div className="u-uc-body">
        <p className={`u-uc-msg ${e.message.length > 160 ? "long" : ""}`}>{e.message}</p>
        <div className="u-uc-tools">
          <span className="u-uc-by">
            <b>{e.name}</b> · <time dateTime={e.createdAt}>{when(e.createdAt)}</time>
          </span>
          {/* Di mode mempelai "Balas" selalu berarti membalas sebagai mempelai. */}
          {!admin ? (
            <button type="button" className="u-uc-link" onClick={onReply}>
              Balas
            </button>
          ) : (
            !couple && (
              <>
                <button type="button" className="u-uc-link" onClick={() => setCouple(true)}>
                  {e.reply ? "Ubah balasan" : "Balas"}
                </button>
                <button
                  type="button"
                  className="u-uc-link"
                  onClick={() => hide.mutate()}
                  disabled={hide.isPending}
                >
                  Sembunyikan
                </button>
              </>
            )
          )}
        </div>
        {e.reply && !couple && (
          <div className="u-uc-entry r u-uc-couple">
            <div className="u-uc-body">
              <p className="u-uc-msg">{e.reply}</p>
              <span className="u-uc-by">
                <b>{COUPLE}</b> <span>mempelai</span>
              </span>
            </div>
          </div>
        )}
        {couple && <CoupleForm entry={e} onDone={() => setCouple(false)} />}
      </div>
    </div>
  );
}

function Thread({ t, admin }: { t: GuestbookThread; admin: boolean }) {
  const [replying, setReplying] = useState(false);
  const [unfold, setUnfold] = useState(false);
  const open = () => setReplying(true);
  const folded = !unfold && t.replies.length > FOLD;
  return (
    <li className="u-uc-thread">
      <Entry e={t} admin={admin} onReply={open} />
      {(t.replies.length > 0 || replying) && (
        <div className="u-uc-replies">
          {folded ? (
            <button type="button" className="u-uc-link u-uc-fold" onClick={() => setUnfold(true)}>
              Lihat {t.replies.length} balasan
            </button>
          ) : (
            <ol>
              {t.replies.map((r) => (
                <li key={r.id}>
                  <Entry e={r} admin={admin} reply onReply={open} />
                </li>
              ))}
            </ol>
          )}
          {replying && <Form parentId={t.id} compact onDone={() => setReplying(false)} />}
        </div>
      )}
    </li>
  );
}

/**
 * Semua ucapan di panel layar penuh, supaya halaman undangan tetap pendek (di halaman hanya 10
 * terbaru). Halaman berikutnya dimuat sendiri saat penanda di ujung daftar terlihat.
 */
function SemuaUcapan({
  items,
  total,
  admin,
  more,
  loading,
  onClose,
}: {
  items: GuestbookThread[];
  total: number;
  admin: boolean;
  more?: () => void;
  loading: boolean;
  onClose: () => void;
}) {
  const { texts } = useUndangan();
  const box = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  // Tahan gulir halaman dan tutup dengan Escape selama panel terbuka.
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => {
      html.style.overflow = prev;
      removeEventListener("keydown", k);
    };
  }, [onClose]);

  useEffect(() => {
    const el = end.current;
    if (!el || !more || loading) return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && more(), {
      root: box.current,
      rootMargin: "400px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [more, loading]);

  return (
    <div className="u-uc-all" role="dialog" aria-modal="true" aria-label="Semua ucapan">
      <header className="u-uc-all-head">
        <Lbl>
          {texts.ucapanLabel} · {total}
        </Lbl>
        <button type="button" className="u-uc-send ghost" onClick={onClose}>
          Tutup
        </button>
      </header>
      <div className="u-uc-all-body" ref={box}>
        <ol className="u-uc7-list">
          {items.map((t) => (
            <Thread key={t.id} t={t} admin={admin} />
          ))}
        </ol>
        <div ref={end} className="u-uc-more">
          {loading && <p className="u-uc-by">Memuat…</p>}
        </div>
      </div>
    </div>
  );
}

/** `admin` hanya di mode mempelai (`/admin/lihat-undangan`), tidak pernah di tautan tamu. */
export function Ucapan({ admin = false }: { admin?: boolean }) {
  const code = useCode();
  const q = useInfiniteQuery({
    queryKey: KEY,
    queryFn: ({ pageParam }) => publicApi.guestbook(pageParam, PAGE),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const first = q.data?.pages[0]?.items ?? [];
  const total = q.data?.pages[0]?.total ?? 0;
  const [all, setAll] = useState(false);
  const { texts } = useUndangan();

  return (
    <div className="u-uc7 u-sec u-wrap">
      {all && (
        <SemuaUcapan
          items={items}
          total={total}
          admin={admin}
          more={q.hasNextPage ? () => void q.fetchNextPage() : undefined}
          loading={q.isFetchingNextPage}
          onClose={() => setAll(false)}
        />
      )}
      <div className="u-uc7-grid">
        <div className="u-uc7-side">
          <header className="u-uc-head">
            <Lbl>
              {texts.ucapanLabel}
              {total ? ` · ${total}` : ""}
            </Lbl>
            <h2 className="u-h2">
              <Judul text={texts.ucapanJudul} />
            </h2>
          </header>
          {/* Mempelai tidak menulis ucapan untuk dirinya sendiri: hanya membalas dan menyembunyikan. */}
          {admin ? (
            <p className="u-uc-admin">Mode mempelai: balas atau sembunyikan ucapan dari sini.</p>
          ) : (
            <Form />
          )}
          {code && (
            <div className="u-uc-voice">
              <PesanSuara code={code} />
            </div>
          )}
        </div>
        <div>
          {q.isPending ? (
            <p className="u-p">Memuat ucapan…</p>
          ) : q.isError ? (
            <p className="u-p" role="alert">
              Ucapan belum bisa dimuat. {q.error.message}
            </p>
          ) : first.length === 0 ? (
            <p className="u-p">Belum ada ucapan. Jadilah yang pertama menulis.</p>
          ) : (
            <ol className="u-uc7-list">
              {first.map((t) => (
                <Thread key={t.id} t={t} admin={admin} />
              ))}
            </ol>
          )}
          {total > first.length && (
            <div className="u-uc-more">
              <button type="button" className="u-uc-send ghost" onClick={() => setAll(true)}>
                Lihat semua ucapan ({total})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
