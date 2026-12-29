import { useLiveQuery } from "dexie-react-hooks";
import { type FormEvent, useState } from "react";
import { BottomSheet } from "@/components/device/bottom-sheet";
import { BIG_INPUT, BigButton, ChoiceChip } from "@/components/device/controls";
import { PeoplePicker } from "@/components/device/headcount";
import { Alert } from "@/components/kit/alert";
import { addWalkin, type Outcome } from "../../lib/scan/actions.js";
import { db } from "../../lib/scan/db.js";

/**
 * Tamu yang tidak ada di daftar. Dibuat di perangkat dan langsung dicatat masuk. Isiannya disimpan di
 * sini (bukan di dalam lembar) supaya tidak hilang bila lembarnya tertutup tanpa sengaja.
 */
export function WalkinSheet({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (outcome: Outcome) => void;
}) {
  const groups = useLiveQuery(() => db.groups.toArray(), [], []);
  const [name, setName] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [pax, setPax] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const outcome = await addWalkin({ displayName: name, groupId, pax });
      setName("");
      setGroupId(null);
      setPax(1);
      onClose();
      onDone(outcome);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah tamu");
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Tamu baru">
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <label className="grid gap-1.5 font-semibold">
          Nama
          <input
            required
            // biome-ignore lint/a11y/noAutofocus: lembar dibuka khusus untuk mengetik nama
            autoFocus
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="done"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`${BIG_INPUT} font-medium`}
          />
        </label>
        {groups.length > 0 && (
          <fieldset className="min-w-0">
            <legend className="mb-1.5 font-semibold">Kelompok</legend>
            <div className="flex flex-wrap gap-2">
              {groups.map((group) => (
                <ChoiceChip
                  key={group.id}
                  selected={groupId === group.id}
                  onClick={() => setGroupId(groupId === group.id ? null : group.id)}
                >
                  {group.name}
                </ChoiceChip>
              ))}
            </div>
          </fieldset>
        )}
        <PeoplePicker value={pax} onChange={setPax} />
        {error && <Alert tone="error">{error}</Alert>}
        <BigButton type="submit" disabled={busy || !name.trim()}>
          Catat masuk
        </BigButton>
      </form>
    </BottomSheet>
  );
}
