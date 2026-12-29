/** Tepi bungkus bergerigi, dari y `top` sampai `bottom`. */
function wrapper(top: number, bottom: number, teeth = 6): string {
  const step = (bottom - top) / (teeth * 2);
  const steps = Array.from({ length: teeth * 2 }, (_, i) => i);
  const left = steps.map((i) => `L${i % 2 ? 0 : 3} ${top + step * (i + 1)}`).join("");
  const right = steps.map((i) => `L${i % 2 ? 42 : 39} ${bottom - step * (i + 1)}`).join("");
  return `M0 ${top}${left}L42 ${bottom}${right}Z`;
}

const wave = (y: number) =>
  `M8.5 ${y}C11.5 ${y - 3.3} 13.8 ${y - 3.3} 16.8 ${y}S22.1 ${y + 3.3} 25.1 ${y}S30.4 ${y - 3.3} 33.4 ${y}`;

const LINE = {
  fill: "none",
  stroke: "#fff",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function Sugar() {
  return (
    <>
      <path d="M6 5H32L35 12V41A4 4 0 0 1 31 45H7A4 4 0 0 1 3 41V12Z" fill="#6fa3c7" />
      <path d="M3 12H35" {...LINE} strokeOpacity={0.55} strokeWidth={2} />
      <rect x="8" y="18" width="22" height="20" rx="3" fill="#fff" fillOpacity={0.94} />
      <path
        d="M14 25.5L19 23L24 25.5L19 28ZM14 25.5V31L19 33.5L24 31V25.5M19 28V33.5"
        {...LINE}
        stroke="#4d84aa"
        strokeWidth={1.7}
      />
    </>
  );
}

function Rice() {
  return (
    <>
      <path
        d="M12 4H28C28.6 7 27.6 9.3 25.2 11.5C32.5 15.5 37 23 37 32C37 41 33 44.5 20 44.5S3 41 3 32C3 23 7.5 15.5 14.8 11.5C12.4 9.3 11.4 7 12 4Z"
        fill="#c79a5b"
      />
      <path d="M13.5 11.7H26.5" {...LINE} stroke="#8a6230" strokeWidth={2.6} />
      {[
        [14.5, 29.5, -24],
        [20.5, 25.5, 0],
        [26.5, 29.5, 24],
      ].map(([x, y, turn]) => (
        <path
          key={x}
          d="M0-4.6C3-2.4 3 2.4 0 4.6C-3 2.4-3-2.4 0-4.6Z"
          transform={`translate(${x} ${y}) rotate(${turn})`}
          fill="#fff"
          fillOpacity={0.95}
        />
      ))}
    </>
  );
}

function Noodles({ small }: { small: boolean }) {
  return (
    <g transform={small ? "translate(2 19.4) scale(.72)" : "translate(2 11)"}>
      <path d={wrapper(2, 30)} fill="#e2a92b" />
      {[11.5, 16.5, 21.5].map((y) => (
        <path key={y} d={wave(y)} {...LINE} strokeWidth={2.2} />
      ))}
    </g>
  );
}

function Vermicelli() {
  return (
    <g transform="translate(2 0)">
      <path d={wrapper(11, 41)} fill="#7fa58c" />
      <path d="M9 19H33M9 23.5H33M9 28H33M9 32.5H33" {...LINE} strokeWidth={1.7} />
    </g>
  );
}

function Box() {
  return (
    <>
      <path d="M4 16L20 9L36 16V37L20 44L4 37Z" fill="#b79b7f" />
      <path d="M4 16L20 23L36 16M20 23V44" {...LINE} strokeWidth={2} />
      <path d="M12 12.5L28 19.5" {...LINE} strokeOpacity={0.7} strokeWidth={2} />
    </>
  );
}

/**
 * Gambar kecil supaya barang dikenali tanpa membaca. Daftar barang bisa diubah admin, jadi gambarnya
 * dicocokkan dari kata di namanya; barang lain memakai gambar kardus.
 */
export function GoodsPicture({ name, className }: { name: string; className?: string }) {
  const words = name.toLowerCase().split(/\s+/);
  const has = (...options: string[]) => options.some((word) => words.includes(word));
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      {has("gula") ? (
        <Sugar />
      ) : has("beras") ? (
        <Rice />
      ) : has("bihun") ? (
        <Vermicelli />
      ) : has("mi", "mie") ? (
        <Noodles small={has("kecil")} />
      ) : (
        <Box />
      )}
    </svg>
  );
}
