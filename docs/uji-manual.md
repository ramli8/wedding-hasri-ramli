# Panduan uji manual, langkah demi langkah

Panduan ini ditulis untuk orang yang bukan programmer. Ikuti dari atas ke bawah, karena bagian belakang
memakai data yang dibuat di bagian depan. Setiap langkah berisi:

- **Klik / buka**: apa yang ditekan.
- **Isi**: apa yang diketik (pakai contoh di bawah supaya mudah dicocokkan).
- **Harusnya**: apa yang muncul bila benar. Bila yang muncul berbeda, itu **masalah**: catat nomor
  langkahnya, ambil tangkapan layar, dan lanjutkan ke langkah berikutnya.

Centang kotak `[ ]` menjadi `[x]` setiap kali satu langkah lolos.

> Diperbarui 22 Des 2026, sesuai tampilan admin dan undangan saat ini. Langkah yang bertanda
> **(alat)** butuh barang sungguhan (HP, kamera, printer, TV, atau dua orang), jadi tidak bisa
> diwakili tes otomatis. Bila waktu Anda terbatas, dahulukan langkah-langkah itu.

---

## Data contoh yang dipakai

Ketik persis seperti ini supaya hasilnya mudah dicek.

| Untuk | Isi |
|---|---|
| Email admin | `admin@contoh.com` |
| Kata sandi admin | `RahasiaNikah2027` (minimal 10 huruf) |
| Mempelai wanita / pria | `Hasri Wiji Aqsari` / `Mohamad Rizal Ramli` |
| Alamat situs | `https://hasriramli.com` |
| Acara 1 | Nama `Akad Nikah`, tanggal `21 Mei 2027`, tempat `Masjid Al-Ikhlas` |
| Acara 2 | Nama `Resepsi`, tanggal `21 Mei 2027`, tempat `Gedung Graha Bunga` |
| Acara & jam datang (di Kelompok) | Keluarga: Akad + Resepsi, Resepsi `11.00` sampai selesai; Teman Kantor: hanya Resepsi `12.00–13.00`; Teman Kuliah: hanya Resepsi, jam bebas |
| Kelompok | `Keluarga` (VIP), `Teman Kantor`, `Teman Kuliah` |
| Tamu A | `Bpk. Budi Santoso`, HP `0812 3456 7801`, kelompok Keluarga |
| Tamu B | `Sari Lestari`, Instagram `sarilestari`, kelompok Teman Kuliah |
| Tamu C (rombongan) | `Keluarga Bpk. Joko`, HP `0812 3456 7803`, kelompok Teman Kantor, Rombongan |
| Tamu D | `Dewi Anggraini`, HP `0812 3456 7804`, kelompok Teman Kantor |
| Nama HP penjaga | `HP Gerbang A`, `HP Gerbang B` |
| Nama laptop booth | `Laptop Booth` |
| Nama HP meja buwuh | `HP Meja Buwuh` |

---

## Bagian 0. Menyalakan aplikasi di laptop

Bagian ini memakai **terminal** (jendela hitam untuk mengetik perintah). Buka terminal di folder
proyek `wedding-hasri-ramli`, lalu ketik perintah satu per satu dan tekan Enter.

> **Sudah punya data asli?** Panduan ini mengubah tanggal acara, menghapus tamu, dan mengganti kata
> sandi. Pakai database uji yang terpisah supaya data asli tidak tersentuh. Setelah langkah 0.1, buat
> databasenya sekali saja:
>
> `docker exec wedding-dev-postgres-1 createdb -U wedding wedding_uji`
>
> Lalu **di terminal kedua dan keempat**, sebelum perintah lain, ketik dua baris ini:
>
> ```
> export DATABASE_URL=postgres://wedding:wedding@localhost:5433/wedding_uji
> export MEDIA_DIR=/tmp/wedding-uji-foto
> ```
>
> Selama kedua terminal itu dipakai, semua yang Anda ubah masuk ke database uji. Untuk kembali ke
> data asli, tutup kedua terminal itu dan jalankan `pnpm dev:api` di terminal baru.

- [ ] **0.1** Ketik `pnpm dev:db` lalu Enter.
  **Harusnya**: muncul tulisan seperti `Container ... Started` atau `Running`. Ini menyalakan
  database.
- [ ] **0.2** Buka terminal kedua (tab baru), ketik `pnpm dev:api`.
  **Harusnya**: ada tulisan `api berjalan` dan `port: 3000`. **Biarkan terminal ini terbuka.**
- [ ] **0.3** Buka terminal ketiga, ketik `pnpm dev:web`.
  **Harusnya**: ada tulisan `Local: http://localhost:5173/`. **Biarkan terbuka.**
- [ ] **0.4** Di terminal keempat, buat akun admin:
  `pnpm --filter @wedding/api admin:create --email admin@contoh.com --name "Ramli"`
  Saat diminta kata sandi, ketik `RahasiaNikah2027` (huruf tidak tampil di layar, itu normal), Enter,
  lalu ulangi sekali lagi.
  **Harusnya**: muncul "Admin admin@contoh.com dibuat". Bila muncul "Email sudah terdaftar", akunnya
  sudah ada: lewati langkah ini.
- [ ] **0.5** Supaya HP bisa membuka aplikasi (kamera HP butuh alamat `https`), ketik di terminal
  keempat: `cloudflared tunnel --url http://localhost:5173`.
  **Harusnya**: muncul alamat seperti `https://kata-kata-acak.trycloudflare.com`. Catat alamat itu;
  di panduan ini disebut **ALAMAT-HP**. Alamat ini berubah setiap kali perintah dijalankan ulang.
- [ ] **0.6** Bila ingin login admin dari HP juga: buka file `.env` di folder proyek, cari baris
  `ALLOWED_ORIGINS=`, tambahkan koma lalu ALAMAT-HP di belakangnya, simpan, lalu di terminal kedua
  tekan `Ctrl+C` dan jalankan lagi `pnpm dev:api`.

Siapkan juga: 2 HP untuk penjaga pintu, 1 HP untuk meja buwuh, laptop + kamera Fujifilm X-A7 +
printer Epson L3110 untuk photobooth, beberapa foto JPG, dan satu lagu MP3.

---

## Bagian 1. Masuk ke admin

- [ ] **1.1** Di laptop, buka Chrome, ketik alamat `localhost:5173/admin`.
  **Harusnya**: otomatis pindah ke halaman masuk (`/admin/masuk`).
- [ ] **1.2** Isi email `admin@contoh.com` dan kata sandi `salahsalah123`, klik **Masuk**.
  **Harusnya**: muncul "Email atau kata sandi salah".
- [ ] **1.3** Ulangi sandi salah sampai total 5 kali.
  **Harusnya**: muncul "Terlalu banyak percobaan. Coba lagi nanti." (kunci 15 menit). Untuk lanjut
  segera, matikan dan nyalakan lagi terminal kedua (`Ctrl+C`, lalu `pnpm dev:api`).
- [ ] **1.4** Masuk dengan sandi benar `RahasiaNikah2027`.
  **Harusnya**: masuk ke **Beranda**: hitung mundur, **Kerjakan berikutnya**, lalu **Sejauh ini**. Menu
  di kiri: Beranda, Tamu, Vendor, Tugas, lalu isi Tamu dan undangan, Persiapan, dan Hari-H;
  Panduan, Pengaturan, dan Keluar di bawah. Semua menu terlihat tanpa menggulir.
- [ ] **1.5** Klik **Panduan** di bagian bawah menu kiri.
  **Harusnya**: halaman panduan memakai aplikasi terbuka.

## Bagian 2. Pengaturan

- [ ] **2.1** Menu **Pengaturan → Situs**. Isi **Mempelai wanita** `Hasri Wiji Aqsari`, **Mempelai
  pria** `Mohamad Rizal Ramli`, **Alamat situs** `javascript:alert(1)`, klik **Simpan**.
  **Harusnya**: ditolak, ada pesan "Isi alamat lengkap, mis. https://hasriramli.com".
- [ ] **2.2** Ganti **Alamat situs** menjadi `https://hasriramli.com`, klik **Simpan**.
  **Harusnya**: muncul notifikasi "Pengaturan situs disimpan" di atas layar.
- [ ] **2.3** Menu **Pengaturan → Akun**, bagian **Tema**: pilih **Gelap**, lalu muat ulang halaman
  (F5).
  **Harusnya**: tetap gelap. Kembalikan ke **Terang** atau **Sistem**.
- [ ] **2.4** Perkecil jendela Chrome selebar HP (atau buka admin dari HP lewat ALAMAT-HP).
  **Harusnya**: menu kiri berganti bilah bawah (Beranda, Tamu, Vendor, Tugas, Menu); tiap baris
  tabel menjadi dua baris; jendela isian muncul dari bawah layar.

## Bagian 3. Acara

- [ ] **3.1** Menu **Acara**.
  **Harusnya**: saat masih kosong hanya ada **satu** tombol, **Tambah acara pertama**.
- [ ] **3.2** Klik **Tambah acara pertama**. Isi **Nama acara** `Akad Nikah`, **Tanggal**
  `21 Mei 2027` (tanpa jam; jam datang diatur di Kelompok), **Nama tempat** `Masjid Al-Ikhlas`,
  **Alamat** `Jl. Mawar No. 1, Surabaya`. Untuk **Link Google Maps**: buka Google Maps di HP/laptop,
  cari tempatnya, tekan **Bagikan → Salin link**, lalu tempel di kolom ini.
  **Harusnya**: **RSVP** dan **Check-in QR** sudah menyala. Matikan keduanya (akad tidak memakainya),
  lalu **Simpan**.
- [ ] **3.3** Di baris Akad Nikah, klik menu titik tiga → **Buka peta**.
  **Harusnya**: Google Maps terbuka di lokasi yang Anda salin.
- [ ] **3.4** Klik **Tambah acara** (sekarang muncul di kanan atas). Isi `Resepsi`, tanggal
  `21 Mei 2027`, **Nama tempat** `Gedung Graha Bunga`, **Alamat**, dan **Link Google Maps**.
  **Harusnya**: RSVP dan Check-in QR menyala. Simpan.
- [ ] **3.5** Tambah acara ketiga `Ngunduh Mantu`. Isi dulu **Link Google Maps**
  `javascript:alert(1)`, klik **Simpan**.
  **Harusnya**: ditolak "Link peta harus diawali http:// atau https://". RSVP menyala, tetapi
  **Check-in QR mati** (sudah dipakai Resepsi; scanner hanya melayani satu acara). Kosongkan link
  petanya, lalu **Simpan**.
- [ ] **3.6** Di baris Resepsi klik menu titik tiga → **Isi pesan WhatsApp** (atau **Pengaturan → Pesan
  WhatsApp**).
  **Harusnya**: halaman Pesan WhatsApp dengan tab **Simpan tanggal**, **Undangan**, **Pengingat
  RSVP**, **Jelang acara**, dan **Terima kasih**, serta kotak pilih acara. Isi pesan undangan
  sudah lengkap (salam, nama tamu tebal, acara, 🗓 tanggal, 🕙 jam datang sesuai kelompok tamu, 📍
  tempat, link, penutup, nama mempelai). Di sampingnya (di HP: di bawahnya) pratinjau tab **WhatsApp** (kartu link + teks
  tebal) dan **Instagram** (tanda `*` tampil apa adanya).
- [ ] **3.7** Ubah satu kalimat, **Simpan**, pindah ke Akad Nikah lalu kembali ke Resepsi.
  **Harusnya**: perubahan tersimpan; Akad Nikah tetap memakai pesan bawaan. **Kembalikan ke contoh
  bawaan** mengembalikan isi semula.
- [ ] **3.8** Kembali ke menu **Acara**, hapus `Ngunduh Mantu` (menu titik tiga → **Hapus**).
  **Harusnya**: hilang juga dari pilihan acara di Pengaturan → Pesan WhatsApp. **Jangan** hapus Akad
  Nikah dan Resepsi: keduanya dipakai di bagian berikutnya.

## Bagian 4. Kelompok

- [ ] **4.1** Menu **Kelompok**.
  **Harusnya**: saat kosong hanya ada **satu** tombol, **Tambah kelompok pertama**.
- [ ] **4.2** Tambah `Keluarga`, **Pihak** `Bersama`, nyalakan **VIP**. Di **Acara & jam datang**
  semua acara awalnya **Tidak diundang**. Klik **Simpan** tanpa mencentang.
  **Harusnya**: ditolak "Centang minimal satu acara". Centang **Akad Nikah** dan **Resepsi**.
  Pada Resepsi pilih **Jam tertentu**.
  **Harusnya**: jam langsung terisi `09.00`–`11.00` (bukan jam sekarang). Ubah **Mulai** ke `11.00`,
  centang **Sampai selesai**. Akad Nikah biarkan **Jam bebas**. Klik **Simpan**.
- [ ] **4.3** Tambah `Teman Kantor`: centang hanya **Resepsi**, pilih **Jam tertentu**
  `12.00`–`13.00`. Lalu `Teman Kuliah`: centang hanya **Resepsi**, biarkan **Jam bebas**.
  **Harusnya**: tiap kelompok satu baris dengan pihak, acara, dan jumlah tamunya. Baris Keluarga: Akad
  Nikah tanpa jam dan Resepsi "11.00 – sampai selesai"; Teman Kantor hanya Resepsi "12.00–13.00";
  Teman Kuliah hanya Resepsi, tanpa jam.
- [ ] **4.4** Coba **Jam tertentu** tanpa mengisi jam, atau jam selesai sebelum jam mulai.
  **Harusnya**: ditolak dengan pesan jelas.
- [ ] **4.5** Ubah tanggal Resepsi di menu Acara menjadi 22 Mei, lalu buka lagi Keluarga.
  **Harusnya**: jam datangnya tetap 11.00 (ikut pindah ke tanggal baru). Kembalikan tanggal Resepsi
  ke 21 Mei 2027.
- [ ] **4.6** (Setelah Bagian 5) Hapus kelompok yang masih dipakai tamu.
  **Harusnya**: diminta memilih kelompok tujuan untuk tamunya; tidak ada pilihan "Tanpa kelompok".
  Batalkan.
- [ ] **4.7** (Setelah Bagian 5) Buka `Teman Kuliah`, centang **Akad Nikah**.
  **Harusnya**: muncul keterangan bahwa tamu kelompok ini ikut diundang ke Akad Nikah. Simpan, lalu
  cek Sari di menu Tamu: kini diundang Akad + Resepsi. Kembalikan (lepas centang Akad, Simpan).

## Bagian 5. Tamu

- [ ] **5.1** Menu **Tamu**. **Harusnya**: saat kosong hanya ada **satu** tombol, **Tambah tamu
  pertama** (plus tautan kecil impor). Klik tombol itu, isi hanya **Nama undangan**
  `Bpk. Budi Santoso`, klik **Simpan**.
  **Harusnya**: ditolak "Kelompok wajib dipilih." (nomor HP dan Instagram boleh menyusul).
- [ ] **5.2** Lengkapi tamu A: **Nomor HP / WhatsApp** `0812 3456 7801`, **Kelompok**
  `Keluarga`. **Harusnya**: di bawahnya tertulis "Diundang ke Akad Nikah, Resepsi (mengikuti
  kelompok)". Klik **Simpan**. **Harusnya**: tersimpan dan jendela tertutup. Klik **Tambah tamu** lagi.
- [ ] **5.3** Tamu B: **Nama undangan** `Sari Lestari`, **Instagram** `sarilestari` (tanpa @),
  kelompok `Teman Kuliah`. **Harusnya**: tertulis diundang ke Resepsi saja. **Simpan**.
- [ ] **5.4** Tamu C: `Keluarga Bpk. Joko`, HP `0812 3456 7803`, kelompok `Teman Kantor`, nyalakan
  **Rombongan**, **Catatan untuk penjaga** `Bawa kursi roda`. **Simpan**.
- [ ] **5.5** Tamu D: `Dewi Anggraini`, HP `0812 3456 7801` (sengaja sama dengan Budi).
  **Harusnya**: muncul peringatan nomor ini sudah dipakai tamu lain. Ganti jadi `0812 3456 7804`,
  kelompok `Teman Kantor`, klik **Simpan**.
- [ ] **5.6** **Harusnya**: daftar berisi 4 tamu, masing-masing punya **kode 6 huruf/angka**. Catat
  kode keempatnya (disebut KODE-A, KODE-B, KODE-C, KODE-D).
- [ ] **5.7** Ketik `sari` di kotak cari. **Harusnya**: hanya Sari yang tampil. Coba juga tombol
  **Saring**: **Kelompok**, **Pihak**, dan **Diundang ke**; **Atur ulang** mengembalikan semuanya. Tab di
  atas daftar (**Belum dikirim**, **Belum jawab**, dan seterusnya) jumlahnya cocok dengan isinya.
- [ ] **5.8** Pada tamu A klik tombol **QR** (di HP: **⋯** → **QR tiket**). Klik **Unduh PNG**. Ulangi
  untuk tamu B dan C.
  **Harusnya**: tiga gambar QR tersimpan di laptop. Gambar ini dipindai HP penjaga di Bagian 9
  (buka di layar laptop, atau cetak).
- [ ] **5.9** Klik **Kirim** pada tamu A, lalu **Buka WhatsApp**.
  **Harusnya**: WhatsApp Web/aplikasi terbuka dengan pesan berisi link `.../u/KODE-A`. Kembali ke
  admin: sakelar **Sudah terkirim** menyala sendiri, dan di daftar tamu A tertulis terkirim. Coba
  juga **Salin pesan**. Pada tamu B (Instagram) tombolnya **Salin & buka DM Instagram**.
- [ ] **5.10** Klik **Kirim beruntun** di kanan atas, pilih pesan **Undangan** dan acara **Resepsi**.
  **Harusnya**: daftar tamu yang belum dikirimi. **Buka WhatsApp** pada satu tamu menandainya
  terkirim dan memindahkannya ke **Baru dibuka di sesi ini**. Buka bagian itu: **Batalkan tanda**
  mengembalikannya ke daftar. Angka **WhatsApp hari ini** naik satu tiap pesan dibuka dan turun
  lagi saat tandanya dibatalkan.
- [ ] **5.10a** Masih di Kirim beruntun, ganti pesan ke **Simpan tanggal**, lalu **Tamu dari** ke
  salah satu mempelai.
  **Harusnya**: hanya tamu pihak itu yang belum dikabari dan belum menerima undangan. **Isi pesan**
  berisi tanggal tanpa tautan. Tutup lalu buka lagi: pilihan **Tamu dari** diingat.
- [ ] **5.11** Centang tamu B dan D, klik **Pindah kelompok**, **Kelompok tujuan** `Keluarga`, lalu
  pindahkan.
  **Harusnya**: keduanya kini diundang Akad + Resepsi. Kembalikan: B ke `Teman Kuliah`, D ke
  `Teman Kantor`.
- [ ] **5.12** Hapus tamu D, lalu ketuk **Urungkan** di notifikasi. **Harusnya**: tamu D kembali.
  Hapus lagi tanpa mengetuknya. **Harusnya**: hilang dari daftar. Buka **⋯** di kanan atas →
  **Tamu yang dihapus**, klik **Pulihkan**: tamu D kembali.
- [ ] **5.13** Klik **⋯** di kanan atas → **Cetak kartu QR**.
  **Harusnya**: halaman **Daftar tamu cetak** untuk meja penerima tamu (cadangan bila semua HP
  bermasalah). Tekan **Cetak** untuk melihat pratinjaunya.

### Impor dan ekspor Excel

- [ ] **5.14** **Tamu** → **⋯** di kanan atas → **Impor dari spreadsheet** → **Unduh template
  Excel**. Buka `template-tamu.xlsx` di Excel atau Google Sheets.
  **Harusnya**: judul kolom tebal dan tetap terlihat saat digulir; kolom **kelompok** berupa
  dropdown berisi kelompok yang ada (Keluarga, Teman Kantor, Teman Kuliah), kolom **rombongan** dan
  **balas_kondangan** dropdown ya/tidak. Baris 2–6 berisi 5 contoh dengan kelompok Anda. Coba ketik
  `Teman Arisan` di kolom kelompok: **Harusnya** ditolak.
- [ ] **5.15** Biarkan 5 baris contoh, lalu di bawahnya isi 4 baris (kelompok dan rombongan dipilih
  dari dropdown):

  | nama_undangan | hp | instagram | kelompok | rombongan | catatan_penjaga |
  |---|---|---|---|---|---|
  | Andi Wijaya | 081234567811 | | Teman Kantor | tidak | |
  | Rina Kusuma | | rinakusuma | Teman Kuliah | tidak | |
  | Budi Santoso | 081234567801 | | Keluarga | tidak | |
  | Tanpa Kontak | | | | tidak | |

  **Harusnya**: nomor `081234567811` tetap diawali 0 (tidak berubah jadi angka). Simpan (tetap
  .xlsx). Tidak ada kolom acara: acara yang diundang mengikuti kelompok.
- [ ] **5.16** Di halaman impor klik **Pilih berkas Excel** → pilih berkas itu.
  **Harusnya**: 5 baris contoh tidak muncul (dilewati); di atas pratinjau tertulis **2 siap**, **1
  duplikat** (Budi, nomornya sama dengan tamu A), dan **1 error** ("Tanpa Kontak", karena
  kelompoknya kosong). Klik **Impor 2 tamu**.
  **Harusnya**: 2 tamu masuk. Andi diundang hanya Resepsi (acara Teman Kantor).
- [ ] **5.17** **⋯** → **Ekspor Excel**, buka berkasnya.
  **Harusnya**: semua tamu ada, beserta kode, acara, dan link; HP tertulis diawali 62 dan tidak berubah jadi angka; kolom
  kelompok juga berupa dropdown, jadi berkas ini bisa diperbaiki lalu diimpor lagi.

## Bagian 6. Isi undangan

Menu **Isi undangan** punya beberapa halaman. Untuk foto, siapkan 3–5 foto dari HP/kamera (JPG).

- [ ] **6.1** **Mempelai**: untuk pria dan wanita isi **Nama lengkap**, **Nama panggilan**
  (`Ramli`, `Hasri`), **Orang tua** (`Putra dari Bpk. ... & Ibu ...`),
  **Instagram**, dan **Foto**. Simpan.
  **Harusnya**: foto tampil tajam, tidak buram.
- [ ] **6.2** Coba unggah file yang bukan gambar (mis. PDF yang namanya diganti `.jpg`) sebagai foto.
  **Harusnya**: ditolak dengan pesan yang jelas.
- [ ] **6.3** **Cerita**: tambah 2 cerita (**Waktu** `2019`, **Judul** `Pertama bertemu`, **Tempat**,
  **Cerita** 2–3 kalimat, **Foto**). Ubah urutannya dengan tombol naik/turun.
- [ ] **6.4** **Galeri**: unggah minimal 3 foto sekaligus, isi **Keterangan** salah satunya, ubah
  urutannya.
- [ ] **6.5** **Amplop**: tambah rekening (**Jenis** `BCA`, nomor `1234567890`, **Atas nama**
  `Hasri Wiji Aqsari`), opsional **Gambar QR**.
- [ ] **6.6** **FAQ**: **Pertanyaan** `Apakah ada dress code?`, **Jawaban** `Batik atau pakaian
  rapi.` Tambah satu lagi, ubah urutan, hapus satu.
- [ ] **6.7** **Wishlist**: **Nama hadiah** `Rice cooker`, **Jumlah dibutuhkan** `2`, **Tautan toko**
  `javascript:alert(1)`.
  **Harusnya**: tautan ditolak. Ganti dengan tautan `https://` sungguhan, simpan.
- [ ] **6.8** **Isi undangan**, **Sampul**: seret foto ke **Foto sampul** dan **Foto pembuka**. Di
  **Tanda kasih** isi **Alamat pengiriman kado**. Klik **Simpan** sekali.
  **Harusnya**: keduanya tersimpan, dan pratinjau HP ikut berubah sebelum disimpan.
- [ ] **6.9** **Isi undangan**, **Musik**: klik **Pilih musik**, pilih file MP3 atau M4A
  (maksimal 20 MB).
  **Harusnya**: langsung tersimpan, nama lagunya tampil, dan bisa diputar di situ. Coba **Ganti
  musik** dengan file yang bukan lagu: ditolak "Berkas bukan musik MP3 atau M4A", dan lagu lama tetap
  ada.
- [ ] **6.10** **Isi undangan**: matikan **Tampil di undangan** pada satu bagian, naikkan satu bagian
  lain lewat **Atur urutan**, lalu buka `localhost:5173/` di tab baru.
  **Harusnya**: urutannya berubah sesuai, dan bagian yang disembunyikan tidak tampil. Kembalikan
  semuanya ke **Tampil**.
- [ ] **6.11** **Cerita kami**: ganti **Judul** menjadi `Kisah kita`, klik **Simpan**, lalu
  muat ulang undangan.
  **Harusnya**: judul berganti. Kosongkan isiannya dan simpan: kembali ke judul bawaan.

## Bagian 7. Undangan yang dilihat tamu

Perubahan dari admin tampil di undangan paling lama 30 detik kemudian, setelah halaman dimuat ulang.

Buka lewat ALAMAT-HP supaya terasa seperti tamu sungguhan. Sebaiknya coba di **iPhone (Safari)** dan
**Android (Chrome)**.

- [ ] **7.1** Buka `ALAMAT-HP/u/KODE-A`.
  **Harusnya**: tampil sampul dengan nama mempelai, tanggal, dan "Kepada Yth. Bpk. Budi Santoso".
  Halaman belum bisa digulir.
- [ ] **7.2** **(alat)** Ketuk **Buka undangan** atau geser sampul ke atas (di laptop: klik atau gulir).
  **Harusnya**: sampul terangkat (mengikuti jari bila digeser), musik mulai terdengar, dan ada tombol bulat
  putih bergambar batang nada yang bergerak di kanan bawah. Di laptop, bila sampul dibuka dengan
  roda tetikus, musik baru mulai pada klik pertama setelahnya (aturan peramban).
- [ ] **7.3** **(alat)** Ketuk tombol musik.
  **Harusnya**: musik berhenti. Muat ulang halaman dan buka sampul lagi: tetap diam, karena pilihan
  Anda diingat. Ketuk lagi: musik berbunyi. Pindah ke aplikasi lain: musik berhenti; kembali: lanjut.
- [ ] **7.4** Gulir sampai bawah.
  **Harusnya**: tampil berurutan pembuka, mempelai, cerita, galeri, waktu dan tempat, konfirmasi
  kehadiran beserta tiket, tanda kasih, informasi, ucapan, dan penutup. Latar bagiannya bergantian
  putih dan cokelat; ulangi di `ALAMAT-HP/` (tanpa kode) dan latarnya tetap bergantian. Belum ada
  bagian "Foto dari Anda" karena belum hari acara.
- [ ] **7.5** Ketuk satu foto galeri.
  **Harusnya**: foto terbuka layar penuh, berpindah foto dengan digeser (di laptop juga
  dengan tombol panah), deretan foto kecil di bawahnya ikut berpindah, dan foto ditutup
  dengan tombol silang.
- [ ] **7.6** **(alat)** Di Waktu dan tempat, ketuk **Simpan tanggal**.
  **Harusnya**: Android membuka Google Calendar, iPhone menawarkan menyimpan ke Kalender, dengan
  nama acara, tempat, dan jam datang kelompok tamu itu. Bila ada acara yang jamnya bebas, tersimpan
  sebagai acara sehari penuh. Jam di rincian acara juga mengikuti kelompok (mis. "11.00 WIB –
  sampai selesai" atau "Bebas, datang kapan saja"), tidak pernah "00.00". Ketuk **Lihat peta**:
  Google Maps terbuka.
- [ ] **7.7** Ketuk **Hadir**.
  **Harusnya**: tertulis "Tersimpan" tanpa tombol kirim. Muat ulang halaman: pilihannya tetap.
  Buka `/u/KODE-C`, ketuk **Hadir**: muncul **Jumlah orang**; ubah ke 4, tunggu sebentar: "Tersimpan"
  dan "Hadir, 4 orang".
- [ ] **7.8** Klik **Unduh tiket**.
  **Harusnya**: gambar tiket tersimpan, berisi nama mempelai, nama tamu, QR, dan kodenya.
- [ ] **7.9** Di Tanda kasih buka **Amplop digital**, lalu salin nomor rekening. Buka **Daftar kado**,
  pada Rice cooker ketuk **Saya beri**, lalu **Ya, saya beri**.
  **Harusnya**: nomor tersalin; hadiah bertanda dipilih. Di admin (**Wishlist**), nama Budi muncul.
  Di undangan ketuk **Batalkan**: tanda di admin hilang.
- [ ] **7.10** Di Ucapan tulis `Selamat ya!`, **Kirim**. Lalu buka undangan `/u/KODE-B`, pada ucapan
  itu ketuk **Balas**, tulis balasan.
  **Harusnya**: keduanya tampil, balasannya menjorok di bawah ucapan Budi.
- [ ] **7.11** **(alat)** Ketuk **Rekam pesan suara** (izinkan mikrofon), bicara 5 detik,
  **Berhenti**, dengarkan, lalu **Kirim**. Ulangi di iPhone.
  **Harusnya**: musik latar diam selama merekam dan mendengarkan. Setelah terkirim, di admin
  **Ucapan → Pesan suara** rekamannya bisa diputar.
- [ ] **7.12** Buka `ALAMAT-HP/` (tanpa kode), isi nama Anda di sampul, lalu buka.
  **Harusnya**: undangan umum tanpa konfirmasi kehadiran, tiket, tanda kasih, dan pesan suara, tetapi
  tetap bisa menulis ucapan dengan nama sendiri.
- [ ] **7.13** Buka `ALAMAT-HP/u/ZZZZZZ` (kode salah).
  **Harusnya**: dialihkan ke `ALAMAT-HP/`, undangan umum yang meminta nama di sampulnya.
- [ ] **7.14** Di admin menu **Ucapan → Tulisan** klik **Balas di undangan**.
  **Harusnya**: undangan terbuka tanpa sampul dengan tulisan "Mode mempelai · Kembali ke admin".
  **Balas** pada ucapan Budi tampil sebagai balasan mempelai; **Sembunyikan** menghilangkan ucapan
  dari undangan, dan di admin bertanda "Disembunyikan".
- [ ] **7.15** Di menu **Tamu**, lihat baris Budi.
  **Harusnya**: "Belum dibuka" sudah berubah menjadi "Dibuka" beserta jamnya. Membuka tautan tamu lain
  di laptop yang sedang masuk admin tidak dihitung.

## Bagian 8. RSVP

- [ ] **8.1** Menu **Tamu**, lihat tab **Hadir**, **Ragu**, dan **Tidak hadir**.
  **Harusnya**: jawaban Budi (Hadir) dan Keluarga Bpk. Joko (Hadir, 4 orang) dari Bagian 7 sudah
  tampil; tamu lain "Belum jawab".
- [ ] **8.2** Pada Sari ketuk **Belum jawab** di kolom kehadiran → **Tidak hadir**. Pada Dewi →
  **Ragu**.
  **Harusnya**: jumlah di tab menjadi Hadir 2, Tidak hadir 1, Ragu 1.
- [ ] **8.3** Menu **Pengaturan → Pesan WhatsApp**, tab **Pengingat RSVP**.
  **Harusnya**: hanya acara yang RSVP-nya menyala (Resepsi) tampil, dengan isi bawaan dan pratinjau.
  Ubah satu kalimat, **Simpan**, muat ulang halaman: isinya tetap.
- [ ] **8.4** Kembali ke menu **Tamu**, tab **Belum jawab**, klik **Kirim pengingat**.
  **Harusnya**: dialog berisi tamu yang belum menjawab dan punya nomor HP. **Isi pesan** menampilkan
  kalimat yang tadi diubah; **Ubah isi pesan di Pengaturan** membuka tab Pengingat RSVP. Klik **Buka
  WhatsApp** pada satu tamu: tamu ditandai "Diingatkan", dan pilihan **Sembunyikan yang sudah
  diingatkan** menyembunyikannya.
- [ ] **8.4a** Di menu **Tamu** buka **⋯** → **Perkiraan porsi**, isi **Panitia dan
  keluarga** `100`, **Simpan**.
  **Harusnya**: jumlah porsi naik 100. Tamu biasa yang hadir dihitung 2 orang, rombongan sesuai
  jawabannya.

### Undangan pada dan setelah hari acara

Langkah ini mengubah tanggal acara sebentar. Kembalikan setelah selesai.

- [ ] **8.5** Menu **Acara**: ubah **Tanggal** Akad Nikah menjadi **hari ini** dan Resepsi
  menjadi **besok**. Buka undangan Budi, lalu **Beranda** di admin.
  **Harusnya**: muncul bagian **Foto dari Anda**. Konfirmasi kehadiran masih bisa diubah, dan tiket
  masih ada. Di Beranda tertulis "Hari terakhir RSVP" selama masih
  ada tamu yang belum menjawab.
- [ ] **8.6** **(alat)** Di bagian itu ketuk **Pilih foto**, pilih 3 foto dari galeri HP. Ulangi di
  iPhone.
  **Harusnya**: "Mengirim 1 dari 3", lalu "3 foto terkirim". Fotonya tampil kecil di situ, dan tetap
  ada setelah halaman dimuat ulang. Tamu lain tidak melihatnya.
- [ ] **8.7** Admin → **Ucapan → Foto**.
  **Harusnya**: ketiga foto tampil dengan nama Budi. Klik satu: terbuka besar dalam kualitas asli,
  bisa **Unduh** dan **Hapus**. **Unduh ZIP** berisi semua foto, dengan nama tamu di nama berkasnya.
- [ ] **8.8** Ubah **Tanggal** Resepsi menjadi **hari ini** (Akad Nikah tetap hari ini). Buka menu
  **Tamu** dan undangan Budi.
  **Harusnya**: di Tamu tombol **Kirim pengingat** hilang, tetapi jawaban tetap bisa diubah. Di undangan, pilihan hadir hilang, yang tampil jawaban terakhir dan
  "Konfirmasi kehadiran sudah ditutup"; tiket QR tetap ada.
- [ ] **8.9** Ubah tanggal Akad Nikah dan Resepsi menjadi **kemarin**. Buka undangan Budi.
  **Harusnya**: konfirmasi kehadiran dan tiket berganti menjadi ucapan **Terima kasih atas doanya**
  dengan tombol **Tulis ucapan**. Tombol **Simpan tanggal** hilang, dan kalimat penutup
  ikut berganti. **Foto dari Anda** masih bisa dipakai. Semua teksnya bisa diganti di **Isi undangan
  → Teks**, kartu **Setelah acara** dan **Foto dari tamu**.
- [ ] **8.10** Kembalikan tanggal kedua acara ke **21 Mei 2027**.
  **Harusnya**: undangan kembali seperti semula.

## Bagian 9. HP penjaga pintu (scanner)

Pakai **HP A** dan **HP B**. Semua dibuka lewat ALAMAT-HP.

### Memasangkan HP

- [ ] **9.1** Di laptop: menu **Perangkat** → **Tambah perangkat**, **Jenis perangkat** biarkan
  **Scanner pintu**, **Nama perangkat**
  `HP Gerbang A`, tekan **Buat kode pairing**.
  **Harusnya**: muncul dialog **Pasangkan HP Gerbang A** berisi QR, **kode pairing** besar (mis.
  `K7M2-9QXA`), tombol **Salin kode** / **Salin tautan**, dan pesan bahwa kode berlaku tanpa batas
  waktu sampai dipakai sekali. Setelah
  **Selesai**, status HP Gerbang A di daftar **Belum dipasang**.
  > QR di dialog berisi alamat yang sedang dibuka di laptop. Bila laptop membuka admin lewat
  > `localhost:5173`, QR itu tidak bisa dibuka di HP: pakai cara ketik kode di 9.2. Bila admin dibuka
  > lewat ALAMAT-HP (langkah 0.6), QR bisa langsung dipindai kamera HP.
- [ ] **9.2** Di HP A buka `ALAMAT-HP/scan/pasang`, ketik kode itu di **Kode pairing**, tekan
  **Pasangkan**.
  **Harusnya**: masuk ke layar scanner; di laptop status HP Gerbang A menjadi **Aktif**.
- [ ] **9.3** Di HP B, buka `/scan/pasang` dan ketik **kode yang sama**.
  **Harusnya**: ditolak (kode hanya sekali pakai). Di laptop buat perangkat `HP Gerbang B`, pakai kode
  barunya di HP B: berhasil.
- [ ] **9.4** Di kedua HP, buka **Uji kesiapan** (menu ⋯ di layar scanner, atau `/scan/siap`), izinkan
  kamera.
  **Harusnya**: daftar pemeriksaan (Kamera, Pembaca QR, Penyimpanan permanen, Jam perangkat, Server
  terjangkau, Daftar tamu di perangkat, Aplikasi tersimpan untuk offline) sebagian besar bertanda
  **OK**; yang bertanda **Cek** perlu dilihat. "Aplikasi tersimpan untuk offline" baru **OK** di
  Bagian 10.

### Check-in

- [ ] **9.5** **(alat)** Di HP A arahkan kamera ke **QR tamu A** (gambar PNG dari langkah 5.8, dibuka
  di layar laptop atau dicetak).
  **Harusnya**: lembar krem khusus VIP (tamu biasa hijau), nama **Bpk. Budi Santoso**, kelompok
  **Keluarga (VIP)**, 1 orang. Kamera di atasnya tetap menyala: tamu berikutnya bisa langsung dipindai
  tanpa menutup panel.
- [ ] **9.6** Pindai QR yang sama lagi (di HP A atau HP B setelah sinkron beberapa detik).
  **Harusnya**: peringatan **sudah masuk**, dengan jam dan nama perangkat yang mencatat pertama.
  Ketuk ✕ dan tetap arahkan ke QR itu: peringatannya tampil lagi setelah ±1,5 detik.
- [ ] **9.7** Pindai **tamu C (rombongan)**.
  **Harusnya**: ditanya **Berapa orang yang datang?** Ketuk `5`, langsung tercatat. Catatan penjaga "Bawa kursi
  roda" tampil.
- [ ] **9.8** Ketuk **Cari nama**, ketik `dewi`, lalu ketuk baris Dewi.
  **Harusnya**: tercatat, dan hasilnya menutup sendiri. Coba juga ketik KODE-B langsung.
- [ ] **9.9** Segera (kurang dari 2 menit) buka menu ⋯ → **Ubah Dewi**, lalu batalkan check-in-nya.
  **Harusnya**: batal; Dewi bisa dicatat lagi. Catat lagi Dewi.
- [ ] **9.10** Tunggu lebih dari 2 menit.
  **Harusnya**: **Ubah Dewi** hilang dari menu ⋯; sesudah itu hanya admin yang bisa mengubah.
- [ ] **9.11** Ketuk **Tambah tamu**, isi **Nama** `Pak Tetangga`, pilih kelompoknya bila tahu, **Catat
  masuk**. Di hasilnya ketuk **1 orang**, lalu ketuk `2`.
  **Harusnya**: langsung tercatat masuk 2 orang. Bila nama mirip sudah ada di daftar, tamu itu ditawarkan
  dulu. Beberapa detik kemudian di laptop menu **Tamu** ada `Pak Tetangga` dengan kode baru.
- [ ] **9.12** Arahkan kamera ke QR sembarang (mis. QR di bungkus makanan).
  **Harusnya**: lembar merah "Bukan QR undangan".
- [ ] **9.12a** Buka **Cari nama**, lalu usap atau tekan **Kembali** di HP. Ulangi di **Tambah tamu**.
  **Harusnya**: hanya layar itu yang tertutup; kamera tetap menyala.
- [ ] **9.13** Laptop: menu **Check-in**.
  **Harusnya**: angka tamu masuk dan orang hadir sesuai (Budi 1, Joko 5, Dewi 1, Pak Tetangga 2 =
  4 tamu, 9 orang), dan **Riwayat lengkap** berisi semua catatan.
- [ ] **9.14** Di halaman yang sama klik **Ekspor Excel**, buka berkasnya.
  **Harusnya**: lembar **Kehadiran** berisi yang datang (urut jam) lalu yang tidak datang, lengkap
  dengan jam, jumlah orang, dan jawaban RSVP-nya; lembar **Per kelompok** berisi jumlah diundang,
  datang, dan orang, dengan baris TOTAL yang sama dengan angka di layar.
- [ ] **9.15** Menu **Perangkat** → **Cetak kartu pasang**, centang satu perangkat, **Cetak 1 kartu**.
  **Harusnya**: kartu satu halaman A4 berisi nama perangkat, QR, dan kode. **Cetak / PDF** membuka
  dialog cetak. Perangkat yang sudah aktif bertanda sudah dipasang.

## Bagian 10. Uji tanpa internet (paling penting untuk hari-H)

Mode tanpa internet hanya jalan di versi siap-pakai. Di laptop, terminal ketiga: tekan `Ctrl+C`, lalu
ketik `pnpm build` dan setelah selesai `pnpm --filter @wedding/web exec vite preview`. Jalankan ulang
`cloudflared tunnel --url http://localhost:4173` (perhatikan **4173**), dapatkan ALAMAT-HP baru, lalu
pasangkan ulang kedua HP (Bagian 9.1–9.2) lewat alamat baru.

Admin di laptop kini dibuka di `http://localhost:4173/admin`. Agar login dan tombol admin tidak ditolak
("Origin tidak diizinkan"), buka `.env`, tambahkan `,http://localhost:4173` di ujung baris
`ALLOWED_ORIGINS=`, simpan, lalu di terminal kedua tekan `Ctrl+C` dan jalankan lagi `pnpm dev:api`.

Semua langkah di bagian ini butuh dua HP sungguhan **(alat)**.

- [ ] **10.1** Buka scanner di kedua HP sekali saat online, tunggu 10 detik. Buka **Uji kesiapan**.
  **Harusnya**: "Aplikasi tersimpan untuk offline" bertanda **OK**.
- [ ] **10.2** Nyalakan **mode pesawat** di HP A. Pindai Sari (KODE-B) dan satu tamu impor (Andi).
  **Harusnya**: tetap hijau dan cepat. Ringkasan menunjukkan **Antrean kirim 2**.
- [ ] **10.3** Tutup aplikasi di HP A sepenuhnya, buka lagi (masih mode pesawat).
  **Harusnya**: scanner tetap terbuka dan antrean masih 2.
- [ ] **10.4** Matikan mode pesawat.
  **Harusnya**: dalam beberapa detik antrean jadi 0; di laptop menu Check-in angkanya bertambah.
- [ ] **10.5** **Tamu dobel**: nyalakan mode pesawat di **kedua** HP. Pindai **Rina** di HP A, lalu
  Rina juga di HP B. Matikan mode pesawat di keduanya.
  **Harusnya**: laptop → **Check-in** menampilkan Rina di bagian **Perlu diperiksa**. Klik **Abaikan
  duplikat**: bagian itu kosong dan Rina tetap dihitung 1 orang. Lalu **⋯ → Batalkan** pada Rina di
  **Masuk terbaru**: Rina kembali belum masuk (duplikatnya ikut batal).
- [ ] **10.6** **Perangkat dicabut**: nyalakan mode pesawat di HP B, pindai satu tamu yang belum masuk
  (mis. tamu impor lain atau buat tamu baru dulu). Di laptop, **Perangkat → HP Gerbang B → Cabut**.
  Matikan mode pesawat di HP B.
  **Harusnya**: HP B menampilkan bahwa perangkat dicabut, dengan tautan **Masukkan kode baru**; tamu
  yang dipindai belum sampai server.
- [ ] **10.7** Di laptop **Tambah perangkat** `HP Gerbang B2` (perangkat yang dicabut tidak bisa diberi
  kode baru). Di HP B ketuk **Masukkan kode baru** dan ketik kodenya.
  **Harusnya**: sebelum dipasangkan tertulis "1 check-in yang belum terkirim tetap aman". Setelahnya
  check-in dari langkah 10.6 **tetap terkirim** (tidak hilang), terlihat di menu
  Check-in.
- [ ] **10.8** Di HP A nyalakan mode pesawat, pindai satu tamu, lalu buka `/scan/pasang` dan tekan
  **Lepas perangkat ini**.
  **Harusnya**: ditolak "Masih ada 1 check-in yang belum terkirim...". Matikan mode pesawat, tunggu
  antrean 0, baru boleh dilepas.

## Bagian 11. Photobooth (laptop + kamera + printer)

Semua langkah di bagian ini butuh alatnya **(alat)**. Pemasangan lengkap ada di `docs/photobooth.md`.

### Menyiapkan alat

- [ ] **11.1** Kamera X-A7: **cabut kabel USB dulu**. Tekan **MENU/OK** → tab **SET UP** (ikon kunci)
  → **CONNECTION SETTING** → **USB MODE** → **USB WEBCAM**. Colok kabel ke laptop.
  **Harusnya**: layar kamera tetap menampilkan gambar (tidak berubah jadi tulisan "USB"). Di terminal
  `v4l2-ctl --list-devices` menampilkan "FUJIFILM X-A7".
- [ ] **11.2** Printer L3110: pasang kertas foto 4R glossy. Di pengaturan printer laptop jadikan
  bawaan: ukuran **4R / 4x6 tanpa tepi (borderless)**, jenis kertas **glossy/photo**.
- [ ] **11.3** Tutup Chrome sepenuhnya, lalu jalankan dari terminal:
  `google-chrome --kiosk --kiosk-printing http://localhost:4173/booth/pasang`
  (versi siap-pakai dari Bagian 10; untuk keluar dari layar penuh tekan `Alt+F4`).

### Memasangkan booth

- [ ] **11.4** Laptop (di jendela Chrome biasa): **Perangkat → Tambah perangkat**, **Jenis
  perangkat** pilih **Photobooth**, nama `Laptop Booth`. Coba dulu ketik kodenya di HP pada
  `/scan/pasang`: harus ditolak "Kode ini untuk laptop photobooth...". Lalu ketik kodenya di layar
  booth **Pasang photobooth**, tekan **Pasangkan**.
  **Harusnya**: layar booth bergaya admin: bilah atas (Photobooth, status Online, tombol
  **Petugas**), pratinjau kamera di dalam bingkai (cokelat gelap dengan melati dan mawar) di kiri, dan kartu
  "Siap berfoto?" dengan tiga pilihan bingkai dan tombol **Ambil foto** di kanan.
  Izinkan kamera bila ditanya.
- [ ] **11.5** Klik **Petugas** di kanan atas.
  **Harusnya**: **Kamera** memilih FUJIFILM X-A7, "Resolusi kamera: 1280×720". Tutup dengan **Esc**.

### Memotret dan mencetak

- [ ] **11.6** Di admin (jendela lain): **Photobooth → Bingkai** → matikan bingkai **Kalender**.
  **Harusnya**: dalam ±15 detik pilihan bingkai di booth tinggal Sampul dan Lengkung. Nama, tanggal,
  dan tempat di bingkai sama dengan menu Mempelai dan acara Resepsi.
- [ ] **11.7** Pilih bingkai **Lengkung**, tekan **Ambil foto** (atau Spasi).
  **Harusnya**: hitung mundur 3-2-1, kilat putih, bunyi rana, lalu kartu "Cetak foto ini?".
- [ ] **11.8** Tekan **Ulangi**.
  **Harusnya**: kembali ke layar awal, foto dibuang.
- [ ] **11.9** Foto lagi, lalu jangan sentuh apa pun selama 20 detik.
  **Harusnya**: kembali ke layar awal sendiri, foto tidak dicetak (tetap tersimpan di laptop).
- [ ] **11.10** Foto lagi, tekan **Cetak** dua kali cepat-cepat.
  **Harusnya**: layar "Sedang dicetak", printer mengeluarkan **hanya satu** lembar 4R **tanpa tepi
  putih** dan tanpa lembar kosong tambahan; QR di pojok kanan bawah tercetak jelas.
- [ ] **11.10a** Pindai QR di cetakan itu dengan HP (tunggu beberapa detik sampai laptop selesai
  mengunggah).
  **Harusnya**: halaman "Hasri & Ramli" berisi **foto itu saja**, tombol **Unduh foto** menyimpan
  fotonya. QR di cetakan lain membuka foto lain. Bila alamat situs di Pengaturan berbeda dengan
  alamat laptop booth, QR memakai alamat situs.
- [ ] **11.10b** Di halaman foto itu, coba di **iPhone (Safari)** dan **Android (Chrome)**: tekan
  **Bagikan**, pilih Instagram (story), lalu ulangi dan cari WhatsApp (di Android ada di
  **More/Lainnya**) untuk status; ulangi lagi dan pilih **Simpan Gambar**/**Simpan ke Foto**.
  Lalu tekan **Unduh foto**. Ulangi di tablet dan laptop.
  **Harusnya**: semua perangkat menampilkan dua tombol, **Bagikan** dan **Unduh foto**. Di HP dan
  tablet menu bagikan terbuka dengan foto terlampir; story Instagram dan status WhatsApp menerima
  fotonya; foto yang disimpan muncul di galeri/Photos; unduhan berakhiran `.jpg`. Di laptop,
  Bagikan membuka menu bagikan berisi tautan foto (Windows/Mac), atau menyalin tautannya dengan
  pesan "Tautan foto disalin" (Linux/Firefox).
- [ ] **11.10c** (Hanya di server produksi/staging, bukan `pnpm dev`) Kirim tautan foto itu ke
  chat WhatsApp.
  **Harusnya**: pratinjau tautan menampilkan foto itu dengan judul "Foto photobooth · Hasri &
  Ramli".
- [ ] **11.11** Cabut kabel USB kamera.
  **Harusnya**: muncul pesan "Kamera terputus...", tombol foto tidak bisa ditekan. Colok lagi:
  pratinjau kembali sendiri dalam beberapa detik.
- [ ] **11.12** Matikan Wi-Fi laptop, ambil 2 foto.
  **Harusnya**: bilah atas "Offline · 2 foto menunggu unggah". Pindai QR salah satunya: halaman
  foto menunggu ("sedang dikirim dari photobooth"). Nyalakan Wi-Fi: bilah atas jadi "semua
  terunggah", dan halaman foto di HP memuat fotonya sendiri dalam ±15 detik.
- [ ] **11.13** Admin → **Photobooth → Foto**.
  **Harusnya**: foto-foto muncul sebagai galeri (terbaru di depan). Klik satu foto: terbuka besar
  dengan tombol **Unduh**, **Halaman tamu** (tujuan QR), **Salin tautan**, dan **Hapus**. **Unduh
  semua (ZIP)** menghasilkan file berisi semua foto.
- [ ] **11.14** Petugas → **Cetak ulang** salah satu foto: tercetak lagi, "dicetak 2×".
- [ ] **11.15** Matikan Wi-Fi, ambil 1 foto, Petugas → **Lepas perangkat ini** → **Ya, lepas**.
  **Harusnya**: ditolak karena masih ada foto yang belum terunggah. Nyalakan Wi-Fi lagi.
- [ ] **11.16** Biarkan booth menyala 2 jam dengan kamera memakai dummy battery/adaptor listrik.
  **Harusnya**: kamera tidak mati, layar laptop tidak tidur.

## Bagian 12. Keuangan

- [ ] **12.1** Menu **Hadiah** → **Catat hadiah**. Pilih **Amplop**, **Nominal** `500.000`, lalu di
  **Nama pemberi** ketik `budi` dan pilih Bpk. Budi Santoso dari daftar tamu yang cocok. **Simpan**.
  **Harusnya**: muncul "Tersimpan: Rp 500.000 dari Bpk. Budi Santoso", dan hadiahnya masuk daftar.
- [ ] **12.2** Catat hadiah **Barang**: **Nama barang** `Set piring`, **Nama pemberi**
  `Bu Tetangga` (tidak ada di daftar tamu).
  **Harusnya**: **Total uang** Rp 500.000, **Barang** 1, **Belum dibalas** 2.
- [ ] **12.3** Klik **Kirim** pada Budi, lalu **Buka WhatsApp**.
  **Harusnya**: WhatsApp terbuka dengan pesan terima kasih, dan Budi bertanda **Sudah dibalas**. Pada
  Bu Tetangga klik **Tandai dibalas**: **Belum dibalas** menjadi 0.
- [ ] **12.4** **⋯** → **Ekspor Excel**, buka berkasnya.
  **Harusnya**: rapi, dan kolom nominal berupa angka (bisa dijumlah dengan SUM).
- [ ] **12.5** Menu **Vendor** → **Tambah kategori umum**.
  **Harusnya**: lembar **Belum dipesan** berisi 8 kategori, masing-masing dengan tombol **Tambah**
  (di HP diringkas menjadi satu baris).
- [ ] **12.6** **Tambah vendor**: `Katering Sedap`, **Kategori** Katering, **Harga** `45.000.000`.
  Tambah lagi `Katering Nikmat`, Katering, `50.000.000`.
  **Harusnya**: Katering menampilkan kedua kandidat dengan harganya. Klik **Bandingkan**: Katering Sedap
  bertanda **termurah**. Klik **Pilih** pada Katering Sedap.
- [ ] **12.7** Klik **Bayar** pada Katering Sedap: jenis **DP**, **Nominal** `15.000.000`, **Foto
  bukti** boleh diisi. **Simpan**.
  **Harusnya**: di lembar **Sudah dipesan** tertulis **Harga** Rp 45.000.000, **Dibayar**
  Rp 15.000.000 dengan garis hijau sepertiga, **Sisa** Rp 30.000.000.
- [ ] **12.8** Klik nama Katering Sedap → **Bandingkan**, lalu **Pilih** Katering Nikmat.
  **Harusnya**: pilihan Katering Sedap terlepas (hanya satu terpilih per kategori).

## Bagian 13. Pengaturan lain

- [ ] **13.1** **Pengaturan → Situs**, bagian **Saat tautan dibagikan**: judul `Undangan {mempelai}`,
  deskripsi `Untuk {panggilan}, kami mengundang Anda`, unggah gambar. Simpan.
  **Harusnya**: pratinjau di halaman itu ikut berubah. (Pratinjau di WhatsApp baru bisa dicek setelah
  dipasang di server.)
- [ ] **13.2** **Ganti kata sandi**: buka admin di dua browser (mis. Chrome dan Firefox), keduanya
  masuk. Di Chrome: **Pengaturan → Akun**, isi **Kata sandi saat ini** `RahasiaNikah2027`, **Kata
  sandi baru** dan **Ulangi kata sandi baru** `RahasiaNikah2028`, klik **Ganti kata sandi**. Di
  Firefox klik menu lain.
  **Harusnya**: Firefox otomatis kembali ke halaman masuk.
- [ ] **13.3** **Pengaturan → Cadangan**: unduh **Semua data**, **Semua foto**, dan **Daftar tamu**.
  **Harusnya**: ketiganya terunduh dan bisa dibuka.

## Bagian 13b. Persiapan dan hari-H tambahan

- [ ] **13b.0** **Tugas** → **Daftar siap pakai**: lepas beberapa centang, lalu
  **Tambah … tugas**.
  **Harusnya**: tugas masuk dengan tenggat dari tanggal acara, dan tugas "Daftar nikah" menulis batas
  10 hari kerja sebelum akad. Buka lagi: hanya yang belum ditambahkan yang ditawarkan.
- [ ] **13b.1** **Tugas**: tambah anggota dengan nomor WA, beri satu tugas, kirim
  tautannya. Buka tautan di HP anggota, centang tugas. **Harusnya**: di admin tugas tercentang
  (paling lama 30 detik).
- [ ] **13b.2** **Persiapan → Rundown**: isi tiga kegiatan, geser kegiatan kedua +15 menit.
  **Harusnya**: kegiatan kedua dan ketiga mundur 15 menit; tautan MC menampilkan jam baru.
- [ ] **13b.3** **(alat)** Tandai satu tamu **Tamu VIP**. Buka **Check-in → Kabar VIP → Buka** di HP
  kedua, ketuk **Aktifkan suara**. Pindai tamu itu di `/scan`. **Harusnya**: scanner berbunyi VIP, HP keluarga
  berbunyi/bergetar dalam 10 detik, admin mendapat toast "Tamu VIP datang".
- [ ] **13b.4** **(alat)** **Perangkat → Tambah perangkat** jenis **Layar sapa/dapur**, pasang di
  laptop yang tersambung TV (`/layar/pasang`). Pindai dua tamu. **Harusnya**: nama tampil besar bergantian.
  Pilih **Dapur**, isi **Porsi siap** `300` di Check-in. **Harusnya**: sisa porsi = 300 − orang hadir.
- [ ] **13b.5** **Hari-H → Doorprize**: tambah hadiah jumlah 2, klik **Undi**. **Harusnya**: layar
  penuh, nama berputar lalu pemenang dari tamu yang sudah check-in. **Undi ulang (tidak maju)**:
  nama dicoret, pemenang baru tidak pernah sama.
- [ ] **13b.6** **Persiapan → Seserahan**: **Tambah barang** `Mukena`, **Penanggung jawab** `Ibu`,
  **Harga** `350.000`, **Simpan**. Klik statusnya di tabel dan ubah ke **Dibeli**.
  **Harusnya**: di bawah judul tertulis Rp 350.000, status langsung berubah tanpa membuka formulir.
- [ ] **13b.7** **Persiapan → Moodboard**: klik **Tambah foto** di Dekorasi pelaminan dan unggah dua
  foto, tambah satu **Catatan** lewat menu titik tiga → **Ubah**, lalu **Tautan vendor → Salin tautan**. Buka tautannya di HP.
  **Harusnya**: vendor melihat foto dan catatan itu tanpa masuk, dan tidak bisa mengubahnya. **Ganti
  tautan** membuat tautan lama tidak berlaku.

### Meja buwuh

- [ ] **13b.8** **Perangkat → Tambah perangkat** jenis **Meja buwuh**, nama `HP Meja Buwuh`. Di HP itu
  buka `/buwuh/pasang`, ketik kodenya, **Pasangkan**.
  **Harusnya**: dua menu, **Perempuan** dan **Laki-laki**.
- [ ] **13b.9** Ketuk **Perempuan**, isi nama `Bu Karto` dan alamatnya, **Lanjut**, ketuk **Beras**,
  tekan **+** sampai `5`, **Simpan**.
  **Harusnya**: muncul kabar tersimpan, dan catatannya ada di **Riwayat**.
- [ ] **13b.10** Buka **Riwayat**, ketuk Bu Karto.
  **Harusnya**: ada **Ubah** dan **Hapus** (10 menit pertama), tanpa tombol amplop.
- [ ] **13b.11** **(alat)** Nyalakan mode pesawat, ketuk **Laki-laki**, isi `Pak Karto` dan alamatnya,
  **Terima amplop**, lalu matikan mode pesawat.
  **Harusnya**: saat offline tertulis "Offline, 1 belum terkirim", lalu hilang setelah terkirim.
- [ ] **13b.12** **(alat)** Pasangkan HP kedua sebagai Meja buwuh, lalu buka **Riwayat** dan cari
  `karto`.
  **Harusnya**: Bu Karto dan Pak Karto yang dicatat di HP pertama muncul.
- [ ] **13b.13** Di admin **Buwuh** ada satu tabel: Bu Karto dengan jumlah berasnya, Pak Karto dengan uang
  **Belum dibuka**. Isi uang keduanya: laptop cari namanya lalu isi di panel kanan, HP ketuk barisnya
  lalu **Isi amplop**.
  **Harusnya**: nominalnya muncul di kolom **Uang** dan jumlah terkumpul bertambah. **⋯ → Ekspor
  Excel** berisi semua catatan.

- [ ] **13b.14** **(alat)** Setelah ada pembaruan aplikasi, buka `/buwuh` di HP dan muat ulang sekali tanpa
  mengetuk apa pun. **Harusnya**: dalam beberapa detik tampil versi baru. Kalau layar sudah diketuk,
  muncul **Versi baru tersedia** dengan tombol **Perbarui**.

## Bagian 14. Gladi bersih hari-H (H-7, di gedung)

- [ ] **14.1** Di pintu masuk, cek sinyal/Wi-Fi. Jalankan **Uji kesiapan** di semua HP: "Semua
  pemeriksaan lulus".
- [ ] **14.2** Ajak 10–20 orang berpura-pura jadi tamu (QR di HP dan QR cetak), termasuk rombongan dan
  satu tamu baru (walk-in).
- [ ] **14.3** Di tengah gladi, matikan internet 10 menit. Check-in tetap jalan; setelah internet
  kembali, semua terkirim.
- [ ] **14.4** Cek baterai HP, powerbank, kecerahan layar, dan posisi HP agar QR mudah dipindai.
- [ ] **14.5** Photobooth: cahaya cukup, jarak orang ke kamera, kertas foto dan tinta cadangan.
- [ ] **14.6** Setelah selesai: angka di menu **Check-in** sama dengan hitungan manual, dan semua foto
  booth sudah terunggah.

---

## Bila menemukan masalah

Tulis seperti ini supaya mudah diperbaiki:

```
Langkah: 10.5
Yang saya lakukan: mode pesawat di dua HP, pindai Rina di keduanya, lalu online
Harusnya: Rina muncul di antrean perlu diperiksa
Yang terjadi: tidak muncul apa-apa
HP: Samsung A54, Chrome
Tangkapan layar: (lampirkan)
```
