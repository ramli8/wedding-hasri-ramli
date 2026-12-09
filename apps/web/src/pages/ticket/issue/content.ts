import type { PhotoId } from "./photos.js";

/**
 * Isi contoh untuk halaman undangan (belum dari database). Bentuknya dibuat sedekat mungkin dengan
 * yang nanti disediakan server, supaya penyambungan data tinggal mengganti sumbernya.
 */
export type Pic = PhotoId;

export const ISSUE = {
  bride: {
    short: "Hasri",
    full: "Hasri Wiji Aqsari",
    parents: "Putri dari Bpk. Buasan & Ibu Nasu'ah",
    instagram: "hasriwiji",
    role: "Dosen Statistika",
    pic: 4 as Pic,
  },
  groom: {
    short: "Ramli",
    full: "Mohamad Rizal Ramli",
    parents: "Putra dari Bpk. Ngatmari & Ibu Khotimah",
    instagram: "rizzal_ramli",
    role: "Programmer",
    pic: 5 as Pic,
  },
  guest: { name: "Bpk. Andi Saputra", group: "Keluarga" },
  dateLabel: "Jumat, 21 Mei 2027",
  dateParts: ["21", "05", "2027"],
  target: "2027-05-21T08:00:00+07:00",
  city: "Jakarta",
  cover: { pic: 4 as Pic },
  /** Sinopsis: surat singkat dari mempelai. */
  letter: [
    "Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan kami. Ini kisah dua orang yang bertemu di bangku SMP pada 2013, sempat terpisah ratusan kilometer, lalu memutuskan untuk berjalan bersama.",
    "Kehadiran dan doa Anda adalah hadiah terbaik bagi kami. Semoga berkenan menyaksikan bab yang ini.",
  ],
  /** Kredit akhir: peran di kiri, nama di kanan. */
  credits: [
    { role: "Mempelai wanita", names: ["Hasri Wiji Aqsari"] },
    { role: "Mempelai pria", names: ["Mohamad Rizal Ramli"] },
    { role: "Orang tua mempelai wanita", names: ["Bpk. Buasan", "Ibu Nasu'ah"] },
    { role: "Orang tua mempelai pria", names: ["Bpk. Ngatmari", "Ibu Khotimah"] },
    {
      role: "Turut mengundang",
      names: ["Keluarga besar Bpk. Buasan", "Keluarga besar Bpk. Ngatmari"],
    },
    { role: "Lokasi", names: ["Masjid Al-Ikhlas", "Gedung Graha Bunga, Jakarta"] },
    { role: "Disutradarai oleh", names: ["Takdir"] },
  ],
  events: [
    {
      id: "akad",
      name: "Akad nikah",
      day: "Jumat, 21 Mei 2027",
      time: "08.00",
      range: "08.00 – 10.00 WIB",
      venue: "Masjid Al-Ikhlas",
      address: "Jl. Melati No. 5, Jakarta Selatan",
      startsAt: "2027-05-21T01:00:00Z",
      endsAt: "2027-05-21T03:00:00Z",
      maps: "https://maps.google.com/?q=Masjid+Al-Ikhlas+Jakarta",
    },
    {
      id: "resepsi",
      name: "Resepsi",
      day: "Jumat, 21 Mei 2027",
      time: "11.00",
      range: "11.00 – 14.00 WIB",
      venue: "Gedung Graha Bunga",
      address: "Jl. Mawar No. 12, Jakarta Selatan",
      startsAt: "2027-05-21T04:00:00Z",
      endsAt: "2027-05-21T07:00:00Z",
      maps: "https://maps.google.com/?q=Gedung+Graha+Bunga+Jakarta",
    },
  ],
  /** Tanggal mulai pacaran: Mei 2013 (tanggal persisnya belum dipastikan). */
  since: "2013-05-01T00:00:00+07:00",
  /**
   * Bab cerita, 2013 sampai 2027. `km` = jarak di antara kami pada tahun itu (angka contoh, kota
   * LDR belum diisi), dipakai untuk grafik di halaman undangan.
   */
  story: [
    {
      year: "2013",
      place: "SMP",
      title: "Mulai pacaran",
      short:
        "Mei 2013, masih di SMP yang sama. Dimulai dari pinjam catatan yang tidak pernah dikembalikan.",
      nerd: "t = 0. Observasi pertama. Ukuran sampel: dua remaja, satu buku catatan.",
      pic: 5 as Pic,
      body: [
        "Mei 2013, masih di SMP yang sama. Dimulai dari pinjam catatan yang tidak pernah dikembalikan.",
      ],
      quote: "Dimulai dari pinjam catatan.",
    },
    {
      year: "2014",
      place: "Dua SMA",
      title: "Beda sekolah",
      short: "SMA di sekolah yang berbeda. Jaraknya baru beberapa kilometer, tapi sudah terasa.",
      nerd: "Dua sampel independen. Uji-t dua arah: rindu berbeda signifikan, p < 0,05.",
      pic: 2 as Pic,
      body: ["SMA di sekolah yang berbeda. Jaraknya baru beberapa kilometer, tapi sudah terasa."],
      quote: "Beberapa kilometer, tapi sudah terasa.",
    },
    {
      year: "2016",
      place: "Jember – Surabaya",
      title: "Lulus, lalu LDR",
      short:
        "Kuliah di dua kota berbeda. Jarak diukur dalam kilometer, rindu dalam panggilan video.",
      nerd: "Galat ruang naik tajam. Varians rindu tidak lagi konstan (heteroskedastis).",
      pic: 3 as Pic,
      body: [
        "Kuliah di dua kota berbeda. Jarak diukur dalam kilometer, rindu dalam panggilan video.",
      ],
      quote: "Rindu diukur dalam panggilan video.",
    },
    {
      year: "2021",
      place: "Kampus dan kantor",
      title: "Mulai bekerja",
      short: "Hasri mengajar statistika, Ramli menulis kode. Jaraknya pelan-pelan menyusut.",
      nerd: 'Hasri: lm(rindu ~ jarak). Ramli: git commit -m "pulang lebih sering". Tren menurun.',
      pic: 2 as Pic,
      body: ["Hasri mengajar statistika, Ramli menulis kode. Jaraknya pelan-pelan menyusut."],
      quote: "Jaraknya pelan-pelan menyusut.",
    },
    {
      year: "2026",
      place: "Rumah keluarga",
      title: "Lamaran",
      short: "Dua keluarga di satu meja, ditemani teh hangat dan cerita lama yang diulang-ulang.",
      nerd: "Uji hipotesis dua keluarga: H\u2080 ditolak dengan suara bulat.",
      pic: 4 as Pic,
      body: ["Dua keluarga di satu meja, ditemani teh hangat dan cerita lama yang diulang-ulang."],
      quote: "Dua keluarga di satu meja.",
    },
    {
      year: "2027",
      place: "Jakarta",
      title: "Menikah",
      short: "21 Mei. Jarak di antara kami: nol kilometer, untuk seterusnya.",
      nerd: "lim jarak(t) = 0 saat t → 21.05.2027. Konvergen.",
      pic: 1 as Pic,
      body: ["21 Mei. Jarak di antara kami: nol kilometer, untuk seterusnya."],
      quote: "Nol kilometer, untuk seterusnya.",
    },
  ],
  /** Kisah lengkap di Instagram, ditautkan di bawah Cerita kami. */
  storyInstagram: { handle: "storytelllens", url: "https://www.instagram.com/storytelllens/" },
  /** Jarak per tahun (km) Jember–Surabaya ±200 km saat LDR; kapan LDR berakhir masih angka contoh. */
  distance: [
    [2013, 0],
    [2013.6, 6],
    [2014, 7],
    [2015, 6],
    [2016, 7],
    [2016.6, 196],
    [2017, 198],
    [2018, 194],
    [2019, 199],
    [2020, 196],
    [2021, 195],
    [2022, 197],
    [2023, 194],
    [2024, 196],
    [2025, 120],
    [2026, 15],
    [2027, 0],
  ] as [number, number][],
  gallery: [
    { cap: "Senja di lereng", pic: 2 as Pic },
    { cap: "Kabut pagi", pic: 3 as Pic },
    { cap: "Di dekat jendela", pic: 4 as Pic },
    { cap: "Kabar pagi", pic: 5 as Pic },
    { cap: "Lereng hitam", pic: 1 as Pic },
  ],

  gifts: [
    { provider: "BCA", number: "9121 212", holder: "Hasri Wiji Aqsari" },
    { provider: "Mandiri", number: "9812 1212 77", holder: "Mohamad Rizal Ramli" },
    { provider: "GoPay", number: "0822 4714 1420", holder: "Hasri Wiji" },
  ],
  /** Alamat pengiriman kado (contoh). */
  giftAddress: {
    name: "Hasri Wiji Aqsari",
    address: "Jl. Melati No. 5, Kebayoran Baru, Jakarta Selatan 12160",
  },
  /** Daftar kado contoh. `url` = tautan produk; foto produk menyusul dari admin (photoMediaId). */
  wishes: [
    {
      id: "kopi",
      name: "Mesin kopi manual",
      url: "https://www.tokopedia.com/search?st=product&q=mesin%20kopi%20manual",
      note: "Untuk pagi yang pelan.",
      quantity: 1,
      claimed: 0,
    },
    {
      id: "piring",
      name: "Set piring keramik",
      url: "https://www.tokopedia.com/search?st=product&q=set%20piring%20keramik",
      note: "Warna putih atau krem, 6 buah.",
      quantity: 2,
      claimed: 1,
    },
    {
      id: "sprei",
      name: "Sprei katun",
      url: "https://www.tokopedia.com/search?st=product&q=sprei%20katun",
      note: "Ukuran 180 x 200, warna netral.",
      quantity: 2,
      claimed: 0,
    },
    {
      id: "blender",
      name: "Blender",
      url: "https://www.tokopedia.com/search?st=product&q=blender",
      note: "Yang tidak terlalu berisik.",
      quantity: 1,
      claimed: 1,
    },
    {
      id: "buku",
      name: "Buku resep",
      url: "https://www.tokopedia.com/search?st=product&q=buku%20resep",
      note: "Boleh bekas, asal penuh coretan.",
      quantity: 3,
      claimed: 0,
    },
    {
      id: "lampu",
      name: "Lampu meja",
      url: "https://www.tokopedia.com/search?st=product&q=lampu%20meja",
      note: "Cahaya hangat untuk ruang baca.",
      quantity: 1,
      claimed: 0,
    },
  ],
  faqs: [
    {
      q: "Apakah ada tempat parkir?",
      a: "Ada. Area parkir tersedia di belakang gedung, dan petugas kami akan membantu mengarahkan. Bila datang berombongan, kami sarankan berbagi kendaraan.",
    },
    {
      q: "Apa pakaian yang sebaiknya dikenakan?",
      a: "Kami menyukai warna monokrom: hitam, putih, abu-abu, atau krem. Tidak wajib, tetapi akan membuat foto bersama terlihat seperti adegan film.",
    },
    {
      q: "Bolehkah membawa anak-anak?",
      a: "Tentu. Kami menyiapkan sudut kecil untuk mereka, lengkap dengan buku mewarnai.",
    },
    {
      q: "Di mana mengambil souvenir?",
      a: "Souvenir dibagikan di meja keluar setelah acara. Tunjukkan tiket QR Anda kepada petugas.",
    },
  ],
  letters: [
    {
      name: "Sinta",
      when: "2 jam lalu",
      text: "Selamat ya! Semoga samawa sampai tua. Ditunggu undangan makan-makannya.",
    },
    {
      name: "Budi",
      when: "kemarin",
      text: "Akhirnya! Dari tugas kelompok sampai pelaminan. Bahagia terus kalian berdua.",
    },
    {
      name: "Keluarga Wibowo",
      when: "3 hari lalu",
      text: "Barakallahu lakuma wa baraka alaikuma. Kami sekeluarga turut berbahagia.",
    },
  ],
} as const;
