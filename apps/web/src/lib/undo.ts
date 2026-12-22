/**
 * Id salinan "Urungkan" dari jawaban hapus server (`{ ok, undoId }`), atau dari beberapa jawaban
 * sekaligus (hapus beberapa tamu). Kosong untuk mutasi lain.
 */
export function undoIdsOf(data: unknown): string[] {
  if (Array.isArray(data)) return data.flatMap(undoIdsOf);
  if (typeof data !== "object" || data === null || !("undoId" in data)) return [];
  return typeof data.undoId === "string" ? [data.undoId] : [];
}
