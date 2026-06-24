# 🧺 Bersih Laundry — Full Stack Web App
**Node.js + Express + MySQL (XAMPP / Hosting Online)**

---

## 📁 Struktur File
```
bersih-laundry/
├── server.js          ← Semua kode backend + frontend (1 file)
├── .env               ← Konfigurasi database LOKAL (XAMPP)
├── .env.production    ← Konfigurasi database ONLINE (hosting)
├── package.json       ← Dependensi Node.js
├── .gitignore
└── README.md
```

---

## 🖥️ CARA JALANKAN DI LOKAL (XAMPP)

### Langkah 1 — Pastikan XAMPP Berjalan
- Buka **XAMPP Control Panel**
- Klik **Start** pada **Apache** dan **MySQL**
- Pastikan keduanya hijau ✅

### Langkah 2 — Install Dependensi Node.js
```bash
npm install
```

### Langkah 3 — Jalankan Server
```bash
node server.js
```

### Langkah 4 — Buka Website
```
http://localhost:3000
```

> **Database otomatis dibuat!**
> Tidak perlu buat database manual. Server akan otomatis:
> - Membuat database `bersih_laundry`
> - Membuat tabel `orders`, `reviews`, `diskusi`
> - Mengisi data contoh (BL-001 s.d. BL-004)

---

## 🌐 CARA DEPLOY KE HOSTING ONLINE

### Pilihan A — VPS (DigitalOcean / Contabo / Niagahoster VPS)

**1. Upload file ke server via SSH atau FTP**
```bash
scp -r ./bersih-laundry user@IP_SERVER:/var/www/
```

**2. Install Node.js di server**
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**3. Install dependensi**
```bash
cd /var/www/bersih-laundry
npm install --production
```

**4. Edit file .env sesuai MySQL hosting**
```bash
nano .env
```
Isi dengan:
```
DB_HOST=localhost
DB_PORT=3306
DB_USER=nama_user_mysql_kamu
DB_PASS=password_mysql_kamu
DB_NAME=bersih_laundry
PORT=3000
ADMIN_KEY=PasswordAdminKuatKamu!
```

**5. Jalankan dengan PM2 (agar tetap online 24/7)**
```bash
npm install -g pm2
pm2 start server.js --name bersih-laundry
pm2 startup       # auto-start saat server reboot
pm2 save
pm2 logs          # lihat log
```

**6. Setup Nginx sebagai reverse proxy**
```nginx
server {
    listen 80;
    server_name domainmu.com www.domainmu.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```
```bash
sudo nginx -t && sudo systemctl reload nginx
```

**7. SSL Gratis dengan Certbot**
```bash
sudo certbot --nginx -d domainmu.com -d www.domainmu.com
```

---

### Pilihan B — Railway.app (Gratis, Paling Mudah!)

1. Buat akun di [railway.app](https://railway.app)
2. New Project → **Deploy from GitHub**
3. Push kode ke GitHub dulu:
   ```bash
   git init
   git add .
   git commit -m "first commit"
   git remote add origin https://github.com/username/bersih-laundry.git
   git push -u origin main
   ```
4. Di Railway → tambahkan **MySQL plugin**
5. Set **Environment Variables** di Railway:
   ```
   DB_HOST     = (dari Railway MySQL, cek di Variables)
   DB_PORT     = 3306
   DB_USER     = (dari Railway MySQL)
   DB_PASS     = (dari Railway MySQL)
   DB_NAME     = bersih_laundry
   PORT        = 3000
   ADMIN_KEY   = PasswordKuatKamu!
   ```
6. Deploy otomatis — Railway beri domain gratis `.railway.app`

---

### Pilihan C — Niagahoster / Hostinger (Shared Hosting + Node.js)

1. Beli hosting yang support **Node.js** (Niagahoster Business / Hostinger Business)
2. Upload file via **File Manager** atau FTP
3. Di cPanel → **Setup Node.js App**
   - Node version: 18 atau 20
   - Application root: `/public_html/bersih-laundry`
   - Application startup file: `server.js`
4. Buat database MySQL di cPanel → **MySQL Databases**
5. Edit `.env` sesuai kredensial database cPanel
6. Klik **Run NPM Install** dan **Restart**

---

## 🔧 PANEL ADMIN

Klik tombol **🔧 Admin** di pojok kanan bawah website.

| Field | Nilai |
|-------|-------|
| Admin Key | Sesuai `.env` → `ADMIN_KEY` |
| Default | `admin123` |

**Fitur Admin:**
- Update status order (Diterima → Cuci → Kering → Lipat → Selesai)
- Lihat statistik live (total order, omzet, rating)
- Export backup database → download file `.sql`

---

## 📡 API Endpoints

| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `/api/orders` | Semua order |
| GET | `/api/orders/cari?q=BL-001` | Cari order by ID/nama |
| POST | `/api/orders` | Buat order baru |
| PATCH | `/api/orders/:id/step` | Update status (admin) |
| GET | `/api/reviews` | Semua ulasan |
| POST | `/api/reviews` | Kirim ulasan |
| GET | `/api/diskusi` | Semua diskusi |
| POST | `/api/diskusi` | Kirim pesan |
| GET | `/api/stats` | Statistik live |
| GET | `/api/export-sql?key=xxx` | Export backup SQL |

---

## 🗄️ Struktur Database MySQL

### Tabel `orders`
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | INT AUTO_INCREMENT | Primary key |
| order_id | VARCHAR(20) | BL-001, BL-002, dst |
| nama | VARCHAR(100) | Nama pelanggan |
| telepon | VARCHAR(20) | No. HP |
| paket | VARCHAR(50) | Jenis paket |
| berat | DECIMAL(5,1) | Berat dalam kg |
| harga | INT | Total harga |
| status | VARCHAR(30) | masuk/cuci/kering/lipat/selesai |
| catatan | TEXT | Catatan khusus |
| steps | JSON | Timeline progress |
| created_at | DATETIME | Waktu buat |

### Tabel `reviews`
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | INT AUTO_INCREMENT | Primary key |
| nama | VARCHAR(100) | Nama reviewer |
| paket | VARCHAR(50) | Paket yang digunakan |
| bintang | TINYINT | Rating 1-5 |
| teks | TEXT | Isi ulasan |
| created_at | DATETIME | Waktu kirim |

### Tabel `diskusi`
| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | INT AUTO_INCREMENT | Primary key |
| nama | VARCHAR(100) | Nama pengirim |
| is_admin | TINYINT(1) | 0=user, 1=admin |
| topik | VARCHAR(50) | Kategori topik |
| pesan | TEXT | Isi pesan |
| created_at | DATETIME | Waktu kirim |

---

## ⚠️ Keamanan Sebelum Online

- [ ] Ganti `ADMIN_KEY` di `.env` dengan password kuat
- [ ] Gunakan HTTPS (SSL) di production
- [ ] Jangan upload file `.env` ke GitHub (sudah ada di `.gitignore`)
- [ ] Set password MySQL yang kuat di hosting
- [ ] Aktifkan firewall di VPS

---

*© 2026 Bersih Laundry, Surabaya*
