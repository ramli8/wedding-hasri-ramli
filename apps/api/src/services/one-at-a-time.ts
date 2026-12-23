/**
 * Antrean satu per satu untuk pekerjaan yang boros memori: tugas berikutnya baru mulai setelah yang
 * sebelumnya selesai, berhasil atau gagal. Tiap pemanggilan membuat antrean sendiri.
 */
export function createOneAtATime() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = last.then(task, task);
    last = run.catch(() => {});
    return run;
  };
}
