# Rancangan Rebuild — Wedding Hasri & Ramli

Status: **draf untuk di-review**. Belum ada kode yang ditulis. Kode lama (`backend/` Go, `frontend/` Next.js) dibuang dan dibuat ulang; yang diambil hanya daftar fitur.

Acara: **21 Mei 2027**. Aplikasi harus siap dipakai **~21 Maret 2027** (2 bulan uji + setup VPS).

---

## 1. Tujuan dan batasan

| Prioritas | Tujuan |
|---|---|
| 1 | **Check-in QR di hari-H harus cepat dan tetap jalan saat internet mati** (3–4 HP Android + laptop). |
| 2 | Admin untuk mengelola tamu, pesan WhatsApp, dan memantau kehadiran. |
| 3 | Undangan web yang ringan dan cepat (desain menyusul; ide game 2D masih rencana). |
| 4 | Pencatatan vendor dan amplop/hadiah. |

Batasan:
- Satu pernikahan. Tanpa `wedding_id`, tanpa multi-tenant.
- 500–1000 tamu. Satu undangan bisa mewakili kelompok (pasangan, 4 orang, satu tim klub), jadi jumlah orang dicatat saat check-in.
- Bahasa Indonesia saja. Semua waktu disimpan UTC, ditampilkan WIB (`Asia/Jakarta`).
- Perangkat check-in: **Android + Chrome** (PWA terpasang). iPhone tidak didukung.
- Admin hanya 2 akun (Anda dan pasangan). Penjaga pintu tidak punya akun, hanya perangkat terdaftar.

## 2. Stack

| Lapisan | Pilihan |
|---|---|
| Bahasa | TypeScript di semua tempat |
| Runtime API | **Node.js LTS** (keputusan: bukan Bun; Hono tidak terikat runtime jadi bisa dipindah nanti) |
| API | Hono + Zod |
| ORM / migrasi | Drizzle ORM + drizzle-kit |
| Database | PostgreSQL |
| Web | Vite + React + TanStack Router + TanStack Query + Tailwind 4 + shadcn/ui (shadcn ditambahkan di fase 2, saat form kompleks pertama dibuat) |
| Offline | Service worker (vite-plugin-pwa / Workbox) + IndexedDB (Dexie) |
| Scan QR | `barcode-detector` (ponyfill zxing-wasm; memakai `BarcodeDetector` native bila ada) |
| Pencarian offline | MiniSearch (fuzzy, in-memory dari Dexie) |
| Auth | Session cookie buatan sendiri (admin), token perangkat (penjaga) |
| Lint/format | Biome |
| Test | Vitest, Playwright (mode offline), k6 (uji beban) |
| Deploy | Docker Compose + Caddy, di belakang proxy Cloudflare |

### Struktur repo

```
/
├── apps/
│   ├── api/            Hono + Drizzle (Node)
│   └── web/            Vite React: admin, scanner, e-ticket, (nanti) undangan
├── packages/
│   └── shared/         skema Zod + tipe (dipakai api dan web)
├── deploy/             compose, Caddyfile, skrip backup
├── docs/
└── pnpm-workspace.yaml
```

Kode lama: beri tag `legacy-v1` di `main` saat ini, lalu kerjakan di branch `rewrite` yang menghapus `backend/` dan `frontend/`. Aset yang masih dipakai (foto, musik) disalin manual ke `apps/web/public` nanti.

## 3. Konsep inti

- **Event** (acara): akad, resepsi, dst. Hanya event dengan `checkin_enabled` yang punya QR dan check-in. Hari ini hanya **resepsi**. Event dengan `has_rsvp` punya RSVP aplikasi (hanya resepsi). Acara lain hanya diinfokan lewat pesan WhatsApp.
- **Tamu** = satu undangan (bukan satu orang). Tidak ada kuota; tamu bisa ditandai **rombongan** (`is_rombongan`), lalu penjaga mengisi jumlah orang yang datang saat check-in. Tamu biasa otomatis 1 orang.
- **Kelompok** (kategori): label + warna + penanda VIP + **jam sesi per event** (mis. Surabaya 10.00–12.00, Lumajang 12.00–13.00). Jam sesi dipakai untuk info di undangan dan dicatat di log; **scanner tidak menampilkan peringatan** dan penjaga melihat tampilan yang sama untuk semua.
- **Kode tamu**: 6 karakter acak dari 32 huruf/angka (tanpa `I`, `O`, `0`, `1`). QR berisi kode mentah itu saja (QR kecil, scan cepat) dan kode bisa diketik manual.
- **Check-in** adalah log *append-only*. Status akhir tamu dihitung dari log, bukan ditimpa. Ini yang membuat sinkronisasi offline aman dan idempoten.

## 4. Skema database (PostgreSQL)

Uang disimpan sebagai `bigint` rupiah. Semua `timestamptz`. Primary key `uuid` (v7 untuk data yang dibuat klien).

```sql
-- Admin & perangkat -------------------------------------------------
CREATE TABLE admins (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  password_hash text NOT NULL,              -- argon2id
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  id uuid PRIMARY KEY,
  admin_id uuid NOT NULL REFERENCES admins ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,          -- sha256 dari token cookie
  expires_at timestamptz NOT NULL,
  user_agent text, ip inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE devices (                       -- HP/laptop penjaga
  id uuid PRIMARY KEY,
  name text NOT NULL,                        -- "HP Gerbang A"
  pairing_code_hash text, pairing_expires_at timestamptz,   -- kode sekali pakai
  token_hash text UNIQUE,                    -- diisi setelah pairing
  status text NOT NULL DEFAULT 'pending',    -- pending | active | revoked
  last_seen_at timestamptz,
  last_sync_at timestamptz,
  pending_outbox int NOT NULL DEFAULT 0,     -- dilaporkan perangkat saat sync
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Konfigurasi (satu baris) -----------------------------------------
CREATE TABLE settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  groom_name text NOT NULL, bride_name text NOT NULL,
  public_base_url text NOT NULL,             -- https://domain
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Acara & kelompok ---------------------------------------------------
CREATE TABLE events (
  id uuid PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,                        -- "Resepsi"
  starts_at timestamptz, ends_at timestamptz,
  venue_name text, address text, maps_url text, notes text,
  checkin_enabled boolean NOT NULL DEFAULT false,
  has_rsvp boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE guest_groups (
  id uuid PRIMARY KEY,
  name text NOT NULL UNIQUE,
  color text NOT NULL DEFAULT '#64748b',
  is_vip boolean NOT NULL DEFAULT false,
  gate text,                                 -- "A", "B" (opsional)
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE group_sessions (                -- jam sesi kelompok per acara
  group_id uuid NOT NULL REFERENCES guest_groups ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES events ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  PRIMARY KEY (group_id, event_id)
);

-- Tamu ----------------------------------------------------------------
CREATE SEQUENCE guest_rev_seq;               -- penanda perubahan untuk sync delta

CREATE TABLE guests (
  id uuid PRIMARY KEY,                       -- boleh dibuat klien (walk-in)
  code char(6) UNIQUE,                       -- diberikan server; walk-in dapat saat sync
  display_name text NOT NULL,                -- "Bpk. Budi & Keluarga"
  full_name text,
  phone text,                                -- E.164 tanpa '+': 62812...
  instagram text,                            -- tanpa '@'
  group_id uuid REFERENCES guest_groups,
  quota int NOT NULL DEFAULT 1 CHECK (quota >= 1),
  note text,                                 -- catatan internal
  usher_note text,                           -- tampil di layar penjaga
  source text NOT NULL DEFAULT 'admin',      -- admin | import | walkin
  rev bigint NOT NULL DEFAULT nextval('guest_rev_seq'),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (source = 'walkin' OR phone IS NOT NULL OR instagram IS NOT NULL)
);
CREATE INDEX guests_rev_idx ON guests (rev);
CREATE INDEX guests_group_idx ON guests (group_id) WHERE deleted_at IS NULL;

CREATE TABLE guest_events (                  -- siapa diundang ke acara apa
  guest_id uuid NOT NULL REFERENCES guests ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES events ON DELETE CASCADE,
  sent_at timestamptz,                       -- pesan sudah dikirim
  sent_via text,                             -- whatsapp | instagram | other
  PRIMARY KEY (guest_id, event_id)
);

CREATE TABLE message_templates (
  event_id uuid PRIMARY KEY REFERENCES events ON DELETE CASCADE,
  body text NOT NULL                         -- variabel: {panggilan} {link} {acara} {tanggal} {jam_sesi}
);

-- RSVP & ucapan (fase 4) -------------------------------------------
CREATE TYPE rsvp_status AS ENUM ('hadir','tidak_hadir','ragu');
CREATE TABLE rsvps (
  guest_id uuid NOT NULL REFERENCES guests ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES events ON DELETE CASCADE,
  status rsvp_status NOT NULL,
  pax int NOT NULL DEFAULT 1 CHECK (pax >= 0),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guest_id, event_id)
);

CREATE TABLE guestbook (
  id uuid PRIMARY KEY,
  guest_id uuid REFERENCES guests ON DELETE SET NULL,
  name text NOT NULL, message text NOT NULL,
  reply text, replied_at timestamptz,
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Check-in (append-only) ---------------------------------------------
CREATE TABLE checkin_events (
  id uuid PRIMARY KEY,                       -- dibuat KLIEN (uuid v7) => sync idempoten
  kind text NOT NULL,                        -- checkin | undo | set_pax
  guest_id uuid NOT NULL REFERENCES guests,
  event_id uuid NOT NULL REFERENCES events,
  target_id uuid REFERENCES checkin_events,  -- untuk undo / set_pax
  pax int,                                   -- untuk checkin / set_pax
  method text,                               -- qr | code | search | walkin | admin
  device_id uuid REFERENCES devices,         -- null bila oleh admin
  admin_id uuid REFERENCES admins,
  scanned_at timestamptz NOT NULL,           -- waktu terkoreksi (lihat §6.4)
  device_time timestamptz,                   -- jam mentah perangkat (audit)
  received_at timestamptz NOT NULL DEFAULT now(),
  outside_session boolean NOT NULL DEFAULT false,   -- hanya untuk log
  CHECK (kind <> 'checkin' OR pax >= 0)
);
CREATE INDEX checkin_guest_idx ON checkin_events (guest_id, event_id, scanned_at);

CREATE TABLE checkin_reviews (               -- keputusan admin atas duplikat
  guest_id uuid NOT NULL REFERENCES guests,
  event_id uuid NOT NULL REFERENCES events,
  resolved_by uuid NOT NULL REFERENCES admins,
  resolution text NOT NULL,                  -- keep_first | merge_pax | ignore
  note text,
  resolved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (guest_id, event_id)
);

-- Vendor (fase 6) ------------------------------------------------------
CREATE TABLE vendor_categories (
  id uuid PRIMARY KEY, name text NOT NULL UNIQUE, sort_order int NOT NULL DEFAULT 0
);
CREATE TABLE vendors (
  id uuid PRIMARY KEY,
  category_id uuid NOT NULL REFERENCES vendor_categories,
  name text NOT NULL, contact_person text, phone text, instagram text, address text,
  reference_price bigint, contract_amount bigint,
  is_selected boolean NOT NULL DEFAULT false,
  note text, deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_selected_vendor_per_category
  ON vendors (category_id) WHERE is_selected AND deleted_at IS NULL;
CREATE TABLE vendor_payments (
  id uuid PRIMARY KEY,
  vendor_id uuid NOT NULL REFERENCES vendors ON DELETE CASCADE,
  paid_on date NOT NULL, amount bigint NOT NULL CHECK (amount > 0), note text
);
-- status bayar (unpaid/partial/paid) dihitung dari SUM(payments) vs contract_amount

-- Amplop & hadiah (fase 6) -------------------------------------------
CREATE TABLE gifts (
  id uuid PRIMARY KEY,
  guest_id uuid REFERENCES guests ON DELETE SET NULL,
  giver_name text NOT NULL,                  -- terisi dari tamu, atau diketik bila bukan tamu
  kind text NOT NULL,                        -- amplop | transfer | barang
  amount bigint, item_description text, note text,
  received_at date,
  thanked_at timestamptz,
  recorded_by uuid NOT NULL REFERENCES admins,
  created_at timestamptz NOT NULL DEFAULT now()
);
```

Tabel konten undangan (`couples`, `story_items`, `gallery_items`, `faqs`, `bank_accounts`, `ewallets`, `sections`, `media`, `wishlist_*`) dirinci di awal fase 5 setelah desain undangan dipilih. Aturan yang sudah pasti: tabel biasa (bukan satu JSONB besar), `sort_order` untuk urutan, tanpa `wedding_id`.

### Status check-in (view)

Per `(guest_id, event_id)`:
1. Ambil semua `checkin_events` `kind='checkin'` yang **tidak** punya `undo` yang menunjuknya.
2. **Primary** = yang `scanned_at` paling awal (seri → `id` terkecil). `pax` efektif = `pax` primary, atau `set_pax` terakhir untuk primary itu.
3. Sisanya adalah **duplikat**. Duplikat tetap tersimpan lengkap (perangkat, jam, pax) dan muncul di antrean "perlu diperiksa" sampai ada `checkin_reviews`.

Total orang hadir = Σ `pax` efektif primary. Kartu souvenir terbagi = angka yang sama (hanya total, tidak dicatat per tamu).

## 5. API

Semua di bawah `/api/v1`. JSON. Validasi Zod dari `packages/shared`. Error seragam `{ error: { code, message } }`.

**Publik** (rate limit per IP):
- `GET /public/ticket/:code` → nama panggilan, kelompok, acara + jam sesi. Tidak mengembalikan HP/IG. (E-ticket tetap bisa menggambar QR tanpa endpoint ini.)
- *(fase 4)* `POST /public/rsvp`, `GET/POST /public/guestbook`.

**Admin** (cookie session; semua `POST/PUT/DELETE` cek header `Origin`). Dalam implementasi semua rute ini berada di bawah awalan `/admin`, mis. `/api/v1/admin/guests`, dan pembaruan memakai `PUT` (bukan `PATCH`). Daftar di bawah menulis jalur tanpa awalan itu:
- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password`
- `GET/POST /guests`, `GET/PATCH/DELETE /guests/:id`, `POST /guests/:id/restore`
- `POST /guests/import/preview`, `POST /guests/import/commit`, `GET /guests/export.csv`, `GET /guests/template.csv`, `GET /guests/export.xlsx`, `GET /guests/template.xlsx`
- `POST /guests/:id/mark-sent` `{ event_id, via }`
- `GET/POST/PATCH/DELETE /groups` (+ jam sesi), `/events`, `/templates/:event_id`
- `GET/POST /devices` (buat kode pairing), `POST /devices/:id/revoke`
- `GET /checkins` (log, filter), `GET /checkins/review` (antrean duplikat), `POST /checkins/resolve`, `POST /checkins/:id/undo`, `POST /checkins/manual`
- `GET /dashboard/checkin`
- *(fase 6)* `/vendors`, `/gifts`

**Perangkat** (`Authorization: Bearer <device token>`, hanya jalur ini yang bisa diakses):
- `POST /device/pair` `{ code, name }` → `{ token }` (kode sekali pakai, tanpa batas waktu sejak 13 Nov 2026, lihat §14)
- `GET /sync/snapshot?since_rev=N` → `{ server_time, rev, event, groups, sessions, guests[], deleted_guest_ids[], checkins[] }`. `since_rev=0` = unduh penuh (±1000 tamu ≈ puluhan KB gzip).
- `POST /sync/push` `{ device_time, pending_outbox, guests?[], events[] }` → hasil per event `{ id, status: accepted|duplicate|invalid|noop }`.

Penjaga tidak mendapat nomor HP/Instagram tamu di snapshot (tidak dibutuhkan di pintu).

## 6. Check-in offline-first

### 6.1 Alur di perangkat

```
kamera → decode → cari kode di Dexie (O(1))
   ├─ tidak ada            → MERAH  "Kode tidak dikenal"
   ├─ sudah ada check-in   → KUNING "Sudah masuk 11.42 · Gerbang A"
   └─ belum                → HIJAU  (tamu biasa: 1 orang; rombongan: penjaga mengisi jumlah dulu; VIP = tampilan khusus)
                              └─ tulis ke outbox (uuid v7) → UI siap scan berikutnya
```

Hasil muncul dalam <100 ms karena hanya baca IndexedDB. Jaringan tidak ada di jalur ini. Setelah hasil, layar otomatis kembali ke kamera; kode yang sama diabaikan 3 detik (anti scan ganda). Getar + suara singkat. Layar menampilkan nama, kelompok, kuota, `usher_note`; **tanpa** peringatan waktu sesi.

### 6.2 Penyimpanan lokal (Dexie)

| Store | Isi |
|---|---|
| `guests` | snapshot tamu, indeks by `code` |
| `groups`, `sessions`, `event` | referensi |
| `checkins` | check-in yang sudah dikenal server (dari snapshot) |
| `outbox` | event milik perangkat ini yang belum terkonfirmasi server |
| `meta` | `rev`, `server_offset_ms`, versi aplikasi, `last_sync_at` |

"Sudah masuk?" = ada di `checkins` **atau** `outbox`. Pencarian nama memakai MiniSearch yang dibangun dari `guests`.

### 6.3 Sinkronisasi

- Loop di latar depan (layar scanner selalu menyala): tiap ~5 detik bila online → `push` outbox, lalu `snapshot?since_rev`. Backoff eksponensial saat gagal. Background Sync dipakai sebagai tambahan saja, bukan andalan.
- Server memproses setiap event dengan `INSERT ... ON CONFLICT (id) DO NOTHING`, jadi kirim ulang aman.
- Event hanya dihapus dari outbox setelah server mengonfirmasi `id`-nya.
- Tamu **walk-in** dibuat di perangkat dengan `id` uuid dan tanpa kode; server memberi `code` saat `push`, dan perangkat mendapatkannya di `snapshot` berikutnya.
- Snapshot memuat `checkins` dari perangkat lain, jadi perangkat B tahu bahwa tamu sudah masuk lewat perangkat A begitu keduanya tersinkron.

### 6.4 Konflik dan jam perangkat

- **Duplikat**: dua perangkat offline menerima tamu yang sama. Saat tersinkron, primary = `scanned_at` paling awal; sisanya masuk antrean review admin. Hasil akhir **tidak bergantung urutan kedatangan** (properti ini diuji, lihat §9).
- **Jam HP bisa salah.** Setiap kali sync berhasil, klien menyimpan `server_offset_ms = server_time − jam_lokal`. `scanned_at` ditulis sebagai `jam_lokal + offset_terakhir`; jam mentah disimpan di `device_time` untuk audit.
- **Undo / koreksi jumlah**: penjaga hanya boleh untuk check-in terakhir miliknya dalam 2 menit (dicek klien **dan** server, berdasarkan `scanned_at`). Selebihnya hanya admin.
- Kelompok tidak punya atribut gerbang (dihapus di migrasi 0003; lihat §14). Duplikat antar gerbang ditangani antrean review, bukan pembagian tamu.

### 6.5 Ketahanan PWA

- Service worker mem-precache seluruh aplikasi; aplikasi terbuka tanpa internet.
  Undangan tamu (`/` dan `/u/KODE`) dikecualikan sejak 28 Des 2026: tidak mendaftarkan service worker dan
  selalu diambil dari server, supaya tamu tidak melihat versi lama dengan gambar yang sudah hilang
  (`lib/invitation-path.ts`).
- `navigator.storage.persist()` diminta saat pairing. Aplikasi dipasang ke layar utama.
- **Pembaruan aplikasi hanya manual** (`registerType: 'prompt'`): tidak pernah ganti versi otomatis saat acara. Versi tampil di footer.
- Layar **Uji Kesiapan Perangkat**: daftar tamu ter-cache (jumlah + rev), kamera berfungsi, penyimpanan persisten aktif, jam sinkron, outbox kosong, versi sama dengan server. Dijalankan di H-1.
- Wake Lock API menjaga layar tetap menyala di halaman scanner.
- **Cadangan kertas**: admin bisa ekspor daftar tamu (urut nama, kolom centang) untuk dicetak sebagai jaring pengaman terakhir.

### 6.6 Laptop

Aplikasi yang sama (PWA). Dua tampilan: **Pusat Kontrol** (dashboard, antrean duplikat, daftar perangkat) dan **Meja Bantuan** (cari nama dengan keyboard, tambah walk-in). Scanner USB yang bekerja seperti keyboard didukung lewat kolom input kode yang selalu fokus.

### 6.7 Versi kontrak sinkronisasi

Skema database, bentuk data API, dan format penyimpanan IndexedDB di HP bisa berubah selama pengembangan. Agar HP penjaga yang masih menjalankan aplikasi lama tidak gagal diam-diam:

- `packages/shared` memuat konstanta `SYNC_PROTOCOL_VERSION` (bilangan bulat). Perangkat mengirimnya di header `X-Sync-Version` pada setiap request `/device/*` dan `/sync/*`. Server mengumumkan `min_supported` di respons snapshot.
- Versi di bawah `min_supported` ditolak dengan `426 { code: "APP_OUTDATED", min_version }`. Perangkat menampilkan banner "Perbarui aplikasi" di luar layar scanner.
- **Versi lama tidak boleh kehilangan data.** Meski sinkronisasi ditolak, perangkat tetap bisa scan offline dan `outbox` tidak dihapus. Setelah aplikasi diperbarui, `outbox` dikirim seperti biasa.
- Perubahan kontrak sebisa mungkin **aditif** (field baru yang boleh diabaikan klien lama) dan tidak menaikkan versi. Versi dinaikkan hanya untuk perubahan yang merusak. Server menerima versi sekarang dan satu versi sebelumnya selama masa transisi.
- Perubahan struktur Dexie memakai `version(n).upgrade()` yang memindahkan `outbox` apa adanya. Ini wajib punya tes.
- Halaman Perangkat di admin menampilkan versi aplikasi dan versi protokol tiap perangkat, dan Uji Kesiapan Perangkat menandai perangkat yang tertinggal.
- Skema Zod di `packages/shared` dipakai server dan klien sekaligus. Ada tes kontrak yang gagal bila bentuk payload `push`/`snapshot` berubah tanpa menaikkan versi yang sesuai.

## 7. Dashboard hari-H

`GET /dashboard/checkin`, disegarkan tiap 5 detik di laptop:
- Undangan masuk / total, **total orang hadir** (kebutuhan katering), kartu souvenir terbagi.
- Rincian per kelompok dan per gerbang; hadir vs RSVP hadir.
- 20 check-in terbaru; jumlah duplikat yang menunggu review.
- Per perangkat: nama, terakhir sync, `pending_outbox`. Perangkat dengan outbox menumpuk atau lama tidak sync diberi tanda.

## 8. Pesan WhatsApp / Instagram

- Tombol per tamu per acara membuka `https://wa.me/<hp>?text=<pesan>` dengan template event itu. Setelah dibuka, tamu bisa ditandai terkirim (`guest_events.sent_at`).
- Tamu tanpa HP: tombol **Salin pesan** + **Buka DM Instagram**. Instagram tidak bisa dikirim otomatis.
- Link personal: `https://domain/u/KODE`. Di fase awal halaman ini adalah e-ticket (QR + nama + acara + jam sesi + tombol unduh PNG); setelah fase 5 menjadi undangan lengkap.
- E-ticket digambar di browser dari `KODE` pada URL sehingga tetap ringan dan terbuka di sinyal lemah.
- Filter admin: belum dikirim / sudah dikirim / hanya Instagram / per kelompok.

## 9. Auth dan keamanan

- Admin: email + password (argon2id), cookie `HttpOnly; Secure; SameSite=Lax`, token acak 32 byte (yang disimpan hanya hash), sesi 30 hari bergeser. Rate limit login. Tanpa register publik; dua admin di-seed dari CLI.
- Perangkat: admin membuat kode pairing sekali pakai → perangkat menukar dengan token panjang yang hanya diterima `/device/*` dan `/sync/*`. Bisa dicabut dari admin (cek di tiap request, jadi HP hilang langsung ditolak).
- Kode tamu 6 karakter dari 32 simbol (≈10⁹ kombinasi); `/public/ticket/:code` dibatasi rate limit. Isi publik sengaja minim (tanpa HP/IG).
- Link/QR yang diteruskan tamu ke orang lain tidak dicegah; konsekuensinya hanya duplikat yang ditandai.
- Data pribadi (HP, IG) tidak masuk snapshot perangkat penjaga.
- VPS: SSH key saja, ufw buka 80/443/ssh, update keamanan otomatis, `.env` tidak masuk git.

## 10. Deploy dan operasional

```
Cloudflare (proxy, cache aset statis, bypass /api/*)
   └─ VPS (Singapura/Jakarta)
        ├─ edge (Caddy)        TLS + routing per domain, satu-satunya yang membuka port 80/443
        ├─ stack prod          web (Caddy: file statis + /api → api), api (Node 24), postgres
        ├─ stack staging       sama seperti prod, database terpisah
        └─ backup              cron: pg_dump | gzip → rclone → Cloudflare R2 (belum dibuat)
```

Detail dan perintahnya ada di [deploy.md](deploy.md).

- Dua stack terpisah di VPS yang sama: **produksi** dan **staging** (`staging.domain`), masing-masing database sendiri.
- Migrasi Drizzle dijalankan saat api start. `GET /api/health` dipantau UptimeRobot (notifikasi ke HP).
- Backup harian; tiap jam pada H-1 sampai H+1. **Uji restore** minimal sekali sebelum Maret dan sekali lagi di H-7.
- Log: pino ke stdout, rotasi log Docker.
- CI (GitHub Actions): typecheck, lint, test, build. Deploy awal manual lewat skrip `deploy/deploy.sh`.
- Spek awal: 2 vCPU, 2–4 GB RAM.
- Domain: **belum dipilih**; dibeli lebih dulu supaya staging/produksi bisa disiapkan.

## 11. Pengujian

| Jenis | Isi |
|---|---|
| Unit | Logika sync dan status check-in sebagai modul murni (tanpa DB/jaringan). |
| **Property test** | Untuk urutan kedatangan event acak, status akhir `(primary, duplikat, pax)` selalu sama (konvergen). Kirim ulang event tidak mengubah hasil. |
| Integrasi | API + Postgres sungguhan (Testcontainers). |
| E2E offline | Playwright dengan `context.setOffline(true)`: buka aplikasi, scan, matikan/nyalakan jaringan, pastikan outbox terkirim. |
| Beban | k6: 4 perangkat sync + ratusan pembuka e-ticket bersamaan. |
| Simulasi | Latihan penuh 500 tamu dengan internet dimatikan (Januari–Maret) + latihan restore backup. |

## 12. Fase dan target (perkiraan)

| Fase | Isi | Target perkiraan |
|---|---|---|
| 1 | Fondasi: repo, CI, Postgres + migrasi, auth admin, deploy VPS + staging, domain | pertengahan Nov 2026 |
| 2 | Tamu: CRUD, kelompok + sesi, acara, impor/ekspor CSV, template pesan, tombol WhatsApp/Instagram | awal Des 2026 |
| 3 | **Scanner + check-in offline**, perangkat + pairing, dashboard, duplikat, Uji Kesiapan | akhir Des 2026 |
| 4 | E-ticket, RSVP (resepsi) | Jan 2027 |
| 5 | Editor konten + desain undangan, termasuk buku ucapan | Jan–Feb 2027 |
| 6 | Vendor, amplop/hadiah | Feb–Mar 2027 |
| — | **Uji nyata fase 3** (simulasi, internet mati, restore) paralel dengan fase 4–6 | Jan–Mar 2027 |

Tanggal di atas adalah perkiraan awal dan akan disesuaikan dengan kecepatan kerja nyata.

### Pembekuan skema (H-30)

Mulai **21 April 2027** (H-30) bagian check-in dan sinkronisasi dibekukan:

- Yang dibekukan: tabel `checkin_events`, `checkin_reviews`, kolom `guests` yang ikut dalam snapshot, endpoint `/device/*` dan `/sync/*`, serta aplikasi scanner.
- Setelah itu hanya **perbaikan bug**, tidak ada fitur baru dan tidak ada perubahan kontrak. Semua perbaikan melewati staging dan uji E2E offline sebelum naik produksi.
- Versi aplikasi scanner terakhir dipasang di semua perangkat paling lambat **7 Mei 2027** (H-14), lalu dijalankan Uji Kesiapan Perangkat.
- Modul lain (vendor, amplop, konten undangan) tetap boleh berubah setelah pembekuan, selama migrasinya aditif, tidak menyentuh tabel yang dibekukan, dan sudah dicoba di staging dengan salinan data produksi serta backup yang baru.
- Sebelum pembekuan, perubahan skema bebas selama lewat migrasi. Kalau masih data uji, riwayat migrasi boleh dirapikan ulang.

## 13. Risiko yang diketahui

| Risiko | Mitigasi |
|---|---|
| Jam HP salah | Offset terhadap jam server; jam mentah disimpan (§6.4). |
| Chrome menghapus data lokal / tab dimatikan | `storage.persist()`, PWA terpasang, Wake Lock, Uji Kesiapan di H-1. |
| Pembaruan aplikasi saat acara | Pembaruan hanya manual; versi ditampilkan. |
| Kamera sulit membaca di tempat gelap | Kode pendek = QR kecil dan sederhana; input kode manual + cari nama; uji di venue. |
| Duplikat antar gerbang | Dibagi per gerbang; antrean review admin. |
| VPS mati | Uptime monitor, backup per jam di H-1..H+1, scanner tidak bergantung server saat acara. |
| Cadangan terakhir | Daftar tamu cetak. |
| Aplikasi di HP tertinggal dari server setelah perubahan kontrak | Versi protokol + `426 APP_OUTDATED`, `outbox` tidak pernah dihapus, pembekuan H-30, versi final terpasang H-14 (§6.7, §12). |

## 14. Catatan implementasi fase 1

Selisih antara rancangan di atas dan yang benar-benar dibangun di fase 1:

- **Skema:** baru `admins`, `admin_sessions`, `settings`. Tabel lain dibuat di fasenya masing-masing lewat migrasi Drizzle.
- **Belum dipasang:** shadcn/ui (fase 2), service worker/PWA dan Dexie (fase 3), backup otomatis (menunggu VPS dan R2).
- **Versi yang terpasang** (ditentukan installer saat itu): Node 24, pnpm 12, TypeScript 7, Vite 8, Vitest 5, Hono 4, Drizzle 0.45, Postgres 17.
- **Auth admin:** cookie `session` (di production `__Host-session`, `Secure`), pembatas login di memori (5 gagal per email dan 20 per IP dalam 15 menit), pemeriksaan header `Origin` untuk request yang mengubah data.
- **Path admin di web:** `/admin` (beranda) dan `/admin/masuk` (login). `/` mengarah ke `/admin`.
- **Alat:** Biome (lint + format), CI GitHub Actions (belum pernah dijalankan di GitHub).

### Fase 2 (tamu, kelompok, acara, impor)

- **Tabel baru:** `events`, `message_templates`, `guest_groups`, `group_sessions`, `guests`, `guest_events`, urutan `guest_rev_seq`. Yang belum dibuat sampai fasenya: `devices`, `checkin_events`, `rsvps`, `guestbook`, vendor, dan amplop.
- **`guests.code`** bertipe `text` dengan constraint `length = 6` (bukan `char(6)`), agar tidak ada padding spasi. Boleh `NULL` untuk tamu walk-in sampai disinkronkan.
- **`guests.rev`** dinaikkan lewat `nextval` setiap tamu diubah, dihapus, atau dipulihkan (dilakukan di kode, bukan trigger).
- **Impor CSV:** kolom `nama_undangan` wajib; `hp` atau `instagram` salah satu harus ada; `acara` berisi slug dipisah `;` dan kosong berarti semua acara; kelompok yang belum ada dibuat otomatis. Duplikat dideteksi dari HP atau Instagram yang sama (terhadap tamu aktif dan antarbaris di berkas). Pemisah koma atau titik koma dikenali otomatis. Ekspor menambahkan kolom `kode` dan `link`, dan sel yang diawali `= + - @` diberi awalan `'` agar tidak dibaca sebagai rumus.
- **Template pesan:** variabel `{panggilan} {link} {acara} {tanggal} {jam_sesi}`. Baris yang hanya berisi variabel kosong dibuang (mis. "Waktu: " bila acara belum punya jam). Template kosong berarti memakai template bawaan.
- **Tautan pesan:** `https://wa.me/<hp>?text=…` untuk WhatsApp. Untuk Instagram dipakai `https://ig.me/m/<username>` (membuka DM) dan teks disalin ke clipboard. Format `ig.me` belum pernah saya uji pada akun sungguhan.
- **UI:** tanpa shadcn/ui. Komponen dasar ditulis sendiri bergaya shadcn-admin dan modal memakai elemen `<dialog>` bawaan browser. Alasannya: lebih ringan dan tidak ada komponen yang tidak dipakai.
- **Zona waktu admin:** input jam di formulir dianggap WIB (UTC+7) dan disimpan sebagai UTC.
- **Kelompok disederhanakan** (migrasi 0003): kolom `gate` dan `sort_order` dihapus karena tidak dipakai scanner; daftar kelompok diurutkan menurut nama. Jam sesi di formulir hanya jam (`<input type="time">`); tanggalnya diambil dari `events.starts_at` saat disimpan, jadi acara tanpa tanggal mulai belum bisa diberi jam sesi.
- **Kuota diganti rombongan** (migrasi 0005–0006): kolom `quota`, `full_name`, `note` dihapus dari `guests`, ditambah `is_rombongan`. Tamu lama dengan kuota > 1 otomatis menjadi rombongan. Snapshot/push berubah bentuk, jadi `SYNC_PROTOCOL_VERSION` dan `MIN_SUPPORTED` naik ke 2: perangkat dengan aplikasi lama menerima `426 APP_OUTDATED` dan harus memperbarui (antrean outbox-nya tidak hilang). Dexie tidak berubah (kolom yang dihapus tidak diindeks). Kolom CSV: `nama_lengkap`, `kuota`, `catatan` dihapus; `rombongan` (ya/tidak) ditambah. Dashboard tidak lagi menampilkan "orang / kuota".
- **Acara disederhanakan** (migrasi 0004): kolom `notes` dan `sort_order` dihapus. Acara diurutkan menurut `starts_at`, lalu nama; acara check-in aktif yang dipakai scanner adalah yang paling awal mulainya.

### Fase 3 (scanner, check-in offline, dashboard)

**Tabel baru:** `devices`, `checkin_events` (log yang hanya bertambah, id dibuat perangkat), `checkin_reviews`. Migrasi 0002.

**Alur penjaga** (keputusan baru, belum ada di rancangan awal):
- Scan **langsung mencatat** check-in 1 orang untuk tamu biasa. Untuk tamu rombongan, layar meminta jumlah orang dulu dan check-in baru dicatat setelah diisi. Penjaga mengubah jumlah atau membatalkan dalam 2 menit, dari layar hasil atau panel "Terakhir masuk". Setelah itu hanya admin.
- Hasil layar penuh berlatar lembut: hijau (masuk), amber (sudah masuk, dengan jam dan perangkat), merah (tidak valid), biru langit dengan ikon kilau untuk VIP. Menutup sendiri setelah 1,5 detik (masuk), 3,5 detik (sudah masuk, tidak valid), atau 6 detik (VIP). Tampilan kini kartu admin di latar bertint; VIP berlatar biru langit (lihat `docs/design.md`). Getar dan nada berbeda per hasil, bisa dimatikan.
- Laptop adalah perangkat terdaftar biasa (UI yang sama). Kolom cari difokuskan otomatis di perangkat dengan keyboard sehingga scanner USB (yang mengetik seperti keyboard) langsung bekerja.
- Pairing: admin membuat perangkat dan mendapat kode 8 karakter (sekali pakai, hanya tampil sekali; sejak 13 Nov 2026 tanpa batas waktu, lihat §14 "Kode pairing tanpa batas waktu"). Token perangkat disimpan di IndexedDB, bukan cookie. Perangkat yang dicabut baru tahu setelah online.

**Protokol** (`SYNC_PROTOCOL_VERSION = 2`, `MIN_SUPPORTED = 2`; naik dari 1 saat kuota diganti rombongan, lihat di bawah): header `x-sync-version` wajib; versi terlalu lama dijawab `426 APP_OUTDATED`; perangkat dicabut dijawab `401 DEVICE_REVOKED`. Rute: `POST /device/pair`, `GET /sync/snapshot?sinceRev&sinceSeq`, `POST /sync/push`; admin: `/admin/devices`, `/admin/checkins/{dashboard,review,resolve,log,:id/undo,:id/pax}`. Snapshot tidak memuat HP atau Instagram.

**Hal yang ditemukan lewat pengujian dan dikoreksi dari rancangan awal** (semuanya punya tes):
1. **`seq` bisa tidak berurutan dengan urutan commit** bila beberapa HP menulis bersamaan, sehingga perangkat yang menarik `seq > terakhir` bisa melewatkan event selamanya. Semua penulisan log check-in sekarang diserialkan dengan advisory lock. Tes konkurensi terbukti gagal bila kunci dimatikan.
2. **Perangkat "lupa" check-in miliknya sendiri** bila `push` berhasil tetapi `pull` gagal: scan ulang tamu yang sama jadi duplikat. Event terkirim sekarang tetap di outbox (`sentAt`) sampai terlihat di data server.
3. **Dua event di milidetik yang sama** (mis. check-in lalu undo) bisa tertukar urutannya di outbox karena id acak, dan server menolak undo yang tiba sebelum targetnya. `createdAt` sekarang naik ketat.
4. **Pembaca QR gagal diam-diam** di peramban tanpa `BarcodeDetector` bawaan. Ponyfill `barcode-detector` gagal ("Failed to allocate ... bytes in WASM memory") di build produksi kita, padahal `zxing-wasm` dipakai langsung berfungsi. Ponyfill dibuang; `readBarcodes` dipanggil langsung. Mesin bawaan sekarang diuji dengan satu panggilan nyata dulu (ada tidak berarti berfungsi). Halaman **Uji Kesiapan** punya butir "Pembaca QR" yang membaca QR contoh tertanam, jadi masalah semacam ini ketahuan di H-1 pada tiap perangkat.

**Tambahan:** halaman Perangkat, dashboard Check-in (disegarkan tiap 5 detik, antrean duplikat dengan "abaikan" atau "gabungkan jumlah", koreksi admin tanpa batas waktu, riwayat lengkap), daftar tamu cetak (`/admin/tamu/cetak`) sebagai cadangan kertas, PWA (service worker, manifest, ikon, pembaruan hanya dengan konfirmasi penjaga).

**Pengujian:** 142 tes API (termasuk properti konvergensi pemecah status: 200 log acak × 25 urutan, idempotensi, konkurensi), 37 tes logika perangkat (IndexedDB tiruan), dan `pnpm e2e` (lihat `e2e/README.md`) yang menjalankan dua "HP" di Firefox headless, mematikan server, dan membuka aplikasi tanpa server sama sekali.

**Belum teruji** (butuh perangkat fisik): kamera sungguhan dan pembacaan QR dari layar HP tamu, Chrome Android (mesin QR bawaan, getar, suara, senter, kunci layar), iPhone, dua HP fisik di venue, beban 1000 tamu dengan 4 perangkat (k6), uji restore backup.

### Fase 4 (e-ticket, RSVP)

**Tabel baru:** `rsvps` (kunci `guest_id` + `event_id`, status `hadir | tidak_hadir | ragu`, `pax`) dan `guestbook` (`guest_id` menjadi NULL bila tamunya dihapus permanen). Migrasi 0007. Tidak ada tipe enum Postgres; status memakai `text` + `CHECK`, seperti tabel lain.

**Halaman tamu `/u/KODE`** (tanpa login): tiket QR yang digambar di perangkat (hanya bila ada acara `checkin_enabled` yang diundang), kartu per acara yang diundang (tanggal, jam sesi kelompok atau jam acara, tempat, peta), kartu RSVP untuk acara `has_rsvp`, Tiket terakhir disimpan di `localStorage` per kode, jadi QR tetap terbuka saat sinyal hilang. Gaya halaman memakai token desain admin; desain undangan menyusul di fase 5.

**RSVP:** jawaban boleh diubah sampai sehari sebelum acara (upsert; lihat "Batas RSVP" di bawah). Jumlah orang hanya ditanyakan untuk tamu **rombongan** yang menjawab hadir; tamu biasa selalu 1 dan "tidak hadir" selalu 0. Hanya tamu yang diundang ke acara itu yang bisa menjawab, dan hanya acara dengan `has_rsvp`.

**Ucapan dipindah ke fase 5** (keputusan: buku ucapan yang bisa dibaca tamu lain lebih cocok menjadi bagian undangan). Di fase 4 hanya **API dan tabelnya** yang ada; tampilan tamu dan menu admin dikerjakan sebagai slice pertama fase 5 (lihat di bawah). Aturan yang sudah dipasang: ucapan hanya bisa dikirim dari tautan pribadi (kode tamu wajib), nama bawaan = nama undangan (boleh diganti), daftar publik hanya memuat yang tidak disembunyikan dan terbaru dulu. Admin mempelai bisa **membalas** (balasan tampil di bawah ucapan), menyembunyikan, dan menghapus.

**API publik** (`/api/v1/public`, dua pembatas per IP, 15 menit): `GET /ticket/:code`, `POST /rsvp`, `GET /guestbook`, `POST /guestbook`. Tebakan kode salah dibatasi 300 kali (semula 30; satu gedung bisa berbagi satu IP) (setelah itu semua permintaan IP itu ditolak 429, termasuk kode benar); kiriman RSVP dan ucapan dibatasi 20 kali. Respons tiket tidak memuat HP/Instagram dan memakai `Cache-Control: no-store`. Pembatas hidup di memori proses, seperti pembatas login.

**Admin:** menu RSVP (rekap hadir/tidak hadir/belum pasti/belum menjawab beserta jumlah orang, filter status dan nama) . Dashboard check-in menampilkan "orang hadir / N RSVP hadir" bila acara check-in memakai RSVP. Modal QR di daftar tamu punya tautan ke halaman undangan tamu.

**Pengujian:** 161 tes API (tiket, RSVP, API ucapan publik dan admin, pembatas, dashboard) dan 44 tes web (termasuk cache tiket). Tampilan halaman tamu diperiksa di Firefox headless dengan API palsu; belum diuji di HP sungguhan.

### Fase 5 (editor konten dan desain undangan): selesai

**Keputusan (21 Okt 2026):**
- **Bagian undangan tahap pertama:** profil mempelai + cerita, galeri foto, amplop digital (rekening bank dan e-wallet), FAQ + wishlist hadiah, ditambah buku ucapan.
- **Media:** foto dan musik diunggah admin lewat editor dan disimpan di server VPS (bukan file statis di repo, bukan tautan eksternal). Perlu pengecilan gambar dan penyimpanan yang ikut dibackup.
- **Gaya visual:** admin dan scanner bergaya shadcn-admin (tema netral shadcn/ui); halaman tamu punya gaya majalah sendiri (`guest.css`).
- **Urutan kerja:** (1) buku ucapan + balasan admin, (2) rangka undangan berbagian di `/u/KODE`, (3) editor konten per bagian. Tabel konten dirinci saat tiap bagian dikerjakan (aturan tetap: tabel biasa, `sort_order`, tanpa `wedding_id`).

**Selesai (slice 1):** buku ucapan tampil di halaman tamu (tulis ucapan dengan nama bawaan nama undangan, daftar terbaru dulu dengan balasan mempelai, muat lebih banyak) dan menu **Ucapan** di admin (balas, ubah balasan, sembunyikan, hapus, filter tampil/disembunyikan). Navigasi admin sekarang menjadi hamburger di bawah 1280px karena sudah ada sembilan menu; header memakai lebar `max-w-7xl` dan nama pengguna disembunyikan di bawah 1536px.

**Selesai (slice 2): sistem media, profil mempelai, dan cerita.** Migrasi 0008 (`media`) dan 0009 (`couple_profiles`, `story_items`).
- **Media:** admin mengunggah JPEG/PNG/WebP (maks. 25 MB); server menyimpan dua berkas WebP per gambar di `MEDIA_DIR/<id>/` (`large.webp`, `thumb.webp`) dan satu baris di `media`. **Keputusan: foto tidak boleh dikompres sampai detailnya hilang.** `large` mempertahankan resolusi asli (dibatasi hanya bila sisinya lewat 8000 px) dengan WebP near-lossless; selisih piksel terhadap aslinya di bawah 1 dari 255. WebP berlossy biasa, bahkan kualitas 95, masih memberi selisih 2-5 (pengukuran di sesi ini), jadi tidak dipakai. **Diubah 27 Nov 2026:** unggahan JPEG kini disimpan apa adanya sebagai `large.jpg` (kolom `media.format`): data gambarnya disalin byte demi byte, hanya segmen metadata (EXIF/XMP/IPTC, komentar, pratinjau tertempel) yang dibuang dan satu tag orientasi disisakan (`services/jpeg-clean.ts`); profil warna ICC dipertahankan. Proses foto 24 MP turun dari ±7 detik (sebelumnya 68 detik dengan effort WebP bawaan) ke ±0,06 detik, berkas tetap seukuran aslinya, kualitas identik. PNG/WebP tetap jadi WebP near-lossless (`effort: 0`). Catatan lama: berkas WebP bisa 2-3x lebih besar dari JPEG asli; bila halaman tamu terasa lambat di sinyal lemah, tambahkan varian sedang untuk tampilan inline dan simpan `large` untuk perbesaran. `thumb` (480 px, berlossy) hanya untuk pratinjau admin. EXIF dibuang (termasuk lokasi GPS) dan orientasi diterapkan; batas piksel masukan 50 juta mencegah bom dekompresi.
- **Penyajian:** `GET /media/:id/(large|thumb).webp` tanpa login, di luar `/api`, dengan `Cache-Control: immutable` karena id tidak pernah berubah isinya. Caddy dan Vite meneruskan `/media`; service worker tidak boleh mengalihkannya ke `index.html`.
- **Kepemilikan:** satu gambar dimiliki satu tempat. Kolom foto baru wajib didaftarkan di `MEDIA_USERS` (`services/media.ts`) agar gambar yang masih dipakai tidak bisa dihapus (409), dan setiap penggantian atau penghapusan harus memanggil `discardMedia`. Gambar yang diunggah tetapi tidak pernah disimpan disapu server saat ada unggahan baru bila lebih tua dari satu jam.
- **Profil mempelai:** satu baris per peran (`groom`, `bride`): nama lengkap, panggilan, orang tua, perkenalan, Instagram, foto. **Cerita:** butir berurutan (`sort_order`) dengan label waktu bebas, judul, isi, dan foto; urutan diatur dengan tombol naik/turun lewat `PUT /story/order` yang harus memuat semua id.
- **Admin:** menu **Undangan** (`/admin/undangan`) berisi tab Mempelai, Cerita, Galeri, Amplop, FAQ, Wishlist, Susunan, dan Ucapan menjadi tab baru. **Tamu:** `/u/KODE` hanya tiket, info acara, dan RSVP; Mempelai, Cerita, Galeri, Amplop digital, Wishlist, Tanya jawab, dan buku ucapan ada di `/u/KODE/undangan`. `GET /public/invitation` (tanpa kode, cache 30 detik) mengisi bagian-bagian itu; foto ditampilkan tanpa dipotong dan dimuat malas.
- **Amplop digital:** tabel `gift_accounts` (jenis `bank` atau `ewallet`, penyedia, atas nama, nomor, gambar QR opsional seperti QRIS yang terdaftar di sistem media). Tamu menyalin nomor dengan satu ketukan. Nomor rekening ikut dikirim ke publik lewat `/public/invitation` karena memang untuk dibagikan.
- **Sampul dan susunan:** tabel `invitation_cover` (satu baris: foto dan kalimat pembuka) dan `invitation_sections` (kunci bagian, urutan, tampil/sembunyi; bagian tanpa baris memakai urutan bawaan dan tampil). Sampul di `/u/KODE/undangan` menampilkan foto, tanggal acara paling awal (otomatis dari tabel acara), dan kalimat pembuka; tanpa gerbang "Buka undangan" agar tamu langsung melihat isi. Bagian yang diizinkan tampil tetap dilewati bila belum ada isinya. Buku ucapan menjadi salah satu bagian yang bisa diurutkan.
- **FAQ dan wishlist:** tabel `faq_items` (pertanyaan, jawaban) dan `wishlist_items` (nama, keterangan, tautan http(s) opsional, foto opsional, `quantity` jumlah dibutuhkan; terpenuhi bila total pilihan tamu >= `quantity`). Tamu memilih hadiah dari halamannya (tabel `wishlist_claims`, satu baris per tamu per hadiah, jumlah 1+). Sisa = `quantity - total pilihan`; pemeriksaan dilakukan di dalam transaksi dengan baris hadiah dikunci (`for update`) agar dua tamu yang memilih bersamaan tidak sama-sama lolos untuk unit terakhir. Tidak ada isian manual "sudah diberikan": satu-satunya sumber terpenuhi adalah pilihan tamu (admin bisa melepas pilihan, atau menaikkan `quantity` bila perlu). Rute: `GET /public/claims/:code` (pilihan milik tamu itu saja) dan `POST /public/claims` (quantity 0 = melepas), keduanya memakai kode tamu dan pembatas kiriman. Admin melihat nama pemilih dan bisa melepas pilihan; respons publik tidak memuat nama. Tamu melihat FAQ sebagai daftar yang bisa dibuka-tutup.
- **Galeri:** tabel `gallery_items` (satu gambar hanya sekali, urutan lewat `sort_order`). Admin memilih banyak foto sekaligus; tiap foto diunggah ke sistem media lalu dipasang ke galeri. Tamu melihat kisi thumbnail dan membuka resolusi penuh (`large`) di pemutar layar penuh.
- **Deploy:** volume Docker `media` di `/data/media` (harus ikut backup), `sharp` dipasang di image API seperti argon2 (musl, sudah dicoba di Alpine), lihat `docs/deploy.md`.
- **Pengujian:** 183 tes API (22 baru untuk media dan undangan, termasuk perbandingan piksel dan EXIF) dan uji peramban terisolasi (API port 3101, database `wedding_e2e`): unggah foto 3200x2400 lewat form, simpan profil dan cerita, urutan, halaman tamu menampilkan gambar 3200x2400 penuh, hapus cerita menghapus foto.

### Fase 6 (vendor, amplop/hadiah): selesai

- **Hadiah masuk** (`/admin/hadiah`, API `/api/v1/admin/received-gifts`): tabel `received_gifts`, bukan `gifts` seperti di sketsa skema, agar tidak tertukar dengan rekening amplop digital (`gift_accounts`) di undangan. Jenis `amplop` (tunai), `transfer`, dan `barang`; amplop dan transfer wajib bernominal bulat (rupiah, maksimal Rp 10 miliar), barang wajib bernama dan tidak bernominal (dijaga juga oleh batasan database). Pemberi boleh tamu terdaftar (`guest_id`, nama terisi otomatis dan boleh diubah) atau diketik bebas; nama disimpan sendiri sehingga catatan tetap utuh bila tamunya dihapus. Tanggal diterima bawaan hari ini (WIB). Penanda `thanked_at` untuk ucapan terima kasih, ringkasan (total amplop, transfer, jumlah barang, belum dibalas) dihitung dari seluruh catatan tanpa terpengaruh filter. Pencatat (`recorded_by`) diambil dari sesi admin. Ekspor CSV di `GET /received-gifts/export.csv` mengikuti filter yang sama dengan daftar (kolom: tanggal, pemberi, jenis, nominal angka polos agar bisa dijumlah, barang, catatan, sudah dibalas, tanggal dibalas WIB, pencatat; BOM UTF-8; sel berawalan `= + - @` dinetralkan seperti ekspor tamu). Belum ada kaitan ke wishlist.

- **Vendor** (`/admin/vendor`, API `/api/v1/admin/vendors`): tabel `vendor_categories`, `vendors`, `vendor_payments` sesuai sketsa. Kandidat dikelompokkan per kategori; indeks unik parsial `one_selected_vendor_per_category` menjamin paling banyak satu vendor terpilih per kategori, dan memilih satu melepas yang lain dalam satu transaksi (dua permintaan bersamaan tidak pernah menghasilkan dua terpilih). Pindah kategori melepas status terpilih. Hapus vendor bersifat lunak (`deleted_at`, sekaligus dilepas dari terpilih); kategori hanya bisa dihapus bila tidak ada vendor aktif. Nilai uang bilangan bulat rupiah (maksimal Rp 100 miliar). Status bayar dihitung, tidak disimpan: `belum` / `sebagian` / `lunas` dari jumlah pembayaran terhadap nilai kontrak (kosong bila belum ada kontrak). Ringkasan (total kontrak, dibayar, sisa) hanya menghitung vendor terpilih; sisa tidak pernah negatif. Kategori umum (katering, dekorasi, dst.) bisa ditambahkan sekali klik tanpa menggandakan yang sudah ada. Header admin kini punya baris menu kedua agar sepuluh menu tidak meluap.

### Desain ulang halaman undangan: "pemutaran perdana" (10 Nov 2026)

- **Keputusan:** `/u/KODE/undangan` disusun seperti sebuah film, menggantikan majalah vintage. Pemilik memilih arah ini dari tiga mockup (moodboard dari screenshot Dribbble dan Pinterest asli), karena foto pertama tampil selayar penuh. Sebelumnya dua arah ditolak: majalah editorial, dan minimalis gelap (terlalu gelap, kosong, huruf tanpa karakter).
- **Acuan:** pin Pinterest undangan poster film ("The Wedding Day", "Coming soon", tiket bioskop), Dribbble Agemandi (situs dokumenter), Tarkovsky film site, Lumière (Levian Arta), dan OkCrowe.
- **Urutan:** poster hitam putih selayar penuh (persembahan keluarga, judul nama, blok kredit, "Tayang 21 · 05 · 2027", nama tamu), sinopsis, jadwal tayang (hitung mundur, tiap acara sebagai penayangan), tiket bioskop berisi QR sungguhan + RSVP, pemeran utama, kisah sebagai adegan naskah ("Adegan 01 · Int. Ruang kuliah") dengan foto letterbox 2.39:1 dan subtitle, cuplikan berupa film strip yang digeser ke samping, tanda kasih, info penonton (FAQ), ucapan, dan kredit akhir ditutup "Tamat".
- **Gaya:** bagian gelap (`.reel`, token ink/paper dibalik) dan terang (`.sand`, kertas program bioskop) berselang supaya halaman tidak suram. Huruf Bebas Neue, Cormorant Garamond, dan Courier Prime; aksen `ember #a5532f`. Foto poster dan pemeran hitam putih, foto adegan hangat. Gerak hanya di poster (foto mendekat, judul naik) dan menghormati `prefers-reduced-motion`.
- **Kode:** kelas `.film` di `guest.css`; komponen di `pages/ticket/issue/`. Isi contoh di `content.ts` mendapat `place` per adegan dan `credits` (peran dan nama). Paket huruf Newsreader dan Special Elite dibuang. Isi masih statis, belum dari database.
- **Foto contoh:** `issue/photos.ts` memakai `src/assets/contoh/foto-1..5.jpg` bila ada (dibaca lewat `import.meta.glob`), dan gambar SVG pengganti bila tidak. Folder itu dan `reference-foto/` ada di `.gitignore` karena berisi foto pasangan lain sebagai acuan gaya; jangan di-commit, dan ganti dengan foto mempelai sebelum undangan dibagikan.

### Tampilan HP seperti aplikasi

- Admin di bawah breakpoint `xl`: bilah tab bawah (Beranda, Tamu, Check-in, Undangan, dan tombol Lainnya yang membuka lembar berisi menu sisanya serta tombol Keluar); header atas hanya logo. Di layar lebar (`xl` ke atas) menu berupa **sidebar kiri** selebar 16rem yang dikelompokkan (Beranda; Tamu & undangan; Hari-H; Keuangan; Pengaturan, nama admin, dan Keluar di bawah), menggantikan baris menu di header yang meluap setelah menu bertambah jadi sebelas.
- `Dialog` di bawah `md` menjadi lembar yang naik dari bawah (animasi singkat, hormat `prefers-reduced-motion`), selebar layar, dengan baris tombol terakhir formulir menempel di bawah.
- Semua tabel admin (Tamu, Kelompok, Perangkat, RSVP, keempat tabel Check-in, dan pratinjau impor CSV) menjadi kartu di HP lewat kelas `table-cards` dan atribut `data-label`; hanya halaman cetak daftar tamu yang tetap berupa tabel lebar.
- Halaman tamu: bilah bawah Tiket | Undangan menggantikan tautan "Kenali kami" dan "Kembali ke tiket".
- Penyesuaian sentuhan: `viewport-fit=cover` dengan `env(safe-area-inset-*)`, tombol kecil 44px di HP, isian 16px agar iOS tidak memperbesar layar, kotak centang 44px.

### Pengingat RSVP

- Halaman RSVP punya tombol **Kirim pengingat** bila masih ada tamu yang belum menjawab. Dialognya menampilkan tamu yang belum menjawab dan punya nomor HP, masing-masing dengan tombol **Buka WhatsApp** (pesan terisi dari template pengingat, admin menekan kirim sendiri) yang sekaligus menandai `guest_events.reminded_at`. Tamu yang hanya punya Instagram dihitung terpisah dan dikirim manual dari menu Tamu. Yang sudah diingatkan disembunyikan secara bawaan, bisa dikirim lagi atau ditandai ulang.
- Template pengingat per acara disimpan di server (tabel `reminder_templates`, migrasi 0031; tidak ada baris = `DEFAULT_REMINDER_TEMPLATE`, variabel sama dengan pesan undangan) dan disunting di Pengaturan → Pesan WhatsApp → tab **Pengingat RSVP** (hanya acara ber-RSVP) lewat `PUT /events/:id/reminder`, berdampingan dengan pesan undangan dan pratinjaunya. Dialog pengingat hanya menampilkan contoh pesan dan tautan ke sana. `GET /rsvps` kini memuat kode, HP, kelompok, dan `remindedAt` per tamu; hanya untuk admin.

### Kalender dan siaran langsung

- **Tambah ke kalender:** kartu acara di `/u/KODE` punya tombol yang mengunduh berkas `.ics` (dibuat di peramban tamu, `apps/web/src/lib/ics.ts`: UTC, teks dinetralkan, baris dilipat 75 byte, pengingat sehari sebelumnya, UID tetap `<id acara>@hasri-ramli` agar impor ulang memperbarui). Memakai jam sesi kelompok tamu bila ada, jika tidak jam acara; tombol tidak tampil bila acara belum punya waktu mulai.
- **Siaran langsung:** `invitation_cover` kini juga memuat `live_url` (wajib https) dan `live_note`. Diatur di tab Susunan; hanya tampil bila tautannya diisi. Sejak 22 Des 2026 bukan bagian sendiri lagi (kunci `siaran` dihapus), tombolnya ada di bawah daftar acara di Waktu & tempat. Menyimpan sampul dan menyimpan siaran tidak saling menimpa.

### Wishlist ke hadiah masuk

- Di tab Wishlist admin, tiap pilihan tamu punya tombol **Tandai diterima**: membuat catatan hadiah masuk jenis `barang` atas nama tamu itu (nama barang, dengan "× jumlah" bila lebih dari satu, catatan "Dari wishlist", tanggal hari ini, pencatat dari sesi) dan menautkannya lewat `wishlist_claims.received_gift_id` sehingga tidak tercatat dua kali (baris pilihan dikunci `for update`; kedua kalinya 409). Pilihan tetap dihitung sebagai terpenuhi. Menghapus catatan hadiahnya mengosongkan tautan sehingga bisa dicatat ulang.

### Jatuh tempo pembayaran vendor

- Vendor punya `due_on` (jatuh tempo berikutnya) dan `due_amount` opsional, diperbarui admin setelah tiap pembayaran. Server menghitung `dueState`: `terlambat` (tanggal sudah lewat) atau `segera` (dalam 14 hari), hanya untuk vendor **terpilih** yang belum lunas; kandidat dan vendor lunas tidak pernah ditandai. Ringkasan vendor menambah `overdueCount` dan `dueSoonCount`, dipakai Beranda admin. Sengaja bukan tabel jadwal termin: satu tanggal berikutnya per vendor cukup untuk satu pernikahan dan tidak perlu mencocokkan pembayaran dengan termin.

### Beranda admin

- `/admin` kini Beranda (sebelumnya mengalihkan ke daftar tamu), ringkasan dari satu endpoint `GET /api/v1/admin/home`: hitung mundur ke acara paling awal (hari menurut WIB), daftar **Perlu dikerjakan** (hanya yang jumlahnya lebih dari nol; yang mendesak: pembayaran vendor terlambat dan duplikat check-in), angka tamu/RSVP/check-in/hadiah, dan ringkasan vendor beserta yang jatuh tempo. "Belum dikirimi undangan" berarti tamu yang diundang ke suatu acara tetapi tidak ada satu pun undangannya yang ditandai terkirim. RSVP dan check-in bernilai null bila belum ada acara yang cocok. Ucapan terima kasih baru masuk daftar setelah tanggal acara lewat. Menu bilah bawah HP: Beranda, Tamu, Check-in, Undangan, Lainnya.

### Ucapan terima kasih

- Halaman Hadiah punya tombol **Kirim terima kasih** bila masih ada yang belum dibalas. Dialognya mendaftar pemberi yang belum dibalas dan punya nomor HP (dari tamu terdaftar yang tertaut; `GET /received-gifts` kini memuat `phone`, hanya untuk admin). Tombol **Buka WhatsApp** membuka pesan dari template (variabel `{panggilan}`, `{hadiah}`, `{mempelai}`; bisa disunting dan diingat di peramban admin) dan sekaligus menandai `thanked_at`. Daftarnya tidak terpengaruh filter halaman. Pemberi tanpa nomor (diketik bebas atau hanya Instagram) dihitung terpisah dan dibalas manual lalu ditandai dari daftar. `renderTemplate` kini menerima variabel apa saja.

### Hadiah dan vendor disederhanakan (13 Nov 2026)

Menggantikan sebagian "Jatuh tempo pembayaran vendor" dan "Ucapan terima kasih" di atas. Pemilik meminta yang paling mudah dipakai dan tidak ribet.

- **Hadiah:** formulir tanpa tanggal (server mengisi hari ini WIB; ubah mempertahankan tanggal lama), satu kolom nama pemberi yang sekaligus mencari tamu (nama kelompok sebagai pembeda), tombol pecahan +5rb s.d. +100rb untuk menghitung isi amplop, kolom Instagram pemberi (`received_gifts.instagram`; tamu tertaut memakai Instagram tamu). Status terima kasih jadi tombol satu klik di baris. Kirim terima kasih meniru Tamu: tombol **Kirim** per pemberi (pesan bisa disunting, WhatsApp / salin & buka DM Instagram / salin, sakelar sudah dibalas) dan **Kirim beruntun**. Pesan bawaan pindah dari localStorage ke tabel tunggal `thanks_template`, diatur di Pengaturan → Pesan → Terima kasih.
- **Vendor:** satu kolom `price` (penawaran selama kandidat, harga sepakat setelah dipesan) menggantikan `reference_price` dan `contract_amount`; `due_amount` dihapus, `due_on` jadi satu batas pelunasan yang diisi sekali. Pembayaran punya `kind` (`dp` / `cicilan` / `pelunasan`; Pelunasan mengisi sisa) dan foto bukti opsional (`proof_media_id`, terdaftar di `MEDIA_USERS`). Info hari-H: `arrival_time`, `pic_name`, `pic_phone`. Tampilan: papan kartu per kategori (kategori tanpa kandidat disembunyikan) dengan lembar Bandingkan untuk memilih, tab Hari-H urut jam datang, ekspor Excel (lembar Vendor dan Pembayaran). Anggaran per kategori dan penanggung biaya sengaja tidak dibuat.

### Meja buwuh (13 Nov 2026)

> Alur dan layarnya diganti 30 Des 2026, lihat "Scan dan meja buwuh baru".

Tamu desa (umumnya orang tua) menyumbang uang dan/atau barang (buwuh, nyumbang, gawan). Catatannya dipakai untuk membalas saat pemberi punya hajat, jadi harus bisa dicari per nama/alamat dan diekspor.

- **Perangkat jenis ketiga `buwuh`** (selain `scanner` dan `booth`): dipasangkan dengan kode sekali pakai di `/buwuh/pasang`, hanya boleh memakai `/api/v1/buwuh/*` (`GET /config` = daftar barang, `POST /push`). Tidak pernah menerima data tamu.
- **Satu pemberi = uang ATAU barang**, tidak pernah keduanya (kebiasaan di desa mempelai). Dijaga di skema shared, server (check `buwuh_entries_satu_jenis`, migrasi 0041) dan UI.
- **Halaman isi sendiri `/buwuh`** (seperti `/scan` dan `/booth`, khusus mengisi), bergaya kasir dan memakai warna yang sama dengan admin (token shadcn, ikut terang/gelap; tampilannya diperbarui, lihat "Alat hari-H dan admin senada undangan"). Saat pertama dibuka HP memilih **Uang** atau **Barang** (penjaga uang dan penjaga barang dibedakan); pilihan disimpan di HP dan bisa diganti dari menu. Uang: delapan tombol pecahan besar dua kolom (100rb, 50rb, 20rb, 10rb, 5rb, 2rb, 1rb, 500) berupa kartu putih dengan gambar lembar kecil berwarna uang TE 2022 (500 berbentuk koin) dan hitungan lembar yang sudah diketuk; tombol bergradasi warna uang ditolak pemilik (29 Des 2026) dan satu tombol Kosongkan; tanpa papan angka karena isi amplop selalu kelipatan pecahan. Barang: baris dengan tombol − jumlah + besar (− sampai 0 = hapus), ketuk angka untuk pecahan atau ganti satuan, "Barang lain" untuk di luar daftar. Lalu Lanjut → lembar nama + alamat (tombol alamat tersering di HP itu) → Simpan. Riwayat bergaya buku buwuh (nomor urut, cari, ketuk untuk ubah/hapus) dengan total uang di HP itu. Ide "ganti petugas/mulai hitungan baru" ditolak pemilik.
- **Lembar nama:** nama diketik langsung (tanpa tombol sapaan; pemilik menolaknya). Alamat dipilih dari tombol **daftar alamat yang diatur admin** (`buwuh_config.addresses`, migrasi 0042, menu Buwuh → Atur daftar alamat; ikut `GET /buwuh/config`), alamat lain lewat "Lainnya"; selama daftar kosong dipakai alamat tersering di HP itu. Lembar naik di atas keyboard (visualViewport) dan Simpan menempel di dasarnya.
- **Ubah di HP dibatasi 10 menit** setelah mencatat (`BUWUH_EDIT_WINDOW_MS`, tombol Ubah dengan sisa menit di Riwayat); sesudahnya lewat admin. Catatan yang ditolak server selalu boleh diperbaiki. Batas ini hanya di HP, tidak dicek server (kiriman offline bisa terlambat).
- **Barang bawaan:** Gula (kg), Beras (kg), Mi kuning kecil, Mi kuning besar, Bihun (bungkus); admin bisa mengubahnya.
- **Offline:** Dexie terpisah `wedding-buwuh`; id catatan uuid v7 dari HP, `version` naik setiap ubah/hapus, HP mengirim yang `version > syncedVersion`. Server menerima hanya versi lebih baru, hanya dari HP pemilik, dan tidak bila admin sudah mengubahnya (`edited_at`); hapus = `deleted_at` agar kiriman terlambat tidak memunculkannya lagi. Tidak menyentuh `SYNC_PROTOCOL_VERSION` scanner.
- **Tabel:** `buwuh_entries` (barang di kolom `items` jsonb `[{name, quantity, unit}]`) dan `buwuh_config` (satu baris, daftar barang; tanpa baris = `DEFAULT_BUWUH_CATALOG`).
- **Admin `/admin/buwuh`** (menu Keuangan → Buwuh): rekap total uang dan total per barang, tabel, ubah/hapus, atur daftar barang, ekspor Excel (lembar Buwuh dan Rekap). Atas permintaan pemilik, admin tidak punya tombol tambah: pencatatan hanya di halaman `/buwuh`.
- Sengaja tidak dibuat: perkiraan nilai rupiah barang, cetak struk, satu HP bergantian scanner/meja, alamat terpecah RT/dusun/desa.

### Kode pairing tanpa batas waktu (13 Nov 2026)

Menggantikan "berlaku 24 jam". Kode pairing kini berlaku sampai dipakai sekali, diganti ("Buat kode baru"), atau perangkatnya dicabut. Alasan pemilik: perangkat cadangan (scanner, booth, meja buwuh) disiapkan jauh hari supaya di hari-H siapa pun bisa langsung memasang tanpa perlu mempelai membuka admin. Kolom `pairing_expires_at` dibiarkan (tanpa migrasi) tetapi tidak diisi atau dicek; `pairingExpiresAt` di API selalu null. Tebakan kode tetap dibatasi 10 kali salah per IP per 15 menit, dan ruang kodenya 32^8.

**Scanner yang dicabut bisa memasukkan kode baru** (22 Des 2026): layar scanner memberi tautan "Masukkan kode baru", dan halaman pasang menerima kode perangkat lain tanpa menghapus check-in yang belum terkirim (`repairDevice`). Sebelumnya HP yang dicabut saat masih punya antrean terkunci: tidak bisa dilepas (antrean belum terkirim) dan tidak bisa dipasangkan lagi.

**Membatalkan tamu dobel dari admin** (22 Des 2026) membatalkan semua catatan masuk tamu itu di acara tersebut, bukan hanya yang pertama. Sebelumnya duplikatnya naik menjadi catatan utama, jadi tamunya tetap terhitung masuk.

### Kartu pasang perangkat (13 Nov 2026)

Halaman Perangkat punya tombol **Cetak kartu pasang**: pilih perangkat (yang belum dipasang tercentang; yang sudah dipasang boleh ikut dicetak sebagai arsip), lalu pratinjau kartu A4 (dua per halaman) berisi nama perangkat, jenis, QR tautan pasang, kode besar, alamat, dan lima langkah pemasangan per jenis. Kode **disimpan** (`devices.pairing_code`, migrasi 0043, tidak ikut ekspor data) sehingga kartu bisa dicetak ulang kapan saja tanpa membuat kode baru (`POST /admin/devices/cards`). Hash kode tetap disimpan setelah dipakai/dicabut, jadi memakai kode itu lagi di perangkat lain ditolak 409 dengan pesan "sudah dipakai untuk memasang …" atau "sudah dicabut". Kartu perangkat terpasang diberi cap "Sudah dipakai"; perangkat yang terpasang sebelum perubahan ini tidak punya kode tersimpan (kartu tanpa kode). Tombol **Cetak / PDF** membuka dialog cetak browser; saat dicetak hanya kartu yang tampil. QR memakai alamat situs dari Pengaturan → Situs bila diisi.

### Sidebar dan Beranda ditata ulang (13 Nov 2026)

- **Sidebar** mengikuti alur kerja (grup Persiapan ditambah 14 Nov 2026, lihat di bawah): Beranda (tanpa judul grup) · **Tamu** (Acara, Kelompok, Tamu, RSVP, Ucapan) · **Undangan** (Isi undangan) · **Hari-H** (Check-in, Buwuh, Photobooth, Perangkat: semua yang memakai perangkat terpasang) · **Keuangan** (Hadiah, Vendor) · **Lainnya** (Pengaturan, Panduan).
- **Beranda** satu halaman tanpa tab: Mulai cepat (selama panduan belum selesai), Perlu dikerjakan, lalu tiga kotak Tamu & RSVP / Hari-H / Keuangan. Urutan kotak mengikuti tahap (`phaseOf`): persiapan Tamu dulu, hari-H kotak Hari-H naik ke atas dengan tanda "Langsung" dan data diperbarui tiap 10 detik, sesudah acara Keuangan dulu. API beranda ditambah ringkasan buwuh dan jumlah perangkat (aktif, terlihat 2 menit terakhir, belum dipasang).

### Pengaturan dirapikan, logo, kartu link, noindex (13 Nov 2026)

- Menu Pengaturan jadi empat: **Situs** (nama situs, nama mempelai, alamat situs, hitung mundur, logo, kartu link), **Pesan WhatsApp**, **Akun** (kata sandi + tema), **Cadangan**. Alamat lama `/pratinjau`, `/sandi`, `/tampilan` dialihkan.
- **Nama situs** (`settings.site_name`, bawaan "Hasri & Ramli", maks. 40): judul tab "Halaman · Nama situs" (`useDocumentTitle`, dibaca dari `GET /public/site`) dan nama aplikasi di manifest PWA yang kini disajikan API (`/manifest.webmanifest`).
- **Logo** (`settings.logo_media_id`, terdaftar di `MEDIA_USERS`): PNG persegi 1024 × 1024, ruang aman 10%. API membuat favicon 32/48, ikon iPhone 180, Android 192/512 (latar putih) dan maskable 512 (logo 80%) di `/site-icon/<nama>`, disimpan di samping gambarnya; tanpa logo dialihkan ke `/icons/*`. Logo dan gambar kartu harus berkas berbeda.
- **Kartu link:** gambar `og.jpg` JPEG lebar 1200, rasio mengikuti foto dibatasi potret 4:5 s.d. lanskap 1,91:1 (`ogSize`, sejak 9 Des 2026; sebelumnya selalu 1200 × 630) potongan tengah (juga untuk foto photobooth) dengan `og:image:width/height/type`. Kolom deskripsi sempat dihapus (13 Nov) lalu dikembalikan (9 Des 2026): isinya pendek dan tanpa nama tamu, mis. tanggal acara (sapaan per tamu sudah ada di Pesan WhatsApp, dan tautan sering diteruskan); `og:description` hanya ditulis bila terisi. Judul maks. 60 karakter.
- **Tidak diindeks:** `robots.txt` melarang semua kecuali bot pratinjau tautan, `X-Robots-Tag: noindex` di Caddy, meta robots di `index.html`.

### Persiapan dan hari-H: delapan fitur tambahan (14 Nov 2026)

Disetujui pemilik 13 Nov 2026 (suvenir dan cari wajah di foto sengaja dilewati). Menu baru grup **Persiapan** (Rundown, Tugas panitia, Seserahan) di atas grup Tamu; **Doorprize** di Hari-H; pesan suara jadi tab di Ucapan.

- **Seserahan** (`/admin/seserahan`, tabel `seserahan_items`, migrasi 0044): mahar/seserahan/hantaran, penanggung jawab, harga, status rencana → dibeli → dikemas → diserahkan, ekspor Excel.
- **Tugas panitia** (`/admin/panitia`, `panitia_members` + `panitia_tasks`, 0045): anggota punya tautan pribadi `/tugas/<token>` (token 22 karakter, dikirim lewat WhatsApp, bisa diganti) untuk mencentang tugasnya tanpa login (`/api/v1/public/tugas/*`, pembatas tebakan per IP). Token tidak ikut ekspor data.
- **Rundown** (`/admin/rundown`, `rundown_items` + `rundown_config`, 0046): jam "HH:MM" WIB per acara, PJ, vendor (nomor PIC bisa ditelepon). "Geser" memajukan/mundurkan satu kegiatan beserta semua sesudahnya di acara yang sama. MC dan panitia membuka `/rundown/<token>` (baca saja, diperbarui 30 detik, kegiatan yang sedang berjalan disorot).
- **Tamu VIP** (`guests.is_vip`, `vip_config`, 0047): VIP = tamu bertanda VIP **atau** anggota kelompok VIP. Snapshot scanner mengirim `isVip` per tamu sebagai field opsional (tambahan, `SYNC_PROTOCOL_VERSION` tidak naik), jadi bunyi/tanda VIP di pintu juga berlaku untuk VIP perorangan; rekap Check-in juga. **Kabar VIP**: admin mendapat toast + bunyi di semua halaman saat tamu VIP datang; keluarga membuka `/vip/<token>` di HP (tombol "Aktifkan suara" karena peramban baru boleh berbunyi setelah ketukan; getar bila didukung; diperbarui 10 detik). Satu tamu dikabarkan sekali (check-in pertamanya), check-in yang dibatalkan tidak dihitung. Tautan diatur dari tombol Kabar VIP di halaman Check-in.
- **Layar sapa/dapur**: perangkat jenis keempat `layar` (migrasi 0048 memperluas `devices_kind_valid`), dipasang di `/layar/pasang`, hanya boleh `GET /api/v1/layar/feed` (nama tamu yang baru masuk + angka, tanpa kontak). Butuh internet (tidak ada data yang dikirim, token di localStorage). Mode dipilih di layarnya: **Sapa** (nama tamu terbaru tampil besar bergantian tiap 6 detik, antrean bila beberapa masuk bersamaan) atau **Dapur** (orang sudah datang vs porsi siap; porsi diisi admin dari tombol "Porsi siap" di Check-in, tabel `layar_config`). Layar dicabut → kembali ke halaman pasang.
- **Doorprize** (`/admin/doorprize`, `doorprize_prizes` + `doorprize_winners`, 0049): diundi dari laptop admin ke proyektor (layar penuh, nama berputar 3 detik lalu pemenang). Peserta = tamu yang punya check-in tidak dibatalkan dan belum pernah diundi. Pemilihan acak di server (`crypto.randomInt`) dalam transaksi dengan advisory lock 7401, jadi klik ganda tidak melebihi kuota atau memilih tamu yang sama; `guest_id` unik di tabel pemenang. "Undi ulang (tidak maju)" mencoret pemenang (`forfeited_at`, tidak ikut lagi) dan langsung mengundi; "Batalkan hasil" menghapus baris (tamunya ikut lagi).
- **Pesan suara** (`voice_messages`, 0050): tamu merekam di bagian Ucapan halaman undangan (MediaRecorder; Opus/WebM, AAC/MP4 di Safari), maks. 60 detik, maks. 3 per tamu, kode tamu = kredensial, ikut pembatas tulis per kode. `POST /public/voice` multipart (maks. 3 MB, jenis berkas dicek dari isinya). Berkas di `MEDIA_DIR/voice/<id>.<ext>` (ikut cadangan folder media; dilewati ZIP foto). Hanya admin yang mendengarkan: tab **Pesan suara** di Ucapan (putar dengan dukungan Range untuk Safari, sembunyikan, hapus, unduh ZIP). Caddy kini mengizinkan `microphone=(self)` di Permissions-Policy. Catatan: rekaman WebM dari MediaRecorder tidak menyimpan durasi, jadi pemutar menampilkan 0:00; durasi dari tamu ditampilkan di kartu.

### Moodboard untuk vendor (27 Nov 2026)

- Menu Persiapan → Moodboard (`/admin/moodboard`): palet warna (nama + hex), konsep + foto sampul, dan bagian berjudul dalam dua jenis: **Gaya** (dekorasi, attire, make up, detail) dan **Momen** (persiapan, akad, sungkeman, resepsi; boleh diberi jam dan lagu: judul, penyanyi, bagian reff). Tiap bagian: foto referensi (tanpa keterangan per foto; keterangan cukup di catatan bagian, permintaan pemilik), catatan (satu butir per baris), patokan "Harus mirip" atau "Sekadar vibe", tautan sumber. Delapan bagian awal dibuat sekali saat pertama dibuka.
- Momen sengaja **terpisah dari rundown** (judul diketik sendiri) dan lagu hanya ada di moodboard. Satu tautan baca-saja `/moodboard/<token>` untuk semua vendor supaya selaras (bukan per vendor); token 22 karakter, limiter tebakan per IP, dikecualikan dari ekspor. Vendor tidak melihat bagian yang masih kosong; halamannya bisa dicetak/disimpan PDF.
- Tampilan satu halaman panjang yang tinggal digulir ala Notion (pita judul, foto di kiri dan catatan di kanan di semua bagian, penanda posisi di kanan), dengan warna dan komponen admin (bukan gaya undangan film). Admin melihat halaman yang sama ditambah tombol ubah.
- Foto: unggah banyak, seret ke bagiannya, tempel (Ctrl+V) ke bagian yang terakhir diklik, atau tempel tautan Pinterest: server mengunduh `og:image` (versi `/originals/` bila ada). Host dibatasi ke Pinterest/pin.it/i.pinimg.com di setiap pengalihan (cegah SSRF), https saja, batas ukuran dan waktu.
- Foto moodboard tetap resolusi asli seperti foto lain, tanpa kompresi dan tanpa perkecilan di peramban; kisi moodboard juga menampilkan varian `large`, bukan `thumb` (permintaan pemilik, 27 Nov 2026). Unggahan menampilkan persen kemajuan (XHR) lalu "Menyimpan…"; sejak JPEG disimpan apa adanya (lihat Media di atas), lamanya praktis hanya waktu kirim. Keterangan per foto tidak ada; tombol "+ Catatan" tampil di bagian yang belum bercatatan.

### Halaman undangan final (1 Des 2026)

- Satu opsi katalog per bagian, dipilih Ramli: pembuka 1, pengantar 3 ditambah kartu tanya jawab opsi 10, mempelai (foto opsi 4 tanpa dibalik, keterangan opsi 1), cerita 10 tanpa foto (cerita bisa panjang, memakai `body`), galeri berpola justified rows (diperkirakan 12–15 foto: tiap baris penuh selebar halaman, foto memakai rasio aslinya sehingga landscape dan portrait bercampur tanpa dipotong, baris dibagi rata lewat partisi linear di `undangan/rows.ts`; langsung terlihat tanpa animasi muncul; ketuk foto membuka slider layar penuh yang bisa digeser, bukan modal yang dibuka-tutup per foto), acara 2 (kalender; hanya resepsi yang dilingkari dan dibuka, petunjuk ketuk berupa tombol berikon), RSVP 1, tanda kasih 2, informasi 2 (bernomor, tanpa tombol tulis pertanyaan), ucapan 7, penutup 2. Kode di `pages/ticket/undangan/`, dirakit di `invitation-page.tsx`.
- RSVP tersimpan begitu dipilih (tanpa tombol kirim); jumlah orang tamu rombongan tersimpan otomatis setelah berhenti mengetuk. Tiket bisa diunduh sebagai gambar PNG atau ditangkap layar.
- Tanda kasih: rekening dan daftar kado tetap tersembunyi di balik tombol masing-masing (permintaan Hasri) dan hanya satu yang terbuka sekaligus; kartu rekening tidak dibalik, nomor dan tombol salin langsung terlihat.
- Ucapan: tamu saling membalas satu tingkat (`guestbook.parent_id`, balasan atas balasan menempel ke ucapan utama, hapus ucapan utama ikut menghapus balasannya). `reply` tetap balasan mempelai; admin yang sedang masuk bisa membalas dan menyembunyikan langsung dari halaman undangan. Hitungan "belum dibalas" di Beranda hanya ucapan utama.
- Halaman `/` (sebelumnya dialihkan ke `/admin`) menampilkan undangan yang sama untuk pengunjung tanpa kode: tanpa sapaan nama, RSVP, tiket, dan pesan suara, tetapi bisa menulis ucapan dengan nama sendiri (dibatasi 10 kiriman per 15 menit per IP).

### Cadangan dan ekspor

- **Cadangan otomatis:** layanan compose `backup` (profile `backup`; image `postgres:17-alpine` + rclone, `deploy/backup/`). Tiap `BACKUP_INTERVAL_HOURS` (6): `pg_dump --format=custom`, verifikasi `pg_restore --list`, unggah ke `BACKUP_DEST` (R2 lewat remote rclone dari variabel lingkungan, atau folder lokal untuk uji), salin folder foto dengan `rclone copy` (bukan `sync`), lalu hapus dump lebih tua dari `BACKUP_RETENTION_DAYS` tetapi 10 terbaru selalu disimpan. Ping opsional (`BACKUP_PING_URL`, `/fail` saat gagal) dan healthcheck berbasis berkas penanda. Diuji lokal: dump, verifikasi, retensi, jalur gagal (kode keluar non-nol), dan pemulihan ke database baru dengan jumlah baris sama. Belum diuji ke R2 sungguhan.
- **Ekspor dari admin** (Pengaturan → Cadangan & ekspor): `GET /api/v1/admin/export/data.json` (semua tabel kecuali `admins` dan `admin_sessions`, tanpa hash token perangkat) dan `GET /export/media.zip` (aliran ZIP tanpa kompresi ulang, satu berkas per tarikan agar memori kecil). Pelengkap, bukan pengganti pg_dump. Panduan lengkap: `docs/backup.md`.

### Photobooth (rancangan, 10 Nov 2026)

Status: **sudah dibangun (belum di-commit per 10 Nov 2026)**; kamera X-A7 sudah teruji di Linux, cetak ke L3110 belum.

- **Tujuan:** tamu berfoto di booth hari-H, hasilnya langsung tercetak 4R (102×152 mm) dengan bingkai, satu foto per lembar. Booth harus tetap jalan tanpa internet.
- **Perangkat keras:** laptop (Linux atau Windows) + Fujifilm X-A7 + printer Epson L3110.
  - **Kamera:** X-A7 dipakai lewat mode webcam bawaan (firmware 1.30 ke atas), dibaca peramban dengan `getUserMedia` seperti webcam biasa. Tethering (memicu rana dan mengambil JPEG resolusi penuh) tidak didukung X-A7, jadi foto diambil dari bingkai video. Webcam laptop tetap bisa dipakai sebagai cadangan.
  - **Teruji di Linux (10 Nov 2026, X-A7 firmware 1.33, CachyOS):** mode webcam adalah UVC standar, tanpa driver atau gphoto2. Hasilnya MJPG **1280×720 @ 30 fps** (satu-satunya format). Untuk 4R mendatar, potongan 3:2 berukuran ±1080×720 px, jadi **±180 dpi**, bukan 270 dpi seperti perkiraan awal. Kanvas 1800×1200 tetap dipakai (foto diperbesar). Hasilnya cukup untuk photobooth, tapi tidak setajam foto kamera. Kalau perlu lebih tajam, pakai capture card HDMI dari HDMI-out kamera (1080p).
  - **Cara mengaktifkan:** cabut kabel USB lebih dulu, karena selama tersambung layar kamera terkunci di tampilan "USB" dan menu tidak bisa dibuka. Lalu buka MENU → SET UP (ikon kunci) → CONNECTION SETTING → USB MODE → **USB WEBCAM**, lalu colok ulang kabel. Hasil yang benar: `lsusb` menampilkan `04cb:02ec FUJIFILM X-A7` (mode biasa `04cb:02e1 USB PTP` tidak memberi video), dan `v4l2-ctl --list-devices` menampilkan "FUJIFILM X-A7". Label ini cocok dengan pilihan otomatis di `lib/booth/camera.ts`. Jalur gphoto2 + v4l2loopback tidak bisa: dalam mode PTP, X-A7 tidak memberi live view (`--capture-movie` menghasilkan 0 frame).
  - **Daya:** dalam mode webcam, kamera tidak mendapat daya dari USB. Baterai penuh tahan sekitar 2 jam, jadi hari-H wajib memakai dummy battery dengan adaptor AC dan auto power off dimatikan. **Belum diuji:** ketahanan menyala berjam-jam (panas).
  - **Printer:** Epson L3110 mendukung cetak tanpa tepi sampai 4R. Linux memakai driver Epson `epson-inkjet-printer-escpr` lewat CUPS; Windows memakai driver resmi Epson. Ukuran kertas 4R tanpa tepi dan kertas foto glossy diatur sebagai bawaan di driver. Satu lembar 4R tanpa tepi butuh sekitar satu menit lebih, jadi layar booth memberi tahu tamu bahwa foto sedang dicetak dan booth tidak menunggu printer selesai.
- **Cetak tanpa dialog:** Chrome dijalankan dengan `--kiosk --kiosk-printing` (mencetak langsung ke printer bawaan). Halaman cetak memakai `@page { size: 102mm 152mm; margin: 0 }` dan satu gambar selebar halaman. Perintah peluncuran untuk Linux dan Windows ditulis di `docs/`.
- **Alur di booth** (`/booth`, layar penuh, bagian dari PWA yang sama sehingga terbuka tanpa internet):
  1. Layar siaga dengan pratinjau kamera dan bingkai aktif ("Tekan tombol untuk berfoto").
  2. Tombol besar di layar, atau tombol keyboard Spasi/Enter. Presenter/remote USB (yang mengirim PageDown/panah) juga bisa dipakai sebagai tombol rana.
  3. Hitung mundur 3 detik, kilat putih, bunyi rana.
  4. Tinjau hasil yang sudah berbingkai: **Cetak** atau **Ulangi**. Tanpa pilihan dalam 20 detik, booth kembali ke layar siaga tanpa mencetak.
  5. Setelah Cetak: "Sedang dicetak, ambil di printer", lalu kembali siaga. Admin booth bisa mencetak ulang dari daftar foto di booth.
  - Pratinjau dicerminkan seperti cermin; hasil dan cetakan tidak dicerminkan. Wake Lock menjaga layar tetap menyala.
- **Komposisi:** canvas **1800×1200 px (4R mendatar, 300 dpi)**; pemilik memilih hasil landscape. Video webcam 16:9 hanya terpotong sedikit menjadi 3:2 (X-A7: 1280×720 → ±1080×720, diperbesar ke jendela foto). Bingkai adalah PNG transparan seukuran canvas dengan satu jendela foto persegi panjang (x, y, lebar, tinggi dalam piksel canvas). Foto dipotong menutupi jendela (seperti `object-fit: cover`) lalu bingkai ditumpuk di atasnya. Hasil disimpan sebagai JPEG kualitas tinggi.
- **Offline dan unggah:** Dexie terpisah `wedding-booth` (tidak menyentuh `wedding-scan` sehingga tidak ikut pembekuan check-in):
  - `frames`: bingkai yang diunduh saat online (gambar sebagai Blob + jendela foto), sehingga booth tetap punya bingkai tanpa internet.
  - `photos`: hasil berbingkai (id UUID dari perangkat, Blob, waktu, bingkai, jumlah dicetak, `uploadedAt`). Foto dihapus dari perangkat hanya setelah server mengonfirmasi dan admin menghapusnya dari booth; bawaan tetap disimpan.
  - Unggah berjalan di latar saat online, satu per satu, dengan id dari perangkat sehingga kirim ulang aman (`ON CONFLICT (id) DO NOTHING`).
- **Server:** booth dipasangkan seperti perangkat scanner (kode pairing sekali pakai, token Bearer, bisa dicabut). Endpoint baru di luar `/sync/*` sehingga kontrak sinkronisasi check-in tidak berubah:
  - `GET /api/v1/booth/frames`: daftar bingkai aktif.
  - `POST /api/v1/booth/photos` (multipart, id dari perangkat): disimpan lewat sistem media (`booth_photos.media_id`, didaftarkan di `MEDIA_USERS`). Varian `large` mengikuti aturan media yang ada (resolusi asli, near-lossless).
  - Tabel baru `booth_frames` (media bingkai, orientasi, jendela foto, aktif, urutan) dan `booth_photos` (id, media, bingkai, perangkat, `taken_at`, jumlah cetak). Aditif, tidak menyentuh tabel yang dibekukan.
- **Bingkai bawaan (dipilih 10 Nov 2026):** tiga bingkai dari mockup tersedia semua: **A poster film** (latar hitam, foto hitam putih), **B film strip** (pita sproket, foto hangat), **C tiket bioskop** (foto kiri, sobekan tiket kanan dengan nomor foto). Ketiganya digambar oleh kode di canvas (huruf Bebas Neue, Cormorant Garamond, Courier Prime yang ikut di-precache), bukan PNG, sehingga nomor foto bisa berubah per cetakan. Admin memilih bingkai mana yang aktif; bila lebih dari satu aktif, tamu memilih di layar siaga booth. Unggah bingkai PNG sendiri menyusul setelah bingkai bawaan jalan.
- **Admin, menu "Photobooth" (grup Hari-H), dua halaman:** **Bingkai** (`/admin/photobooth`: pilih bingkai aktif, cara memasang booth) dan **Foto** (`/admin/photobooth/foto`: galeri foto masuk; klik foto untuk melihat besar, Unduh, Halaman tamu, Salin tautan, Hapus; Unduh semua ZIP). Unggah bingkai PNG sendiri belum dibuat.
- **Desain ulang (11 Nov 2026):** bingkai bunga menggantikan bingkai bioskop, atas contoh dari pemilik: **Bunga sudut** (bunga di empat sudut, pelat nama di tengah bawah), **Panel samping** (foto kiri, panel krem kanan dengan nama bersusun), **Lengkung bunga** (jendela lengkung, untaian bunga di kedua sisi). Kunci `poster`/`strip`/`tiket` dipertahankan agar data lama tetap sah. Bunga dan daun digambar kode di canvas (tanpa berkas gambar), nama dengan Great Vibes (`@fontsource/great-vibes`), foto **tanpa filter warna**. Layar `/booth` memakai gaya admin/scanner (bilah atas, kartu, tombol shadcn). **QR unik per foto** di pojok kanan bawah menuju `/foto/<id foto>` di server kita: id foto (uuid v7, 74 bit acak) dibuat booth sebelum menyusun gambar, jadi QR sudah benar walau foto baru terunggah nanti. Halaman `/foto/<id>` (`GET /api/v1/public/foto/:id`, tanpa login) menampilkan foto itu saja + Unduh dan memuat ulang sendiri tiap 15 detik selama belum terunggah (404). Rute ini sengaja tanpa pembatas tebakan per IP: id foto tidak bisa ditebak, sedangkan tamu yang menunggu di Wi-Fi gedung berbagi IP dan akan saling memblokir (batas umum 1200/menit per IP tetap berlaku). Foto yang dihapus admin dicatat di `booth_photo_deletions` (migrasi 0033): halaman tamu mendapat 410 "sudah dihapus" alih-alih menunggu selamanya, dan booth tidak bisa mengunggahnya ulang. Google Drive tidak dipakai sama sekali (keputusan pemilik). Alamat QR memakai `settings.publicBaseUrl` yang dikirim lewat `GET /booth/config` (`photoBaseUrl`); sebelum pernah sinkron, alamat laptop booth sendiri. **Unduhan tamu dalam JPEG (12 Nov 2026):** story WhatsApp/Instagram dan galeri HP tidak selalu menerima WebP, dan `<a download>` di Safari iPhone menyimpan ke app Files, bukan Photos. Setiap foto booth mendapat salinan `MEDIA_DIR/<id>/photo.jpg` (kualitas 95, warna 4:4:4, resolusi penuh) yang dibuat saat diunggah; foto lama dibuatkan sekali saat pertama diminta (`GET /media/:id/photo.jpg`). Halaman `/foto/<id>` hanya punya dua tombol di semua perangkat (keputusan pemilik): **Bagikan** (Web Share API dengan berkas; JPEG-nya diambil saat halaman terbuka karena Safari menolak `navigator.share` yang menunggu unduhan; peramban yang tidak bisa membagikan berkas membagikan tautan halaman, atau menyalinnya bila Web Share tidak ada) dan **Unduh foto** (JPEG); tampilan tetap WebP. ZIP admin juga berisi JPEG. Menu bagikan itu milik sistem/Chrome, bukan halaman kita: web tidak bisa memilih aplikasi yang tampil, tidak bisa mengirim gambar langsung ke WhatsApp, dan tidak bisa membuka story Instagram langsung (khusus aplikasi terdaftar Meta). Tombol "Kirim tautan lewat WhatsApp" sempat dibuat lalu dibuang pemilik (cukup Bagikan + Unduh). Agar tautan yang dibagikan tampil dengan fotonya, `/foto/*` diteruskan Caddy ke API (`photoShareRoutes` di `routes/share.ts`) yang menyisipkan tag Open Graph berisi foto itu (`thumb`), seperti `/u/KODE`.
- **Belum termasuk (bisa menyusul):** galeri foto booth di halaman undangan, strip beberapa foto, dan GIF/boomerang. (QR unduh foto sudah ada: tercetak di bingkai, lihat "Desain ulang" di atas.)
- **Hasil audit (10 Nov 2026), sudah diperbaiki:**
  - **Jenis perangkat:** `devices.kind` (`scanner`/`booth`) dipilih admin saat membuat kode pairing (formulir Tambah perangkat; 11 Nov 2026). Kode yang dipakai di halaman pasang jenis lain ditolak 409 tanpa dihanguskan, dan QR kode mengarah ke `/scan/pasang` atau `/booth/pasang` sesuai jenis. `/sync/*` hanya menerima scanner dan `/booth/*` hanya booth (403 bila salah jenis), sehingga token laptop booth di area umum tidak bisa menarik daftar tamu.
  - **Pairing ulang tidak menghapus foto:** foto dan nomor foto tetap ada, dan foto tertunda terunggah dengan token baru. "Lepas perangkat" ditolak di dalam transaksi selama masih ada foto yang belum terunggah.
  - **Kamera terputus** (baterai habis, kabel tercabut) ditandai di layar dan disambung ulang otomatis lewat `devicechange`. Booth tidak pernah diam-diam pindah ke webcam laptop. Hitung mundur dibatalkan, dan tidak ada foto hitam yang tersimpan.
  - **Satu cetakan per tekan:** CETAK ganda atau remote yang mengirim tombol dua kali tidak mencetak dua lembar, dan tidak berbalapan dengan batas waktu tinjau.
  - **Halaman cetak** dipasang langsung di bawah `<body>`; elemen lain `display: none`, jadi dokumen tepat satu lembar. Tetap wajib diuji dengan L3110 asli.
  - **Penyimpanan permanen** diminta (`navigator.storage.persist()`); statusnya tampil di panel petugas. Gagal menyimpan foto ditampilkan ke petugas, tidak lagi hilang diam-diam.
  - **Admin:** unduh semua foto booth (`GET /admin/booth/photos.zip`, nama berkas memakai waktu WIB). Penyapuan gambar yatim memakai satu kueri, tidak lagi memeriksa setiap foto booth ke setiap tabel pada setiap unggahan.

### Acara bertanggal, jam datang per kelompok (11 Nov 2026)

- **Acara hanya punya tanggal** (formulir: satu kolom Tanggal; `events.starts_at` disimpan 00.00 WIB, `ends_at` kosong). Jam kedatangan diatur per kelompok di menu Kelompok.
- **Jam datang per kelompok per acara:** *Jam bebas* (tidak ada baris `group_sessions`), atau *Jam tertentu* dengan jam selesai, atau "sampai selesai" (`group_sessions.ends_at` null, migrasi 0029). Tamu tanpa kelompok juga dianggap jam bebas. Di pesan undangan `{jam_sesi}` menjadi "10.00–12.00 WIB", "10.00 WIB – sampai selesai", atau "Bebas, datang kapan saja".
- **Sinkron scanner tidak berubah:** snapshot tetap mengirim `endsAt` wajib; "sampai selesai" dikirim sebagai 23.59.59 WIB hari itu, jadi perangkat lama tidak perlu diperbarui dan `SYNC_PROTOCOL_VERSION` tidak naik. Server menandai `outsideSession` hanya bila sebelum jam mulai untuk sesi tanpa jam selesai.
- **Tanggal acara diubah:** jam datang kelompok di acara itu ikut pindah ke tanggal baru (jamnya tetap).
- **Jam di undangan** (22 Des 2026, `undangan/acara.ts`): tamu berkode melihat jam datang kelompoknya ("11.00 WIB – sampai selesai" atau "Bebas, datang kapan saja"), pengunjung umum hanya tanggal; 00.00 tidak pernah ditampilkan. Simpan ke kalender memakai jam itu, atau acara sehari penuh bila ada acara yang jamnya bebas.
- **Acara per kelompok** (`group_events`, migrasi 0030; kelompok lama diisi semua acara): tidak semua kelompok diundang ke semua acara. Kelompok baru di formulir mulai dari "Tidak diundang" di semua acara dan wajib dicentang minimal satu. Jam datang hanya boleh untuk acara yang diundang.
- **Tamu wajib berkelompok, acara tamu = acara kelompok** (keputusan pemilik 11 Nov 2026): `guestInputSchema.groupId` wajib dan `eventIds` dihapus dari input tamu. `syncGuestEvents` (services/guests.ts) menyamakan `guest_events` dengan `group_events` setiap kali tamu dibuat/diubah/dipindah, kelompok diubah acaranya, atau kelompok dihapus dengan `moveTo` (undangan yang tetap tidak disentuh, jadi status terkirim aman; rev tamu dinaikkan). Aksi massal tinggal "pindah kelompok"; `moveTo=none` tidak diterima lagi. Impor CSV mewajibkan kolom kelompok dan mengabaikan kolom acara (template tidak lagi memuatnya; ekspor tetap menulis acara sebagai informasi); kelompok baru dari impor diundang ke semua acara. Template dan ekspor tamu di UI berupa Excel (.xlsx, `services/xlsx-template.ts`, ditulis langsung dari XML OOXML dengan fflate): kolom kelompok dropdown dari lembar tersembunyi "Kelompok" (template: 5 baris contoh di baris 2–6 lembar "Tamu"; impor melewati baris yang nama, hp, dan instagram-nya sama persis dengan contoh, `isExampleRow`) (validasi `stop`), rombongan dropdown ya/tidak, semua sel teks. Halaman impor hanya menerima berkas .xlsx (atau tempelan dari spreadsheet), dibaca di peramban (`lib/xlsx.ts`) menjadi teks bertab lalu memakai pratinjau yang sama; endpoint CSV tetap ada. Ekspor hadiah masuk juga Excel (`GET /received-gifts/export.xlsx`, nominal sel angka berformat ribuan agar bisa dijumlah). Semua tombol impor/ekspor di UI memakai Excel; endpoint CSV dipertahankan untuk kompatibilitas. Kolom `guests.group_id` tetap boleh kosong di database hanya untuk tamu walk-in dari pintu. Di tes API, klien uji memasang kelompok "Uji: <id acara>" otomatis untuk tamu tanpa `groupId` (test/helpers.ts).
- **Hitung mundur** undangan dihapus (9 Des 2026): undangan final tidak menampilkannya, jadi kolom `settings.countdown_at` dibuang (migrasi 0059); tanggal cadangan Waktu & tempat = acara pertama.
- **Kode singkat acara** tidak lagi diisi admin (dibuat server dari nama); impor/ekspor CSV memakai nama acara. **Pesan undangan** per acara diatur di Pengaturan → Pesan WhatsApp (tab Undangan; tab Pengingat RSVP untuk pesan pengingat).
- **Warna kelompok dihapus** (keputusan pemilik 11 Nov 2026: tidak dipakai untuk apa pun selain titik penanda): kolom `guest_groups.color` dibuang (migrasi 0032), formulir Kelompok tanpa pilihan warna, kartu kelompok memakai huruf awal di latar `bg-muted`. Snapshot scanner tetap mengirim `color` bernilai tetap agar perangkat lama tidak perlu diperbarui (`SYNC_PROTOCOL_VERSION` tidak naik); di skema baru field ini opsional.

### Pihak tamu per kelompok (9 Des 2026)

Keluarga minta tamu mempelai wanita dan pria dibedakan. Pihak (`guest_groups.side`: `bride` =
wanita, `groom` = pria, `father` = tamu Ayah, `mother` = tamu Ibu (orang tua tuan rumah, label tetap "Ayah"/"Ibu"), `both` = bersama, bawaan; labelnya nama panggilan dari profil mempelai, cadangan "Mempelai wanita/pria") dipasang di **kelompok**, bukan per tamu: tamu
selalu masuk lewat kelompok, jadi tidak ada isian tambahan. Halaman Kelompok dikelompokkan per
pihak, Tamu punya saring Pihak, pilihan kelompok di formulir tamu dikelompokkan per pihak, Beranda
merekap tamu/RSVP hadir/datang per pihak (`sides`, tampil bila ada kelompok berpihak mempelai), dan
ekspor Excel punya kolom `pihak` (informasi; impor mengabaikannya). Nama kelompok tetap unik secara
global (impor mencocokkan kelompok dari namanya), jadi beri akhiran nama, mis. "Teman SD Hasri".
Scanner dan sinkron tidak berubah.

### Kontak tamu opsional dan balas kondangan (9 Des 2026)

Kontak sebagian tamu belum diketahui, jadi nomor HP dan Instagram kini boleh kosong (aturan Zod dan
check `guests_has_contact` dihapus, migrasi 0058). Daftar tamu menulis "Belum ada kontak" dan saring
Lainnya punya "Belum ada kontak" (`noContact`); kirim undangan untuk tamu ini tetap hanya bisa
salin pesan. Penanda baru `guests.is_balas_kondangan` (kita pernah datang ke pernikahannya; istilah
Jawa "balen"), sakelar di formulir tamu, lencana di daftar, dan saring `balasKondangan`; tidak
dikirim ke scanner. Pilihan kelompok di formulir tamu kini bisa dicari (`components/kit/combobox.tsx`,
Popover + Command, cocok pada nama kelompok atau nama pihak).

### Batas RSVP (22 Des 2026, dimajukan 25 Des 2026)

Tamu bisa menjawab dan mengubah RSVP sampai sehari sebelum acara (23.59 WIB); di hari acara sudah
ditutup. Resepsi 22 Mei 2027, jadi hari terakhirnya 21 Mei 2027 (keputusan pemilik; semula sampai
hari acara berakhir). Batasnya **dihitung dari tanggal acara** (`RSVP_DAYS_BEFORE`, `rsvpLastDay`,
`rsvpDaysLeft`, dan `isRsvpClosed` di `packages/shared/src/rsvp.ts`, dipakai server dan web), jadi
tidak ada kolom atau isian baru dan ikut pindah bila tanggal acara diubah.
Acara tanpa tanggal tidak pernah ditutup. Setelah ditutup `POST /public/rsvp` menjawab 409, halaman
undangan menampilkan jawaban terakhir tanpa pilihan (tiket QR tetap tampil sampai semua acara lewat,
lihat "Undangan setelah acara"), sedangkan admin tetap bisa **Catat jawaban**. Halaman RSVP menampilkan tanggal tutup dan menyembunyikan Kirim pengingat
setelah lewat; Beranda menyebut sisa hari mulai 14 hari sebelumnya.

### Tanda undangan dibuka (22 Des 2026)

- **Kapan dicatat:** halaman undangan mengirim `POST /public/opened` (kode di badan permintaan)
  setelah tamu membuka sampul. Bot pratinjau tautan tidak menjalankan halaman, jadi tidak terhitung.
  Permintaan dengan sesi admin yang masih berlaku juga tidak dicatat, supaya mempelai bisa memeriksa
  tautan tamu.
- **Tabel `invitation_opens`** (migrasi 0060): `guest_id`, `first_at`, `last_at`; satu baris per tamu
  karena tautannya satu, ditulis paling sering semenit sekali, tanpa IP dan jenis HP. Sengaja di luar
  tabel `guests`: `rev` dan sinkron scanner tidak tersentuh.
- **Admin:** daftar Tamu dan RSVP (yang belum menjawab) menulis "Dibuka …" atau "Belum dibuka"
  (kosong bila belum pernah dikirim). Saring Lainnya punya "Terkirim, belum dibuka" dan "Belum
  dibuka > 3 hari" (`unopened=all|late`), dihitung dari kiriman **terakhir** sehingga mengirim ulang
  memberi waktu 3 hari lagi. Beranda menampilkan "Undangan dibuka x / y" dan tugas untuk yang lama
  belum dibuka; keduanya membuka daftar Tamu yang sudah tersaring.
- "Dibuka" berarti tautannya pernah dibuka, belum tentu oleh tamunya sendiri.

### Rekap kehadiran (22 Des 2026)

Tombol **Ekspor Excel** di halaman Check-in (`GET /admin/checkins/export.xlsx`). Lembar "Kehadiran":
yang datang urut jam lalu yang tidak datang, dengan jam WIB, jumlah orang, jawaban RSVP, cara, dan
perangkat. Lembar "Per kelompok": diundang, datang, tidak datang, orang, dan TOTAL. Isinya dihitung
dari `resolveCheckins` yang sama dengan dashboard, jadi angkanya tidak bisa berbeda.

### Undangan setelah acara (22 Des 2026)

- **Kapan:** begitu hari **semua** acara bertanggal lewat (`isWeddingOver` di
  `packages/shared/src/rsvp.ts`, WIB). Dihitung dari tanggal acara, tanpa sakelar. Acara tanpa
  tanggal diabaikan.
- **Yang berubah:** bagian RSVP dan tiket menjadi ucapan terima kasih dengan tombol Tulis ucapan,
  tanggal di kalender tidak lagi bisa disimpan, dan kalimat penutup memakai versi setelah acara.
  Semua teksnya di Teks → "Setelah acara". Bagian lain tetap, supaya tautan lama masih enak dibuka.

### Foto dari tamu (22 Des 2026)

- **Untuk siapa:** tamu berkode, mulai hari acara pertama (`hasWeddingStarted`) dan seterusnya, paling
  banyak 20 foto per tamu (`GUEST_UPLOAD_MAX`). Foto **hanya dilihat mempelai** (Ucapan → Foto: lihat,
  unduh, hapus, Unduh ZIP); tamu lain tidak melihatnya, jadi tidak perlu moderasi.
- **Bagian `foto`** di Susunan. Kunci bagian yang belum ada di susunan tersimpan disisipkan setelah
  pendahulunya menurut urutan bawaan (`getSections`), bukan ditaruh di akhir.
- **Kualitas asli:** `POST /public/uploads/:code` menerima badan JPEG mentah, disimpan apa adanya
  seperti foto lain. Hanya JPEG: iPhone mengubah HEIC ke JPEG sendiri saat memilih foto, sedangkan
  jalur PNG/WebP memakan ±770 MB RAM untuk 24 MP, melebihi `mem_limit` container api. JPEG 50 MP hanya
  ±105 MB. Karena sebab yang sama, unggahan admin lewat jalur PNG/WebP dibatasi 13 megapiksel dan
  dikodekan satu per satu (23 Des 2026, `MAX_WEBP_PIXELS`). JPEG bersisi sampai 8000 piksel tidak
  kena batas ini karena disimpan apa adanya.
- **Tidak mengganggu hari-H:** unggahan punya gerbang serentak sendiri (6 sekaligus, terpisah dari
  gerbang rute tamu), diproses satu per satu, kode dan jatah diperiksa sebelum badan permintaan
  dibaca, dan ditolak bila sisa disk kurang dari 2 GB supaya database dan check-in tidak kehabisan
  ruang.
- **ZIP dipecah per 2 GB** karena pustaka ZIP tidak mendukung berkas di atas 4 GB. Foto tamu tidak
  ikut "Semua foto (ZIP)" di Cadangan, tetapi ikut cadangan otomatis server.
- Tabel `guest_uploads` (migrasi 0061), terpisah dari `guests` sehingga sinkron scanner tidak
  tersentuh.

### Musik latar (22 Des 2026)

- Satu lagu MP3/M4A paling besar 20 MB, diunggah di Susunan → Musik latar dan langsung tersimpan.
  Berkasnya di `MEDIA_DIR/music/`, nama dan berkasnya di `invitation_cover.music_file/music_name`,
  dilayani di `/media/music/<uuid>.(mp3|m4a)` dengan dukungan Range (iPhone membutuhkannya).
- Musik mulai saat tamu membuka sampul, karena peramban hanya mengizinkan suara setelah ada sentuhan.
  Tombol di kanan bawah mematikan dan menyalakan; pilihannya diingat di HP tamu. Musik diam saat
  halaman tidak terlihat dan saat tamu merekam atau mendengarkan pesan suara. Mode mempelai tidak
  memutar musik.

### Judul bagian undangan dirapikan (22 Des 2026)

Permintaan pemilik: buang ciri tampilan yang terasa buatan AI. Sembilan bagian memakai pola yang sama (label kecil huruf kapital, lalu judul dengan satu kata miring), jadi:

- Label di atas judul dihapus beserta isiannya di tab Teks (`mempelaiLabel`, `galeriLabel`, `siaranLabel`, `rsvpLabel`, `usaiLabel`, `fotoLabel`, `kadoLabel`, `infoLabel`, `ucapanLabel`). Yang tersisa hanya yang memberi informasi: rentang tahun di Cerita dan tanggal di Waktu & tempat.
- Bagian yang artinya dulu ada di label memakai nama itu sebagai judul: "Siaran langsung", "Tanda kasih", "Foto dari Anda", "Ucapan & doa". Kata miring bawaan tinggal di "Kami yang *berbahagia*" dan "Terima kasih *atas doanya*"; admin tetap bisa memakai `*kata*` di judul mana pun.
- Nomor "01, 02" di pertanyaan dan lingkaran di belakang ikon Amplop/Wishlist dihapus.

### Tata letak undangan dan bingkai photobooth (22 Des 2026)

- **Judul bagian:** rata tengah di HP dan tablet. Mulai 860px RSVP, Informasi, dan Ucapan menjadi dua kolom dan judulnya rata kiri.
- **Galeri:** ukuran petak dihitung `susunGaleri` (`undangan/galeri.ts`), terpisah untuk 2 kolom (HP) dan 4 kolom. Pola 15 foto tetap; hanya beberapa foto terakhir yang diubah ukurannya supaya tidak ada ruang kosong (dites 1–80 foto).
- **Ucapan:** dua kolom kartu baru dipakai mulai enam ucapan (sejak 23 Des 2026; sebelumnya tiga), terbaru di kiri atas lalu berselang kanan dan kiri.
- **Bingkai photobooth** mengikuti tema undangan dan tetap berbunga (permintaan pemilik), menggantikan bingkai bunga merah muda: **Sampul** (`poster`, foto memudar ke latar), **Kalender** (`strip`, kalender dengan tanggal dilingkari), **Lengkung** (`tiket`, jendela melengkung). Halaman `/foto/<id>` ikut tema yang sama. Kunci lama dipertahankan. Warna dan bunganya sekarang lihat "Bingkai photobooth melati" di bawah.
- **Teks bingkai** tidak lagi ditulis di kode: `GET /booth/config` mengirim `event` (nama pendek mempelai, tanggal dan tempat acara utama lewat `mainEvent`, sama dengan undangan), disimpan di Dexie booth supaya tetap ada tanpa internet.

### Teks penjelasan admin dan notifikasi (22 Des 2026)

- Teks yang hanya menjelaskan (di bawah judul halaman, di bawah isian, kotak saran, penghitung karakter) dihapus dari seluruh admin. Contoh isian pindah ke `placeholder`; saran foto tinggal ukurannya. Yang tetap: peringatan, akibat penghapusan, status, dan langkah yang menghalangi.
- Notifikasi pindah dari bawah ke atas layar, tampil 4 detik, dan menyebut aksinya ("Tamu ditambahkan", "Rekening dihapus"), bukan lagi "Tersimpan"/"Terhapus" untuk semuanya.

### Urungkan hapus (22 Des 2026)

- Notifikasi hapus di admin punya tombol **Urungkan** (tampil 8 detik). Datanya kembali dengan id yang sama, beserta anak yang ikut terhapus (pembayaran vendor, balasan ucapan, foto moodboard), rujukan yang dilepas (tugas panitia, rundown), dan fotonya. Menghapus kelompok sambil memindahkan tamu juga kembali seperti semula.
- `services/undo.ts`: setiap rute hapus dibungkus `withUndo(deps, tabel, id, hapus)`, yang menyalin barisnya ke `undo_entries` dalam transaksi yang sama dan mengembalikan `undoId`. Relasinya dibaca dari katalog Postgres, jadi tabel anak baru ikut tanpa kode tambahan. Hapus lunak (tamu, vendor, buwuh) dan musik latar hanya mencatat kolom yang berubah (`SOFT_COLUMNS`).
- Berkas foto, suara, dan musik ditahan 2 menit (`UNDO_TTL_MS`), lalu dibuang permanen oleh `purgeUndo` (timer per penghapusan, saat API mulai, dan tiap jam). Selama itu alamat fotonya masih bisa dibuka.
- Berlaku sekali. Ditolak 409 bila data lain sudah berubah (nama yang sama dibuat lagi, atau induknya ikut dihapus).
- Tidak ada Urungkan untuk pembatalan check-in, pencabutan perangkat, dan melepas pilihan tamu di wishlist: ketiganya bukan penghapusan data.

### Pesan tamu, perkiraan porsi, dan tugas siap pakai (23 Des 2026)

Empat celah hasil riset yang disetujui pemilik.

- **Empat pesan per acara** (`GUEST_MESSAGE_KINDS`): **Simpan tanggal** (kabar tanggal sebelum undangan, tanpa tautan, meminta balasan), Undangan, Pengingat RSVP, dan **Jelang acara**. Isi dua pesan baru disunting di Pengaturan → Pesan WhatsApp (tabel `event_messages`; tidak ada baris = bawaan). Pesan undangan bawaan kini juga meminta balasan.
- **Kirim beruntun** memilih Pesan, Acara, dan **Tamu dari** (pihak, diingat per HP supaya tiap mempelai mengirim ke tamunya dari nomornya sendiri). Isi antrean ditentukan server (`queue` di `GET /guests`, `services/guest-messages.ts`): Simpan tanggal = belum dikabari dan belum menerima undangan apa pun; Jelang acara = menjawab hadir (acara tanpa RSVP: yang undangannya sudah terkirim). Pengingat RSVP tetap di halaman RSVP.
- **Batas 30 pesan WhatsApp per hari** (`WA_DAILY_LIMIT`) per akun admin, karena satu akun = satu nomor. WhatsApp tidak mengumumkan angkanya; 30 adalah perkiraan hati-hati. Batasnya lunak: tombol terkunci sampai admin menekan **Tetap kirim**. Dihitung dari `guest_messages`, satu baris per kiriman semua jenis pesan tamu, termasuk kirim ulang; membatalkan tanda menghapus catatannya. Instagram dan yang ditandai manual tidak dihitung. Ucapan terima kasih di halaman Hadiah juga tidak dihitung.
- **Beranda** menagih pesan Jelang acara mulai 7 hari sebelum acara (`UPCOMING_DAYS`), langsung membuka antreannya. Tujuh hari, bukan tiga, supaya cukup dengan batas harian.
- **Perkiraan porsi** di halaman RSVP (`estimatePortions`): tamu yang hadir × orang per tamu (rombongan memakai jumlah dari RSVP), ditambah yang belum menjawab atau belum pasti × persen datang, ditambah panitia dan keluarga. Tiga anggapannya disimpan bersama di `portion_config`; bawaan 2 orang, 85%, 0. Hilang setelah RSVP ditutup.
- **Daftar siap pakai** di Tugas panitia (`packages/shared/src/panitia-templates.ts`): berkas nikah (Pasal 3 PMA 30/2024), persiapan, pekan acara, setelah acara. Tenggat dihitung dari tanggal akad dan resepsi; yang sudah lewat dikosongkan. Batas daftar KUA = 10 hari kerja sebelum akad dengan melewati libur nasional dan cuti bersama 2027 (SKB 3 Menteri). Tugas yang judulnya sudah ada tidak ditawarkan lagi. Syarat tiap KUA bisa berbeda.
- Tabel baru (migrasi 0063) terpisah dari `guests`, jadi sinkron scanner tidak tersentuh.

### Sidebar dan Beranda dirombak (23 Des 2026)

Menggantikan "Sidebar dan Beranda ditata ulang (13 Nov 2026)". Pemilik tidak menyukai Beranda lama: fakta yang sama tertulis sampai tiga kali, dan kotak Hari-H penuh nol berbulan-bulan sebelum acara.

- **Sidebar** empat grup: **Tamu & undangan** (Tamu, RSVP, Ucapan, Isi undangan, Kelompok, Acara) · **Persiapan** (Vendor, Tugas panitia, Rundown, Seserahan, Moodboard) · **Hari-H** (Check-in, Buwuh, Hadiah, Doorprize, Photobooth, Perangkat) · **Lainnya** (Pengaturan, Panduan). Grup Undangan dan Keuangan dilebur. Di tiap grup yang paling sering dibuka ada di atas. Alamat halaman tidak berubah.
- **Beranda** = hitung mundur, daftar **Kerjakan berikutnya**, tiga angka. Kartu Mulai cepat, tiga kotak ringkasan, dan tombol Panduan dihapus; langkah awal Panduan yang belum selesai masuk ke daftar.
- **Kerjakan berikutnya** (`buildTasks` di `lib/home.ts`): yang mendesak dulu, lalu tenggat terdekat, lalu sisanya. Baru: tugas panitia yang terlambat atau jatuh tempo dalam 14 hari, kategori vendor yang belum dipesan, tugas panitia yang masih kosong, dan HP penjaga yang belum dipasang (mulai H-14). Enam baris tampil, sisanya dibuka lewat tombol. Tagihan persiapan berhenti mulai hari-H.
- **Tahap** dihitung dari semua acara bertanggal, bukan yang paling awal saja: akad 21 Mei dan resepsi 22 Mei sama-sama hari-H, dan "selesai" baru setelah resepsi. Sebelumnya Beranda sudah menganggap acara selesai pada hari resepsi.
- **Tiga angka**: persiapan = Tamu, RSVP hadir, Vendor dipesan; hari-H = check-in, Buwuh, Perangkat online (di atas daftar, diperbarui tiap 10 detik); selesai = Tamu hadir, Buwuh, Hadiah. Rincian per pihak ditulis di bawah angka tamu dan check-in bila lebih dari satu pihak terisi.
- `GET /admin/home`: `eventDate` diganti `events`; ditambah `vendors.unbooked` dan `panitia`; `vendors.due` tidak lagi dipotong lima.

### Alamat undangan tamu (23 Des 2026)

- Tautan tamu cukup `/u/KODE`; akhiran `/undangan` dihapus (alamat lama dialihkan). Tautan dengan nama tamu dibahas dan tidak dipakai: nama saja bisa ditebak, padahal kode melindungi RSVP, tiket, rekening, dan alamat kado.
- Kode yang salah, atau milik tamu yang sudah dihapus, dialihkan ke `/` (undangan umum, pengunjung mengisi nama sendiri). Hanya untuk jawaban 400/404; gangguan jaringan, server, dan batas percobaan tetap menampilkan pesan supaya tamu asli tidak kehilangan RSVP dan tiketnya.

### Warna undangan dari dekor (25 Des 2026)

Palet krem dan espresso diganti cokelat gelap, putih, dan hijau, mengikuti foto dekor pelaminan (gebyok kayu gelap, bunga putih, daun hijau). Susunan halaman tetap seperti 1 Des 2026.

- **Keputusan pemilik:** latar cokelat muda (`#d6c0a8`) dicoba lebih dulu, lalu diganti cokelat gelap supaya sama dengan kayu dekornya. Hijau hanya aksen, paling banyak 5–10%; satu bagian penuh berlatar hijau ditolak. Pada hari yang sama redesain kartu, ornamen gunungan, melati (gambar dan three.js), dan katalog 10 desain per bagian juga dicoba lalu dibatalkan. Yang dipakai adalah bentuk asli yang dipoles.
- **Cokelat:** latar `#512f22`, bagian berselang (RSVP, Informasi) `#46271c`. Diambil dari foto dekornya: tiga kelompok warna kayu terbesar di foto itu `#4b2519`, `#673a2b`, dan `#7f5041` (21–23% dari piksel cokelatnya masing-masing), dan latar berada di antara dua yang pertama.
- **Putih** untuk kartu dan tulisan. Kelas `u-kartu` mengganti nilai token menjadi versi di atas putih (tulisan cokelat tua, hijau tua), jadi isi kartu tidak perlu aturan warna sendiri. Kartu baru cukup diberi kelas ini.
- **Hijau** tombol `#5f6f52` di kartu putih dan `#a9b388` langsung di atas cokelat, keduanya dari palet cokelat-hijau-putih yang paling disukai di antara yang ditemukan di [Color Hunt](https://colorhunt.co/palettes/earth) (`#b99470 #fefae0 #a9b388 #5f6f52`, 19.527 suka pada 25 Des 2026). Hijau hangat dipilih karena daun di foto dekor berada di hue 109 (OKLCH) dan pasangan warna dinilai lebih serasi bila huenya berdekatan ([Schloss & Palmer 2011](https://pmc.ncbi.nlm.nih.gov/articles/PMC3037488)).
- **Hasil ukur** (luas piksel tanpa foto, cokelat/putih/hijau): HP 61/38/1, tablet 67/32/1, laptop 86/14/0. Bagian Mempelai dan Galeri tidak lagi berlatar putih di layar lebar, supaya latarnya tidak melompat dari gelap ke putih.
- **Kontras:** semua teks, termasuk yang di atas foto, memenuhi [WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) (4,5:1; teks besar 3:1). QR cokelat `#402b1f` di atas putih terbaca `zxing-wasm`, di layar maupun di gambar tiket.
- **Kode:** token di `undangan/warna.css` (dipakai sampul, undangan, dan halaman foto photobooth), salinannya untuk canvas dan warna bilah alamat HP di `undangan/warna.ts`; `warna.test.ts` menjaga keduanya sama.

### Polesan undangan (25 Des 2026)

- **Huruf:** Corinthia untuk nama dan aksen, Marcellus untuk judul, ayat, dan nama, Albert Sans untuk teks baca dan semua yang bisa diketuk. Marcellus dipilih pemilik dari empat huruf yang dibandingkan di halaman asli (EB Garamond, Marcellus, Ysabeau, Gilda Display); warna kartu tetap putih. Marcellus hanya punya satu tebal dan tidak punya miring, jadi tanda bintang untuk kata miring di judul dihapus. Hurufnya lebih lebar, jadi judul 34px dan ayat 18px di HP, mengecil di bawah 390px supaya "Kami yang berbahagia" dan baris ayat terpanjang tetap sebaris di HP 360px. Label kecil tidak lagi kapital berspasi. Unduhan huruf halaman tamu turun dari 110 KB menjadi 81 KB.
- **Kartu:** putih rata tanpa garis tepi dan bayangan, dengan dua ukuran sudut saja (`--r` 24px, `--r-2` 20px).
- **Kepala bagian** satu komponen `Kepala` (judul dan satu kalimat pengantar), jarak ke isinya sama di semua bagian (`--kop`).
- **Waktu dan tempat:** kalender dan rincian acara menjadi satu kartu, bertumpuk di HP dan dua kolom di laptop. Rinciannya rata kiri: satu baris waktu dan satu baris tempat, masing-masing dengan ikon, isi tebal, dan keterangan di bawahnya. Ini menggantikan teks rata tengah bertumpuk yang tidak disukai pemilik. Tautan di nama gedung diganti tombol "Lihat peta".
- **Cerita:** jalan penghubung digambar satu lengkung per cerita (`Jalan` di `bagian.tsx`), dan bagian yang sudah dilewati dibuka dengan `clip-path` mengikuti gulir. Sebelumnya satu jalur panjang memakai `stroke-dasharray`. Karena gambarnya ditarik sedangkan garisnya `non-scaling-stroke`, panjang garis di layar berbeda dari panjang jalurnya, sehingga garis hijau berhenti di tengah dan sepotongnya muncul di dekat cerita terakhir. Letak tiap cerita dihitung dari `offsetTop`, karena halaman masih digeser di balik sampul saat pertama kali diukur.
- **Tanda kasih:** Amplop digital dan Wishlist menjadi dua baris berikon dengan tanda plus, dan isinya terbuka tepat di bawahnya.
- **Ucapan:** teksnya Albert Sans 18px seperti teks baca lain, nama pengirim 14px dan lebih redup, karena yang dibaca adalah ucapannya. Teks ucapan sempat memakai huruf judul dan dinilai pemilik tidak senada dengan halamannya. Umur ucapan ditulis lengkap ("2 hari", bukan "2 h").
- **Foto pembuka** punya isian sendiri di **Susunan → Lainnya** (`invitation_cover.opening_photo_media_id`), supaya layar kedua tidak mengulang foto sampul. Bila kosong dipakai foto galeri pertama. Di laptop foto tegak dipotong di 60% dari atas, supaya wajah mempelai berada di atas nama, bukan di baliknya.
- **Laptop:** tiket sejajar dengan tepi kanan isi.

### Bingkai photobooth melati (25 Des 2026)

- **Bunga:** pemilik meminta melati, dicampur bunga lain supaya tidak membosankan. Isinya melati ronce seperti yang dipakai pengantin wanita, mawar putih gading, kuncup kantil di ujung untai, melati mekar, dan sedikit daun. Menggantikan anemon dan ranunculus yang digambar kode (`flowers.ts`, dihapus).
- **Gambar:** dua gambar tembus pandang seukuran cetak di `apps/web/src/assets/booth/`: `melati-atas.webp` menjuntai dari sudut kanan atas, `melati-bawah.webp` memeluk sudut kiri bawah. Keduanya dirender dari model 3D buatan sendiri, tanpa aset orang lain. Namanya didaftarkan di `globPatterns` (`vite.config.ts`) supaya ikut tersimpan di laptop booth dan bingkainya utuh saat offline.
- **Warna dan huruf:** latar cokelat `#512f22`, tulisan putih, kalender dan QR di kartu putih, lingkaran dan garis hijau, semuanya dari `undangan/warna.ts`. Nama memakai Corinthia, sisanya Albert Sans. EB Garamond tidak dipakai lagi di mana pun dan paketnya dihapus.
- **Cetak:** tulisan paling dekat 48 px (4 mm) dari tepi, karena printer tanpa tepi memotong 2–3 mm. Latar gelap memakai lebih banyak tinta dan biasanya tercetak lebih tua daripada di layar, jadi warnanya perlu dicek dengan satu cetakan di Epson L3110.

### Undangan dua nada (28 Des 2026)

Undangan digambar ulang di FigCraft bagian demi bagian, disetujui pemilik di sana, baru dipindah ke kode. Susunan bagian, garis waktu cerita, dan galeri bento tetap. Entri ini menggantikan warna, sudut kartu, dan kalender di dua entri 25 Des 2026.

- **Dua nada:** bagian bergantian putih hangat (`#f8f5f1`) dan cokelat (`#36261c`) supaya halaman tidak cokelat terus. Sejak 29 Des 2026 seluruh latar cokelat, lihat "Latar cokelat menyatu". Supaya bagian kosong tidak meninggalkan sambungan, `bagian()` di `invitation-page.tsx` mengembalikan null untuk bagian kosong, termasuk tanda kasih (`isiKado`).
- **Token:** `u-kartu` memakai nilai token untuk di atas latar terang. Hijau tombol `#4f6b3d` di atas putih dan `#a5bd8c` di atas cokelat.
- **Ornamen** kini hanya di Cerita dan e-tiket; lihat "Ornamen pernikahan" di bawah.
- **Dihapus atas permintaan pemilik:** ayat, perkenalan (pekerjaan) mempelai, judul bagian mempelai ("Kami yang berbahagia"; fotonya langsung menyusul kalimat pembuka), dan siaran langsung. Pembuka kini salam dan satu kalimat, "Berawal dari pinjam catatan, berlanjut selamanya.", yang bisa diganti di admin **Teks** (satu frasa per baris, baris terakhir ditulis tangan). Kolom `couple_profiles.bio`, `invitation_cover.greeting`, `live_url`, dan `live_note` dibiarkan di database dan tidak dipakai lagi.
- **Komponen:** sampul punya tombol "Buka undangan" (geser dan gulir tetap jalan); acara satu kartu per tanggal dengan tombol "Simpan tanggal", menggantikan kalender yang tanggalnya diketuk; kehadiran tiga pilihan berikon; tiket seperti karcis sobek; ucapan satu kotak dengan tab Tulis dan Rekam suara; galeri layar penuh punya deretan foto kecil.
- **Logo bank** (BNI, BRI, Mandiri, GoPay) dari [idn-finlogos](https://github.com/hafidznoor/idn-finlogos), lisensi CC BY-NC 4.0; sumbernya dicatat di `assets/bank/SUMBER.md`. Logo dipilih dari nama bank yang diketik admin (`bank.ts`); bank lain tampil sebagai nama.
- **Jarak:** HP tepi 16, judul 64 dari atas, judul ke isi 32, bawah 80, isi kartu 20. Laptop 140, 56, 140, dan 24. Antarkartu 12.
- **Bingkai photobooth** tidak ikut berubah: warnanya disalin ke `lib/booth/warna.ts` selama photobooth ditahan.

### Ornamen pernikahan (28 Des 2026, disusun ulang 29 Des 2026)

Bunga garis, cahaya jendela, lipatan kain, lalu motif batik masing-masing hanya bertahan beberapa jam. Versi 28 Des (janur kuning sebagai bawaan, ornamen menempel di pojok, hanya di bagian cokelat) diganti sehari kemudian: pemilik ingin tiap ornamen muncul sekali saja, menyatu dengan isi bagiannya, dan punya filosofi yang cocok.

| Bagian | Ornamen | Alasan |
|---|---|---|
| Sampul | Foto saja | Batik kawung dihapus: di HP menimpa jas dan tangan, di laptop menjadi pita yang memotong foto dari nama |
| Pembuka | Foto saja | Fotonya sudah penuh |
| Mempelai | Kata "dan" bertulisan tangan | Menyambung kedua nama menjadi "Hasri dan Ramli", seukuran namanya. Sulur sirih dihapus: di laptop kedua sulurnya terpisah dan terpotong tepi foto. Tanda "&" Corinthia juga diganti: bentuknya mirip huruf E |
| Cerita | Wayang Kamajaya dan Dewi Ratih | Pasangan lambang cinta |
| Potret | Foto saja | Pita batik sekar jagad memotong Cerita dari Potret; kamera studio berkain batik juga dicoba dan ditolak |
| Waktu & tempat | Tanpa ornamen | Janur kuning dihapus: tertancap di sudut kartu, berebut perhatian dengan tanggal, dan mendorong kartunya turun sekitar 190px |
| Kehadiran | Batik grompol di tepi tiket | "Berkumpul": rezeki dan kerabat yang datang |
| Tanda kasih | Tanpa ornamen | Seikat padi dihapus. Bunga dari simpul ekor dua naga (naskah Keraton Yogyakarta, 1803) juga dicoba dan ditolak: terlalu besar dan menyaingi wayang |
| Perlu diketahui | Tanpa ornamen | Batik truntum dihapus: pita selebar layar yang memotong halaman |
| Ucapan | Foto di atas judul, hanya di HP | Foto keempat di galeri, melebur ke latar (`u-uc-foto`), memberi jeda di antara deretan kartu putih. Di layar lebar tidak tampil: foto 900px belum cukup tajam. Kembar mayang dihapus: terjepit di antara judul dan kotak ucapan |
| Penutup | Foto saja | Gong dihapus |

- **Bukan Rama dan Shinta**, karena kisahnya memuat penculikan dan kesetiaan yang diragukan. Parang, gunungan, melati, ukiran gebyok, kain batik gelap di belakang foto mempelai, dan tumpukan uang logam juga tidak dipakai.
- **Aksara Jawa dicoba lalu dihapus.** Kata seperti tresna dan pangèstu dicoba di atas judul (hanya pratinjau), samar di seluruh latar (terlalu ramai), lalu samar di belakang empat judul (jelek, seperti noda). Latarnya kembali cokelat polos. Tokoh wayang lain (Dewi Sri, Semar, kereta Kresna) tidak dipakai karena wayang sudah ada di Cerita.
- **Warna krem** (`#e8c49e`). Emas tua sudah dicoba; pemilik memilih krem.
- **Kode:** `undangan/ornamen.css` dan komponen `Ornamen` di `kit.tsx`; gambar di `assets/ornamen/` (WebP) dan `assets/batik/` (SVG), asalnya di `SUMBER.md`. Gambarnya dipakai sebagai mask, jadi warnanya diatur di CSS. Tempat ornamen ada di komponen bagiannya, bukan menurut urutan, sehingga tetap benar saat Susunan diubah.
- **Gambar tiket unduhan** juga memakai pita grompol; bila motifnya gagal dimuat, tiketnya tetap jadi.

### Latar cokelat menyatu (29 Des 2026)

Pemilik ingin perpindahan antarbagian halus dan menyambung, tanpa apa pun yang memotong. Garis potong selalu muncul selama latarnya berganti warna, jadi seluruh halaman sekarang memakai satu latar cokelat (`#36261c`). Bagian "Undangan dua nada" di atas tidak berlaku lagi untuk latarnya.

- **Tidak ada bagian yang punya latar sendiri.** Latar hanya ada di `.und`. Selingannya kartu putih (`u-kartu`): tanggal, konfirmasi, tiket, Tanda kasih, tanya jawab, dan ucapan. Ornamennya krem.
- **Sampul, Pembuka, dan Penutup:** fotonya melebur ke latar. Kalimat Pembuka: baris awal kecil, baris terakhir besar bertulisan tangan putih seperti nama di sampul (hijau tenggelam di cokelat, dan dua baris yang sama besar saling berebut perhatian). Penutup di HP dimulai dari gong dan "Terima kasih", lalu fotonya muncul perlahan sebagai gambar terakhir.
- **Sampul** terangkat utuh sebagai lembar bersudut bulat selama 1 detik. Dari tombol gerakannya mulai pelan, dari geseran jari langsung melaju. Versi yang memudar sambil terangkat diganti: terasa melompat, dan tulisannya sempat menimpa tulisan halaman di bawahnya.
- **Ditolak setelah dicoba di website,** semuanya untuk menyambung bagian putih dan cokelat: garis lurus, warna seluruh layar yang ikut gulir (berkedip), gradasi panjang (berkabut), dan lembar bersudut bulat (memotong), baik yang berganti empat kali maupun dua babak.
- **Tidak dipilih di FigCraft:** putih menyatu dengan foto berbingkai, dan foto berlangit terang sebagai penyambung putih ke cokelat (prewedding mereka di studio indoor).

### Alat hari-H dan admin senada undangan (29 Des 2026)

Pemilik meminta `/scan`, `/buwuh`, admin, dan halaman masuk berwarna senada dengan undangan tamu, dengan syarat utama mudah dan cepat dipakai. Digambar dulu di FigCraft (`scan-buwuh.figcraft`), disetujui, lalu dipasang.

- **Warna:** token di `styles.css` diganti dari navy ke cokelat, krem, dan putih undangan (terang dan gelap), jadi semua halaman yang memakai token ikut berubah tanpa disentuh. Huruf menjadi Albert Sans. Hijau, kuning, dan merah tetap khusus untuk hasil dan status, selalu sebagai latar lembut.
- **Komponen bersama** di `components/device/`: `AppBar` (bilah cokelat, status kiriman, menu ⋮), `controls.tsx` (tombol dan isian besar, chip, penghitung orang), `BottomSheet`, `AuthShell`/`AuthCard` (halaman masuk), `PairForm` (halaman pasang scanner, buwuh, dan layar). `buwuh.css` dihapus.
- **Scan tanpa menutup hasil:** tamu yang berhasil masuk tampil di panel hijau di bawah kamera (HP) atau di kolom kanan (layar lebar), sementara kamera tetap membaca. QR berikutnya langsung menggantikannya. Hanya "Sudah masuk", "Tidak valid", dan jumlah rombongan yang menahan pembacaan. Karena itu kamera kini mengingat beberapa kode yang baru terbaca (`lib/scan/recent-codes.ts`): QR yang belum disingkirkan tidak dibaca dua kali, dan pembacaan berikutnya menunggu proses sebelumnya selesai.
- **Rombongan:** jumlah 1 sampai 12 dicatat dengan satu ketukan; lebih dari itu diketik.
- **Tamu terakhir** tetap terlihat dengan tombol Ubah selama masa koreksi 2 menit.
- **Tamu baru** tidak lagi menanyakan nomor HP; admin bisa melengkapinya nanti.
- **Buwuh:** kabar "tersimpan" menempati kartu jumlah (atau tombol bawah di meja barang) lengkap dengan tombol Ubah, dan mengetuk nama barang sama dengan menambah satu.
- Yang tidak berubah: mesin offline, skema Dexie, protokol sinkron, dan photobooth (hanya ikut berganti warna).

### Pembersihan pola "buatan AI" dan meja buwuh baru (29 Des 2026)

Pemilik menilai penanda Hadir/Tidak hadir di admin terlihat seperti buatan AI dan meminta scan, buwuh, dan admin diperiksa seluruhnya. Rancangan halaman "Usulan baru" di FigCraft disetujui dan dipasang bersamaan.

- **Dihapus dari admin:** titik dan lencana warna status, kartu angka berikon (lima bentuk berbeda menjadi satu `Summary`), ikon di dalam lingkaran, avatar inisial di ucapan, garis tebal di kutipan balasan, label huruf kapital renggang, angka monospace, bintang kuning VIP. Status kini teks biasa; warna hanya untuk yang perlu ditindak.
- **Undangan:** ikon di Waktu & tempat, Tanda kasih, dan pesan suara tanpa kotak di belakangnya.
- **Layar sapa, dapur, dan undian** memakai cokelat undangan, bukan hitam. Logo bawaan (merah muda) menjadi krem dan cokelat.
- **Scan:** jumlah orang dipilih dengan satu ketukan (1 sampai 4; 5+ membuka papan 1 sampai 12, dan kamera berhenti membaca selama papan terbuka) menggantikan tombol − dan +. Suara disiapkan pada sentuhan pertama karena iPhone menolak suara tanpa sentuhan. Layar HP tidak mati sendiri di `/scan` dan `/buwuh`.
- **Meja uang:** tombol ⌫ membatalkan ketukan terakhir, Kosongkan pindah ke bawah, dan pecahan 10.000 ke atas lebih tinggi. Bila nama yang diketik sudah tercatat di HP itu, alamat, jumlah, dan jamnya muncul di samping label Nama.
- **Meja barang:** kartu bergambar dan papan jumlah 1 sampai 10, menggantikan baris dengan tombol − dan +. Mengetuk kartu kosong mencatat 1; "Jumlah lain" untuk pecahan dan di atas 10.
- **Tabel di HP:** `meta.card` sebelumnya tidak pernah dipatuhi (`data-card-fixed` kosong dianggap tidak ada); sudah diperbaiki, dan sel berisi "—" tidak lagi memakan satu baris.

### Tata letak admin yang lebih ringkas (29 Des 2026)

Pemilik meminta tata letak admin diperiksa dengan ukuran kemudahan memakai. Empat perubahan disetujui lewat sketsa; halaman lain dinilai sudah cukup.

- **Tamu dan RSVP di HP:** satu tamu dua baris (69px, sebelumnya sekitar 170px): nama, lalu kelompok dan status terakhirnya. Ketuk barisnya untuk rincian; di Tamu rinciannya memuat tombol Ubah, QR, dan Hapus, di RSVP langsung mencatat jawaban. Kotak centang muncul setelah "Pilih tamu" di menu ⋯. Perkiraan porsi di RSVP pindah ke bawah daftar (HP saja).
- **Tugas panitia, Hadiah, dan Masuk terbaru di HP** memakai baris yang sama. Tugas dicentang langsung di kiri barisnya; tenggat di kanan, merah bila terlambat. Hadiah yang belum dibalas punya tombol Kirim, yang sudah bertuliskan "Sudah dibalas"; "Tandai dibalas" ada di ⋯ barisnya. Masuk terbaru menampilkan jam dan jumlah orang; perangkatnya terlihat saat barisnya diketuk.
- **Status perangkat dan jenis hadiah** ditulis sebagai teks biasa, bukan lencana.
- **Pindah halaman:** bilah bawah di HP (Beranda, Tamu, RSVP, Check-in, Menu). Bilah serupa pernah ada (lihat "Tampilan HP seperti aplikasi") dan hilang saat admin pindah ke sidebar shadcn-admin. Di laptop menu dirapatkan sehingga Buwuh sampai Perangkat terlihat pada tinggi 650px ke atas.
- **Tombol di judul halaman (HP):** satu tombol utama, sisanya di ⋯. Di Tugas panitia daftar tugas dan anggota menjadi dua tab supaya tugas langsung terlihat. Filter menjadi satu baris yang digeser.
- **Susunan undangan:** urutan bagian di paling atas; di laptop di kolom kiri, foto di kolom kanan.

### Hasil scan dari riset (29 Des 2026)

Rancangan pertama (putih bila lolos, layar penuh berwarna bila bermasalah) dibuat tanpa riset. Pemilik meminta riset dulu dengan ukuran mudah, cepat, dan informatif. Hasilnya digambar di FigCraft (halaman "Hasil scan (riset)"), disetujui, lalu dipasang. Menggantikan butir "Scan tanpa menutup hasil" di atas untuk peringatan.

- **Satu bentuk untuk semua hasil:** pita status berwarna, isi putih, tombol langkah berikutnya. Warna mengikuti kebiasaan pretixSCAN: hijau masuk, kuning sudah masuk, merah tidak dikenal.
- **Warna:** hijau kebiruan `#2B7A6A`, kuning `#E5A823`, merah jingga `#AD3111`. Hijau dan merah sebelumnya hampir sama dalam simulasi buta warna merah-hijau (jarak 15, sekarang 36). Ikon dan kata selalu menyertai warnanya.
- **Kilat sesaat di area kamera** tiap ada hasil baru: dua tamu berurutan sama-sama hijau, dan iPhone tidak mendukung getar dari halaman web.
- **Peringatan tidak lagi menahan kamera** dan tidak menutup sendiri: bertahan sampai ditutup atau diganti QR berikutnya (paling cepat 2 detik kemudian). Hanya jumlah rombongan yang menahan pembacaan.
- **Mencatat, bukan menolak:** buku tamu pernikahan adalah alat pencatat, jadi tidak ada kata penolakan. "Tidak valid" dipecah menjadi "Tidak ditemukan" (kode tidak ada di data HP ini, dengan jam data terakhir diperbarui) dan "Bukan QR undangan"; keduanya memberi "Cari nama" dan "Tamu baru".
- **Sudah masuk** menonjolkan lamanya ("35 menit lalu"), lalu jam, perangkat, dan jumlah orang. "Catat tamu lain" mencatat orang berbeda yang membawa QR sama sebagai tamu baru; ini usulan sendiri, tidak ada sumbernya.
- **Belum diuji:** keterbacaan di bawah matahari dan kecepatan penjaga sungguhan. Rencananya 2 sampai 3 calon penerima tamu memindai sekitar 20 QR campuran.
- Sumber: pretixSCAN, Kitaberdua (panduan buku tamu QR), MDN (penggunaan warna), Can I use (`navigator.vibrate`), studi keterbacaan sekilas MIT (PMC5213401).

### Empat cacat admin (29 Des 2026)

Ditemukan dengan menjalankan sekitar 40 aksi di data contoh, bukan dengan melihat halamannya. Kelima usulan redesain dari audit yang sama ada di "Admin baru" di bawah.

- **Isian halaman tidak hilang diam-diam:** Mempelai, Teks, Susunan, Situs, Pesan WhatsApp, dan balasan ucapan menanyakan "Buang perubahan?" saat ditinggalkan. Sebelumnya hanya dialog yang menjaga isiannya.
- **Pesan tanpa tautan tidak bisa dikirim:** selama alamat situs kosong, tombol WhatsApp, Instagram, dan Salin mati di Kirim, Kirim beruntun, dan Pengingat RSVP. Sebelumnya pesan berisi "(isi alamat situs di Pengaturan)" tetap terkirim dan ditandai sudah terkirim. Pesan yang memang tidak memakai `{link}` tetap bisa dikirim.
- **Baris baru langsung kelihatan:** tamu, perangkat, seserahan, dan tugas yang baru ditambahkan naik ke paling atas. Daftar tamu menerima `fresh` (id dipisah koma, paling banyak 50) karena urutannya dibuat server.
- **Tagihan vendor di Beranda membuka vendornya:** `/admin/vendor?tagihan=terlambat|segera` menampilkan hanya vendor yang ditagih, tanpa ringkasan angka.

### Admin baru (29 Des 2026)

Kelima usulan redesain dari audit digambar di FigCraft (halaman "Admin baru"), disetujui, lalu dipasang. Ukurannya: mudah, informatif, sederhana, tidak membingungkan, tanpa pola buatan AI. Menggantikan "Tata letak admin yang lebih ringkas" untuk bilah bawah, halaman RSVP, dan filter; dan "Sidebar dan Beranda dirombak" untuk isi sidebar.

- **RSVP digabung ke Tamu.** Satu daftar dengan tab Semua, Belum dikirim, Belum jawab, Hadir, Ragu, Tidak hadir beserta jumlahnya. Kehadiran diubah langsung di tabel (laptop) atau di rincian tamu (HP). `/admin/rsvp` mengarah ke Tamu. Tamu biasa selalu dihitung satu orang; jumlah orang hanya diminta untuk rombongan.
- **Isi undangan menjadi satu halaman** dengan pratinjau HP yang ikut berubah selama mengetik (sebelumnya delapan halaman tanpa pratinjau). Satu tombol Simpan untuk semua bagian. Rincian pola di `docs/design.md`.
- **Menu:** Beranda, Tamu, Vendor, Tugas, dan Menu di bilah bawah HP; sidebar laptop memakai urutan yang sama. Menu tidak berubah sendiri menurut tahap acara.
- **Daftar lebih dulu:** kartu angka ringkasan diganti satu kalimat di bawah judul. Vendor menjadi satu daftar per kategori menurut kemendesakannya, menggantikan papan kartu.
- **Alat bawaan template dibuang** (gaya sidebar, arah teks, kolom tampilan). Kotak Cari sekarang menemukan tamu, vendor, dan isian, bukan hanya menu.
- **Saringan:** tombol putus-putus bertanda ⊕ diganti tab dan kotak pilih biasa, karena tanda tambah dikira menambah data.
- **Seret dan jatuhkan** berkas berlaku di semua tempat unggah (foto, galeri, musik, bukti bayar, impor tamu). Rekening di admin memakai logo bank yang sama dengan di undangan.
- **Dipindah ke ⋯:** Porsi siap, Kabar VIP, dan Ekspor di Check-in; Jam datang hari-H di Vendor. Jumlah suvenir dan perbandingan RSVP tidak lagi ada di judul Check-in. Di HP Hapus dan Batalkan ada di dalam baris yang dibuka.
- **Foto cerita di undangan** mengecil menjadi penanda 70×80 px (kanan tahun dan judul di HP, di bawah tahun di laptop); diketuk untuk membesar.

### Satu gaya untuk semua halaman admin (29 Des 2026)

Banyak dari "Admin baru" tidak disukai pemilik. Pemeriksaannya menemukan tiga gaya yang bercampur: baris polos di atas krem, kartu putih, dan gaya sendiri di Moodboard dan Pengaturan. Setelah riset, satu gaya digambar untuk semua halaman di FigCraft (halaman "Satu gaya"), disetujui, lalu dipasang. Susunan halaman dan menu dari "Admin baru" tetap; yang diganti bentuknya. Pola lengkapnya di `docs/design.md`.

- **Lembar putih di atas krem**, sama seperti kartu putih di undangan, menggantikan baris polos tanpa kartu. Judul halaman dan dialog memakai Marcellus, huruf judul undangan. Hijau hanya untuk yang sudah dibayar atau selesai, merah hanya untuk yang terlambat.
- **Vendor** menulis harga, yang sudah dibayar, dan sisanya dengan rupiah penuh di tiap baris, laptop dan HP (permintaan Hasri). Yang sudah dipesan dan yang belum dipisah menjadi dua lembar; tab dan kotak carinya dihapus karena isinya belasan baris dan pencarian ada di ⌘K. Tautan dari Beranda tidak lagi menyaring: yang terlambat sudah di baris teratas.
- **Beranda** memakai foto pembuka undangan. Pencarian di HP pindah ke halaman Menu.
- **Kelompok, Acara, dan Rundown** menjadi tabel seperti Tamu. "Kirim pesan" di Acara membuka Kirim beruntun untuk acara itu; mengubah isi pesannya ada di ⋯.
- **Ucapan** bisa dicari menurut nama atau isi (`q` di `GET /admin/guestbook`).
- **Moodboard** tanpa sampul besar di admin; sampul tetap tampil di halaman vendor.

### Sidebar laptop baru (29 Des 2026)

Pemilik kurang suka gaya menu samping yang lama: 18 halaman tampil sekaligus dengan baris rapat, dan hanya empat yang berikon sehingga tulisannya mulai dari dua garis. Warnanya tidak dipersoalkan, jadi cokelatnya tetap (versi krem sempat digambar lalu dibuang). Dipilih dari tiga gambar di FigCraft (halaman "Sidebar"): baris lega 40px, semua baris berikon, halaman yang dibuka menjadi kotak krem, dan nama pasangan memakai tulisan tangan undangan. Melipat halaman ke tiga kelompok sempat dipasang lalu dibatalkan: pemilik ingin semua menu terlihat. Sebagai gantinya tinggi baris mengikuti tinggi layar, sehingga semuanya muat tanpa menggulir mulai tinggi jendela sekitar 640px. Kelompok "Undangan" menjadi "Tamu dan undangan" dengan urutan mengisinya (Acara, Kelompok, Isi undangan, Ucapan), karena Kelompok mengatur tamu; Panduan pindah ke dasar menu di atas Pengaturan karena halaman bantuan. Di mode gelap sidebar memakai cokelat yang lebih muda (`#4a3528`), karena cokelat tua menyatu dengan latar (kontras 1,09 banding 1).

### Admin modern minimalis (30 Des 2026)

"Satu gaya untuk semua halaman admin" dan "Sidebar laptop baru" kurang disukai pemilik: terasa sesak dan terikat susunan lama. Setelah riset dasbor modern (Dribbble dan produk jadi), beberapa opsi digambar di FigCraft; yang dipilih "Opsi 4", disetujui, lalu dipasang di semua halaman admin, laptop dan HP, terang dan gelap. Warna krem, garis baris, dan Marcellus di admin tidak berlaku lagi. Pola lengkapnya di `docs/design.md`.

- **Bentuk:** latar abu-abu hangat, lembar putih tanpa garis dan bayangan, tombol dan tab kapsul, kolom isian terisi abu, satu tombol utama per halaman. Cokelat tua undangan tersisa sebagai warna tombol. Hijau tetap hanya untuk yang sudah dibayar atau selesai, merah hanya untuk yang terlambat.
- **Daftar dan rinciannya berdampingan** di laptop, sehingga memilih baris tidak menutup daftarnya. Di HP rincian menjadi halaman penuh dengan tombol kembali.
- **Sidebar** menyatu dengan latar; halaman yang dibuka menjadi kapsul putih. Semua menu tetap terlihat dan berikon, sesuai keputusan 29 Des.
- **Diuji dengan menjalankan aksinya** di jendela Chrome terlihat (laptop dan HP): tambah, ubah, hapus, dan urungkan. Temuannya: vendor baru tidak terlihat di daftar karena hanya terhitung sebagai kandidat, jadi rinciannya sekarang langsung terbuka.

### Scan dan meja buwuh baru (30 Des 2026)

Digambar ulang di FigCraft tanpa terikat susunan lama, disetujui, lalu dipasang. Versi pertama memakai blok warna satu layar penuh dan dinilai jelek setelah dipasang; dari tiga gambar pengganti (FigCraft, halaman "Scan dan buwuh, 3 pilihan") pemilik memilih **A untuk scan** (kartu putih di latar abu-abu, warna hanya di lencana dan bingkai kamera) dan B untuk buwuh (foto mempelai dan lembar putih). Setelah dipasang, fotonya ternyata tidak cocok, jadi **buwuh juga memakai A**; kotak barang dengan + dan − dari B tetap dipakai. Menggantikan bentuk layar di "Alat hari-H dan admin senada undangan" dan "Hasil scan dari riset" (arti warna dan aturan pencatatannya tetap), serta seluruh alur di "Meja buwuh".

**Scan**

- **Cari nama dan Tambah tamu sejajar di layar depan.** Sebelumnya "Tamu baru" tersembunyi di tab pencarian dan membingungkan.
- **VIP langsung berbeda:** kartu cokelat dengan tulisan VIP besar, sedangkan tamu biasa kartu putih, dengan bunyi dan getar sendiri.
- **Tambah tamu** menawarkan nama mirip yang sudah ada di daftar sebelum mencatat orang baru.

**Meja buwuh**

- **Urutan sesuai kebiasaan desa.** Barang dicatat saat datang. Amplop dibuka setelah acara, dan nominalnya diisi admin di `/admin/buwuh`. Di HP hanya amplop laki-laki yang ditandai diterima. Tombol pecahan uang di HP dihapus.
- **Perempuan dan laki-laki dua menu terpisah.** Perempuan: nama dan alamat, Lanjut, lalu barangnya, tanpa pilihan Barang atau Amplop, karena perempuan pasti membawa barang. Nama dan barang sempat dijadikan satu layar, lalu dipisah lagi karena terasa sesak. Amplopnya tidak dicatat di HP: pencarian nama untuk menandai amplop sempat ada lalu dibuang (permintaan pemilik), dan uangnya langsung diisi admin. Akibatnya perempuan yang hanya memberi amplop tanpa barang tidak bisa dicatat di HP. Laki-laki selalu uang, tidak pernah barang. Satu catatan sekarang boleh berisi barang dan amplop sekaligus; aturan lama "uang atau barang, tidak keduanya" tidak berlaku lagi.
- **Jumlah barang hanya dengan + dan −** (permintaan pemilik); mengurangi sampai nol membatalkan barangnya. Papan angka dihapus, jadi HP tidak bisa mencatat pecahan seperti 2,5 kg; admin bisa membetulkannya.
- **Kartu tersimpan hanya 1,5 detik** dan tanpa tombol (sebelumnya 6 detik dengan Ubah/Urungkan, dinilai terlalu lama). Membetulkan lewat Riwayat.
- **Alamat diketik biasa**, tanpa deretan tombol dan tanpa saran (permintaan pemilik, 30 Des 2026). Pelengkap otomatis sempat ada lalu dibuang, bersama menu admin "Atur daftar alamat" dan rutenya; kolom `buwuh_config.addresses` dibiarkan, tidak dipakai.
- **Admin hanya satu tabel, tanpa tab** (`/admin/buwuh`, `pages/buwuh/gift-table.tsx`, dari coretan pemilik): satu baris per pemberi, satu kolom per barang di daftar yang pernah diterima, lalu kolom **Uang**; "–" bila tidak ada, "Belum dibuka" bila amplop laki-laki belum diisi nominalnya. Satuannya di judul kolom, dan ditulis di sel hanya bila berbeda. Barang di luar daftar berkumpul di "Lainnya". Di HP tetap berbentuk tabel (`DataTable grid`), kolom nama diam saat digeser. Tab "Belum dibuka", "Dibuka", dan "Barang" sempat ada lalu dibuang. Kumulatifnya di atas tabel (`totals.tsx`): uang dan jumlah orang dengan angka besar, lalu daftar barang dengan nama di kiri dan jumlah rata kanan (deretan angka besar per barang terlihat tidak rapi); baris Total di dalam tabel ditolak pemilik karena terlihat seperti isi data. Nominal bisa diisi untuk siapa pun: laptop cari nama, Enter, nominal, Enter; HP ketuk barisnya, Isi amplop, lalu cari nama berikutnya.
- **Tanpa nomor amplop:** pemilik menilai nomor tidak ada gunanya.
- **Lebih dari satu HP:** HP pasangan mengunduh catatan HP lain lewat `GET /api/v1/buwuh/entries?sinceRev=`, supaya nama yang dicatat di HP pertama bisa dicari di HP kedua. Nominal tidak pernah dikirim ke HP.
- **Aturan gabung** (`services/buwuh.ts`): isi catatan (nama, alamat, barang) hanya boleh diubah HP pencatatnya, versi terbaru menang, dan terkunci setelah admin mengubahnya. Tanda amplop ber-id masing-masing; API tetap menerimanya dari HP mana pun karena aplikasi versi lama bisa menandai catatan HP lain. Nominal hanya milik admin; mengisinya otomatis menandai amplop diterima dan catatannya tidak bisa lagi dihapus dari HP. Nominal yang dikosongkan lagi pada pembawa barang berarti tidak ada amplop.
- **Migrasi `0065_amplop_buwuh.sql`** mengubah catatan uang lama menjadi amplop yang sudah dibuka; diuji di `test/buwuh-migration.test.ts`.

### Versi baru lewat refresh (30 Des 2026)

- **Simpanan di perangkat hanya cadangan** untuk sinyal lambat atau putus; selama ada internet, versi terbaru yang dipakai. Sebelumnya versi baru baru terpasang setelah semua tab ditutup atau "Perbarui" diketuk, dan menyulitkan saat ada perbaikan.
- **Dipasang saat halaman dibuka atau dimuat ulang** (`lib/pwa.ts`), setelah seluruh berkasnya terunduh, jadi sinyal yang putus di tengah tidak merusak aplikasi. Halaman tetap terbuka seketika dari simpanan.
- **Tidak pernah di tengah pencatatan:** begitu layar diketuk, diketik, atau memindai, yang muncul tombol "Perbarui" (scanner, buwuh, admin). Begitu juga bila ada tab lain, karena isiannya bisa hilang.
- **Pindah dari versi sebelum ini:** halaman lama belum bisa memasang versi baru lewat refresh, dan di Safari iPhone menutup tab pun sering tidak cukup. Service worker baru (`public/sw-pindah.js`) mengenali halaman itu lalu memindahkannya sendiri.
- Versi baru dicari saat halaman dibuka, saat layar kembali dilihat, dan tiap 5 menit. Catatan yang belum terkirim tersimpan terpisah dan tidak ikut berganti.

### QR yang sama dibaca lagi (30 Des 2026)

- Dulu QR yang baru terbaca ditahan sampai 3 detik tidak terlihat, dan setiap kali terlihat hitungannya mulai lagi. Akibatnya, setelah "Sudah masuk" ditutup, QR yang sama tidak pernah terbaca selama terus diarahkan.
- Sekarang hasil yang ditutup penjaga (tombol ✕ atau batal mengisi jumlah rombongan) membuat QR itu terbaca lagi 1,5 detik kemudian, walau kamera tidak digeser. QR yang disingkirkan lebih dari 1,5 detik lalu diarahkan lagi tidak mengulang hitungan 3 detiknya.
- Tamu yang baru masuk (hijau) dan masih memegang HP-nya di depan kamera tetap tidak berubah menjadi "Sudah masuk".

### Scan tahan gangguan (30 Des 2026)

Alur penjaga diuji dalam puluhan situasi dengan kamera tiruan; yang ditemukan dan diperbaiki:

- **Kamera mati atau membeku:** kamera yang diputus sistem (HP terkunci, telepon masuk) dibuka lagi sendiri. Gambar yang membeku padahal kameranya "menyala" dikenali dari tidak adanya gambar baru dan isi yang persis sama (`lib/scan/freeze-watch.ts`), lalu dibuka lagi setelah ±4 detik. Bila gagal, pesannya tampil dengan tombol "Aktifkan kamera".
- **Pembaca QR macet:** 25 kegagalan berturut-turut menampilkan pesan, bukan diam.
- **Gagal menyimpan:** pesannya berbahasa Indonesia dengan langkahnya (`lib/device-error.ts`), dan QR yang sama dicoba lagi sendiri selama masih terlihat.
- **Check-in yang dicatat saat sinkron berjalan** langsung dikirim sesudahnya; dulu menunggu putaran berikutnya (±5 detik), jadi pintu lain terlambat tahu.
- **Permintaan ke server dibatasi 30 detik** (scan dan buwuh), supaya sinyal yang menggantung tidak menahan kiriman berikutnya.
- **HP kecil dipegang mendatar:** kamera dan hasilnya berdampingan; bertumpuk, gambar kameranya tinggal 43 px.

### Pemeriksaan menyeluruh sebelum hari-H (30 Des 2026)

Dicari lewat tinjauan kode, uji beban, dan alur yang dijalankan di Chrome. Yang diperbaiki:

**Tamu**
- Undangan, tiket QR, dan daftar ucapan yang sudah tampil tidak hilang saat penyegaran di latar gagal. Pola yang dipakai: `isError && !data`.
- Batas permintaan dinaikkan karena semua tamu di gedung bisa berbagi satu IP: 6000 permintaan tamu per menit, 1200 untuk login dan pairing (hitungan terpisah), 300 kode salah per 15 menit. Uji 500 tamu di satu Wi-Fi: sebelumnya 2504 permintaan ditolak, sekarang tidak ada.
- Pesan suara memakai antrean unggahan (`uploadGate`), jadi kiriman yang lambat tidak menahan halaman tamu.

**Alat hari-H**
- **Tombol atau usapan Kembali** menutup layar yang terbuka, bukan meninggalkan halaman (`lib/back-close.ts`): layar di `/scan` dan `/buwuh` hanya keadaan React. HP buwuh yang sudah terpasang langsung ke mejanya bila halaman pasang terbuka.
- **HP yang dihapus admin** (401 selain `DEVICE_REVOKED`) ditawari kode baru; dulu macet tanpa jalan keluar.
- **Penyimpanan HP terputus** (iPhone setelah lama di latar, bugs.webkit.org 197050) dan halaman galat: `/scan` memuat ulang sendiri, paling sering sekali semenit (`lib/reload-once.ts`). Di `/buwuh` saat menyimpan hanya ada pesannya, supaya isian tidak terbuang.
- **Enter di pencarian** hanya memilih nama yang benar-benar diketik (`isTyped`); dulu "Rudi" bisa mencatat Budi.
- **Daftar tamu belum terunduh** disebut apa adanya, bukan "Tidak ditemukan". Saat acara check-in diganti, data lama baru dibuang setelah yang baru diterima.
- **Koreksi** selalu bertanggal sesudah check-in dan koreksi sebelumnya, walau perkiraan jam server mundur.
- Tamu baru dikirim bertahap (100) dan lebih dulu daripada check-in-nya; namanya paling panjang 200 huruf.
- Layar Sapa mengikuti kedatangan saat ramai (3 detik per nama, antrean paling banyak 8) dan tanda terputusnya langsung tampil.

**Server**
- Check-in untuk acara sebelumnya tetap diterima setelah acara check-in diganti.
- **Database dipulihkan dari cadangan:** penanda HP lebih besar dari milik server, jadi dulu check-in pintu lain tidak pernah sampai lagi. Snapshot sekarang membawa `reset: true` (tambahan, `SYNC_PROTOCOL_VERSION` tetap) dan HP mengunduh ulang semuanya lalu mengirim lagi catatannya yang hilang; meja buwuh juga.
- Halaman VIP menampilkan jumlah orang yang sudah diperbaiki. Halaman VIP dan rundown berhenti bertanya bila tautannya sudah diganti, supaya tidak menghabiskan jatah tebakan satu Wi-Fi.
- Berkas `/assets/*` yang sudah tidak ada dijawab 404; dulu `index.html` yang disimpan setahun.

### Gambar kamera di iPhone (30 Des 2026)

- Di iPhone, gambar kamera scanner hanya mengisi ±56% kartunya. Itu bug Safari iOS 27 (bugs.webkit.org 330932): halaman meminta gambar memenuhi kotak dan semua ukurannya benar, tetapi Safari melukisnya kecil. Halaman tidak bisa mendeteksinya.
- Di iPhone dan iPad gambarnya dilukis sendiri di kanvas di atas `<video>` (`lib/scan/preview.ts`), ±30 gambar per detik. Android dan laptop tetap memakai `<video>` langsung karena lebih hemat daya. Bila bug itu sudah lama diperbaiki, kanvasnya boleh dihapus.

### Pemeriksaan admin (30 Des 2026)

Semua menu admin dijalankan di Chrome (laptop dan HP): tambah, ubah, hapus, urungkan, ketuk dua kali, sinyal putus, server galat, dan dua admin sekaligus. Yang diperbaiki dan perlu diingat:

**Berlaku di semua halaman**
- **Ketuk dua kali** tidak lagi membuat data ganda: permintaan selain GET yang alamat dan isinya sama, selama yang pertama belum dijawab, memakai jawaban yang sama (`lib/api.ts`).
- **Simpan menunggu foto** yang masih diunggah (`useUploading` di `image-field.tsx`), tombolnya bertuliskan "Mengunggah…". Dulu data tersimpan tanpa fotonya.
- **Dua admin:** Isi undangan dan Pengaturan situs mengambil isi terbaru sebelum menyimpan dan hanya menimpa yang diubah (`withEdits`). Formulir buwuh hanya mengirim nominal bila nominalnya diubah. Kolom lain di formulir vendor, seserahan, dan buwuh tetap memakai simpanan terakhir.
- **Sinyal putus** tidak menyembunyikan editor yang sedang diisi, dan pesan gagalnya langsung tampil.
- Aksi satu ketukan tanpa formulir (centang, pilih vendor, ganti tautan) menampilkan kegagalannya sebagai notifikasi: `meta.errorToast` pada mutasinya.
- Tabel tidak kembali ke halaman pertama saat data disegarkan, dan tidak kosong saat baris terakhir di halaman terakhir dihapus.
- Aksi massal yang menemukan baris sudah dihapus orang lain menganggapnya beres (`lib/settle.ts`).

**Angka dan isi**
- Sisa bayar vendor dihitung per vendor. Kelebihan bayar satu vendor tidak mengurangi sisa vendor lain. Vendor terpilih yang pindah ke kategori tanpa pilihan tetap dipesan.
- Jumlah orang yang diketik admin sesudah catatan dobel digabung adalah totalnya.
- Pencarian di Check-in mencari ke semua tamu yang sudah datang, bukan hanya daftar terbaru (`q` pada dashboard).
- Undian doorprize hanya dari tamu yang datang ke acara yang check-in-nya aktif.
- Kirim pengingat di tab "Belum jawab" hanya untuk tamu yang sudah dikirimi undangan.
- Rundown untuk MC tidak menampilkan vendor yang dihapus. Geseran jam yang melewati tengah malam ditolak.

**Impor dan ekspor**
- Mengimpor ulang hasil ekspor tidak menggandakan tamu tanpa kontak: dicocokkan lewat kode, atau nama dan kelompok yang sama. Kelompok baru hanya dibuat dari baris yang diimpor.
- Nomor luar negeri berawalan 8 (misalnya +81) tidak lagi diubah menjadi +62.
- ZIP foto tidak macet saat ada berkas yang hilang. Nama berkas unduhan memakai tanggal WIB.

## 15. Belum diputuskan (tidak memblokir fase 1–4)

- Desain dan format undangan (ide game 2D; sebaiknya "mode jelajah" opsional yang dimuat belakangan agar sinyal lemah tetap lancar).
- Pilihan bahasa kedua di masa depan (struktur teks dipisah dari komponen supaya bisa ditambah).
- Nama domain dan penyedia VPS.
