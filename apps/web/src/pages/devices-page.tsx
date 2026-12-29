import { useMutation, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { DEVICE_PAIR_PAGE, type Device, type DeviceKind } from "@wedding/shared";
import {
  Ban,
  Camera,
  Copy,
  HandCoins,
  KeyRound,
  Link2,
  Monitor,
  Printer,
  ScanLine,
  Trash2,
} from "lucide-react";
import QRCode from "qrcode";
import { type FormEvent, useEffect, useState } from "react";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { CompactRow, TitleCell } from "@/components/data-table/compact-row";
import { DataTable, useFresh } from "@/components/data-table/data-table";
import { DataTableRowActions } from "@/components/data-table/row-actions";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/kit/button";
import { Dialog, DialogActions } from "@/components/kit/dialog";
import { Field } from "@/components/kit/field";
import { toast } from "@/components/kit/toast";
import { MoreMenu } from "@/components/more-menu";
import { AddButton, PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { adminApi } from "../lib/admin-api.js";
import { devicesQuery, useRefresh } from "../lib/queries.js";
import { formatAgo } from "../lib/scan/format.js";
import { type PairingCard, PairingCardsPreview, PrintCardsDialog } from "./devices-print.js";

const STATUS = {
  pending: "Belum dipasang",
  active: "Aktif",
  revoked: "Dicabut",
} as const;

/** Jenis perangkat: dipilih saat membuat kode, menentukan halaman pasang yang menerima kodenya. */
const KIND: Record<
  DeviceKind,
  { label: string; icon: typeof ScanLine; page: string; example: string }
> = {
  scanner: {
    label: "Scanner pintu",
    icon: ScanLine,
    page: DEVICE_PAIR_PAGE.scanner,
    example: "HP Gerbang A",
  },
  booth: {
    label: "Photobooth",
    icon: Camera,
    page: DEVICE_PAIR_PAGE.booth,
    example: "Laptop Booth",
  },
  buwuh: {
    label: "Meja buwuh",
    icon: HandCoins,
    page: DEVICE_PAIR_PAGE.buwuh,
    example: "HP Meja Buwuh",
  },
  layar: {
    label: "Layar sapa/dapur",
    icon: Monitor,
    page: DEVICE_PAIR_PAGE.layar,
    example: "TV Pelaminan",
  },
};

const KIND_DEVICE: Record<DeviceKind, string> = {
  scanner: "HP penjaga",
  booth: "laptop photobooth",
  buwuh: "HP meja buwuh",
  layar: "layar",
};

const idOf = (device: Device) => device.id;
const syncedAgo = (device: Device) => formatAgo(Date.parse(device.lastSyncAt ?? ""));

/** Catatan yang masih tertahan di perangkat; perlu ditindak bila tidak berkurang. */
const Unsent = ({ device }: { device: Device }) =>
  device.pendingOutbox > 0 && (
    <span className="font-medium text-destructive">{device.pendingOutbox} belum terkirim</span>
  );

type PairingCode = { name: string; kind: DeviceKind; code: string };

export function DevicesPage() {
  const refresh = useRefresh();
  const devices = useQuery(devicesQuery);
  const [creating, setCreating] = useState(false);
  const { fresh, addFresh } = useFresh();
  const isMobile = useIsMobile();
  const [code, setCode] = useState<PairingCode | null>(null);
  const [revoking, setRevoking] = useState<Device | null>(null);
  const [deleting, setDeleting] = useState<Device | null>(null);
  const [printPicking, setPrintPicking] = useState(false);
  const [cards, setCards] = useState<PairingCard[] | null>(null);

  // Kode lama hilang: buat kode baru untuk perangkat yang belum dipasang.
  const renew = useMutation({
    mutationFn: (id: string) => adminApi.devices.newPairingCode(id),
    meta: { toast: "Kode baru dibuat" },
    onSuccess: async (data) => {
      await refresh("devices");
      setCode({
        name: data.device.name,
        kind: data.device.kind,
        code: data.pairingCode,
      });
    },
  });

  const columns: ColumnDef<Device, unknown>[] = [
    {
      id: "nama",
      accessorFn: (device) => device.name,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Perangkat" />,
      cell: ({ row, table }) => {
        const device = row.original;
        if (!isMobile) return <TitleCell title={device.name} />;
        const active = device.status === "active";
        return (
          <CompactRow
            row={row}
            table={table}
            title={device.name}
            lead={KIND[device.kind].label}
            details={[]}
            end={
              <span className={active ? "font-semibold" : "text-muted-foreground"}>
                {STATUS[device.status]}
                {active && (
                  <span className="block text-[0.8125rem] font-normal text-muted-foreground">
                    <Unsent device={device} /> {device.lastSyncAt && syncedAgo(device)}
                  </span>
                )}
              </span>
            }
          />
        );
      },
    },
    {
      id: "jenis",
      meta: { card: "hidden" },
      accessorFn: (device) => device.kind,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Jenis" />,
      cell: ({ row }) => KIND[row.original.kind].label,
      filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
    },
    {
      id: "status",
      meta: { card: "hidden" },
      accessorFn: (device) => device.status,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
      cell: ({ row }) => {
        const { status } = row.original;
        return (
          <span className={status === "active" ? "font-semibold" : "text-muted-foreground"}>
            {STATUS[status]}
          </span>
        );
      },
      filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
    },
    {
      id: "sinkron",
      meta: { card: "hidden" },
      accessorFn: (device) => device.lastSyncAt ?? "",
      header: ({ column }) => <DataTableColumnHeader column={column} title="Terakhir terhubung" />,
      cell: ({ row }) => {
        const device = row.original;
        if (device.status !== "active") return null;
        return (
          <div>
            <p>{device.lastSyncAt ? syncedAgo(device) : "Belum pernah"}</p>
            <p className="text-sm text-muted-foreground">
              <Unsent device={device} /> {device.appVersion && `versi ${device.appVersion}`}
            </p>
          </div>
        );
      },
    },
    {
      id: "aksi",
      cell: ({ row }) => {
        const device = row.original;
        return (
          <DataTableRowActions
            actions={[
              ...(device.status === "pending"
                ? [
                    {
                      label: "Buat kode baru",
                      icon: <KeyRound />,
                      disabled: renew.isPending,
                      onSelect: () => renew.mutate(device.id),
                    },
                    "separator" as const,
                  ]
                : []),
              device.status !== "revoked"
                ? {
                    label: "Cabut",
                    icon: <Ban />,
                    destructive: true,
                    onSelect: () => setRevoking(device),
                  }
                : {
                    label: "Hapus",
                    icon: <Trash2 />,
                    destructive: true,
                    onSelect: () => setDeleting(device),
                  },
            ]}
          />
        );
      },
      enableSorting: false,
      enableHiding: false,
    },
  ];

  return (
    <>
      <PageHeader
        title="Perangkat"
        actions={
          <>
            <Button
              variant="outline"
              size="lg"
              className="max-md:hidden"
              onClick={() => setPrintPicking(true)}
            >
              Cetak kartu pasang
            </Button>
            <AddButton noun="perangkat" onClick={() => setCreating(true)} />
            <MoreMenu
              items={[
                {
                  phone: true,
                  label: "Cetak kartu pasang",
                  icon: <Printer />,
                  onSelect: () => setPrintPicking(true),
                },
              ]}
            />
          </>
        }
      />

      {devices.isError && <Alert tone="error">{devices.error.message}</Alert>}
      {renew.error && <Alert tone="error">{renew.error.message}</Alert>}
      <DataTable
        columns={columns}
        data={devices.data ?? []}
        getRowId={idOf}
        fresh={fresh}
        searchPlaceholder="Cari perangkat"
        searchKey="nama"
        emptyText={
          devices.isPending
            ? "Memuat…"
            : "Belum ada perangkat. Tambahkan satu per HP scanner, laptop photobooth, HP meja buwuh, atau layar."
        }
        filters={[
          {
            columnId: "jenis",
            title: "Jenis",
            options: [
              { label: KIND.scanner.label, value: "scanner" },
              { label: KIND.booth.label, value: "booth" },
              { label: KIND.buwuh.label, value: "buwuh" },
              { label: KIND.layar.label, value: "layar" },
            ],
          },
        ]}
        tabs={{
          label: "Status perangkat",
          items: (["active", "pending", "revoked"] as const).map((status) => ({
            value: status,
            label: STATUS[status],
            match: (device: Device) => device.status === status,
          })),
        }}
      />

      <CreateDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id, result) => {
          addFresh(id);
          setCreating(false);
          setCode(result);
        }}
      />
      <CodeDialog
        code={code}
        onClose={() => setCode(null)}
        onPrint={(card) => {
          setCode(null);
          setCards([card]);
        }}
      />
      <PrintCardsDialog
        open={printPicking}
        devices={devices.data ?? []}
        onClose={() => setPrintPicking(false)}
        onReady={(made) => {
          setPrintPicking(false);
          setCards(made);
        }}
      />
      {cards && <PairingCardsPreview cards={cards} onClose={() => setCards(null)} />}
      <RevokeDialog device={revoking} onClose={() => setRevoking(null)} />
      <DeleteDialog device={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

function CreateDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string, result: PairingCode) => void;
}) {
  const refresh = useRefresh();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<DeviceKind>("scanner");
  const create = useMutation({
    mutationFn: () => adminApi.devices.create(name, kind),
    meta: { toast: "Perangkat ditambahkan" },
    onSuccess: async (data) => {
      await refresh("devices");
      onCreated(data.device.id, {
        name: data.device.name,
        kind: data.device.kind,
        code: data.pairingCode,
      });
      setName("");
      setKind("scanner");
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <Dialog open={open} onClose={onClose} title="Tambah perangkat">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm leading-none font-medium">Jenis perangkat</legend>
          <RadioGroup
            value={kind}
            onValueChange={(value) => setKind(value as DeviceKind)}
            className="grid gap-2"
          >
            {(Object.keys(KIND) as DeviceKind[]).map((value) => {
              const item = KIND[value];
              return (
                <Label
                  key={value}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg border p-3 font-normal transition-colors hover:bg-accent/50",
                    kind === value && "border-primary bg-accent/30",
                  )}
                >
                  <RadioGroupItem value={value} />
                  <span className="flex items-center gap-1.5 text-sm leading-none font-medium">
                    <item.icon className="size-4" aria-hidden />
                    {item.label}
                  </span>
                </Label>
              );
            })}
          </RadioGroup>
        </fieldset>
        <Field label="Nama perangkat">
          {(id) => (
            <Input
              placeholder={KIND[kind].example}
              id={id}
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        {create.error && <Alert tone="error">{create.error.message}</Alert>}
        <DialogActions>
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={create.isPending || !name.trim()}>
            Buat kode pairing
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Tautan yang membuka halaman pasang (sesuai jenis perangkat) dengan kode sudah terisi. */
const pairingUrl = (code: PairingCode) =>
  `${window.location.origin}${KIND[code.kind].page}?kode=${encodeURIComponent(code.code)}`;

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} disalin`);
  } catch {
    toast(`Gagal menyalin ${what.toLowerCase()}; salin manual saja`, { tone: "error" });
  }
}

function CodeDialog({
  code,
  onClose,
  onPrint,
}: {
  code: PairingCode | null;
  onClose: () => void;
  onPrint: (card: PairingCard) => void;
}) {
  return (
    <Dialog open={code !== null} onClose={onClose} title={`Pasangkan ${code?.name ?? ""}`}>
      {code && <CodeBody code={code} onClose={onClose} onPrint={() => onPrint(code)} />}
    </Dialog>
  );
}

function CodeBody({
  code,
  onClose,
  onPrint,
}: {
  code: PairingCode;
  onClose: () => void;
  onPrint: () => void;
}) {
  const url = pairingUrl(code);
  const [image, setImage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { width: 480, margin: 2, errorCorrectionLevel: "M" })
      .then((data) => !cancelled && setImage(data))
      .catch(() => !cancelled && setImage(null));
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <div className="flex flex-col gap-4">
      <p>
        Pindai QR ini dengan kamera perangkat itu, lalu ketuk <b>Pasangkan</b>. Atau buka{" "}
        <b className="font-mono break-all">
          {window.location.origin}
          {KIND[code.kind].page}
        </b>{" "}
        di {KIND_DEVICE[code.kind]} dan ketik kodenya. Lakukan saat internet masih menyala.
      </p>
      <div className="flex justify-center">
        {image ? (
          <img
            src={image}
            alt={`QR tautan pasang dengan kode ${code.code}`}
            className="size-56 max-w-full rounded-md border bg-white"
          />
        ) : (
          <div className="grid size-56 max-w-full place-items-center rounded-md border text-sm text-muted-foreground">
            Membuat QR…
          </div>
        )}
      </div>
      <p
        className="border bg-accent py-4 text-center font-mono text-4xl font-bold"
        data-testid="pairing-code"
      >
        {code.code}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => void copy(code.code, "Kode")}>
          Salin kode
          <Copy aria-hidden />
        </Button>
        <Button variant="outline" onClick={() => void copy(url, "Tautan")}>
          Salin tautan
          <Link2 aria-hidden />
        </Button>
      </div>

      <DialogActions>
        <Button variant="outline" onClick={onPrint}>
          <Printer aria-hidden />
          Cetak kartu
        </Button>
        <Button onClick={onClose}>Selesai</Button>
      </DialogActions>
    </div>
  );
}

function DeleteDialog({ device, onClose }: { device: Device | null; onClose: () => void }) {
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.devices.remove(id),
    meta: { toast: "Perangkat dihapus" },
    onSuccess: async () => {
      await refresh("devices");
      onClose();
    },
  });

  return (
    <Dialog open={device !== null} onClose={onClose} title={`Hapus “${device?.name}”?`}>
      {device && (
        <>
          <p>
            Perangkat ini dihapus dari daftar. Check-in yang pernah dicatatnya tetap ada, tetapi
            nama perangkatnya tidak lagi tampil di log dan dashboard. Untuk memakainya lagi, buat
            perangkat baru dan pasangkan ulang.
          </p>
          {remove.error && <Alert tone="error">{remove.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate(device.id)}
              disabled={remove.isPending}
            >
              Hapus perangkat
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}

function RevokeDialog({ device, onClose }: { device: Device | null; onClose: () => void }) {
  const refresh = useRefresh();
  const revoke = useMutation({
    mutationFn: (id: string) => adminApi.devices.revoke(id),
    meta: { toast: "Perangkat dicabut" },
    onSuccess: async () => {
      await refresh("devices");
      onClose();
    },
  });

  return (
    <Dialog open={device !== null} onClose={onClose} title={`Cabut “${device?.name}”?`}>
      {device && (
        <>
          <p>
            Perangkat ini langsung ditolak saat berikutnya terhubung ke server. Check-in yang sudah
            tersimpan di server tetap ada. Perangkat yang sedang offline baru tahu dicabut setelah
            online.
          </p>
          {revoke.error && <Alert tone="error">{revoke.error.message}</Alert>}
          <DialogActions>
            <Button variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => revoke.mutate(device.id)}
              disabled={revoke.isPending}
            >
              Cabut perangkat
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
