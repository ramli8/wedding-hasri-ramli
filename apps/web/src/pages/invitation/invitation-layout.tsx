import { Outlet, useLocation } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const SECTIONS: Record<string, { title: string; shown: string; note?: string }> = {
  mempelai: {
    title: "Mempelai",
    shown: "Mempelai",
  },
  cerita: {
    title: "Cerita",
    shown: "Cerita kami",
  },
  galeri: {
    title: "Galeri",
    shown: "Potret kami",
  },
  amplop: {
    title: "Amplop digital",
    shown: "Tanda kasih",
  },
  faq: {
    title: "FAQ",
    shown: "Perlu diketahui",
  },
  wishlist: {
    title: "Wishlist",
    shown: "Tanda kasih",
  },
  susunan: {
    title: "Susunan",
    shown: "Seluruh halaman",
  },
  teks: {
    title: "Teks",
    shown: "Seluruh halaman",
    note: "Kosong = teks bawaan. *kata* di judul dicetak miring.",
  },
  ucapan: {
    title: "Ucapan",
    shown: "Ucapan & doa",
  },
};

/** Kerangka bagian "Isi undangan": judul tiap sub-halaman dan tempat tampilnya di undangan. */
export function InvitationLayout() {
  const { pathname } = useLocation();
  const key = pathname.split("/").filter(Boolean).pop() ?? "";
  const section = SECTIONS[key];

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="space-y-0.5">
        <p className="text-sm text-muted-foreground">Isi undangan</p>
        <h1 className="text-2xl font-bold tracking-tight">{section?.title ?? "Isi undangan"}</h1>
      </div>
      {section && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge variant="secondary">
            <Eye aria-hidden />
            Tampil di: {section.shown}
          </Badge>
          {section.note && <span className="text-muted-foreground">{section.note}</span>}
        </div>
      )}
      <hr />
      <Outlet />
    </div>
  );
}
