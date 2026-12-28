import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { GroupSide, HomeResponse } from "@wedding/shared";
import { AlertTriangle, CheckCircle2, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatDue, formatRupiah } from "../lib/format.js";
import { useGuideSteps } from "../lib/guide.js";
import {
  buildTasks,
  countdownText,
  eventDates,
  type HomeTask,
  type Phase,
  phaseOf,
} from "../lib/home.js";
import { homeQuery, useSideLabels } from "../lib/queries.js";

/** Baris daftar kerja yang langsung tampil; sisanya dibuka lewat tombol. */
const TASKS_SHOWN = 6;
/** Langkah Panduan yang harus ada sebelum yang lain bisa dikerjakan. */
const SETUP_STEPS = ["pengaturan", "acara", "kelompok"];

type Stat = {
  label: string;
  value: string;
  note?: string;
  to: string;
  /** 0–1: bilah kemajuan di bawah angka. */
  progress?: number;
};

/** Tiga angka yang berguna di tahap ini; yang belum ada datanya tidak ditampilkan. */
function statsFor(
  phase: Phase,
  data: HomeResponse,
  sideLabels: Record<GroupSide, string>,
): (Stat | false)[] {
  const { checkin, rsvp, buwuh, gifts, devices, vendors } = data;
  const bySide = (count: (side: HomeResponse["sides"][number]) => number | null) => {
    const filled = data.sides.filter((s) => (count(s) ?? 0) > 0);
    // Satu pihak saja tidak perlu dirinci: angkanya sama dengan totalnya.
    return filled.length > 1
      ? filled.map((s) => `${sideLabels[s.side]} ${count(s)}`).join(" · ")
      : undefined;
  };
  const goods = buwuh.goods
    .slice(0, 2)
    .map((g) => `${g.name} ${g.quantity.toLocaleString("id-ID")}${g.unit ? ` ${g.unit}` : ""}`);
  const arrived: Stat | false = checkin !== null && {
    label: phase === "selesai" ? "Tamu hadir" : "Sudah check-in",
    value: `${checkin.arrived} dari ${checkin.invited}`,
    note: bySide((s) => s.arrived),
    progress: checkin.invited > 0 ? checkin.arrived / checkin.invited : 0,
    to: "/admin/checkin",
  };
  const buwuhStat: Stat = {
    label: "Buwuh",
    value: formatRupiah(buwuh.amountTotal),
    note: [`${buwuh.count} pemberi`, ...goods].join(" · "),
    to: "/admin/buwuh",
  };

  if (phase === "hari-h") {
    return [
      arrived,
      buwuhStat,
      {
        label: "Perangkat online",
        value: `${devices.online} dari ${devices.active}`,
        note: devices.pending > 0 ? `${devices.pending} belum dipasang` : undefined,
        to: "/admin/perangkat",
      },
    ];
  }
  if (phase === "selesai") {
    return [
      arrived,
      buwuhStat,
      {
        label: "Hadiah",
        value: formatRupiah(gifts.amplopTotal + gifts.transferTotal),
        note: gifts.barangCount > 0 ? `${gifts.barangCount} barang` : undefined,
        to: "/admin/hadiah",
      },
    ];
  }
  const { categoryCount, remaining } = vendors.summary;
  return [
    {
      label: "Tamu",
      value: String(data.guests.total),
      note: bySide((s) => s.guests),
      to: "/admin/tamu",
    },
    rsvp !== null && {
      label: "RSVP hadir",
      value: String(rsvp.hadir),
      note: [rsvp.hadirPax > rsvp.hadir && `${rsvp.hadirPax} orang`, `${rsvp.belum} belum menjawab`]
        .filter(Boolean)
        .join(" · "),
      to: "/admin/rsvp",
    },
    categoryCount > 0 && {
      label: "Vendor dipesan",
      value: `${categoryCount - vendors.unbooked.length} dari ${categoryCount}`,
      note: remaining > 0 ? `Sisa bayar ${formatRupiah(remaining)}` : undefined,
      to: "/admin/vendor",
    },
  ];
}

/** Satu angka; seluruh kartu membuka halamannya. Di HP angkanya di kanan supaya tiga kartu ringkas. */
function StatCard({ label, value, note, to, progress }: Stat) {
  return (
    <Link
      to={to as "/admin"}
      className="grid grid-cols-[1fr_auto] content-start items-center gap-x-4 gap-y-1 rounded-xl border bg-card px-4 py-3 text-card-foreground shadow-sm transition-colors hover:bg-accent/50 sm:grid-cols-1 sm:p-6"
    >
      <span className="text-sm font-medium">{label}</span>
      <span className="text-end text-xl font-bold tabular-nums sm:text-start sm:text-2xl">
        {value}
      </span>
      {progress !== undefined && (
        <span className="col-span-full my-1 h-1.5 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }}
          />
        </span>
      )}
      {note && <span className="col-span-full text-sm text-muted-foreground">{note}</span>}
    </Link>
  );
}

function TaskRow({ task }: { task: HomeTask }) {
  return (
    <li>
      <Link
        to={task.to as "/admin"}
        search={task.search as never}
        className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/50 sm:px-6"
      >
        {task.urgent && (
          <AlertTriangle className="size-4 shrink-0 text-destructive" aria-label="Mendesak" />
        )}
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-sm font-medium">{task.text}</span>
          {task.note && <span className="text-sm text-muted-foreground">{task.note}</span>}
        </span>
        {task.due && (
          <span
            className={cn(
              "shrink-0 text-sm tabular-nums",
              task.urgent ? "font-medium text-destructive" : "text-muted-foreground",
            )}
          >
            {formatDue(task.due)}
          </span>
        )}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function TaskList({ tasks }: { tasks: HomeTask[] }) {
  const [all, setAll] = useState(false);
  const hidden = tasks.length - TASKS_SHOWN;
  return (
    <section aria-labelledby="kerjakan" className="grid gap-3">
      <h2 id="kerjakan" className="text-lg font-semibold">
        Kerjakan berikutnya
      </h2>
      <Card className="gap-0 overflow-hidden py-0">
        {tasks.length === 0 ? (
          <p className="flex min-h-14 items-center gap-3 px-4 py-3 text-sm text-muted-foreground sm:px-6">
            <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden />
            Semua sudah beres.
          </p>
        ) : (
          <ul className="divide-y">
            {(all ? tasks : tasks.slice(0, TASKS_SHOWN)).map((task) => (
              <TaskRow key={task.key} task={task} />
            ))}
          </ul>
        )}
        {hidden > 0 && !all && (
          <Button
            variant="ghost"
            className="h-11 w-full justify-start rounded-none border-t px-4 text-muted-foreground sm:px-6"
            onClick={() => setAll(true)}
          >
            Tampilkan {hidden} lainnya
          </Button>
        )}
      </Card>
    </section>
  );
}

/**
 * Beranda: hitung mundur, satu daftar kerja, dan tiga angka. Isinya mengikuti tahap acara; di hari-H
 * angkanya naik ke atas daftar dan data diperbarui tiap 10 detik.
 */
export function HomePage() {
  const home = useQuery({
    ...homeQuery,
    refetchInterval: (query) =>
      phaseOf(query.state.data?.events ?? []) === "hari-h" ? 10_000 : 30_000,
  });
  const guide = useGuideSteps();
  const sideLabels = useSideLabels();
  const data = home.data;
  const setup =
    guide.ready && guide.next && SETUP_STEPS.includes(guide.next.id) ? guide.next : null;
  const phase = phaseOf(data?.events ?? []);
  const countdown = data ? countdownText(data.events) : null;
  const stats = data && (
    <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
      {statsFor(phase, data, sideLabels).map(
        (stat) => stat && <StatCard key={stat.label} {...stat} />,
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{countdown ?? "Beranda"}</h1>
        {data && data.events.length > 0 && (
          <p className="flex flex-wrap gap-x-1.5 text-muted-foreground">
            {eventDates(data.events).map((text, i, list) => (
              <span key={text}>
                {text}
                {i < list.length - 1 && " ·"}
              </span>
            ))}
          </p>
        )}
      </div>

      {home.isError && <Alert tone="error">{home.error.message}</Alert>}

      {phase === "hari-h" && stats}
      {data && <TaskList tasks={buildTasks(data, Date.now(), setup)} />}
      {phase !== "hari-h" && stats}
    </div>
  );
}
