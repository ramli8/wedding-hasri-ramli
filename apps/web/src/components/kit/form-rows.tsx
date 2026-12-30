import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/** Baris pengaturan hidup-mati: namanya di kiri, saklarnya di kanan. */
export function SwitchRow({
  title,
  description,
  checked,
  onCheckedChange,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div className="space-y-0.5">
        <Label className="text-base font-medium">{title}</Label>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} aria-label={title} />
    </div>
  );
}
