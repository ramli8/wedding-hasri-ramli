import bni from "../../../assets/bank/bni.webp";
import bri from "../../../assets/bank/bri.webp";
import gopay from "../../../assets/bank/gopay.webp";
import mandiri from "../../../assets/bank/mandiri.webp";

/** Logo dan tingginya (px), dipilih supaya semuanya tampak sama besar. Sumbernya di assets/bank/SUMBER.md. */
const LOGO = [
  { cocok: /\bbni\b/i, src: bni, tinggi: 22 },
  { cocok: /\bbri\b|bank rakyat indonesia/i, src: bri, tinggi: 32 },
  { cocok: /\bmandiri\b/i, src: mandiri, tinggi: 25 },
  { cocok: /\bgo-?pay\b/i, src: gopay, tinggi: 20 },
];

/** Logo menurut nama bank yang diketik admin; null = tampilkan namanya saja. */
export const logoBank = (nama: string) => LOGO.find((l) => l.cocok.test(nama)) ?? null;
