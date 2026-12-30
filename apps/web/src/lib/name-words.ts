/** Sapaan yang tidak ikut dicari saat mencocokkan nama: "Bu" dan "Pak" cocok dengan semua orang. */
const TITLES = new Set(
  "bu ibu pak bapak bpk mbah mbak mas kang yu lik pakde bude h hj dr".split(" "),
);

export const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
export const nameWords = (text: string) => words(text).filter((word) => !TITLES.has(word));
