import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  DEFAULT_THANKS_TEMPLATE,
  type Event,
  formatEventDate,
  GUEST_MESSAGE_KINDS,
  type GuestMessageKind,
  giftPhrase,
  MESSAGE_TEMPLATE_VARIABLES,
  renderTemplate,
  type Settings,
  THANKS_TEMPLATE_VARIABLES,
} from "@wedding/shared";
import { ArrowRight, RotateCcw } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button, buttonVariants } from "@/components/kit/button";
import { Field } from "@/components/kit/field";
import { Panel } from "@/components/kit/panel";
import { Select } from "@/components/kit/select";
import { TabBar } from "@/components/kit/tab-bar";
import { useUnsaved } from "@/components/kit/unsaved";
import { useCaretInsert, VariableChips } from "@/components/kit/variable-chips";
import { MessagePreview } from "@/components/message-preview";
import { Textarea } from "@/components/ui/textarea";
import { adminApi } from "../../lib/admin-api.js";
import { coupleNames, MESSAGE_KINDS } from "../../lib/message.js";
import { eventsQuery, settingsQuery, thanksTemplateQuery, useRefresh } from "../../lib/queries.js";
import { SettingsPage } from "./settings-layout.js";

/** Laptop: isi pesan dan pratinjaunya berdampingan. */
const EDITOR = "grid items-start gap-4 @5xl/content:grid-cols-2";

const SAMPLE_GUEST = "Bpk. Budi & Keluarga";

type Kind = GuestMessageKind | "terima-kasih";

const TABS: { value: Kind; label: string }[] = [
  ...GUEST_MESSAGE_KINDS.map((kind) => ({ value: kind, label: MESSAGE_KINDS[kind].label })),
  { value: "terima-kasih", label: "Terima kasih" },
];

/**
 * Pesan WhatsApp/Instagram: empat pesan tamu per acara (urut waktu kirim) dan satu pesan terima kasih
 * untuk pemberi hadiah. Semuanya memakai pesan bawaan sampai diubah di sini; pesan per acara ikut
 * terhapus bersama acaranya.
 */
export function MessageSettings() {
  const events = useQuery(eventsQuery);
  const settings = useQuery(settingsQuery);
  const search = useSearch({ strict: false }) as {
    acara?: string;
    jenis?: Exclude<Kind, "undangan">;
  };
  const navigate = useNavigate();
  const kind: Kind = search.jenis ?? "undangan";
  const all = events.data ?? [];
  // Pengingat hanya untuk acara yang memakai RSVP.
  const list = kind === "pengingat" ? all.filter((e) => e.hasRsvp) : all;
  const selected = list.find((e) => e.id === search.acara) ?? list[0];

  const go = (next: { acara?: string; jenis?: Kind }) => {
    const jenis = next.jenis ?? kind;
    void navigate({
      to: "/admin/pengaturan/pesan",
      search: { acara: next.acara, jenis: jenis === "undangan" ? undefined : jenis },
    });
  };

  return (
    <SettingsPage>
      {/* HP: dua kotak pilih, supaya tidak ada dua baris tab bertumpuk. */}
      <div className="flex items-center gap-2 @4xl/content:gap-6">
        <TabBar
          label="Jenis pesan"
          value={kind}
          onChange={(jenis) => go({ acara: selected?.id, jenis })}
          items={TABS}
          className="flex-1 @max-4xl/content:hidden"
        />
        <Select
          aria-label="Jenis pesan"
          value={kind}
          onChange={(event) => go({ acara: selected?.id, jenis: event.target.value as Kind })}
          className="min-w-0 flex-1 bg-card @4xl/content:hidden"
        >
          {TABS.map((tab) => (
            <option key={tab.value} value={tab.value}>
              {tab.label}
            </option>
          ))}
        </Select>
        {kind !== "terima-kasih" && selected && list.length > 1 && (
          <Select
            aria-label="Acara"
            value={selected.id}
            onChange={(event) => go({ acara: event.target.value })}
            className="min-w-0 bg-card @max-4xl/content:flex-1 @4xl/content:w-48"
          >
            {list.map((event) => (
              <option key={event.id} value={event.id}>
                {event.name}
              </option>
            ))}
          </Select>
        )}
      </div>
      {kind === "terima-kasih" ? (
        <ThanksMessage settings={settings.data} />
      ) : (
        <EventMessages kind={kind} selected={selected} settings={settings.data} />
      )}
    </SettingsPage>
  );
}

/** Pesan untuk acara yang dipilih. */
function EventMessages({
  kind,
  selected,
  settings,
}: {
  kind: GuestMessageKind;
  selected: Event | undefined;
  settings: Settings | null | undefined;
}) {
  const events = useQuery(eventsQuery);
  return (
    <>
      {events.isError && <Alert tone="error">{events.error.message}</Alert>}
      {events.isPending ? (
        <p className="text-muted-foreground">Memuat…</p>
      ) : !selected ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            {kind === "pengingat"
              ? "Belum ada acara dengan RSVP. Nyalakan RSVP pada acara di menu Acara."
              : "Belum ada acara. Pesan undangan dibuat otomatis setiap kali Anda menambah acara."}
          </p>
          <Link to="/admin/acara" className={buttonVariants({ variant: "outline" })}>
            Ke menu Acara <ArrowRight aria-hidden />
          </Link>
        </div>
      ) : (
        // key: ganti acara/jenis = formulir baru, isian sebelumnya tidak terbawa.
        <MessageForm
          key={`${kind}:${selected.id}`}
          kind={kind}
          event={selected}
          settings={settings}
        />
      )}
    </>
  );
}

function MessageForm({
  kind,
  event,
  settings,
}: {
  kind: GuestMessageKind;
  event: Event;
  settings: Settings | null | undefined;
}) {
  const refresh = useRefresh();
  const { defaultText, label } = MESSAGE_KINDS[kind];
  const saved = MESSAGE_KINDS[kind].saved(event) || defaultText;
  const [text, setText] = useState(saved);
  const template = useCaretInsert(text, setText);

  const save = useMutation({
    mutationFn: () => {
      if (kind === "undangan") return adminApi.events.saveMessage(event.id, text);
      if (kind === "pengingat") return adminApi.events.saveReminder(event.id, text);
      return adminApi.events.saveTemplate(event.id, { kind, body: text });
    },
    meta: { toast: "Pesan disimpan" },
    onSuccess: () => refresh("events"),
  });
  useUnsaved(text.trim() !== saved.trim());

  function onSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    save.mutate();
  }

  const preview = renderTemplate(text, {
    panggilan: SAMPLE_GUEST,
    link: `${settings?.publicBaseUrl ?? "https://situs-anda.com"}/u/ABC234`,
    acara: event.name,
    tanggal: formatEventDate(event.startsAt),
    // Contoh tamu dari kelompok berjam tertentu; jam asli diambil dari kelompok tiap tamu.
    jam_sesi: "10.00–12.00 WIB",
    tempat: event.venueName ?? "",
    mempelai: coupleNames(settings) || "Hasri & Ramli",
  });

  return (
    <div className={EDITOR}>
      <Panel title={label} count={event.name}>
        <form onSubmit={onSubmit} className="grid gap-4 p-4 md:px-5">
          <Field label="Isi pesan">
            {(id) => (
              <Textarea
                id={id}
                ref={template.ref}
                value={text}
                spellCheck={false}
                className={`${kind === "undangan" ? "min-h-96" : "min-h-64"} text-sm leading-relaxed`}
                onChange={(e) => setText(e.target.value)}
                onSelect={template.trackCaret}
              />
            )}
          </Field>
          <VariableChips variables={MESSAGE_TEMPLATE_VARIABLES} onInsert={template.insert} />

          {save.error && <Alert tone="error">{save.error.message}</Alert>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={save.isPending || text === saved}>
              Simpan
            </Button>
            {text !== defaultText && (
              <Button variant="outline" onClick={() => setText(defaultText)}>
                <RotateCcw aria-hidden />
                Kembalikan ke contoh bawaan
              </Button>
            )}
          </div>
        </form>
      </Panel>
      <Panel title="Pratinjau" padded>
        <MessagePreview text={preview} guestName={SAMPLE_GUEST} />
      </Panel>
    </div>
  );
}

const SAMPLE_GIVER = "Bpk. Budi & Keluarga";

/** Pesan terima kasih untuk pemberi hadiah: satu pesan untuk semua, tidak per acara. */
function ThanksMessage({ settings }: { settings: Settings | null | undefined }) {
  const saved = useQuery(thanksTemplateQuery);
  if (saved.isError) return <Alert tone="error">{saved.error.message}</Alert>;
  if (saved.isPending) return <p className="text-muted-foreground">Memuat…</p>;
  // key: setelah tersimpan, formulir dimulai ulang dari isi yang baru.
  return <ThanksForm key={saved.data} saved={saved.data} settings={settings} />;
}

function ThanksForm({ saved, settings }: { saved: string; settings: Settings | null | undefined }) {
  const refresh = useRefresh();
  const [text, setText] = useState(saved);
  const template = useCaretInsert(text, setText);

  const save = useMutation({
    // Isi yang sama dengan bawaan disimpan sebagai "belum diubah", agar ikut pembaruan bawaan.
    mutationFn: () =>
      adminApi.receivedGifts.saveThanksTemplate(
        text.trim() === DEFAULT_THANKS_TEMPLATE ? "" : text,
      ),
    meta: { toast: "Pesan disimpan" },
    onSuccess: () => refresh("received-gifts"),
  });
  useUnsaved(text.trim() !== saved.trim());

  function onSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    save.mutate();
  }

  const preview = renderTemplate(text, {
    panggilan: SAMPLE_GIVER,
    hadiah: giftPhrase({ kind: "amplop", itemDescription: null }),
    mempelai: coupleNames(settings) || "Hasri & Ramli",
  });

  return (
    <div className={EDITOR}>
      <Panel title="Terima kasih">
        <form onSubmit={onSubmit} className="grid gap-4 p-4 md:px-5">
          <Field label="Isi pesan">
            {(id) => (
              <Textarea
                id={id}
                ref={template.ref}
                value={text}
                spellCheck={false}
                className="min-h-48 text-sm leading-relaxed"
                onChange={(e) => setText(e.target.value)}
                onSelect={template.trackCaret}
              />
            )}
          </Field>
          <VariableChips variables={THANKS_TEMPLATE_VARIABLES} onInsert={template.insert} />

          {save.error && <Alert tone="error">{save.error.message}</Alert>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={save.isPending || text === saved}>
              Simpan
            </Button>
            {text !== DEFAULT_THANKS_TEMPLATE && (
              <Button variant="outline" onClick={() => setText(DEFAULT_THANKS_TEMPLATE)}>
                <RotateCcw aria-hidden />
                Kembalikan ke contoh bawaan
              </Button>
            )}
          </div>
        </form>
      </Panel>
      <Panel title="Pratinjau" padded>
        <MessagePreview text={preview} guestName={SAMPLE_GIVER} />
      </Panel>
    </div>
  );
}
