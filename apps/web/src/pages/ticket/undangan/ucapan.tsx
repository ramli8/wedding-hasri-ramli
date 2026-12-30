import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  GUESTBOOK_MAX_MESSAGE,
  GUESTBOOK_MAX_NAME,
  type GuestbookEntry,
  type GuestbookThread,
} from "@wedding/shared";
import { ArrowUp, Reply } from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent as KetikEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { adminApi } from "../../../lib/admin-api.js";
import { publicApi } from "../../../lib/public-api.js";
import { useUndangan } from "./data.js";
import { Foto, Kepala, Lbl, setNamaTamu, useCode, useNamaTamu } from "./kit.js";
import { RekamSuara } from "./rekam-suara.js";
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
/** Umur ucapan: "baru saja", "5 menit", "3 jam", "2 hari", "1 minggu", lalu tanggal. Tidak disingkat: "2 h" bisa terbaca jam. */
function when(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "baru saja";
  if (s < 3600) return `${Math.floor(s / 60)} menit`;
  if (s < 86400) return `${Math.floor(s / 3600)} jam`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} hari`;
  if (s < 5 * 7 * 86400) return `${Math.floor(s / (7 * 86400))} minggu`;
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
 * Formulir ucapan atau balasan: tulisan dulu, lalu nama dan tombol kirim di satu baris. Tamu berkode
 * memakai nama undangannya; pengunjung umum mengisi nama. `polos` = sudah berada di dalam kartu.
 */
function Form({
  parentId,
  compact = false,
  polos = false,
  onDone,
}: {
  parentId?: string;
  compact?: boolean;
  polos?: boolean;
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
    <form
      className={polos ? "u-uc-isi" : `u-kartu u-uc-form ${compact ? "c" : ""}`}
      onSubmit={submit}
    >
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
        <button type="submit" className="u-btn kecil" disabled={!ready}>
          <ArrowUp aria-hidden />
          {send.isPending ? "Mengirim…" : "Kirim"}
        </button>
      </div>
    </form>
  );
}

const CARA = ["tulis", "suara"] as const;
const LABEL_CARA = { tulis: "Tulis", suara: "Rekam suara" };

/**
 * Kotak ucapan: satu kartu dengan dua cara, menulis atau merekam suara. Pesan suara butuh kode tamu,
 * jadi pengunjung umum hanya melihat formulir tulisnya. Kedua panel tetap terpasang supaya tulisan atau
 * rekaman yang belum dikirim tidak hilang saat berpindah.
 */
function KotakUcapan() {
  const code = useCode();
  const nama = useGuestName() ?? "…";
  const id = useId();
  const [cara, setCara] = useState<(typeof CARA)[number]>("tulis");
  const [merekam, setMerekam] = useState(false);
  if (!code) {
    return (
      <div className="u-kartu u-uc-kotak">
        <Form polos />
      </div>
    );
  }
  const pindah = (e: KetikEvent) => {
    if (merekam || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const lain = cara === "tulis" ? "suara" : "tulis";
    setCara(lain);
    document.getElementById(`${id}-${lain}`)?.focus();
  };
  return (
    <div className="u-kartu u-uc-kotak">
      <div className="u-uc-tab" role="tablist" aria-label="Cara mengirim ucapan">
        {CARA.map((c) => (
          <button
            key={c}
            id={`${id}-${c}`}
            type="button"
            role="tab"
            aria-selected={cara === c}
            aria-controls={`${id}-p-${c}`}
            tabIndex={cara === c ? 0 : -1}
            disabled={merekam && c !== cara}
            onClick={() => setCara(c)}
            onKeyDown={pindah}
          >
            {LABEL_CARA[c]}
          </button>
        ))}
      </div>
      <div
        id={`${id}-p-tulis`}
        role="tabpanel"
        aria-labelledby={`${id}-tulis`}
        hidden={cara !== "tulis"}
      >
        <Form polos />
      </div>
      <div
        id={`${id}-p-suara`}
        role="tabpanel"
        aria-labelledby={`${id}-suara`}
        className="u-uc-isi"
        hidden={cara !== "suara"}
      >
        <RekamSuara code={code} nama={nama} onRekam={setMerekam} />
      </div>
    </div>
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
      className="u-kartu u-uc-form c"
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
        <button type="submit" className="u-btn kecil" disabled={save.isPending}>
          {save.isPending ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </form>
  );
}

/**
 * Satu ucapan: isinya sebagai fokus, lalu baris kecil "Nama · waktu" dengan tombol Balas di kanan.
 * Balasan bergaris hijau di kiri.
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
        <p className="u-uc-msg">{e.message}</p>
        <div className="u-uc-tools">
          <span className="u-uc-by">
            <b>{e.name}</b> · <time dateTime={e.createdAt}>{when(e.createdAt)}</time>
          </span>
          {/* Di mode mempelai "Balas" selalu berarti membalas sebagai mempelai. */}
          {!admin ? (
            <button type="button" className="u-uc-balas" onClick={onReply}>
              <Reply aria-hidden />
              Balas
            </button>
          ) : (
            !couple && (
              <>
                <button
                  type="button"
                  className="u-uc-link"
                  onClick={() => hide.mutate()}
                  disabled={hide.isPending}
                >
                  Sembunyikan
                </button>
                <button type="button" className="u-uc-balas" onClick={() => setCouple(true)}>
                  <Reply aria-hidden />
                  {e.reply ? "Ubah balasan" : "Balas"}
                </button>
              </>
            )
          )}
        </div>
        {e.reply && !couple && (
          <div className="u-uc-entry r u-uc-couple">
            <p className="u-uc-msg">{e.reply}</p>
            <span className="u-uc-by">{COUPLE} · mempelai</span>
          </div>
        )}
        {couple && <CoupleForm entry={e} onDone={() => setCouple(false)} />}
      </div>
    </div>
  );
}

/**
 * Tinggi kartu dalam baris kisi 2px (+12px jarak), dipakai saat dinding ucapan dua kolom: kartu
 * berselang-seling kiri dan kanan sesuai urutan waktu, dan tidak berpindah kolom saat balasan dibuka.
 */
function rowSpan(li: HTMLLIElement) {
  const ro = new ResizeObserver(() => {
    li.style.setProperty("--rows", String(Math.ceil((li.offsetHeight + 12) / 2)));
  });
  ro.observe(li);
  return () => ro.disconnect();
}

function Thread({ t, admin }: { t: GuestbookThread; admin: boolean }) {
  const [replying, setReplying] = useState(false);
  const [unfold, setUnfold] = useState(false);
  const open = () => setReplying(true);
  const folded = !unfold && t.replies.length > FOLD;
  return (
    <li className="u-kartu u-uc-thread" ref={rowSpan}>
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
        <Lbl>{total} ucapan</Lbl>
        <button type="button" className="u-btn kecil garis" onClick={onClose}>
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
  const q = useInfiniteQuery({
    queryKey: KEY,
    queryFn: ({ pageParam }) => publicApi.guestbook(pageParam, PAGE),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });
  // Ucapan baru yang masuk di antara dua halaman menggeser isinya: yang sudah tampil tidak diulang.
  const items = [
    ...new Map(q.data?.pages.flatMap((p) => p.items.map((t) => [t.id, t] as const))).values(),
  ];
  const first = q.data?.pages[0]?.items ?? [];
  const total = q.data?.pages[0]?.total ?? 0;
  const [all, setAll] = useState(false);
  const { texts, gallery } = useUndangan();
  // Foto keempat di galeri; admin menggantinya dengan mengatur urutan galeri.
  const foto = gallery[3]?.photo;

  return (
    <div className="u-uc7 u-sec u-wrap">
      {foto && (
        <div className="u-uc-foto">
          <Foto id={1} media={foto} className="u-cover" />
        </div>
      )}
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
          <Kepala judul={texts.ucapanJudul} kiri />
          {/* Mempelai tidak menulis ucapan untuk dirinya sendiri: hanya membalas dan menyembunyikan. */}
          {admin ? (
            <p className="u-uc-admin">Mode mempelai: balas atau sembunyikan ucapan dari sini.</p>
          ) : (
            <KotakUcapan />
          )}
        </div>
        <div>
          {q.isPending ? (
            <p className="u-p">Memuat ucapan…</p>
          ) : q.isError && !q.data ? (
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
              <button type="button" className="u-btn garis" onClick={() => setAll(true)}>
                Lihat semua ucapan ({total})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
