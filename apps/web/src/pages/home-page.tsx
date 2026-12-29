import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { HomeResponse, MediaRef } from "@wedding/shared";
import { useState } from "react";
import { HdImage } from "@/components/hd-image";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { FlatList, FlatRow } from "@/components/kit/flat-list";
import { Panel } from "@/components/kit/panel";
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
const TASKS_SHOWN = 5;
/** Langkah Panduan yang harus ada sebelum yang lain bisa dikerjakan. */
const SETUP_STEPS = ["pengaturan", "acara", "kelompok"];

const taskRow = (task: HomeTask) => (
  <FlatRow
    key={task.key}
    title={task.text}
    note={task.note}
    end={task.due && formatDue(task.due)}
    late={task.urgent}
    to={task.to}
    search={task.search}
    chevron
  />
);

function TaskList({ tasks }: { tasks: HomeTask[] }) {
  const [all, setAll] = useState(false);
  return (
    <Panel title="Kerjakan berikutnya" count={tasks.length || undefined}>
      {tasks.length === 0 ? (
        <p className="px-4 py-4 md:px-5">Semua sudah beres.</p>
      ) : (
        <FlatList>
          {(all ? tasks : tasks.slice(0, TASKS_SHOWN)).map(taskRow)}
          {tasks.length > TASKS_SHOWN && !all && (
            <FlatRow title="Lihat semua" onClick={() => setAll(true)} className="min-h-13" />
          )}
        </FlatList>
      )}
    </Panel>
  );
}

type Stat = { label: string; value: string; to: string; search?: Record<string, string> };

/** Angka yang berguna di tahap ini; yang belum ada datanya tidak ditampilkan. */
function statsFor(over: boolean, { guests, rsvp, checkin, vendors, buwuh, gifts }: HomeResponse) {
  const stats: (Stat | false)[] = over
    ? [
        checkin !== null && {
          label: "Tamu hadir",
          value: `${checkin.arrived} dari ${checkin.invited}`,
          to: "/admin/checkin",
        },
        { label: "Buwuh", value: formatRupiah(buwuh.amountTotal), to: "/admin/buwuh" },
        {
          label: "Hadiah",
          value: [
            formatRupiah(gifts.amplopTotal + gifts.transferTotal),
            gifts.barangCount > 0 && `${gifts.barangCount} barang`,
          ]
            .filter(Boolean)
            .join(" · "),
          to: "/admin/hadiah",
        },
      ]
    : [
        { label: "Tamu diundang", value: String(guests.total), to: "/admin/tamu" },
        rsvp !== null && {
          label: "Akan hadir",
          value: `${rsvp.hadirPax} orang`,
          to: "/admin/tamu",
          search: { tab: "hadir" },
        },
        vendors.summary.categoryCount > 0 && {
          label: "Vendor dipesan",
          value: `${vendors.summary.selectedCount} dari ${vendors.summary.categoryCount}`,
          to: "/admin/vendor",
        },
        vendors.summary.selectedCount > 0 && {
          label: "Sisa bayar vendor",
          value: vendors.summary.remaining > 0 ? formatRupiah(vendors.summary.remaining) : "Lunas",
          to: "/admin/vendor",
        },
      ];
  return stats.filter((stat) => stat !== false);
}

function StatList({ stats }: { stats: Stat[] }) {
  return (
    <Panel title="Sejauh ini">
      <FlatList>
        {stats.map((stat) => (
          <FlatRow
            key={stat.label}
            title={<span className="font-normal">{stat.label}</span>}
            end={stat.value}
            to={stat.to}
            search={stat.search}
            className="min-h-15"
          />
        ))}
      </FlatList>
    </Panel>
  );
}

/** Hari-H: jumlah yang sudah masuk dan tombol ke Check-in. */
function Arrivals({ checkin }: { checkin: NonNullable<HomeResponse["checkin"]> }) {
  return (
    <Panel padded>
      <div className="grid gap-0.5">
        <p className="font-serif text-[1.75rem] leading-tight">
          {checkin.arrived} dari {checkin.invited} undangan masuk
        </p>
        <p className="text-muted-foreground">
          {checkin.pax} orang
          {checkin.last && ` · terakhir ${clockText(checkin.last.at)}, ${checkin.last.name}`}
        </p>
      </div>
      <Button size="lg" asChild className="md:justify-self-start md:px-8">
        <Link to="/admin/checkin">Buka Check-in</Link>
      </Button>
    </Panel>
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
        <Panel title="Perlu diperiksa" count={checks.length}>
          <FlatList>{checks.map(taskRow)}</FlatList>
        </Panel>
      )}
      <Panel title="Sedang berlangsung">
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

/** Foto pembuka undangan; bila kosong, foto galeri pertama (sama seperti di undangan). */
function useCouplePhoto(): MediaRef | null {
  const layout = useQuery(layoutQuery);
  const gallery = useQuery(galleryQuery);
  if (!layout.data || !gallery.data) return null;
  return layout.data.extras.openingPhoto ?? gallery.data[0]?.photo ?? layout.data.cover.photo;
}

/** Hitung mundur dan tanggal acara; di HP ditulis di atas foto. */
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
    <header
      className={cn(
        "relative",
        photo &&
          "max-md:-mx-1 max-md:h-59 max-md:overflow-hidden max-md:rounded-[0.875rem] max-md:p-4 max-md:text-white",
      )}
    >
      {photo && (
        <div className="absolute inset-0 md:hidden">
          <HdImage key={photo.id} media={photo} className="size-full" />
          <div className="absolute inset-0 bg-linear-to-b from-black/65 to-transparent to-75%" />
        </div>
      )}
      <h1
        className={cn(
          "relative font-serif text-[2rem] leading-tight tracking-[-0.01em]",
          photo && "max-md:text-[2.375rem]",
        )}
      >
        {title}
      </h1>
      <p className="relative mt-1 flex flex-wrap gap-x-6">
        {details.map(({ name, detail }) => (
          <span key={name}>
            <b className="font-semibold">{name}</b>{" "}
            <span className={photo ? "md:text-muted-foreground" : "text-muted-foreground"}>
              {detail}
            </span>
          </span>
        ))}
      </p>
    </header>
  );
}

/**
 * Beranda: hitung mundur, satu daftar kerja, dan beberapa angka. Di hari-H berganti menjadi yang
 * sudah masuk, yang perlu diperiksa, dan yang sedang berlangsung; diperbarui tiap 10 detik.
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
  const photo = useCouplePhoto();
  const phase = phaseOf(data?.events ?? []);
  const countdown = data ? countdownText(data.events) : null;
  const tasks = data ? buildTasks(data, Date.now(), setup) : [];
  const details = !data
    ? []
    : phase === "hari-h"
      ? todayDetails(data.events)
      : eventDates(data.events);

  return (
    <>
      <Countdown title={countdown ?? "Beranda"} details={details} photo={photo} />

      {home.isError && <Alert tone="error">{home.error.message}</Alert>}

      {data && (
        <div className="grid items-start gap-4 @4xl/content:grid-cols-[minmax(0,1fr)_21.625rem]">
          <div className="grid min-w-0 gap-4">
            {phase === "hari-h" && <DayOf data={data} />}
            {(phase !== "hari-h" || tasks.length > 0) && <TaskList tasks={tasks} />}
          </div>
          <div className="grid min-w-0 gap-4">
            {photo && (
              <HdImage
                key={photo.id}
                media={photo}
                className="h-61.5 rounded-[0.875rem] @max-4xl/content:hidden"
              />
            )}
            {phase !== "hari-h" && <StatList stats={statsFor(phase === "selesai", data)} />}
          </div>
        </div>
      )}
    </>
  );
}
