import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DEFAULT_SEO_TITLE,
  DEFAULT_SITE_NAME,
  type MediaRef,
  ogSize,
  renderSeoText,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  SEO_VARIABLES,
  type Seo,
  type Settings,
  SITE_NAME_MAX,
} from "@wedding/shared";
import { type FormEvent, useId, useRef, useState } from "react";
import { ImageField, useUploading } from "@/components/image-field";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Field } from "@/components/kit/field";
import { Panel } from "@/components/kit/panel";
import { useUnsaved } from "@/components/kit/unsaved";
import { VariableChips } from "@/components/kit/variable-chips";
import { Input } from "@/components/ui/input";
import { adminApi } from "../../lib/admin-api.js";
import { seoQuery, settingsQuery, useRefresh } from "../../lib/queries.js";
import { SettingsPage } from "./settings-layout.js";

const SAMPLE_GUEST = "Bpk. Budi & Keluarga";

/** Kartu tautan seperti di WhatsApp; gambar dipotong tengah persis seperti di server (ogSize). */
function LinkCard(props: {
  title: string;
  description: string | null;
  image: MediaRef | null;
  host: string;
}) {
  const size = props.image ? ogSize(props.image.width, props.image.height) : null;
  return (
    <div className="overflow-hidden rounded-xl bg-[#d9fdd3] p-1 text-[#111b21]">
      <div className="overflow-hidden rounded-lg bg-[#c8ecc0]">
        {props.image ? (
          <img
            src={props.image.thumb}
            alt=""
            className="w-full object-cover"
            style={{ aspectRatio: `${size?.width} / ${size?.height}` }}
          />
        ) : (
          <div className="grid aspect-[1.91/1] w-full place-items-center text-sm text-black/50">
            Belum ada gambar
          </div>
        )}
        <div className="grid gap-0.5 px-2.5 py-2">
          <p className="line-clamp-2 text-[13px] leading-snug font-semibold">{props.title}</p>
          {props.description && (
            <p className="line-clamp-2 text-xs leading-snug text-black/60">{props.description}</p>
          )}
          <p className="text-xs text-black/50">{props.host}</p>
        </div>
      </div>
    </div>
  );
}

export function SiteSettings() {
  const settings = useQuery(settingsQuery);
  const seo = useQuery(seoQuery);
  // Yang sudah termuat tetap tampil walau penyegarannya gagal: isiannya jangan hilang.
  if (settings.data !== undefined && seo.data)
    return <SiteForm settings={settings.data} seo={seo.data} />;
  const error = settings.error ?? seo.error;
  return (
    <SettingsPage>
      {error ? (
        <Alert tone="error">{error.message}</Alert>
      ) : (
        <p className="text-muted-foreground">Memuat…</p>
      )}
    </SettingsPage>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return "situs-anda.com";
  }
}

type SiteValues = {
  siteName: string;
  brideName: string;
  groomName: string;
  publicBaseUrl: string;
  logo: MediaRef | null;
  image: MediaRef | null;
  title: string;
  description: string;
};

const siteValues = (settings: Settings | null, seo: Seo): SiteValues => ({
  siteName: settings?.siteName ?? "",
  brideName: settings?.brideName ?? "",
  groomName: settings?.groomName ?? "",
  publicBaseUrl: settings?.publicBaseUrl ?? "",
  logo: seo.logo,
  image: seo.image,
  title: seo.title,
  description: seo.description,
});

const plain = (value: string | MediaRef | null) =>
  typeof value === "string" ? value.trim() : (value?.id ?? null);

/** Isian yang diubah admin saja; sisanya mengikuti server. */
const editsOf = (form: SiteValues, loaded: SiteValues): Partial<SiteValues> =>
  Object.fromEntries(
    Object.entries(form).filter(
      ([key, value]) => plain(value) !== plain(loaded[key as keyof SiteValues]),
    ),
  );

function SiteForm({ settings, seo }: { settings: Settings | null; seo: Seo }) {
  const refresh = useRefresh();
  const queryClient = useQueryClient();
  const uploading = useUploading();
  const [loaded, setLoaded] = useState(() => siteValues(settings, seo));
  const [form, setForm] = useState(loaded);
  const { siteName, brideName, groomName, publicBaseUrl, logo, image, title, description } = form;
  const set = (patch: Partial<SiteValues>) => setForm((current) => ({ ...current, ...patch }));
  const setTitle = (next: string) => set({ title: next });
  const [submitted, setSubmitted] = useState(false);

  // Variabel disisipkan di posisi kursor terakhir pada kolom judul.
  const titleRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  const errors = {
    bride: !brideName.trim() ? "Nama mempelai wanita wajib diisi" : null,
    groom: !groomName.trim() ? "Nama mempelai pria wajib diisi" : null,
    url: !/^https?:\/\/[^\s/]+\.[^\s]+$/.test(publicBaseUrl.trim())
      ? "Isi alamat lengkap, mis. https://hasriramli.com"
      : null,
  };
  const valid = !errors.bride && !errors.groom && !errors.url;
  const shown = (error: string | null) => (submitted ? error : null);

  const save = useMutation({
    // Data pernikahan dulu: pengaturan kartu link ditolak server selama data itu belum ada.
    mutationFn: async () => {
      // Dikirim utuh, jadi yang tidak diubah diambil dari server saat itu: admin lain bisa saja baru
      // mengganti foto atau judulnya.
      const [latestSettings, latestSeo] = await Promise.all([
        queryClient.fetchQuery({ ...settingsQuery, staleTime: 0, retry: false }),
        queryClient.fetchQuery({ ...seoQuery, staleTime: 0, retry: false }),
      ]);
      const next = { ...siteValues(latestSettings, latestSeo), ...editsOf(form, loaded) };
      await adminApi.settings.save({
        siteName: next.siteName,
        brideName: next.brideName,
        groomName: next.groomName,
        publicBaseUrl: next.publicBaseUrl.trim(),
      });
      await adminApi.seo.save({
        title: next.title,
        description: next.description,
        imageMediaId: next.image?.id ?? null,
        logoMediaId: next.logo?.id ?? null,
      });
      return next;
    },
    meta: { toast: "Pengaturan situs disimpan" },
    onSuccess: async (next) => {
      setLoaded(next);
      // Yang diketik lagi selama menyimpan tetap menjadi isian.
      setForm((current) => ({ ...next, ...editsOf(current, form) }));
      await Promise.all([
        refresh("settings"),
        refresh("seo"),
        queryClient.invalidateQueries({ queryKey: ["site"] }),
      ]);
    },
  });
  useUnsaved(Object.keys(editsOf(form, loaded)).length > 0);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (valid) save.mutate();
  }

  function insertVariable(name: string) {
    const field = titleRef.current;
    const start = field?.selectionStart ?? title.length;
    const end = field?.selectionEnd ?? start;
    const next = `${title.slice(0, start)}${name}${title.slice(end)}`;
    if (next.length > SEO_TITLE_MAX) return;
    setTitle(next);
    const caret = start + name.length;
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(caret, caret);
    });
  }

  const values = {
    panggilan: SAMPLE_GUEST,
    mempelai: `${brideName.trim() || "Hasri"} & ${groomName.trim() || "Ramli"}`,
  };

  return (
    <SettingsPage
      action={
        <Button type="submit" form={formId} size="lg" disabled={uploading || save.isPending}>
          {save.isPending ? "Menyimpan…" : uploading ? "Mengunggah…" : "Simpan"}
        </Button>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="grid gap-3 md:gap-6">
        {save.error && <Alert tone="error">{save.error.message}</Alert>}
        <Panel title="Pernikahan" padded>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mempelai wanita" required error={shown(errors.bride)}>
              {(id) => (
                <Input
                  id={id}
                  value={brideName}
                  onChange={(e) => set({ brideName: e.target.value })}
                />
              )}
            </Field>
            <Field label="Mempelai pria" required error={shown(errors.groom)}>
              {(id) => (
                <Input
                  id={id}
                  value={groomName}
                  onChange={(e) => set({ groomName: e.target.value })}
                />
              )}
            </Field>
          </div>
          <Field label={`Nama situs (${siteName.length}/${SITE_NAME_MAX})`}>
            {(id) => (
              <Input
                id={id}
                maxLength={SITE_NAME_MAX}
                placeholder={DEFAULT_SITE_NAME}
                value={siteName}
                onChange={(e) => set({ siteName: e.target.value })}
              />
            )}
          </Field>
          <Field label="Alamat situs" required error={shown(errors.url)}>
            {(id) => (
              <Input
                id={id}
                type="url"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://"
                value={publicBaseUrl}
                onChange={(e) => set({ publicBaseUrl: e.target.value })}
              />
            )}
          </Field>
        </Panel>

        <Panel title="Logo" padded>
          <ImageField
            label="Logo / ikon situs"
            value={logo}
            onChange={(next) => set({ logo: next })}
            recommendation="PNG persegi 1:1, 1024 × 1024 px"
          />
        </Panel>

        <Panel title="Saat tautan dibagikan" padded>
          <div className="rounded-2xl bg-[#efeae2] p-4">
            <div className="ms-auto max-w-80">
              <LinkCard
                title={renderSeoText(title.trim() || DEFAULT_SEO_TITLE, values)}
                description={description.trim() ? renderSeoText(description.trim(), values) : null}
                image={image}
                host={hostOf(publicBaseUrl)}
              />
            </div>
          </div>
          <ImageField
            label="Gambar kartu"
            value={image}
            onChange={(next) => set({ image: next })}
            recommendation="potret 4:5, 1200 × 1500 px"
          />
          <Field label={`Judul (${title.length}/${SEO_TITLE_MAX})`}>
            {(id) => (
              <Input
                id={id}
                ref={titleRef}
                maxLength={SEO_TITLE_MAX}
                placeholder={DEFAULT_SEO_TITLE}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            )}
          </Field>
          <VariableChips variables={SEO_VARIABLES} onInsert={insertVariable} />
          <Field label={`Deskripsi (${description.length}/${SEO_DESCRIPTION_MAX})`}>
            {(id) => (
              <Input
                id={id}
                maxLength={SEO_DESCRIPTION_MAX}
                value={description}
                onChange={(e) => set({ description: e.target.value })}
              />
            )}
          </Field>
        </Panel>
      </form>
    </SettingsPage>
  );
}
