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
import { useCaretInsert, VariableChips } from "@/components/kit/variable-chips";
import { MessagePreview } from "@/components/message-preview";
import { Textarea } from "@/components/ui/textarea";
import { adminApi } from "../../lib/admin-api.js";
import { coupleNames, MESSAGE_KINDS } from "../../lib/message.js";
import { eventsQuery, settingsQuery, thanksTemplateQuery, useRefresh } from "../../lib/queries.js";
import { ContentSection } from "./settings-layout.js";

const SAMPLE_GUEST = "Bpk. Budi & Keluarga";

type Kind = GuestMessageKind | "terima-kasih";

const TABS: { kind: Kind; label: string }[] = [
  ...GUEST_MESSAGE_KINDS.map((kind) => ({ kind, label: MESSAGE_KINDS[kind].label })),
  { kind: "terima-kasih", label: "Terima kasih" },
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
    <ContentSection title="Pesan WhatsApp">
      <div className="grid gap-4">
        <div
          role="tablist"
          aria-label="Jenis pesan"
          className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1"
        >
          {TABS.map((tab) => (
            <button
              key={tab.kind}
              // Di HP tabnya digulir menyamping: yang aktif dibawa ke dalam layar.
              ref={tab.kind === kind ? showTab : undefined}
              type="button"
              role="tab"
              aria-selected={tab.kind === kind}
              onClick={() => go({ acara: selected?.id, jenis: tab.kind })}
              className={`min-h-11 flex-1 rounded-md px-3 text-sm font-medium whitespace-nowrap ${
                tab.kind === kind ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {kind === "terima-kasih" ? (
          <ThanksMessage settings={settings.data} />
        ) : (
          <EventMessages
            kind={kind}
            selected={selected}
            list={list}
            go={go}
            settings={settings.data}
          />
        )}
      </div>
    </ContentSection>
  );
}

const showTab = (tab: HTMLButtonElement | null) =>
  tab?.scrollIntoView({ block: "nearest", inline: "center" });

/** Pesan per acara: pilih acara, lalu ubah pesannya. */
function EventMessages({
  kind,
  selected,
  list,
  go,
  settings,
}: {
  kind: GuestMessageKind;
  selected: Event | undefined;
  list: Event[];
  go: (next: { acara?: string; jenis?: Kind }) => void;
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
        <>
          {list.length > 1 && (
            <div role="tablist" aria-label="Acara" className="flex flex-wrap gap-2">
              {list.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  role="tab"
                  aria-selected={event.id === selected.id}
                  onClick={() => go({ acara: event.id })}
                  className={buttonVariants({
                    variant: event.id === selected.id ? "default" : "outline",
                    size: "sm",
                  })}
                >
                  {event.name}
                </button>
              ))}
            </div>
          )}
          {/* key: ganti acara/jenis = formulir baru, isian sebelumnya tidak terbawa. */}
          <MessageForm
            key={`${kind}:${selected.id}`}
            kind={kind}
            event={selected}
            settings={settings}
          />
        </>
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
    <form onSubmit={onSubmit} className="grid gap-4">
      <Field label={`Pesan ${label} untuk ${event.name}`}>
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
      <div className="grid gap-2">
        <p className="text-xs text-muted-foreground">
          Ketuk untuk menyisipkan. Format: <code>*tebal*</code>, <code>_miring_</code>,{" "}
          <code>~coret~</code>.
        </p>
        <VariableChips variables={MESSAGE_TEMPLATE_VARIABLES} onInsert={template.insert} />
      </div>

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

      <div className="grid gap-1.5 border-t pt-4">
        <p className="text-sm font-medium">
          Pratinjau untuk tamu <span className="text-muted-foreground">({SAMPLE_GUEST})</span>
        </p>
        <MessagePreview text={preview} guestName={SAMPLE_GUEST} />
      </div>
    </form>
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
    <form onSubmit={onSubmit} className="grid gap-4">
      <Field label="Isi pesan terima kasih">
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
      <div className="grid gap-2">
        <p className="text-xs text-muted-foreground">
          Ketuk untuk menyisipkan. Format: <code>*tebal*</code>, <code>_miring_</code>,{" "}
          <code>~coret~</code>.
        </p>
        <VariableChips variables={THANKS_TEMPLATE_VARIABLES} onInsert={template.insert} />
      </div>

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

      <div className="grid gap-1.5 border-t pt-4">
        <p className="text-sm font-medium">
          Pratinjau untuk pemberi <span className="text-muted-foreground">({SAMPLE_GIVER})</span>
        </p>
        <MessagePreview text={preview} guestName={SAMPLE_GIVER} />
      </div>
    </form>
  );
}
