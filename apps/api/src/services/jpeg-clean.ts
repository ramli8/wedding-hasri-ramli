/**
 * Membuang metadata dari JPEG tanpa menyentuh data gambarnya: segmen-segmen berkas disalin apa
 * adanya kecuali EXIF/XMP (APP1, termasuk lokasi GPS), IPTC (APP13), komentar, segmen vendor
 * kamera, dan gambar pratinjau yang ditempel sesudah akhir gambar. Profil warna (ICC di APP2),
 * JFIF (APP0), dan Adobe (APP14) dipertahankan karena memengaruhi warna. Orientasi foto ditulis
 * ulang sebagai EXIF minimal (satu tag) supaya foto potret tetap tampil tegak.
 *
 * Mengembalikan null bila berkas bukan JPEG yang bisa diurai; pemanggil lalu memakai jalur lama.
 */

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const APP0 = 0xe0;
const APP1 = 0xe1;
const APP2 = 0xe2;
const APP14 = 0xee;
const COM = 0xfe;

const isApp = (m: number) => m >= 0xe0 && m <= 0xef;
const ICC_ID = Buffer.from("ICC_PROFILE\0", "latin1");

/** Segmen yang disimpan: semua segmen bukan APPn/COM, plus APP0, APP2 berprofil ICC, APP14. */
function keep(marker: number, payload: Buffer): boolean {
  if (marker === COM) return false;
  if (!isApp(marker)) return true;
  if (marker === APP0 || marker === APP14) return true;
  if (marker === APP2) return payload.subarray(0, ICC_ID.length).equals(ICC_ID);
  return false;
}

/** Segmen APP1 EXIF berisi satu tag Orientation (0x0112), urutan byte big-endian. */
export function orientationSegment(orientation: number): Buffer {
  const tiff = Buffer.alloc(26);
  tiff.write("MM", 0, "latin1");
  tiff.writeUInt16BE(42, 2);
  tiff.writeUInt32BE(8, 4); // IFD0 tepat sesudah header
  tiff.writeUInt16BE(1, 8); // satu entri
  tiff.writeUInt16BE(0x0112, 10); // Orientation
  tiff.writeUInt16BE(3, 12); // SHORT
  tiff.writeUInt32BE(1, 14); // satu nilai
  tiff.writeUInt16BE(orientation, 18);
  // byte 20-21: pengisi nilai; 22-25: tidak ada IFD berikutnya (0)
  const payload = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const header = Buffer.alloc(4);
  header[0] = 0xff;
  header[1] = APP1;
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
}

export function stripJpegMetadata(input: Buffer, orientation = 1): Buffer | null {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== SOI) return null;
  const out: Buffer[] = [input.subarray(0, 2)];
  let insertedOrientation = orientation <= 1 || orientation > 8;
  const addOrientation = () => {
    if (!insertedOrientation) out.push(orientationSegment(orientation));
    insertedOrientation = true;
  };

  let pos = 2;
  while (pos < input.length) {
    if (input[pos] !== 0xff) return null;
    // Byte pengisi 0xFF boleh berulang sebelum penanda.
    while (input[pos] === 0xff && pos < input.length) pos += 1;
    const marker = input[pos];
    const start = pos - 1;
    pos += 1;
    if (marker === undefined) return null;
    if (marker === EOI) {
      addOrientation();
      out.push(Buffer.from([0xff, EOI]));
      // Apa pun sesudah EOI (pratinjau tertempel dari kamera) dibuang.
      return Buffer.concat(out);
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(input.subarray(start, pos));
      continue;
    }
    if (pos + 2 > input.length) return null;
    const length = input.readUInt16BE(pos);
    if (length < 2 || pos + length > input.length) return null;
    const end = pos + length;
    const payload = input.subarray(pos + 2, end);

    // Orientasi disisipkan sesudah APP0 (JFIF harus segmen pertama) atau sebelum segmen lain.
    if (marker !== APP0) addOrientation();
    if (keep(marker, payload)) out.push(input.subarray(start, end));
    pos = end;

    if (marker === SOS) {
      // Data gambar terkodekan: salin sampai penanda sungguhan berikutnya. Di dalamnya 0xFF selalu
      // diikuti 0x00 (byte ter-escape) atau RSTn, jadi penanda lain berarti akhir scan (JPEG
      // progresif punya beberapa scan).
      let scan = pos;
      while (scan + 1 < input.length) {
        if (input[scan] === 0xff) {
          const next = input[scan + 1] as number;
          if (next !== 0x00 && !(next >= 0xd0 && next <= 0xd7) && next !== 0xff) break;
        }
        scan += 1;
      }
      if (scan + 1 >= input.length) return null;
      out.push(input.subarray(pos, scan));
      pos = scan;
    }
  }
  return null;
}
