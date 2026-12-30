import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { HomeResponse, MediaRef } from "@wedding/shared";
import { type ReactNode, useState } from "react";
import { HdImage } from "@/components/hd-image";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Progress, useWide } from "@/components/kit/detail-panel";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { Panel, SHEET } from "@/components/kit/panel";
import { cn } from "@/lib/utils";
import { formatDue, formatRupiah } from "../lib/format.js";
import { useGuideSteps } from "../lib/guide.js";
import {
  buildChecks,
  buildTasks,
  clockText,
  countdownText,
  currentActivity,
  type EventDetail,
  eventDates,
  type HomeTask,
  phaseOf,
  todayDetails,
} from "../lib/home.js";
import { galleryQuery, homeQuery, layoutQuery } from "../lib/queries.js";

/** Baris daftar kerja yang langsung tampil; sisanya dibuka lewat "Lihat semua". */
const TASKS_SHOWN = 6;
/** Langkah Panduan yang harus ada sebelum yang lain bisa dikerjakan. */
const SETUP_STEPS = ["pengaturan", "acara", "kelompok"];
/** Tombol baris teratas, menurut `HomeTask.key`; selain ini "Buka". */
const TASK_ACTION: Record<string, string> = {
  overdue: "Catat bayar",
  "due-soon": "Catat bayar",
  unbooked: "Pesan",
  unsent: "Kirim",
  guestbook: "Balas",
  thanks: "Balas",
};

function TaskRow({ task, first }: { task: HomeTask; first?: boolean }) {
  return (
    <FlatRow
      title={task.text}
      note={task.note}
      end={task.due && formatDue(task.due)}
      late={task.urgent}
      to={task.to}
      search={task.search}
      className={cn("md:min-h-17.5 md:px-4", first && "md:bg-muted")}
      action={
        first && (
          <Button asChild className="max-md:hidden">
            <Link to={task.to as "/admin"} search={task.search as never}>
              {TASK_ACTION[task.key] ?? "Buka"}
            </Link>
          </Button>
        )
      }
    />
  );
}

function TaskList({ tasks }: { tasks: HomeTask[] }) {
  const [all, setAll] = useState(false);
  return (
    <Panel title="Kerjakan berikutnya" className="md:min-h-100 md:flex-1 md:p-4">
      {tasks.length === 0 ? (
        <p className="px-3 py-4 text-base md:px-4">Semua sudah beres.</p>
      ) : (
        <FlatList>
          {(all ? tasks : tasks.slice(0, TASKS_SHOWN)).map((task, index) => (
            <TaskRow key={task.key} task={task} first={index === 0} />
          ))}
          {tasks.length > TASKS_SHOWN && !all && (
            <FlatRow
              title="Lihat semua"
              onClick={() => setAll(true)}
              className="min-h-13 md:px-4"
            />
          )}
        </FlatList>
      )}
    </Panel>
  );
}

const FIGURE = "text-[2rem] leading-tight font-semibold tracking-[-0.03em] md:text-[2.25rem]";

/** Lembar kecil di bawah daftar kerja; seluruhnya membuka halamannya. */
function FigureSheet({
  to,
  label,
  className,
  children,
}: {
  to: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to as "/admin"}
      aria-label={label}
      className={cn(
        SHEET,
        "flex flex-col gap-3 p-5 transition-colors hover:bg-card/70 md:min-h-68 md:p-7",
        className,
      )}
    >
      {children}
    </Link>
  );
}

function VendorSheet({ vendors }: { vendors: HomeResponse["vendors"] }) {
  const { contractTotal, paidTotal, remaining } = vendors.summary;
  return (
    <FigureSheet to="/admin/vendor" label="Vendor">
      <div>
        <p className="text-[0.9375rem] text-muted-foreground">Sisa bayar vendor</p>
        <p className={cn(FIGURE, "tabular-nums", remaining === 0 && "text-leaf")}>
          {remaining > 0 ? formatRupiah(remaining) : "Lunas"}
        </p>
      </div>
      <Progress value={paidTotal / contractTotal} className="md:mt-auto" />
      <p className="flex flex-wrap justify-between gap-x-4 text-sm tabular-nums">
        <span className="font-semibold text-leaf">Dibayar {formatRupiah(paidTotal)}</span>
        <span className="text-muted-foreground">Harga {formatRupiah(contractTotal)}</span>
      </p>
    </FigureSheet>
  );
}

/** Jumlah tamu menurut jawabannya, dibanding seluruh tamu. */
function GuestSheet({ guests, rsvp }: Pick<HomeResponse, "guests" | "rsvp">) {
  const rows: [string, number][] = [
    ...(rsvp
      ? ([
          ["Hadir", rsvp.hadir],
          ["Belum jawab", rsvp.belum],
          ["Ragu", rsvp.ragu],
          ["Tidak hadir", rsvp.tidakHadir],
        ] satisfies [string, number][])
      : []),
    ["Belum dikirim", guests.neverSent],
  ];
  return (
    <FigureSheet to="/admin/tamu" label="Tamu">
      <p className="text-xl font-semibold tracking-[-0.01em]">{guests.total} tamu</p>
      <dl className="grid gap-3.5 text-[0.90625rem] md:my-auto">
        {rows.map(([label, count], index) => (
          <div key={label} className="flex items-center gap-3.5">
            <dt className="w-26 shrink-0 font-medium">{label}</dt>
            <Progress
              value={count / guests.total}
              className={cn("h-2 flex-1", index > 0 && "*:bg-muted-foreground")}
            />
            <dd className="w-7 text-end font-semibold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
    </FigureSheet>
  );
}

/** Setelah acara: yang hadir dan yang diterima. */
function AfterSheets({ checkin, buwuh, gifts }: HomeResponse) {
  return (
    <>
      {checkin && (
        <FigureSheet to="/admin/checkin" label="Check-in">
          <div>
            <p className="text-[0.9375rem] text-muted-foreground">Tamu hadir</p>
            <p className={FIGURE}>
              {checkin.arrived} dari {checkin.invited}
            </p>
          </div>
          <Progress value={checkin.arrived / checkin.invited} className="md:mt-auto" />
          <p className="text-sm text-muted-foreground">{checkin.pax} orang</p>
        </FigureSheet>
      )}
      <Panel title="Diterima" className="md:p-4">
        <FlatList>
          <FlatRow title="Buwuh" end={formatRupiah(buwuh.amountTotal)} to="/admin/buwuh" />
          <FlatRow
            title="Hadiah"
            note={gifts.barangCount > 0 && `${gifts.barangCount} barang`}
            end={formatRupiah(gifts.amplopTotal + gifts.transferTotal)}
            to="/admin/hadiah"
          />
        </FlatList>
      </Panel>
    </>
  );
}

/** Hari-H: jumlah yang sudah masuk dan tombol ke Check-in. */
function Arrivals({ checkin }: { checkin: NonNullable<HomeResponse["checkin"]> }) {
  return (
    <section className={cn(SHEET, "grid gap-4 p-5 md:p-7")}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={FIGURE}>
            {checkin.arrived} dari {checkin.invited} tamu datang
          </p>
          <p className="text-base text-muted-foreground">
            {checkin.pax} orang
            {checkin.last && `, terakhir ${checkin.last.name} ${clockText(checkin.last.at)}`}
          </p>
        </div>
        <Button size="lg" asChild className="max-md:w-full">
          <Link to="/admin/checkin">Buka Check-in</Link>
        </Button>
      </div>
      <Progress value={checkin.arrived / checkin.invited} />
    </section>
  );
}

function DayOf({ data }: { data: HomeResponse }) {
  const checks = buildChecks(data);
  const activity = currentActivity(data.rundown);
  const { buwuh } = data;
  return (
    <>
      {data.checkin && <Arrivals checkin={data.checkin} />}
      {checks.length > 0 && (
        <Panel title="Perlu diperiksa" count={checks.length} className="md:p-4">
          <FlatList>
            {checks.map((task) => (
              <TaskRow key={task.key} task={task} />
            ))}
          </FlatList>
        </Panel>
      )}
      <Panel title="Sedang berlangsung" className="md:p-4">
        <FlatList>
          {activity && (
            <FlatRow title={activity.title} note={activity.note} to="/admin/rundown" chevron />
          )}
          <FlatRow
            title="Buwuh"
            note={
              buwuh.count > 0
                ? `${buwuh.count} catatan · ${formatRupiah(buwuh.amountTotal)}`
                : "Belum ada catatan"
            }
            to="/admin/buwuh"
            chevron
          />
        </FlatList>
      </Panel>
    </>
  );
}

/**
 * Foto pembuka undangan; bila kosong, foto galeri pertama (sama seperti di undangan). Di laptop
 * tempatnya tegak: bila foto itu mendatar, dipakai foto galeri tegak pertama.
 */
function useCouplePhoto(tall: boolean): MediaRef | null {
  const layout = useQuery(layoutQuery);
  const gallery = useQuery(galleryQuery);
  if (!layout.data || !gallery.data) return null;
  const opening =
    layout.data.extras.openingPhoto ?? gallery.data[0]?.photo ?? layout.data.cover.photo;
  if (!tall || !opening || opening.height > opening.width) return opening;
  return gallery.data.find(({ photo }) => photo && photo.height > photo.width)?.photo ?? opening;
}

/** Hitung mundur dan tanggal acara di atas foto pasangan. */
function Countdown({
  title,
  details,
  photo,
}: {
  title: string;
  details: EventDetail[];
  photo: MediaRef | null;
}) {
  return (
    <header className="relative flex h-62.5 flex-col justify-end overflow-hidden rounded-[1.75rem] bg-[#14100d] p-5 text-white @4xl/content:sticky @4xl/content:top-3 @4xl/content:h-[calc(100svh-1.5rem)] @4xl/content:rounded-(--radius-sheet) @4xl/content:p-7">
      {photo && (
        <>
          <HdImage key={photo.id} media={photo} className="absolute inset-0 size-full" />
          <div className="absolute inset-0 bg-linear-to-t from-black/85 to-transparent to-55%" />
        </>
      )}
      <h1 className="relative text-[2.5rem] leading-none font-semibold tracking-[-0.03em] @4xl/content:text-[3.125rem]">
        {title}
      </h1>
      <p className="relative mt-1.5 flex flex-wrap gap-x-3 text-[0.9375rem] font-medium @4xl/content:mt-2.5 @4xl/content:text-base">
        {details.map(({ name, detail }) => (
          <span key={name}>
            {name} {detail}
          </span>
        ))}
      </p>
    </header>
  );
}

/**
 * Beranda: hitung mundur di atas foto, satu daftar kerja, dan beberapa angka. Di hari-H berganti
 * menjadi yang sudah masuk, yang perlu diperiksa, dan yang sedang berlangsung; diperbarui tiap 10
 * detik.
 */
export function HomePage() {
  const home = useQuery({
    ...homeQuery,
    refetchInterval: (query) =>
      phaseOf(query.state.data?.events ?? []) === "hari-h" ? 10_000 : 30_000,
  });
  const guide = useGuideSteps();
  const data = home.data;
  const setup =
    guide.ready && guide.next && SETUP_STEPS.includes(guide.next.id) ? guide.next : null;
  const photo = useCouplePhoto(useWide());
  const phase = phaseOf(data?.events ?? []);
  const countdown = data ? countdownText(data.events) : null;
  const tasks = data ? buildTasks(data, Date.now(), setup) : [];
  const details = !data
    ? []
    : phase === "hari-h"
      ? todayDetails(data.events)
      : eventDates(data.events);

  return (
    <div
      data-bare
      className="grid items-start gap-2.5 md:gap-3 @4xl/content:grid-cols-[minmax(0,1fr)_25rem]"
    >
      <div className="@4xl/content:order-last">
        <Countdown title={countdown ?? "Beranda"} details={details} photo={photo} />
      </div>
      <div className="flex min-w-0 flex-col gap-2.5 md:gap-3 @4xl/content:min-h-[calc(100svh-1.5rem)]">
        {home.isError && <Alert tone="error">{home.error.message}</Alert>}
        {data && (
          <>
            {phase === "hari-h" && <DayOf data={data} />}
            {(phase !== "hari-h" || tasks.length > 0) && <TaskList tasks={tasks} />}
            {phase !== "hari-h" && (
              <div className="grid gap-2.5 md:gap-3 @2xl/content:grid-cols-2">
                {phase === "selesai" ? (
                  <AfterSheets {...data} />
                ) : (
                  <>
                    {data.vendors.summary.contractTotal > 0 && (
                      <VendorSheet vendors={data.vendors} />
                    )}
                    {data.guests.total > 0 && <GuestSheet guests={data.guests} rsvp={data.rsvp} />}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
