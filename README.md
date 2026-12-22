# Portal Kampus

Portal React/Vite dengan dashboard terpisah untuk administrator dan mahasiswa serta API Node.js untuk autentikasi sesi dan pengelolaan data akademik.

## Memahami struktur React

```text
src/
  App.jsx                    # Menghubungkan route dan halaman
  components/
    atoms/                   # Elemen kecil: ActionButton, StatusBadge
    molecules/               # Gabungan elemen: PageHeading, StatCard
    organisms/               # Bagian UI lengkap: StudentTable
  layouts/
    AuthLayout.jsx           # Kerangka halaman login
    DashboardLayout.jsx      # Sidebar, header, dan konten portal
    AdminLayout.jsx          # Menu administrator
    StudentLayout.jsx        # Menu mahasiswa
  pages/
    Login/Login.jsx          # Form login
    auth/UserRegistration.jsx # Registrasi mahasiswa dan pembuatan akun oleh admin
    admin/                   # Dashboard, CRUD akademik, dan detail mahasiswa
    student/                 # Beranda dan profil mahasiswa
  services/api.js             # Fetch API autentikasi dan data akademik
  utils/academicQueries.js   # Hooks TanStack Query untuk CRUD akademik
  utils/
    swalHelper.js            # Konfirmasi tindakan dengan SweetAlert2
    toastHelper.js           # Helper notifikasi sukses dan gagal
```

Alur sederhananya: `App.jsx` memilih halaman berdasarkan URL; halaman ditampilkan di dalam layout; halaman menyusun komponen reusable dari `components/`. Contoh: `AdminLayout` memakai `DashboardLayout`, sedangkan `AdminDashboard` memakai `PageHeading`, `StatCard`, dan `StudentTable`. `main.jsx` menyediakan `QueryClientProvider`; hooks di `src/utils/academicQueries.js` menghubungkan halaman CRUD ke API dan menyegarkan cache setelah perubahan.

Notifikasi aplikasi menggunakan SweetAlert2 untuk konfirmasi dan React Toastify untuk pesan sukses/gagal. `ToastContainer` dikonfigurasi di `src/main.jsx`; helper notifikasi dapat digunakan kembali dari `src/utils/`.

## Menjalankan di komputer lokal

```sh
npm install
npm run dev
```

Perintah tersebut menjalankan Vite dan API bersamaan. Buka URL lokal yang ditampilkan Vite.

Akun contoh hanya untuk pengembangan lokal:

| Peran | Username/email | Kata sandi |
| --- | --- | --- |
| Admin | `admin` / `admin@kampus.ac.id` | `admin123` |
| Mahasiswa | `reva` / `reva@kampus.ac.id` | `mahasiswa123` |

## API dan akses

Untuk pengembangan lokal, API Node.js mendengarkan pada `127.0.0.1:3001` dan Vite meneruskan permintaan `/api` ke sana. Deployment Supabase memakai Edge Function `portal-api`; keduanya mempertahankan endpoint aplikasi yang sama.

- `POST /api/auth/login`, `GET /api/auth/me`, dan `POST /api/auth/logout` mengelola sesi.
- `POST /api/auth/register` membuat akun Mahasiswa. Admin yang sudah login dapat membuat akun Admin atau Mahasiswa melalui `POST /api/auth/users`.
- Dalam mode lokal, akun dan data memakai file JSON di `server/data/`. Pada deployment Supabase, data API disimpan di PostgreSQL Supabase.
- Info pengguna yang sedang login disimpan di `localStorage` browser, sementara cookie sesi `HttpOnly` tetap divalidasi oleh API.
- Registrasi dapat diakses melalui `/register` atau melalui menu Admin **Registrasi User** di `/admin/registrasi-user`.
- Halaman admin menggunakan route bertingkat: `/admin` (Dashboard), `/admin/mahasiswa` (daftar), dan `/admin/mahasiswa/:id` (detail).
- `GET/POST /api/students`, `PUT/DELETE /api/students/:id` hanya menerima sesi dengan permission `students:manage`.
- Dosen, Mata Kuliah, dan Kelas menyediakan `GET/POST /api/{lecturers,courses,classes}` serta `PUT/DELETE /api/{lecturers,courses,classes}/:id`. Endpoint memakai permission masing-masing; mode lokal memakai file JSON, sedangkan deployment memakai PostgreSQL Supabase.
- `PUT /api/auth/profile` dan `POST /api/auth/password` hanya menerima sesi admin.
- Cookie sesi bersifat `HttpOnly` dan `SameSite=Strict`; cookie produksi juga memakai `Secure`.
- Sesi lokal disimpan di memori server dan berakhir setelah 8 jam. Sesi deployment Supabase disimpan bersama state API di PostgreSQL.
- Data contoh lokal tersimpan pada `server/data/`; Edge Function menginisialisasi salinan awal data akademik ke database Supabase pada request pertama.

Mode Node.js lokal memakai file JSON dan akun contoh hanya aktif saat `npm run dev`. `npm start` memerlukan variabel akun produksi. Untuk deployment Supabase, variabel akun awal diatur sebagai Edge Function Secrets seperti dijelaskan pada langkah deploy di bawah; password awal wajib minimal 12 karakter.

Data Program Studi, informasi kampus, serta preferensi tampilan menggunakan `localStorage` browser. CRUD Mahasiswa, Dosen, Mata Kuliah, dan Kelas menggunakan API dan TanStack React Query. Data serverless disimpan sebagai satu dokumen state di PostgreSQL dan perubahan memakai revision check untuk mencegah perubahan bersamaan saling menimpa.

## Deploy frontend di Vercel dan API/database di Supabase

Frontend tetap di Vercel. Vercel Function pada `api/proxy.js` meneruskan `/api/*` ke Supabase Edge Function `portal-api`; data dan sesi API disimpan di PostgreSQL Supabase.

1. Pastikan project Supabase sudah dibuat. Di terminal pada root repository, jalankan `npx supabase login`, lalu `npx supabase link --project-ref <project-ref>`. Project ref adalah bagian sebelum `.supabase.co` pada Project URL.
2. Di Supabase Dashboard, buka **Edge Functions > Secrets** dan tambahkan `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STUDENT_USERNAME`, `STUDENT_EMAIL`, dan `STUDENT_PASSWORD`. Gunakan username/email berbeda dan password minimal 12 karakter. `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` tersedia otomatis pada Edge Function.
3. Jalankan `npx supabase db push` untuk membuat tabel dan fungsi penyimpanan, lalu `npx supabase functions deploy portal-api`.
4. Di Vercel **Project Settings > Environment Variables**, tambahkan `SUPABASE_URL` (Project URL) dan `SUPABASE_SECRET_KEY` (secret API key). Jangan gunakan awalan `VITE_` dan jangan pernah menaruh key ini di frontend atau meng-commit `.env`.
5. Redeploy Vercel. Pastikan **Root Directory** menunjuk ke folder yang berisi `package.json`, `vercel.json`, dan `api/`.

Uji `/api/auth/me` pada domain Vercel. Respons JSON `{"user":null}` saat belum login menandakan jalur API berjalan. Pada request pertama, Edge Function menginisialisasi akun awal dan data akademik. Jika mendapatkan error konfigurasi akun, lengkapi secrets di langkah 2; jika mendapat error tabel, jalankan ulang `npx supabase db push`.

`SUPABASE_URL` dan secret key di `.env` hanya untuk proses server/proxy. Secret key Supabase memberi akses istimewa dan tidak boleh dimasukkan ke file frontend atau variabel `VITE_*`.

Jalankan `npm run lint`, `npm test`, dan `npm run build` untuk validasi lokal sebelum deploy.
