# Tutorial Deploy ke Vercel (Untuk Pemula)

Game **Luna's School Life** ini sudah siap langsung di-deploy ke **Vercel** secara gratis! Ada **2 cara**, pilih yang paling nyaman untukmu:

---

## Cara 1: Tanpa Terminal / Tanpa Coding (Lewat GitHub + Vercel.com) — Paling Mudah!

1. **Ekstrak file `.zip`** ini ke folder di laptop/PC kamu (misalnya `luna-school-sim`).
2. **Buat akun gratis di [GitHub.com](https://github.com)** (jika belum punya), lalu klik **New repository** → beri nama `luna-school-sim` → klik **Create repository**.
3. Di halaman repository baru itu, klik tulisan **"uploading an existing file"**.
4. **Seret (drag & drop) semua isi folder `luna-school-sim`** (termasuk folder `public`, `src`, `index.html`, `package.json`, `vercel.json`) ke halaman GitHub, lalu klik **Commit changes**.
   > Catatan: Jika upload folder `public/models/` lewat browser terasa berat karena ukuran file `.vrm` (~14-15 MB per file), kamu bisa pakai **GitHub Desktop** (aplikasi gratis, tinggal pilih folder lalu klik *Publish repository*).
5. **Buka [Vercel.com](https://vercel.com)** → Login dengan akun GitHub kamu.
6. Klik **Add New... → Project**.
7. Pilih repository `luna-school-sim` → klik **Import**.
8. Vercel otomatis mendeteksi **Vite** (`npm run build`, output `dist`). Kamu tidak perlu ubah apa-apa, langsung klik **Deploy**!
9. Tunggu sekitar 30–60 detik. Setelah selesai, Vercel akan memberimu link live (contoh: `https://luna-school-sim.vercel.app`) yang bisa langsung dimainkan di laptop maupun HP!

---

## Cara 2: Pakai Terminal / Vercel CLI (Jika Sudah Install Node.js)

1. Pastikan sudah install **Node.js** (download dari [nodejs.org](https://nodejs.org)).
2. Buka terminal / Command Prompt di dalam folder `luna-school-sim`, lalu jalankan:
   ```bash
   npm install
   npm run dev
   ```
   Buka link `http://localhost:5173` di browser untuk mencoba game secara lokal.
3. Untuk langsung deploy ke Vercel dari terminal:
   ```bash
   npx vercel
   ```
   Ikuti pertanyaan di layar (tekan `Enter` untuk semua pilihan default). Dalam 1 menit link game live kamu langsung jadi!
