export type FeedbackKind = "ok" | "vip" | "already" | "invalid";

// Pola getar dan nada dibedakan agar penjaga bisa tahu hasilnya tanpa melihat layar.
// VIP: tiga nada naik (do-mi-sol) seperti lonceng, jelas berbeda dari satu "bip" tamu biasa.
type Tone = { hz: number; ms: number; type?: OscillatorType; fade?: boolean };

const VIBRATION: Record<FeedbackKind, number[]> = {
  ok: [60],
  vip: [60, 60, 60, 60, 180],
  already: [80, 60, 80],
  invalid: [300],
};
const TONE: Record<FeedbackKind, Tone[]> = {
  ok: [{ hz: 880, ms: 110 }],
  vip: [
    { hz: 1047, ms: 110, type: "triangle", fade: true },
    { hz: 1319, ms: 110, type: "triangle", fade: true },
    { hz: 1568, ms: 320, type: "triangle", fade: true },
  ],
  already: [
    { hz: 660, ms: 90 },
    { hz: 660, ms: 90 },
  ],
  invalid: [{ hz: 220, ms: 350 }],
};

let audio: AudioContext | undefined;

/**
 * iPhone hanya mengizinkan suara yang dimulai dari sentuhan, sedangkan hasil scan datang dari
 * kamera. Suaranya disiapkan pada sentuhan pertama di halaman. Kembaliannya melepas pendengarnya.
 */
export function unlockSound(): () => void {
  const unlock = () => {
    try {
      audio ??= new AudioContext();
      void audio.resume();
    } catch {
      /* suara tidak tersedia */
    }
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  return () => window.removeEventListener("pointerdown", unlock);
}

function beep(tones: Tone[]) {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    let start = audio.currentTime;
    for (const tone of tones) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.frequency.value = tone.hz;
      if (tone.type) oscillator.type = tone.type;
      if (tone.fade) {
        // Meredup di ujung nada supaya berbunyi seperti lonceng, bukan bip yang terpotong.
        gain.gain.setValueAtTime(0.22, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + tone.ms / 1000);
      } else {
        gain.gain.value = 0.15;
      }
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + tone.ms / 1000);
      start += tone.ms / 1000 + 0.05;
    }
  } catch {
    /* suara tidak tersedia; getar dan warna layar tetap bekerja */
  }
}

export function feedback(kind: FeedbackKind, sound: boolean) {
  navigator.vibrate?.(VIBRATION[kind]);
  if (sound) beep(TONE[kind]);
}
