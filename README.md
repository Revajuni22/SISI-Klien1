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

API mendengarkan pada `127.0.0.1:3001` secara default. Vite meneruskan permintaan `/api` ke API tersebut. Untuk hosting, server memakai `PORT` dari platform jika tersedia dan mendengarkan pada `0.0.0.0` dalam mode produksi.

- `POST /api/auth/login`, `GET /api/auth/me`, dan `POST /api/auth/logout` mengelola sesi.
- `POST /api/auth/register` membuat akun Mahasiswa. Admin yang sudah login dapat membuat akun Admin atau Mahasiswa melalui `POST /api/auth/users`.
- Akun yang didaftarkan disimpan di `server/data/registered-users.json` dengan kata sandi dalam bentuk hash. Akun demo untuk autentikasi pengembangan tersimpan di `server/data/users.json`.
- Info pengguna yang sedang login disimpan di `localStorage` browser, sementara cookie sesi `HttpOnly` tetap divalidasi oleh API.
- Registrasi dapat diakses melalui `/register` atau melalui menu Admin **Registrasi User** di `/admin/registrasi-user`.
- Halaman admin menggunakan route bertingkat: `/admin` (Dashboard), `/admin/mahasiswa` (daftar), dan `/admin/mahasiswa/:id` (detail).
- `GET/POST /api/students`, `PUT/DELETE /api/students/:id` hanya menerima sesi dengan permission `students:manage`.
- Dosen, Mata Kuliah, dan Kelas menyediakan `GET/POST /api/{lecturers,courses,classes}` serta `PUT/DELETE /api/{lecturers,courses,classes}/:id`. Endpoint memakai permission masing-masing dan menyimpan data ke file JSON di `server/data/`.
- `PUT /api/auth/profile` dan `POST /api/auth/password` hanya menerima sesi admin.
- Cookie sesi bersifat `HttpOnly` dan `SameSite=Strict`; cookie produksi juga memakai `Secure`.
- Sesi disimpan di memori server dan otomatis berakhir setelah 8 jam; restart server akan meminta pengguna login kembali.
- Data mahasiswa tersimpan pada `server/data/students.json`. Cadangkan file ini sebelum deploy; proses aplikasi harus memiliki izin tulis ke file tersebut.

Belum ada database atau sistem akun yang disediakan oleh proyek awal. Karena itu, data mahasiswa menggunakan file JSON lokal dan akun contoh hanya aktif ketika server dijalankan dengan `NODE_ENV=development` (otomatis oleh `npm run dev`). `npm start` tidak mengaktifkan akun contoh dan memerlukan konfigurasi akun di bawah. Untuk produksi, setel `NODE_ENV=production` serta `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STUDENT_USERNAME`, `STUDENT_EMAIL`, dan `STUDENT_PASSWORD` di lingkungan server. Kata sandi produksi wajib minimal 12 karakter. Anda juga dapat mengatur `ADMIN_NAME`, `STUDENT_NAME`, `STUDENT_NIM`, `STUDENT_MAJOR`, serta `API_PORT` dan `HOST`.

Data Program Studi, informasi kampus, serta preferensi tampilan menggunakan `localStorage` browser. CRUD Mahasiswa, Dosen, Mata Kuliah, dan Kelas menggunakan API dan TanStack React Query; data akademik disimpan di file JSON pada `server/data/`. Perubahan profil admin dan kata sandi berlaku pada proses server yang sedang berjalan; konfigurasi akun awal akan digunakan kembali setelah server dimulai ulang.

## Deploy ke Render

Proyek menyediakan Blueprint di `render.yaml`. Untuk deploy:

1. Buat repository GitHub **private** dan unggah kode proyek. Jangan unggah kata sandi atau rahasia lain.
2. Di Render, pilih **New > Blueprint**, hubungkan repository tersebut, lalu pilih `render.yaml`.
3. Isi variabel `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STUDENT_USERNAME`, `STUDENT_EMAIL`, dan `STUDENT_PASSWORD` saat diminta. Gunakan username/email berbeda dan kata sandi minimal 12 karakter. Jangan menaruh kata sandi di file proyek.
4. Deploy Blueprint. Render menjalankan `npm ci`, `npm run build`, lalu `npm start`. Setelah deploy selesai, buka URL layanan Render.

Layanan gratis Render dapat berhenti saat tidak digunakan, dan sistem file-nya tidak persisten. Data akademik serta akun yang didaftarkan tersimpan sebagai JSON, sehingga perubahan tersebut dapat hilang ketika layanan restart atau deploy ulang. Untuk penggunaan berkelanjutan, pindahkan penyimpanan ke database atau persistent disk.

## Deploy frontend di Vercel dan API di Render

Folder `api/` menyediakan Vercel Function yang meneruskan request `/api/*` ke server backend. Dengan begitu, frontend tetap memakai URL Vercel yang sama dan cookie sesi login tetap first-party.

1. Deploy backend ke Render menggunakan Blueprint di atas. Isi variabel akun produksi yang diminta, lalu salin URL layanan Render (misalnya `https://nama-layanan.onrender.com`).
2. Di Vercel, buka **Project Settings > Environment Variables**, lalu tambahkan `API_BACKEND_URL` dengan URL origin Render tadi. Jangan tambahkan `/api` di akhir.
3. Redeploy project Vercel agar fungsi proxy membaca variabel baru.

Pastikan **Root Directory** project Vercel menunjuk ke root repository ini (folder yang berisi `package.json`, `vercel.json`, dan `api/`). Setelah deploy, buka `/api/auth/me` pada domain Vercel; endpoint harus mengembalikan JSON (`{"user":null}` tanpa sesi, bukan halaman HTML atau status `404`). Rewrite di `vercel.json` meneruskan `/api/*` ke `api/proxy.js` dan route frontend lainnya ke `index.html`. Jika respons JSON menyebut `API_BACKEND_URL`, tambahkan variabel tersebut lalu redeploy. Jangan menaruh kata sandi akun di environment variables Vercel; akun produksi dikonfigurasi di Render.

Setelah itu, Vercel akan meneruskan request login dan API lainnya ke Render.

Jalankan `npm run lint`, `npm test`, dan `npm run build` untuk validasi lokal sebelum deploy.
