import { IconThemeDark } from "@/assets/custom/icon-theme-dark";
import { IconThemeLight } from "@/assets/custom/icon-theme-light";
import { IconThemeSystem } from "@/assets/custom/icon-theme-system";
import { Panel } from "@/components/kit/panel";
import { useTheme } from "@/context/theme-provider";
import { cn } from "@/lib/utils";
import { ExportList, PasswordForm } from "./forms.js";
import { SettingsPage } from "./settings-layout.js";

export function AccountSettings() {
  return (
    <SettingsPage>
      <div className="grid max-w-3xl gap-4">
        <Panel title="Kata sandi" padded>
          <PasswordForm />
        </Panel>
        <Panel title="Tema" padded>
          <ThemePicker />
        </Panel>
      </div>
    </SettingsPage>
  );
}

export function BackupSettings() {
  return (
    <SettingsPage>
      <div className="max-w-3xl">
        <Panel title="Unduh cadangan">
          <ExportList />
        </Panel>
      </div>
    </SettingsPage>
  );
}

const THEMES = [
  { value: "light", label: "Terang", Icon: IconThemeLight },
  { value: "dark", label: "Gelap", Icon: IconThemeDark },
  { value: "system", label: "Sistem", Icon: IconThemeSystem },
] as const;

/** Kartu pratinjau tema (Appearance shadcn-admin); tersimpan di peramban ini. */
function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="flex flex-wrap gap-4">
      {THEMES.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => setTheme(value)}
          aria-pressed={theme === value}
          className="text-center"
        >
          <div
            className={cn(
              "w-28 items-center overflow-hidden rounded-md border-2 p-1 hover:border-accent sm:w-36",
              theme === value ? "border-primary" : "border-muted",
            )}
          >
            <Icon />
          </div>
          <span className="mt-2 block text-sm font-normal">{label}</span>
        </button>
      ))}
    </div>
  );
}
