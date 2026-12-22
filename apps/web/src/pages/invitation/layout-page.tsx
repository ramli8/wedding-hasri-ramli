import { useMutation, useQuery } from "@tanstack/react-query";
import {
  type Extras,
  type Live,
  type MediaRef,
  MUSIC_MAX_BYTES,
  MUSIC_MAX_MB,
  type Music,
  SECTION_LABEL,
  type Section,
} from "@wedding/shared";
import { Music2, Trash2 } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { ImageField } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Field } from "@/components/kit/field";
import { ReorderButtons } from "@/components/kit/reorder-buttons";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { adminApi } from "../../lib/admin-api.js";
import { layoutQuery, useRefresh } from "../../lib/queries.js";

export function LayoutPage() {
  const layout = useQuery(layoutQuery);

  return (
    <>
      {layout.isError && <Alert tone="error">{layout.error.message}</Alert>}
      {layout.data && (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <CoverForm greeting={layout.data.cover.greeting} photo={layout.data.cover.photo} />
            <LiveForm live={layout.data.live} />
            <MusicForm music={layout.data.music} />
            <ExtrasForm extras={layout.data.extras} />
          </div>
          <SectionList sections={layout.data.sections} />
        </>
      )}
    </>
  );
}

function CoverForm({
  greeting: initial,
  photo: initialPhoto,
}: {
  greeting: string | null;
  photo: MediaRef | null;
}) {
  const refresh = useRefresh();
  const [greeting, setGreeting] = useState(initial ?? "");
  const [photo, setPhoto] = useState<MediaRef | null>(initialPhoto);

  const save = useMutation({
    mutationFn: () => adminApi.invitation.saveCover({ greeting, photoMediaId: photo?.id ?? null }),
    onSuccess: () => refresh("invitation"),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Sampul</CardTitle>
        <CardDescription>
          Nama mempelai dan tanggal acara diambil otomatis dari Pengaturan dan Acara.
        </CardDescription>
      </CardHeader>
      <form onSubmit={onSubmit} className="flex flex-col gap-4 px-6">
        <ImageField
          label="Foto sampul"
          value={photo}
          onChange={setPhoto}
          recommendation="potret 4:5, 1600 × 2000 px, atau lanskap 3:2, 2400 × 1600 px (minimal 1200 px lebar). Foto tampil utuh selebar layar tanpa dipotong."
        />
        <Field
          label="Kalimat pembuka"
          hint="Opsional, maksimal 400 karakter. Mis. basmalah atau ajakan singkat."
        >
          {(id) => (
            <Textarea
              id={id}
              className="min-h-24"
              maxLength={400}
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
            />
          )}
        </Field>
        {save.error && <Alert tone="error">{save.error.message}</Alert>}
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Menyimpan…" : "Simpan sampul"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SectionList({ sections }: { sections: Section[] }) {
  const refresh = useRefresh();
  const save = useMutation({
    mutationFn: (items: Section[]) => adminApi.invitation.saveSections(items),
    onSuccess: () => refresh("invitation"),
  });

  const move = (index: number, delta: -1 | 1) => {
    const items = [...sections];
    const a = items[index];
    const b = items[index + delta];
    if (!a || !b) return;
    items[index] = b;
    items[index + delta] = a;
    save.mutate(items);
  };
  const toggle = (index: number, visible: boolean) =>
    save.mutate(sections.map((s, i) => (i === index ? { ...s, visible } : s)));

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Urutan bagian</CardTitle>
        <CardDescription>
          Atur urutan bagian di halaman undangan dan sembunyikan yang tidak dipakai. Bagian yang
          belum Anda isi tidak tampil walau dicentang.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {save.error && <Alert tone="error">{save.error.message}</Alert>}
        <ol className="grid gap-2">
          {sections.map((section, index) => (
            <li
              key={section.key}
              className="flex items-center gap-3 rounded-lg border p-3 data-[hidden=true]:opacity-60"
              data-hidden={!section.visible}
            >
              <ReorderButtons
                index={index}
                count={sections.length}
                busy={save.isPending}
                onMove={move}
              />
              <span className="grid size-7 place-items-center rounded-md bg-muted text-xs font-medium">
                {index + 1}
              </span>
              <p className="flex-1 font-medium">{SECTION_LABEL[section.key]}</p>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                {section.visible ? "Tampil" : "Disembunyikan"}
                <Switch
                  checked={section.visible}
                  disabled={save.isPending}
                  onCheckedChange={(checked) => toggle(index, checked)}
                  aria-label={`Tampilkan ${SECTION_LABEL[section.key]}`}
                />
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function LiveForm({ live }: { live: Live | null }) {
  const refresh = useRefresh();
  const [url, setUrl] = useState(live?.url ?? "");
  const [note, setNote] = useState(live?.note ?? "");

  const save = useMutation({
    mutationFn: () => adminApi.invitation.saveLive({ url, note }),
    onSuccess: () => refresh("invitation"),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Siaran langsung</CardTitle>
        <CardDescription>
          Untuk tamu yang tidak bisa hadir. Isi tautan YouTube, Instagram Live, atau Zoom bila sudah
          ada; tombolnya tampil di Waktu & tempat. Kosongkan untuk menyembunyikannya.
        </CardDescription>
      </CardHeader>
      <form onSubmit={onSubmit} className="flex flex-col gap-4 px-6">
        <Field label="Tautan siaran" hint="Harus diawali https://">
          {(id) => (
            <Input
              id={id}
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          )}
        </Field>
        <Field label="Keterangan" hint="Opsional, mis. jam mulai siaran.">
          {(id) => (
            <Input id={id} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          )}
        </Field>
        {save.error && <Alert tone="error">{save.error.message}</Alert>}
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Menyimpan…" : "Simpan siaran"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Musik latar: satu berkas MP3/M4A, langsung tersimpan begitu selesai diunggah. */
function MusicForm({ music }: { music: Music | null }) {
  const refresh = useRefresh();
  const input = useRef<HTMLInputElement>(null);
  const [tooBig, setTooBig] = useState(false);
  const upload = useMutation({
    mutationFn: (file: File) => adminApi.invitation.saveMusic(file),
    onSuccess: () => refresh("invitation"),
  });
  const remove = useMutation({
    mutationFn: () => adminApi.invitation.removeMusic(),
    meta: { toast: "Terhapus" },
    onSuccess: () => refresh("invitation"),
  });
  const error = tooBig
    ? `Ukuran musik maksimal ${MUSIC_MAX_MB} MB`
    : (upload.error?.message ?? remove.error?.message);

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Musik latar</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {music && (
          <div className="grid gap-2">
            <p className="truncate text-sm font-medium">{music.name}</p>
            {/* biome-ignore lint/a11y/useMediaCaption: musik latar, tanpa ucapan */}
            <audio controls preload="none" src={music.url} className="w-full" />
          </div>
        )}
        <input
          ref={input}
          type="file"
          accept="audio/mpeg,audio/mp4,.mp3,.m4a"
          aria-label="Berkas musik"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            upload.reset();
            remove.reset();
            setTooBig(file.size > MUSIC_MAX_BYTES);
            if (file.size <= MUSIC_MAX_BYTES) upload.mutate(file);
          }}
        />
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => input.current?.click()}
            disabled={upload.isPending || remove.isPending}
          >
            <Music2 aria-hidden />
            {upload.isPending ? "Mengunggah…" : music ? "Ganti musik" : "Pilih musik"}
          </Button>
          {music && !upload.isPending && (
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              <Trash2 aria-hidden />
              Hapus
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Instagram kisah lengkap (di bawah Cerita) dan alamat kirim kado (hanya untuk tamu berkode). */
function ExtrasForm({ extras }: { extras: Extras }) {
  const refresh = useRefresh();
  const [storyInstagram, setStoryInstagram] = useState(extras.storyInstagram ?? "");
  const [giftAddressName, setGiftAddressName] = useState(extras.giftAddressName ?? "");
  const [giftAddress, setGiftAddress] = useState(extras.giftAddress ?? "");
  const [closing, setClosing] = useState<MediaRef | null>(extras.closingPhoto);
  const [igPhoto, setIgPhoto] = useState<MediaRef | null>(extras.storyIgPhoto);

  const save = useMutation({
    mutationFn: () =>
      adminApi.invitation.saveExtras({
        storyInstagram,
        giftAddressName,
        giftAddress,
        closingPhotoMediaId: closing?.id ?? null,
        storyIgPhotoMediaId: igPhoto?.id ?? null,
      }),
    onSuccess: () => refresh("invitation"),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Lainnya</CardTitle>
      </CardHeader>
      <form onSubmit={onSubmit} className="flex flex-col gap-4 px-6">
        <ImageField label="Foto penutup" value={closing} onChange={setClosing} />
        <ImageField label="Foto profil Instagram" value={igPhoto} onChange={setIgPhoto} />
        <Field label="Instagram kisah lengkap">
          {(id) => (
            <Input
              id={id}
              value={storyInstagram}
              onChange={(e) => setStoryInstagram(e.target.value)}
            />
          )}
        </Field>
        <Field label="Penerima kado">
          {(id) => (
            <Input
              id={id}
              maxLength={120}
              value={giftAddressName}
              onChange={(e) => setGiftAddressName(e.target.value)}
            />
          )}
        </Field>
        <Field label="Alamat pengiriman kado">
          {(id) => (
            <Textarea
              id={id}
              className="min-h-20"
              maxLength={400}
              value={giftAddress}
              onChange={(e) => setGiftAddress(e.target.value)}
            />
          )}
        </Field>
        {save.error && <Alert tone="error">{save.error.message}</Alert>}
        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Menyimpan…" : "Simpan"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
