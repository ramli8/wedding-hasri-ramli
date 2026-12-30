import { Panel } from "@/components/kit/panel";
import { Segmented } from "@/components/kit/segmented";
import { useTheme } from "@/context/theme-provider";
import { ExportList, PasswordForm } from "./forms.js";
import { SettingsPage } from "./settings-layout.js";

export function AccountSettings() {
  return (
    <SettingsPage>
      <Panel title="Tema" padded>
        <ThemePicker />
      </Panel>
      <Panel title="Kata sandi" padded>
        <PasswordForm />
      </Panel>
    </SettingsPage>
  );
}

export function BackupSettings() {
  return (
    <SettingsPage>
      <Panel>
        <ExportList />
      </Panel>
    </SettingsPage>
  );
}

const THEMES = [
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
  { value: "system", label: "Sistem" },
] as const;

/** Tersimpan di peramban ini. */
function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return <Segmented label="Tema" options={[...THEMES]} value={theme} onChange={setTheme} />;
}
