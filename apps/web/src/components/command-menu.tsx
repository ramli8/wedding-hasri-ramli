import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { Guest } from "@wedding/shared";
import { Command } from "cmdk";
import { ChevronRight, Search, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { useSearch } from "@/context/search-provider";
import { useDebounced } from "@/hooks/use-debounced";
import { groupsQuery, guestsQuery, vendorsQuery } from "@/lib/queries";
import { answerText, invitationTo, inviteStatus } from "@/lib/rsvp";
import { searchPages } from "./layout/page-search";

/** Hasil tamu dan vendor yang ditampilkan; mengetik lebih lengkap menyempitkannya. */
const LIMIT = 6;

/**
 * Pencarian admin (Ctrl K, atau kotak cari di Beranda HP): tamu, vendor, dan halaman. Di HP
 * selebar layar. Memilih tamu atau vendor membuka rinciannya di halamannya.
 */
export function CommandMenu() {
  const { open, setOpen } = useSearch();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPortal>
        <DialogOverlay className="max-md:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed z-50 flex flex-col overflow-hidden bg-background outline-none max-md:inset-0 md:inset-x-0 md:top-[12vh] md:mx-auto md:max-h-[70vh] md:w-full md:max-w-xl md:rounded-xl md:border md:shadow-lg"
        >
          <DialogPrimitive.Title className="sr-only">Cari</DialogPrimitive.Title>
          <SearchBox onClose={() => setOpen(false)} />
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}

function SearchBox({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const q = useDebounced(text.trim(), 200);
  const guests = useQuery({
    ...guestsQuery({ q, page: 1, pageSize: LIMIT }),
    enabled: q.length > 0,
  });
  const groups = useQuery(groupsQuery);
  const overview = useQuery(vendorsQuery);

  const go = (open: () => Promise<void>) => {
    onClose();
    void open();
  };

  const guestItems = q ? (guests.data?.items ?? []) : [];
  const rsvpEvent = guests.data?.rsvpEvent;
  const guestEnd = (guest: Guest) => {
    const invitation = invitationTo(guest, rsvpEvent?.id);
    if (invitation?.rsvp) return answerText(guest, invitation.rsvp);
    return invitation?.sentAt ? answerText(guest, null) : inviteStatus(guest);
  };

  const needle = q.toLowerCase();
  const categoryOf = (id: string) => overview.data?.categories.find((c) => c.id === id)?.name ?? "";
  const vendorItems = needle
    ? (overview.data?.vendors ?? [])
        .filter((v) => `${v.name} ${categoryOf(v.categoryId)}`.toLowerCase().includes(needle))
        .slice(0, LIMIT)
    : [];
  const pageItems = searchPages(q);
  const nothing =
    q.length > 0 &&
    !guests.isFetching &&
    guestItems.length + vendorItems.length + pageItems.length === 0;

  return (
    <Command shouldFilter={false} label="Cari" className="flex min-h-0 flex-1 flex-col">
      <div className="p-4 max-md:pt-[calc(0.625rem+env(safe-area-inset-top))] md:border-b md:p-0">
        <div className="flex h-12 items-center gap-3 ps-4 max-md:rounded-lg max-md:border-2 max-md:border-primary max-md:bg-card md:h-14">
          <Search aria-hidden className="size-5 shrink-0" />
          <Command.Input
            autoFocus
            value={text}
            onValueChange={setText}
            placeholder="Cari tamu, vendor, atau halaman"
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            aria-label="Tutup pencarian"
            onClick={onClose}
            className="grid h-full w-12 shrink-0 place-items-center"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
      </div>
      <Command.List className="min-h-0 flex-1 overflow-y-auto pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {nothing && (
          <p className="px-4 py-6 text-muted-foreground">Tidak ada yang cocok dengan “{q}”.</p>
        )}
        <Results heading="Tamu" show={guestItems.length > 0}>
          {guestItems.map((guest) => (
            <Result
              key={guest.id}
              value={`tamu-${guest.id}`}
              title={guest.displayName}
              note={groups.data?.find((g) => g.id === guest.groupId)?.name ?? "Tanpa kelompok"}
              end={guestEnd(guest)}
              onSelect={() => go(() => navigate({ to: "/admin/tamu", search: { tamu: guest.id } }))}
            />
          ))}
        </Results>
        <Results heading="Vendor" show={vendorItems.length > 0}>
          {vendorItems.map((vendor) => (
            <Result
              key={vendor.id}
              value={`vendor-${vendor.id}`}
              title={vendor.name}
              note={[categoryOf(vendor.categoryId), !vendor.isSelected && "belum dipesan"]
                .filter(Boolean)
                .join(" · ")}
              onSelect={() =>
                go(() => navigate({ to: "/admin/vendor", search: { vendor: vendor.id } }))
              }
            />
          ))}
        </Results>
        <Results heading="Halaman" show={pageItems.length > 0}>
          {pageItems.map((page) => (
            <Result
              key={page.url}
              value={page.url}
              title={page.title}
              note={page.parent}
              onSelect={() => go(() => navigate({ to: page.url as "/admin" }))}
            />
          ))}
        </Results>
      </Command.List>
    </Command>
  );
}

function Results({
  heading,
  show,
  children,
}: {
  heading: string;
  show: boolean;
  children: ReactNode;
}) {
  if (!show) return null;
  return (
    <Command.Group
      heading={heading}
      className="pt-3 [&_[cmdk-group-heading]]:px-4 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"
    >
      {children}
    </Command.Group>
  );
}

function Result({
  value,
  title,
  note,
  end,
  onSelect,
}: {
  value: string;
  title: string;
  note?: string;
  end?: string;
  onSelect: () => void;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex min-h-15 cursor-pointer items-center gap-3 border-b px-4 py-2 data-[selected=true]:bg-accent"
    >
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate text-[0.9375rem] font-medium">{title}</span>
        {note && <span className="truncate text-[0.8125rem] text-muted-foreground">{note}</span>}
      </span>
      {end && <span className="shrink-0 text-sm text-muted-foreground">{end}</span>}
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </Command.Item>
  );
}
