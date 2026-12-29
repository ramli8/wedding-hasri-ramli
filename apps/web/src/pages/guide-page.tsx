import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/kit/button";
import { Panel } from "@/components/kit/panel";
import { PageHeader } from "@/components/page-header";
import { type GuideStep, useGuideSteps } from "../lib/guide.js";

const PHASES = ["Persiapan", "Undangan", "Hari-H", "Setelah acara"] as const;

const GLOSSARY = [
  [
    "Kode tamu",
    "6 huruf unik per tamu. QR di tiket hanyalah kode ini; penjaga juga bisa mengetiknya.",
  ],
  [
    "Rombongan",
    "Satu undangan untuk beberapa orang. Penjaga mengisi jumlahnya saat check-in; tamu lain otomatis 1 orang.",
  ],
  ["Sesi", "Jam kedatangan per kelompok. Hanya penanda di riwayat; penjaga tidak diperingatkan."],
  [
    "Perangkat",
    "HP atau laptop penjaga. Dipasangkan dengan kode sekali pakai, tanpa akun, dan bisa dicabut.",
  ],
  [
    "Tempat sampah",
    "Tamu yang dihapus bisa dipulihkan kapan saja dari menu ⋯ “Tamu yang dihapus” di daftar tamu.",
  ],
] as const;

/** Satu langkah: ketuk untuk melihat rinciannya. Langkah berikutnya sudah terbuka. */
function StepItem({ step, next }: { step: GuideStep; next: boolean }) {
  return (
    <li className="row-line">
      <details open={next} className="group">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-2.5 outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:px-5 [&::-webkit-details-marker]:hidden">
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-[0.9375rem] font-semibold md:text-base">{step.title}</span>
            <span className="text-[0.8125rem] text-muted-foreground md:text-sm">{step.why}</span>
          </span>
          {step.done ? (
            <span className="text-leaf">Selesai</span>
          ) : (
            step.optional && <span className="text-muted-foreground">Opsional</span>
          )}
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="grid justify-items-start gap-3 px-4 pb-4 md:px-5">
          <ul className="grid list-disc gap-1 ps-5 text-[0.9375rem] marker:text-muted-foreground">
            {step.todo.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <Button variant={next ? "default" : "outline"} asChild>
            <Link to={step.to as "/admin"}>{step.cta}</Link>
          </Button>
        </div>
      </details>
    </li>
  );
}

/** Panduan pemakaian: urutan kerja dari nol sampai hari-H, dengan status dari data yang sudah terisi. */
export function GuidePage() {
  const { steps, doneCount, total, next, ready } = useGuideSteps();
  return (
    <>
      <PageHeader
        title="Panduan"
        summary={
          ready && (
            <>
              <b className="font-semibold text-foreground">
                {doneCount} dari {total}
              </b>{" "}
              langkah selesai
            </>
          )
        }
      />
      <div className="grid max-w-3xl gap-4">
        {ready &&
          PHASES.map((phase) => (
            <Panel key={phase} title={phase}>
              <ol>
                {steps
                  .filter((step) => step.phase === phase)
                  .map((step) => (
                    <StepItem key={step.id} step={step} next={step.id === next?.id} />
                  ))}
              </ol>
            </Panel>
          ))}
        <Panel title="Istilah">
          <dl>
            {GLOSSARY.map(([term, text]) => (
              <div key={term} className="row-line px-4 py-3 md:px-5">
                <dt className="text-[0.9375rem] font-semibold">{term}</dt>
                <dd className="text-[0.9375rem] text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </>
  );
}
