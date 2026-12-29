import { useMutation, useQuery } from "@tanstack/react-query";
import {
  type CoupleRole,
  INVITATION_TEXT_DEFAULTS,
  INVITATION_TEXT_LONG,
  type InvitationTextKey,
  MUSIC_MAX_BYTES,
  MUSIC_MAX_MB,
  type Music,
  normalizeInstagram,
  type Section,
} from "@wedding/shared";
import { type ReactNode, useRef, useState } from "react";
import { ImageField } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Field } from "@/components/kit/field";
import { useFileDrop } from "@/components/kit/file-drop";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { Panel } from "@/components/kit/panel";
import { TabBar } from "@/components/kit/tab-bar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { adminApi } from "../../lib/admin-api.js";
import { guestbookQuery, useRefresh } from "../../lib/queries.js";
import { jamAcara } from "../ticket/undangan/acara.js";
import { longDate } from "../ticket/undangan/data.js";
import type { InvitationDraft, ProfileValues } from "./draft.js";
import { FaqList } from "./faq-list.js";
import { GalleryGrid } from "./gallery-grid.js";
import { GiftList } from "./gift-list.js";
import { type InvitationSection, SECTION_INFO } from "./sections.js";
import { StoryList } from "./story-list.js";
import { WishList } from "./wish-list.js";

const INPUT = "h-11 bg-card text-base md:h-10 md:text-sm";

/** Yang sedang diisi, supaya pratinjau membuka tempat yang memuatnya. */
export type FocusKey = InvitationTextKey | "openingPhoto" | null;

type FormProps = {
  draft: InvitationDraft;
  onFocus: (key: FocusKey) => void;
  role: CoupleRole;
  onRole: (role: CoupleRole) => void;
  /** Galat Simpan yang isiannya ada di bagian ini. */
  nameError: string | null;
  onToggle: (key: Section["key"], visible: boolean) => void;
  toggling: boolean;
  /** Judul dan saklar di lembar pertama (laptop); di HP keduanya ada di judul halaman. */
  head?: { title: string; action?: ReactNode };
};

/** Isian satu bagian undangan: lembar teks dan foto, lalu lembar daftar isinya bila ada. */
export function SectionForm({ section, ...props }: FormProps & { section: InvitationSection }) {
  const { draft, onFocus, head } = props;
  const { values, change } = draft;
  if (!values) return null;
  const text = (key: InvitationTextKey) => (
    <TextField key={key} section={section} name={key} draft={draft} onFocus={onFocus} />
  );

  switch (section) {
    case "sampul":
      return (
        <Panel {...head} padded>
          <ImageField
            label="Foto sampul"
            value={values.cover.photo}
            onChange={(photo) => change("cover", { photo })}
            recommendation="Potret 4:5, 1600 × 2000 px"
          />
          {text("sampulLabel")}
          {text("sampulKepada")}
          <ImageField
            label="Foto pembuka"
            value={values.extras.openingPhoto}
            onChange={(openingPhoto) => {
              onFocus("openingPhoto");
              change("extras", { openingPhoto });
            }}
            recommendation="Potret 4:5, 1600 × 2000 px"
          />
          {text("pembukaSalam")}
          {text("pembukaKalimat")}
        </Panel>
      );
    case "mempelai":
      return <CoupleFields {...props} />;
    case "cerita":
      return (
        <>
          <Panel {...head} padded>
            {text("ceritaJudul")}
            <Field label="Instagram kisah lengkap">
              {(id) => (
                <InstagramInput
                  id={id}
                  value={values.extras.storyInstagram}
                  onChange={(storyInstagram) => change("extras", { storyInstagram })}
                />
              )}
            </Field>
            {values.extras.storyInstagram && (
              <>
                {text("ceritaInstagram")}
                <ImageField
                  label="Foto profil Instagram"
                  value={values.extras.storyIgPhoto}
                  onChange={(storyIgPhoto) => change("extras", { storyIgPhoto })}
                  recommendation="Persegi 1:1"
                />
              </>
            )}
          </Panel>
          <StoryList />
        </>
      );
    case "galeri":
      return (
        <>
          <Panel {...head} padded>
            {text("galeriJudul")}
          </Panel>
          <GalleryGrid />
        </>
      );
    case "acara":
      return (
        <>
          <Panel {...head} padded>
            {text("acaraJudul")}
          </Panel>
          <Panel>
            <FlatList>
              {(draft.events ?? []).map((event) => (
                <FlatRow
                  key={event.id}
                  title={event.name}
                  note={[
                    event.startsAt ? longDate(event.startsAt) : "Tanggal belum diisi",
                    jamAcara(event),
                    event.venueName,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  end="Ubah"
                  chevron
                  to="/admin/acara"
                />
              ))}
              {draft.events?.length === 0 && (
                <FlatRow title="Belum ada acara" end="Tambah" chevron to="/admin/acara" />
              )}
            </FlatList>
          </Panel>
        </>
      );
    case "foto":
      return (
        <>
          <Panel {...head} padded>
            {text("fotoJudul")}
            {text("fotoPengantar")}
          </Panel>
          <Panel>
            <FlatList>
              <FlatRow title="Foto yang dikirim tamu" end="Lihat" chevron to="/admin/ucapan" />
            </FlatList>
          </Panel>
        </>
      );
    case "kasih":
      return <GiftFields {...props} text={text} />;
    case "faq":
      return (
        <>
          <Panel {...head} padded>
            {text("infoJudul")}
            {text("infoPengantar")}
          </Panel>
          <FaqList />
        </>
      );
    case "ucapan":
      return (
        <>
          <Panel {...head} padded>
            {text("ucapanJudul")}
          </Panel>
          <GuestbookLink />
        </>
      );
    case "penutup":
      return (
        <Panel {...head} padded>
          <ImageField
            label="Foto penutup"
            value={values.extras.closingPhoto}
            onChange={(closingPhoto) => change("extras", { closingPhoto })}
            recommendation="Potret 4:5, 1600 × 2000 px"
          />
          {SECTION_INFO.penutup.texts.map(({ key }) => text(key))}
        </Panel>
      );
    case "musik":
      return (
        draft.layout && (
          <Panel {...head} padded>
            <MusicField music={draft.layout.music} />
          </Panel>
        )
      );
    default:
      return (
        <Panel {...head} padded>
          {SECTION_INFO[section].texts.map(({ key }) => text(key))}
        </Panel>
      );
  }
}

function TextField({
  section,
  name,
  label,
  draft,
  onFocus,
}: {
  section: InvitationSection;
  name: InvitationTextKey;
  label?: string;
  draft: InvitationDraft;
  onFocus: (key: FocusKey) => void;
}) {
  const title = label ?? SECTION_INFO[section].texts.find((t) => t.key === name)?.label ?? name;
  const value = draft.values?.texts[name] ?? "";
  const shared = {
    maxLength: 1000,
    value,
    // Dikosongkan = kembali ke teks bawaan, yang langsung terlihat di sini dan di pratinjau.
    placeholder: INVITATION_TEXT_DEFAULTS[name],
    onFocus: () => onFocus(name),
  };
  return (
    <Field label={title}>
      {(id) =>
        INVITATION_TEXT_LONG.includes(name) ? (
          <Textarea
            {...shared}
            id={id}
            className="min-h-20 bg-card text-base md:text-sm"
            onChange={(event) => draft.setText(name, event.target.value)}
          />
        ) : (
          <Input
            {...shared}
            id={id}
            className={INPUT}
            onChange={(event) => draft.setText(name, event.target.value)}
          />
        )
      }
    </Field>
  );
}

/**
 * "@" di depan langsung dibuang. Tautan utuh dirapikan saat ditempel atau saat kolom ditinggalkan;
 * merapikan tiap ketukan akan memotong tautan yang masih diketik.
 */
function InstagramInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Input
      id={id}
      placeholder="nama_pengguna"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      value={value}
      className={INPUT}
      onChange={(event) => {
        const next = event.target.value.replace(/^\s*@/, "");
        const pasted = (event.nativeEvent as InputEvent).inputType === "insertFromPaste";
        onChange(pasted ? (normalizeInstagram(next) ?? next) : next);
      }}
      onBlur={() => {
        const tidy = normalizeInstagram(value);
        if (tidy && tidy !== value) onChange(tidy);
      }}
    />
  );
}

const ROLES: { value: CoupleRole; label: string }[] = [
  { value: "bride", label: "Wanita" },
  { value: "groom", label: "Pria" },
];

function CoupleFields({ draft, onFocus, role, onRole, nameError, head }: FormProps) {
  const profile = draft.values?.[role];
  if (!profile) return null;
  const set = (patch: Partial<ProfileValues>) => draft.change(role, patch);
  return (
    <Panel {...head} padded>
      <TabBar
        label="Mempelai"
        items={ROLES}
        value={role}
        onChange={onRole}
        className="-mt-2 max-md:mx-0 max-md:border-b-0 max-md:px-0"
      />
      <ImageField
        label="Foto"
        value={profile.photo}
        onChange={(photo) => set({ photo })}
        recommendation="Potret 4:5, 1600 × 2000 px"
      />
      <Field label="Nama lengkap" required error={nameError}>
        {(id) => (
          <Input
            id={id}
            maxLength={120}
            value={profile.fullName}
            onChange={(event) => set({ fullName: event.target.value })}
            className={INPUT}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama panggilan">
          {(id) => (
            <Input
              id={id}
              maxLength={60}
              value={profile.nickname}
              onChange={(event) => set({ nickname: event.target.value })}
              className={INPUT}
            />
          )}
        </Field>
        <TextField
          section="mempelai"
          name={role === "bride" ? "mempelaiWanita" : "mempelaiPria"}
          label="Sebutan"
          draft={draft}
          onFocus={onFocus}
        />
      </div>
      <Field label="Orang tua">
        {(id) => (
          <Input
            id={id}
            maxLength={200}
            placeholder={
              role === "bride" ? "Putri dari Bpk. A & Ibu B" : "Putra dari Bpk. A & Ibu B"
            }
            value={profile.parents}
            onChange={(event) => set({ parents: event.target.value })}
            className={INPUT}
          />
        )}
      </Field>
      <Field label="Instagram">
        {(id) => (
          <InstagramInput
            id={id}
            value={profile.instagram}
            onChange={(instagram) => set({ instagram })}
          />
        )}
      </Field>
    </Panel>
  );
}

/** Rekening dan daftar kado: satu blok di undangan, masing-masing punya saklar tampil sendiri. */
function GiftFields({
  draft,
  onToggle,
  toggling,
  head,
  text,
}: FormProps & { text: (key: InvitationTextKey) => ReactNode }) {
  const values = draft.values;
  const sections = draft.layout?.sections ?? [];
  if (!values) return null;
  const visible = (key: Section["key"]) => sections.some((s) => s.key === key && s.visible);
  const part = (key: "amplop" | "wishlist", title: string, fields: ReactNode, list: ReactNode) => (
    <>
      <Panel
        title={title}
        action={
          <VisibleSwitch
            title={title}
            checked={visible(key)}
            disabled={toggling}
            onChange={(next) => onToggle(key, next)}
          />
        }
        padded
      >
        {visible(key) && fields}
      </Panel>
      {visible(key) && list}
    </>
  );
  return (
    <>
      <Panel {...head} padded>
        {text("kadoJudul")}
        {text("kadoPengantar")}
      </Panel>
      {part("amplop", "Rekening", text("kadoAmplop"), <GiftList />)}
      {part(
        "wishlist",
        "Daftar kado",
        <>
          {text("kadoWishlist")}
          <Field label="Penerima kado">
            {(id) => (
              <Input
                id={id}
                maxLength={120}
                value={values.extras.giftAddressName}
                onChange={(event) =>
                  draft.change("extras", { giftAddressName: event.target.value })
                }
                className={INPUT}
              />
            )}
          </Field>
          <Field label="Alamat pengiriman kado">
            {(id) => (
              <Textarea
                id={id}
                className="min-h-20 bg-card text-base md:text-sm"
                maxLength={400}
                value={values.extras.giftAddress}
                onChange={(event) => draft.change("extras", { giftAddress: event.target.value })}
              />
            )}
          </Field>
        </>,
        <WishList />,
      )}
    </>
  );
}

/** Saklar "Tampil" sebuah bagian; tersimpan begitu digeser. */
export function VisibleSwitch({
  title,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Label className="flex min-h-11 shrink-0 items-center gap-2.5 text-sm font-normal text-muted-foreground md:min-h-9">
      {checked ? "Tampil" : "Disembunyikan"}
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        aria-label={`Tampilkan ${title} di undangan`}
      />
    </Label>
  );
}

function GuestbookLink() {
  const total = useQuery(guestbookQuery({ page: 1 })).data?.total;
  return (
    <Panel>
      <FlatList>
        <FlatRow
          title={total ? `${total} ucapan` : "Belum ada ucapan"}
          end="Lihat"
          chevron
          to="/admin/ucapan"
        />
      </FlatList>
    </Panel>
  );
}

/** Musik latar: satu berkas MP3/M4A, langsung tersimpan begitu selesai diunggah. */
function MusicField({ music }: { music: Music | null }) {
  const refresh = useRefresh();
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const upload = useMutation({
    mutationFn: (file: File) => adminApi.invitation.saveMusic(file),
    meta: { toast: "Musik disimpan" },
    onSuccess: () => refresh("invitation"),
  });
  const remove = useMutation({
    mutationFn: () => adminApi.invitation.removeMusic(),
    meta: { toast: "Musik dihapus" },
    onSuccess: () => refresh("invitation"),
  });
  const busy = upload.isPending || remove.isPending;
  const error = rejected ?? upload.error?.message ?? remove.error?.message;

  function onFile(file: File) {
    upload.reset();
    remove.reset();
    const tooBig = file.size > MUSIC_MAX_BYTES;
    setRejected(tooBig ? `Ukuran musik maksimal ${MUSIC_MAX_MB} MB` : null);
    if (!tooBig) upload.mutate(file);
  }
  const { over, drop } = useFileDrop({
    accept: MUSIC_ACCEPT,
    disabled: busy,
    onFiles: ([file]) => file && onFile(file),
    onReject: () => setRejected("Pilih berkas MP3 atau M4A"),
  });

  return (
    <div
      {...drop}
      className={cn("-m-2 grid gap-3 rounded-lg p-2", over && "bg-accent ring-2 ring-primary")}
    >
      <p className={cn("truncate", music ? "font-medium" : "text-muted-foreground")}>
        {music?.name ?? "Belum ada musik"}
      </p>
      {music && (
        // biome-ignore lint/a11y/useMediaCaption: musik latar, tanpa ucapan
        <audio controls preload="none" src={music.url} className="w-full" />
      )}
      <input
        ref={input}
        type="file"
        accept={MUSIC_ACCEPT}
        aria-label="Berkas musik"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => input.current?.click()} disabled={busy}>
          {upload.isPending ? "Mengunggah…" : music ? "Ganti musik" : "Pilih musik"}
        </Button>
        {music && !upload.isPending && (
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            Hapus
          </Button>
        )}
        {!music && (
          <span className="text-sm text-muted-foreground max-md:hidden">atau seret ke sini</span>
        )}
      </div>
    </div>
  );
}
const MUSIC_ACCEPT = "audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a";
