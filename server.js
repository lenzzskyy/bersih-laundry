/**
 * ╔══════════════════════════════════════════════════════╗
 *   BERSIH LAUNDRY — Full Stack App
 *   Backend  : Node.js + Express + MySQL (XAMPP / Online)
 *   Frontend : HTML/CSS/JS (served inline, 1 file)
 *   Local    : http://localhost:3000
 *   Config   : edit file .env sebelum menjalankan
 * ╚══════════════════════════════════════════════════════╝
 */

require('dotenv').config();
const express = require('express');
const mysql   = require('mysql2/promise');
const cors    = require('cors');
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── KONFIGURASI DATABASE ─────────────────────────────────────────────────────
// Nilai default = XAMPP lokal. Edit file .env untuk production.
const dbConfig = {
  host     : process.env.DB_HOST     || 'localhost',
  port     : parseInt(process.env.DB_PORT || '3306'),
  user     : process.env.DB_USER     || 'root',
  password : process.env.DB_PASS     || '',          // XAMPP default: kosong
  database : process.env.DB_NAME     || 'bersih_laundry',
  waitForConnections: true,
  connectionLimit   : 10,
  queueLimit        : 0,
  timezone          : '+07:00',
};

let pool;

async function initDB() {
  // 1. Konek tanpa pilih database dulu (untuk CREATE DATABASE IF NOT EXISTS)
  const tmp = await mysql.createConnection({
    host: dbConfig.host, port: dbConfig.port,
    user: dbConfig.user, password: dbConfig.password,
    timezone: dbConfig.timezone,
  });

  await tmp.execute(
    `CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await tmp.end();

  // 2. Buat pool ke database yang sudah ada
  pool = mysql.createPool(dbConfig);

  // 3. Buat tabel-tabel
  const conn = await pool.getConnection();
  try {
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS orders (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        order_id    VARCHAR(20)  NOT NULL UNIQUE,
        nama        VARCHAR(100) NOT NULL,
        telepon     VARCHAR(20)  DEFAULT '',
        paket       VARCHAR(50)  NOT NULL,
        berat       DECIMAL(5,1) NOT NULL,
        harga       INT          NOT NULL,
        status      VARCHAR(30)  DEFAULT 'masuk',
        catatan     TEXT         DEFAULT '',
        steps       JSON         NOT NULL,
        created_at  DATETIME     DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.execute(`
      CREATE TABLE IF NOT EXISTS reviews (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        nama        VARCHAR(100) NOT NULL,
        paket       VARCHAR(50)  DEFAULT '',
        bintang     TINYINT      NOT NULL,
        teks        TEXT         NOT NULL,
        created_at  DATETIME     DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await conn.execute(`
      CREATE TABLE IF NOT EXISTS diskusi (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        nama        VARCHAR(100) NOT NULL,
        is_admin    TINYINT(1)   DEFAULT 0,
        topik       VARCHAR(50)  DEFAULT 'Umum',
        pesan       TEXT         NOT NULL,
        created_at  DATETIME     DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // 4. Seed data awal jika tabel kosong
    const [rows] = await conn.execute('SELECT COUNT(*) as cnt FROM orders');
    if (rows[0].cnt === 0) await seedData(conn);

    console.log('✅ Database & tabel siap.');
  } finally {
    conn.release();
  }
}

async function seedData(conn) {
  const orders = [
    {
      order_id:'BL-001', nama:'Budi Santoso', telepon:'08123456789',
      paket:'Cuci Lipat', berat:3, harga:15000, status:'pengeringan', catatan:'Pakaian kerja',
      steps: JSON.stringify([
        {id:'terima', label:'Laundry diterima & ditimbang',  done:true,  current:false, time:'08.00', note:'Senin, 23 Jun 2026'},
        {id:'cuci',   label:'Sedang dicuci',                 done:true,  current:false, time:'09.30', note:''},
        {id:'kering', label:'Sedang dikeringkan',            done:false, current:true,  time:'Sekarang', note:'Estimasi selesai 13.00'},
        {id:'lipat',  label:'Dilipat & dikemas rapi',        done:false, current:false, time:'–', note:''},
        {id:'selesai',label:'Selesai — siap diambil 🎉',    done:false, current:false, time:'–', note:''},
      ])
    },
    {
      order_id:'BL-002', nama:'Sari Dewi', telepon:'08234567890',
      paket:'Cuci Basah', berat:2, harga:2000, status:'selesai', catatan:'',
      steps: JSON.stringify([
        {id:'terima', label:'Laundry diterima & ditimbang', done:true, current:false, time:'07.30', note:''},
        {id:'cuci',   label:'Dicuci bersih',               done:true, current:false, time:'09.45', note:''},
        {id:'selesai',label:'Selesai — siap diambil 🎉',  done:true, current:false, time:'10.00', note:'⭐ Silakan ambil di toko atau hubungi WA'},
      ])
    },
    {
      order_id:'BL-003', nama:'Andi Pratama', telepon:'08345678901',
      paket:'Cuci Ekspres', berat:2, harga:16000, status:'proses', catatan:'Urgent, perlu sore ini',
      steps: JSON.stringify([
        {id:'terima', label:'Diterima — antrian prioritas aktif ⚡', done:true,  current:false, time:'10.00', note:''},
        {id:'cuci',   label:'Sedang dicuci (mesin prioritas)',       done:false, current:true,  time:'Sekarang', note:'Perkiraan selesai: 11.30'},
        {id:'kering', label:'Dikeringkan',                           done:false, current:false, time:'–', note:''},
        {id:'lipat',  label:'Dilipat & dikemas',                     done:false, current:false, time:'–', note:''},
        {id:'selesai',label:'Selesai — siap diambil 🎉',            done:false, current:false, time:'–', note:'Target: 13.00'},
      ])
    },
    {
      order_id:'BL-004', nama:'Rina Wati', telepon:'08456789012',
      paket:'Cuci Kering', berat:4, harga:12000, status:'selesai', catatan:'',
      steps: JSON.stringify([
        {id:'terima', label:'Laundry diterima & ditimbang', done:true, current:false, time:'07.00', note:''},
        {id:'cuci',   label:'Dicuci bersih',               done:true, current:false, time:'09.00', note:''},
        {id:'kering', label:'Dikeringkan dengan mesin',    done:true, current:false, time:'11.30', note:''},
        {id:'selesai',label:'Selesai — siap diambil 🎉',  done:true, current:false, time:'11.35', note:'⭐ Silakan ambil di toko'},
      ])
    },
  ];
  for (const o of orders) {
    await conn.execute(
      'INSERT INTO orders (order_id,nama,telepon,paket,berat,harga,status,catatan,steps) VALUES (?,?,?,?,?,?,?,?,?)',
      [o.order_id, o.nama, o.telepon, o.paket, o.berat, o.harga, o.status, o.catatan, o.steps]
    );
  }

  const reviews = [
    {nama:'Dewi R.',       paket:'Cuci Lipat',   bintang:5, teks:'Hasilnya bersih banget, wangi, dan lipatannya rapi! Sudah 6 bulan jadi pelanggan setia. Recommended! 👌'},
    {nama:'Andi Setiawan', paket:'Cuci Ekspres', bintang:5, teks:'Beneran ekspres! Antar jam 8 pagi, selesai jam 11. Sangat membantu untuk keperluan mendadak! ⚡'},
    {nama:'Lina Marlina',  paket:'Cuci Kering',  bintang:4, teks:'Pelayanan bagus dan hasilnya memuaskan. Hanya konfirmasi selesai kadang agak telat. Overall oke!'},
    {nama:'Hendra K.',     paket:'Cuci Basah',   bintang:5, teks:'1000/kg itu sulit dicari tandingannya di Surabaya. Hasilnya bersih. Cocok buat kantong mahasiswa 😄'},
  ];
  for (const r of reviews) {
    await conn.execute(
      'INSERT INTO reviews (nama,paket,bintang,teks) VALUES (?,?,?,?)',
      [r.nama, r.paket, r.bintang, r.teks]
    );
  }

  const diskusi = [
    {nama:'Admin Bersih Laundry', is_admin:1, topik:'Info',             pesan:'Selamat datang di Bersih Laundry! 🙌 Silakan tanya seputar layanan, harga, pickup, atau hal lainnya.'},
    {nama:'Sari Dewi',            is_admin:0, topik:'Pertanyaan Harga', pesan:'Kak, kalau baju berbahan linen aman dicuci pakai paket cuci kering nggak? Takut rusak.'},
    {nama:'Admin Bersih Laundry', is_admin:1, topik:'Pertanyaan Harga', pesan:'Halo Sari! Aman ya kak 😊 Kami gunakan suhu rendah untuk bahan sensitif. Kasih tahu saat antar.'},
    {nama:'Rudi',                 is_admin:0, topik:'Antar Jemput',     pesan:'Apakah ada layanan antar jemput ke kawasan Rungkut Surabaya?'},
    {nama:'Admin Bersih Laundry', is_admin:1, topik:'Antar Jemput',     pesan:'Ada dong kak! Biaya Rp 10.000–15.000 tergantung lokasi. WA kami untuk jadwal pickup! 🚗'},
  ];
  for (const d of diskusi) {
    await conn.execute(
      'INSERT INTO diskusi (nama,is_admin,topik,pesan) VALUES (?,?,?,?)',
      [d.nama, d.is_admin, d.topik, d.pesan]
    );
  }
  console.log('✅ Seed data awal berhasil dimasukkan.');
}

// ─── MIDDLEWARE ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function makeSteps(paket) {
  const base = [
    {id:'terima', label:'Laundry diterima & ditimbang', done:false, current:true,  time:'Baru masuk', note:''},
  ];
  if (paket === 'Cuci Basah') {
    base.push({id:'cuci',   label:'Sedang dicuci',             done:false, current:false, time:'–', note:''});
    base.push({id:'selesai',label:'Selesai — siap diambil 🎉', done:false, current:false, time:'–', note:''});
  } else if (paket === 'Cuci Kering') {
    base.push({id:'cuci',   label:'Sedang dicuci',             done:false, current:false, time:'–', note:''});
    base.push({id:'kering', label:'Dikeringkan',               done:false, current:false, time:'–', note:''});
    base.push({id:'selesai',label:'Selesai — siap diambil 🎉', done:false, current:false, time:'–', note:''});
  } else {
    base.push({id:'cuci',   label:'Sedang dicuci',             done:false, current:false, time:'–', note:''});
    base.push({id:'kering', label:'Dikeringkan',               done:false, current:false, time:'–', note:''});
    base.push({id:'lipat',  label:'Dilipat & dikemas',         done:false, current:false, time:'–', note:''});
    base.push({id:'selesai',label:'Selesai — siap diambil 🎉', done:false, current:false, time:'–', note:''});
  }
  return base;
}

function formatRow(row) {
  if (row && typeof row.steps === 'string') {
    try { row.steps = JSON.parse(row.steps); } catch(e) { row.steps = []; }
  }
  // camelCase untuk frontend
  return {
    orderId   : row.order_id,
    nama      : row.nama,
    telepon   : row.telepon,
    paket     : row.paket,
    berat     : parseFloat(row.berat),
    harga     : row.harga,
    status    : row.status,
    catatan   : row.catatan,
    steps     : row.steps,
    createdAt : row.created_at,
  };
}

// ─── API: ORDERS ──────────────────────────────────────────────────────────────
app.get('/api/orders', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM orders ORDER BY created_at DESC');
    res.json(rows.map(formatRow));
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.get('/api/orders/cari', async (req, res) => {
  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({error: 'Query kosong'});
  try {
    // Cari by order_id
    let [rows] = await pool.execute('SELECT * FROM orders WHERE order_id = ?', [q.toUpperCase()]);
    if (!rows.length) {
      // Cari by nama
      [rows] = await pool.execute('SELECT * FROM orders WHERE nama LIKE ? ORDER BY created_at DESC LIMIT 1', [`%${q}%`]);
    }
    if (!rows.length) return res.status(404).json({error: 'Order tidak ditemukan'});
    res.json(formatRow(rows[0]));
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.post('/api/orders', async (req, res) => {
  const {nama, telepon, paket, berat, catatan} = req.body;
  if (!nama || !paket || !berat) return res.status(400).json({error: 'Data tidak lengkap'});
  const hargaMap = {'Cuci Basah':1000,'Cuci Kering':3000,'Cuci Lipat':5000,'Cuci Ekspres':8000};
  const harga = (hargaMap[paket] || 0) * Number(berat);
  try {
    const [[{cnt}]] = await pool.execute('SELECT COUNT(*) as cnt FROM orders');
    const orderId = 'BL-' + String(Number(cnt) + 1).padStart(3, '0');
    const steps   = JSON.stringify(makeSteps(paket));
    await pool.execute(
      'INSERT INTO orders (order_id,nama,telepon,paket,berat,harga,status,catatan,steps) VALUES (?,?,?,?,?,?,?,?,?)',
      [orderId, nama, telepon||'', paket, Number(berat), harga, 'masuk', catatan||'', steps]
    );
    const [[row]] = await pool.execute('SELECT * FROM orders WHERE order_id = ?', [orderId]);
    res.status(201).json(formatRow(row));
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.patch('/api/orders/:orderId/step', async (req, res) => {
  const {orderId} = req.params;
  const {stepId, adminKey} = req.body;
  if (adminKey !== (process.env.ADMIN_KEY || 'admin123')) return res.status(403).json({error: 'Akses ditolak'});
  try {
    const [[row]] = await pool.execute('SELECT * FROM orders WHERE order_id = ?', [orderId]);
    if (!row) return res.status(404).json({error: 'Order tidak ditemukan'});

    let steps = typeof row.steps === 'string' ? JSON.parse(row.steps) : row.steps;
    const idx = steps.findIndex(s => s.id === stepId);
    if (idx === -1) return res.status(400).json({error: 'Step tidak ditemukan'});

    const now = new Date();
    const t = now.getHours().toString().padStart(2,'0') + '.' + now.getMinutes().toString().padStart(2,'0');

    steps = steps.map((s, i) => {
      if (i < idx)  return {...s, done:true,  current:false};
      if (i === idx) return {...s, done:false, current:true, time:t};
      return {...s, done:false, current:false};
    });

    let newStatus = stepId;
    if (idx === steps.length - 1) {
      steps[idx] = {...steps[idx], done:true, current:false, time:t, note:'⭐ Silakan ambil di toko atau hubungi WA'};
      newStatus = 'selesai';
    }

    await pool.execute(
      'UPDATE orders SET steps = ?, status = ? WHERE order_id = ?',
      [JSON.stringify(steps), newStatus, orderId]
    );
    const [[updated]] = await pool.execute('SELECT * FROM orders WHERE order_id = ?', [orderId]);
    res.json(formatRow(updated));
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ─── API: REVIEWS ─────────────────────────────────────────────────────────────
app.get('/api/reviews', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM reviews ORDER BY created_at DESC');
    res.json(rows);
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.post('/api/reviews', async (req, res) => {
  const {nama, paket, bintang, teks} = req.body;
  if (!nama || !teks || !bintang) return res.status(400).json({error: 'Data tidak lengkap'});
  try {
    const [result] = await pool.execute(
      'INSERT INTO reviews (nama,paket,bintang,teks) VALUES (?,?,?,?)',
      [nama, paket||'', Number(bintang), teks]
    );
    const [[row]] = await pool.execute('SELECT * FROM reviews WHERE id = ?', [result.insertId]);
    res.status(201).json(row);
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ─── API: DISKUSI ─────────────────────────────────────────────────────────────
app.get('/api/diskusi', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM diskusi ORDER BY created_at ASC');
    res.json(rows.map(r => ({...r, isAdmin: !!r.is_admin, createdAt: r.created_at})));
  } catch(e) { res.status(500).json({error: e.message}); }
});

app.post('/api/diskusi', async (req, res) => {
  const {nama, topik, pesan, isAdmin, adminKey} = req.body;
  if (!nama || !pesan) return res.status(400).json({error: 'Data tidak lengkap'});
  const admin = isAdmin && adminKey === (process.env.ADMIN_KEY || 'admin123');
  const realNama = admin ? 'Admin Bersih Laundry' : nama;
  try {
    const [result] = await pool.execute(
      'INSERT INTO diskusi (nama,is_admin,topik,pesan) VALUES (?,?,?,?)',
      [realNama, admin ? 1 : 0, topik||'Umum', pesan]
    );
    const [[row]] = await pool.execute('SELECT * FROM diskusi WHERE id = ?', [result.insertId]);
    res.status(201).json({...row, isAdmin: !!row.is_admin, createdAt: row.created_at});
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ─── API: STATS ───────────────────────────────────────────────────────────────
app.get('/api/stats', async (req, res) => {
  try {
    const [[{totalOrders}]] = await pool.execute('SELECT COUNT(*) as totalOrders FROM orders');
    const [[{selesai}]]     = await pool.execute("SELECT COUNT(*) as selesai FROM orders WHERE status='selesai'");
    const [[{avgRating, totalReviews}]] = await pool.execute('SELECT AVG(bintang) as avgRating, COUNT(*) as totalReviews FROM reviews');
    const [[{totalOmzet}]]  = await pool.execute('SELECT COALESCE(SUM(harga),0) as totalOmzet FROM orders');
    res.json({
      totalOrders, selesai,
      avgRating: avgRating ? parseFloat(avgRating).toFixed(1) : '0.0',
      totalReviews, totalOmzet,
    });
  } catch(e) { res.status(500).json({error: e.message}); }
});

// ─── EXPORT SQL (untuk backup / import ke hosting) ────────────────────────────
app.get('/api/export-sql', async (req, res) => {
  const key = req.query.key;
  if (key !== (process.env.ADMIN_KEY || 'admin123')) return res.status(403).send('Forbidden');
  try {
    const [orders]  = await pool.execute('SELECT * FROM orders');
    const [reviews] = await pool.execute('SELECT * FROM reviews');
    const [diskusi] = await pool.execute('SELECT * FROM diskusi');

    let sql = `-- Bersih Laundry SQL Export — ${new Date().toISOString()}\n`;
    sql += `-- Import ke phpMyAdmin: Database > Import > pilih file ini\n\n`;
    sql += `CREATE DATABASE IF NOT EXISTS \`bersih_laundry\` CHARACTER SET utf8mb4;\nUSE \`bersih_laundry\`;\n\n`;

    // Orders
    sql += `DROP TABLE IF EXISTS orders;\n`;
    sql += `CREATE TABLE orders (id INT AUTO_INCREMENT PRIMARY KEY, order_id VARCHAR(20) UNIQUE, nama VARCHAR(100), telepon VARCHAR(20), paket VARCHAR(50), berat DECIMAL(5,1), harga INT, status VARCHAR(30), catatan TEXT, steps JSON, created_at DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n`;
    for (const o of orders) {
      const steps = typeof o.steps === 'string' ? o.steps : JSON.stringify(o.steps);
      sql += `INSERT INTO orders (order_id,nama,telepon,paket,berat,harga,status,catatan,steps,created_at) VALUES (${[o.order_id,o.nama,o.telepon,o.paket,o.berat,o.harga,o.status,o.catatan,steps,o.created_at].map(v=>pool.escape(v)).join(',')});\n`;
    }

    // Reviews
    sql += `\nDROP TABLE IF EXISTS reviews;\n`;
    sql += `CREATE TABLE reviews (id INT AUTO_INCREMENT PRIMARY KEY, nama VARCHAR(100), paket VARCHAR(50), bintang TINYINT, teks TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n`;
    for (const r of reviews) {
      sql += `INSERT INTO reviews (nama,paket,bintang,teks,created_at) VALUES (${[r.nama,r.paket,r.bintang,r.teks,r.created_at].map(v=>pool.escape(v)).join(',')});\n`;
    }

    // Diskusi
    sql += `\nDROP TABLE IF EXISTS diskusi;\n`;
    sql += `CREATE TABLE diskusi (id INT AUTO_INCREMENT PRIMARY KEY, nama VARCHAR(100), is_admin TINYINT(1), topik VARCHAR(50), pesan TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n`;
    for (const d of diskusi) {
      sql += `INSERT INTO diskusi (nama,is_admin,topik,pesan,created_at) VALUES (${[d.nama,d.is_admin,d.topik,d.pesan,d.created_at].map(v=>pool.escape(v)).join(',')});\n`;
    }

    res.setHeader('Content-Type', 'application/sql');
    res.setHeader('Content-Disposition', 'attachment; filename="bersih_laundry.sql"');
    res.send(sql);
  } catch(e) { res.status(500).send('Error: ' + e.message); }
});

// ─── HTML FRONTEND ─────────────────────────────────────────────────────────────
const HTML = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>Bersih Laundry — Surabaya</title>
<style>
:root{
  --navy:#1E3A5F;--navy2:#2A4F80;--gold:#F5C518;--goldd:#d4a80f;
  --red:#E24B4A;--green:#1D9E75;--blue:#378ADD;
  --bg:#F4F6F9;--card:#fff;--bg2:#EEF1F6;--border:#DDE2EA;
  --text:#1A2332;--muted:#6B7A90;--hint:#9BAABB;
  --r:12px;--rsm:8px;
  --sh:0 1px 4px rgba(30,58,95,.08);--shm:0 4px 16px rgba(30,58,95,.12);
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{font-family:'Segoe UI',system-ui,sans-serif;background:var(--bg);color:var(--text);font-size:15px;line-height:1.6}
::-webkit-scrollbar{width:6px;height:6px}
::-webkit-scrollbar-thumb{background:var(--border);border-radius:3px}
.topbar{background:#13273D;color:#fff;padding:7px 20px;display:flex;justify-content:space-between;align-items:center;font-size:12px}
.topbar-l{display:flex;gap:16px;opacity:.8}
.topbar-r{background:var(--gold);color:var(--navy);font-weight:700;font-size:11px;padding:3px 10px;border-radius:99px}
.hdr{background:var(--navy);color:#fff;padding:0 20px;display:flex;align-items:center;justify-content:space-between;height:58px;position:sticky;top:0;z-index:200;box-shadow:0 2px 12px rgba(0,0,0,.2)}
.logo{display:flex;align-items:center;gap:10px;text-decoration:none;color:#fff}
.logo-ico{width:36px;height:36px;background:var(--gold);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:18px}
.logo-tx{font-size:17px;font-weight:800}
.logo-sub{font-size:10px;opacity:.65;font-weight:400}
.hdr-nav{display:flex;gap:2px}
.hdr-nav a{color:rgba(255,255,255,.8);text-decoration:none;padding:6px 11px;border-radius:6px;font-size:13px;transition:all .15s;cursor:pointer}
.hdr-nav a:hover{background:rgba(255,255,255,.12);color:#fff}
.hdr-nav a.on{background:var(--gold);color:var(--navy);font-weight:700}
.hbg{display:none;cursor:pointer;flex-direction:column;gap:5px;background:none;border:none;padding:4px}
.hbg span{width:22px;height:2px;background:#fff;border-radius:2px;display:block}
.mnav{display:none;background:var(--navy2);flex-direction:column;gap:2px;padding:10px 16px}
.mnav.open{display:flex}
.mnav a{color:rgba(255,255,255,.9);text-decoration:none;padding:9px 12px;border-radius:8px;font-size:14px}
.mnav a:hover{background:rgba(255,255,255,.1)}
.hero{background:linear-gradient(135deg,var(--navy) 0%,#1a4d7a 60%,#0f3558 100%);padding:44px 24px 36px;text-align:center;color:#fff;position:relative;overflow:hidden}
.hero::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 70% 50%,rgba(245,197,24,.08) 0%,transparent 60%)}
.hero-c{position:relative;max-width:640px;margin:0 auto}
.hero-tag{display:inline-flex;align-items:center;gap:6px;background:rgba(245,197,24,.15);border:1px solid rgba(245,197,24,.4);color:var(--gold);font-size:12px;font-weight:700;padding:5px 14px;border-radius:99px;margin-bottom:1.2rem;letter-spacing:.5px;text-transform:uppercase}
.hero h1{font-size:clamp(24px,5vw,40px);font-weight:800;margin-bottom:12px;letter-spacing:-.5px}
.hero h1 span{color:var(--gold)}
.hero-desc{font-size:14px;opacity:.8;margin-bottom:22px;max-width:460px;margin-left:auto;margin-right:auto}
.hero-stats{display:flex;justify-content:center;gap:28px;margin-bottom:26px}
.hs-num{font-size:22px;font-weight:800;color:var(--gold)}
.hs-lbl{font-size:11px;opacity:.7}
.hero-btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.btn-g{background:var(--gold);color:var(--navy);border:none;padding:11px 22px;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;transition:all .15s;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.btn-g:hover{background:var(--goldd);transform:translateY(-1px);box-shadow:0 4px 12px rgba(245,197,24,.4)}
.btn-o{background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.4);padding:11px 22px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;transition:all .15s;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
.btn-o:hover{border-color:#fff;background:rgba(255,255,255,.1)}
.pbar{background:var(--gold);padding:9px 20px;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap}
.pbar-lbl{background:var(--navy);color:var(--gold);font-size:10px;font-weight:800;padding:2px 8px;border-radius:99px;letter-spacing:.5px}
.pbar-item{display:flex;align-items:center;gap:5px;font-size:13px;font-weight:600;color:var(--navy)}
.pbar-sep{color:var(--navy);opacity:.35;font-size:18px}
.main{max-width:920px;margin:0 auto;padding:24px 16px}
.sec-title{font-size:19px;font-weight:800;color:var(--navy);margin-bottom:5px}
.sec-sub{font-size:13px;color:var(--muted);margin-bottom:18px}
.divider{height:1px;background:var(--border);margin:32px 0}
section{scroll-margin-top:68px}
.pkg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:14px}
.pkg{background:var(--card);border:1.5px solid var(--border);border-radius:var(--r);padding:20px 16px;position:relative;transition:all .2s}
.pkg:hover{border-color:var(--navy);box-shadow:var(--shm);transform:translateY(-2px)}
.pkg.feat{border-color:var(--navy)}
.pbadge{position:absolute;top:-11px;left:50%;transform:translateX(-50%);padding:3px 14px;border-radius:99px;font-size:10px;font-weight:800;letter-spacing:.5px;white-space:nowrap}
.pbadge.gold{background:var(--gold);color:var(--navy)}
.pbadge.navy{background:var(--navy);color:#fff}
.pbadge.red{background:var(--red);color:#fff}
.pkg-ico{font-size:26px;margin-bottom:8px}
.pkg-name{font-size:15px;font-weight:800;color:var(--navy);margin-bottom:4px}
.pkg-pr{display:flex;align-items:baseline;gap:2px;margin-bottom:2px}
.pkg-price{font-size:24px;font-weight:800;color:var(--navy)}
.pkg-unit{font-size:12px;color:var(--muted)}
.pkg-promo{font-size:10px;font-weight:800;background:var(--gold);color:var(--navy);padding:1px 7px;border-radius:99px;margin-left:5px}
.pkg-est{font-size:12px;color:var(--blue);margin:7px 0;font-weight:600}
.pkg-desc{font-size:12px;color:var(--muted);line-height:1.6;margin-bottom:9px}
.pkg-tags{display:flex;flex-wrap:wrap;gap:5px}
.pt{font-size:11px;padding:3px 8px;border-radius:6px;font-weight:500}
.pt.y{background:#E8F5EF;color:#15704F;border:1px solid #A8DCC4}
.pt.n{background:var(--bg2);color:var(--hint);border:1px solid var(--border);text-decoration:line-through}
.pkg-note{font-size:11px;color:var(--hint);margin-top:7px;font-style:italic}
.ibox{background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:18px 20px;margin-top:16px}
.ibox-title{font-size:14px;font-weight:700;color:var(--navy);margin-bottom:10px}
.ilist{list-style:none;display:flex;flex-direction:column;gap:7px}
.ilist li{font-size:13px;color:var(--muted);display:flex;align-items:flex-start;gap:8px}
.ilist li::before{content:'•';color:var(--gold);font-size:16px;line-height:1.3;flex-shrink:0}
.tracker{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
@media(max-width:600px){.tracker{grid-template-columns:1fr}}
.tform{background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:20px}
.tform label{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;display:block;margin-bottom:5px}
.tinput{width:100%;padding:10px 13px;border:1.5px solid var(--border);border-radius:var(--rsm);font-size:14px;color:var(--text);background:var(--bg);outline:none;transition:border-color .15s;margin-bottom:11px;font-family:inherit}
.tinput:focus{border-color:var(--navy);background:#fff}
.btn-search{width:100%;padding:11px;background:var(--navy);color:#fff;border:none;border-radius:var(--rsm);font-size:14px;font-weight:700;cursor:pointer;transition:background .15s}
.btn-search:hover{background:var(--navy2)}
.qchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.qchip{display:inline-flex;align-items:center;gap:5px;background:var(--bg2);border:1px solid var(--border);border-radius:99px;padding:5px 10px;font-size:11px;color:var(--muted);cursor:pointer;transition:all .15s}
.qchip:hover{border-color:var(--navy);color:var(--navy)}
.sresult{background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:20px;min-height:200px;display:flex;align-items:center;justify-content:center}
.sph{text-align:center;color:var(--hint)}
.sph-ico{font-size:38px;margin-bottom:10px}
.sc{width:100%}
.stoph{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;padding-bottom:13px;border-bottom:1px solid var(--border)}
.soid{font-size:15px;font-weight:800;color:var(--navy)}
.soname{font-size:13px;color:var(--muted);margin-top:2px}
.sbadge{padding:4px 11px;border-radius:99px;font-size:12px;font-weight:700}
.sbadge.done{background:#E8F5EF;color:#15704F}
.sbadge.act{background:#EAF2FC;color:#1355A0}
.tl{display:flex;flex-direction:column}
.tli{display:flex;gap:12px}
.tll{display:flex;flex-direction:column;align-items:center}
.tldot{width:13px;height:13px;border-radius:50%;flex-shrink:0;margin-top:3px;border:2px solid var(--border);background:#fff}
.tldot.done{background:var(--green);border-color:var(--green)}
.tldot.cur{background:var(--blue);border-color:var(--blue);box-shadow:0 0 0 4px rgba(55,138,221,.2)}
.tlln{width:2px;flex:1;background:var(--border);min-height:18px;margin:3px 0}
.tlln.done{background:var(--green)}
.tlr{padding-bottom:16px;flex:1}
.tllbl{font-size:13px;font-weight:600}
.tllbl.done{color:var(--muted)}.tllbl.cur{color:var(--blue)}.tllbl.pen{color:var(--hint)}
.tltm{font-size:11px;color:var(--hint);margin-top:2px}
.tlnt{font-size:11px;color:var(--green);margin-top:2px;font-weight:600}
.order-form{background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:20px;margin-top:16px}
.order-form h3{font-size:15px;font-weight:800;color:var(--navy);margin-bottom:14px}
.fg{margin-bottom:11px}
.fg label{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.4px;display:block;margin-bottom:5px}
.fg input,.fg select,.fg textarea{width:100%;padding:9px 12px;border:1.5px solid var(--border);border-radius:var(--rsm);font-size:13px;color:var(--text);background:var(--bg);outline:none;transition:border-color .15s;font-family:inherit}
.fg input:focus,.fg select:focus,.fg textarea:focus{border-color:var(--navy);background:#fff}
.fg textarea{height:70px;resize:vertical}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media(max-width:480px){.row2{grid-template-columns:1fr}}
.btn-order{width:100%;padding:12px;background:var(--green);color:#fff;border:none;border-radius:var(--rsm);font-size:14px;font-weight:700;cursor:pointer;transition:background .15s;margin-top:4px}
.btn-order:hover{background:#178060}
.order-result{margin-top:12px;display:none}
.order-success{background:#E8F5EF;border:1px solid #A8DCC4;border-radius:var(--rsm);padding:14px;font-size:13px;color:#15704F;text-align:center}
.order-success strong{font-size:17px;display:block;margin-bottom:4px}
.kgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.kcard{background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:16px;display:flex;align-items:flex-start;gap:13px;transition:box-shadow .15s}
.kcard:hover{box-shadow:var(--shm)}
.kico{width:42px;height:42px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:21px;flex-shrink:0}
.kw{background:#E8F5EF}.ki{background:#FCEAF2}.kl{background:#EAF2FC}.kt{background:#FFF5DC}
.kinfo h4{font-size:14px;font-weight:700;color:var(--navy);margin-bottom:3px}
.kinfo p{font-size:13px;color:var(--muted);line-height:1.5}
.kinfo small{font-size:11px;color:var(--hint);display:block;margin-top:2px}
.pgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:13px}
.pcard{background:var(--card);border:1px solid var(--border);border-radius:var(--rsm);padding:14px;text-align:center}
.pemo{font-size:26px;margin-bottom:5px}
.pnm{font-size:13px;font-weight:700;color:var(--navy)}
.pnum{font-size:12px;color:var(--muted);margin-top:2px}
.pan{font-size:10px;color:var(--hint);margin-top:1px}
.dwrap{display:grid;grid-template-columns:2fr 3fr;gap:16px;align-items:start}
@media(max-width:640px){.dwrap{grid-template-columns:1fr}}
.dform{background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:20px}
.dform h3{font-size:14px;font-weight:800;color:var(--navy);margin-bottom:13px}
.dthread{display:flex;flex-direction:column;gap:9px;max-height:480px;overflow-y:auto;padding-right:4px}
.msg{background:var(--card);border:1px solid var(--border);border-radius:var(--rsm);padding:11px 13px}
.msg.adm{background:#F0F6FF;border-color:#C0D8F4}
.mhd{display:flex;justify-content:space-between;align-items:center;margin-bottom:5px}
.muser{font-size:13px;font-weight:700}
.muser.adm{color:var(--blue)}
.mtime{font-size:11px;color:var(--hint)}
.mtxt{font-size:13px;color:var(--muted);line-height:1.55}
.mtopic{font-size:10px;background:var(--bg2);border:1px solid var(--border);border-radius:4px;padding:1px 6px;color:var(--hint);margin-left:5px}
.btn-send{width:100%;padding:10px;background:var(--navy);color:#fff;border:none;border-radius:var(--rsm);font-size:13px;font-weight:700;cursor:pointer;transition:background .15s;margin-top:4px}
.btn-send:hover{background:var(--navy2)}
.rlayout{display:grid;grid-template-columns:1fr 2fr;gap:16px;align-items:start}
@media(max-width:580px){.rlayout{grid-template-columns:1fr}}
.rsum{background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:20px;text-align:center}
.rnum{font-size:50px;font-weight:800;color:var(--navy);line-height:1}
.rstars{font-size:20px;color:var(--gold);margin:5px 0;letter-spacing:2px}
.rtotal{font-size:12px;color:var(--hint);margin-bottom:14px}
.rbars{display:flex;flex-direction:column;gap:5px;text-align:left}
.rbar{display:flex;align-items:center;gap:7px}
.rbl{font-size:12px;color:var(--muted);width:12px}
.rbt{flex:1;height:7px;background:var(--bg2);border-radius:4px;overflow:hidden}
.rbf{height:100%;background:var(--gold);border-radius:4px;transition:width .6s}
.rbc{font-size:11px;color:var(--hint);width:22px;text-align:right}
.rbadge{display:inline-block;margin-top:13px;background:var(--green);color:#fff;font-size:12px;font-weight:700;padding:4px 12px;border-radius:99px}
.revlist{display:flex;flex-direction:column;gap:9px}
.rev{background:var(--card);border:1px solid var(--border);border-radius:var(--rsm);padding:13px}
.revtop{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:4px}
.revuser{font-size:13px;font-weight:700;color:var(--navy)}
.revpkg{font-size:11px;color:var(--hint);display:block}
.revstars{color:var(--gold);font-size:13px;letter-spacing:1px}
.revtxt{font-size:13px;color:var(--muted);line-height:1.55}
.rfform{background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:20px;margin-top:18px}
.rfform h3{font-size:15px;font-weight:800;color:var(--navy);margin-bottom:13px}
.spick{display:flex;gap:8px;margin-bottom:13px}
.spick span{font-size:30px;cursor:pointer;color:var(--border);transition:color .1s,transform .1s}
.spick span.lit{color:var(--gold)}
.spick span:hover{transform:scale(1.2)}
.btn-rate{width:100%;padding:11px;background:var(--navy);color:#fff;border:none;border-radius:var(--rsm);font-size:14px;font-weight:700;cursor:pointer;transition:background .15s;margin-top:10px}
.btn-rate:hover{background:var(--navy2)}
.admin-toggle{position:fixed;bottom:84px;right:20px;z-index:998;background:var(--navy);color:#fff;border:none;padding:9px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:var(--shm)}
.admin-panel{position:fixed;bottom:140px;right:20px;z-index:998;background:var(--card);border:1px solid var(--border);border-radius:var(--r);padding:16px;width:290px;box-shadow:var(--shm);display:none}
.admin-panel.open{display:block}
.ap-title{font-size:13px;font-weight:800;color:var(--navy);margin-bottom:10px}
.ap-field{width:100%;padding:8px 10px;border:1.5px solid var(--border);border-radius:var(--rsm);font-size:12px;margin-bottom:8px;font-family:inherit;outline:none}
.ap-field:focus{border-color:var(--navy)}
.ap-btn{width:100%;padding:8px;background:var(--navy);color:#fff;border:none;border-radius:var(--rsm);font-size:12px;font-weight:700;cursor:pointer;margin-top:2px}
.ap-link{display:block;text-align:center;font-size:11px;color:var(--blue);margin-top:8px;cursor:pointer;text-decoration:underline}
.ap-msg{font-size:12px;color:var(--green);margin-top:6px;text-align:center;display:none}
.ap-err{font-size:12px;color:var(--red);margin-top:6px;text-align:center;display:none}
.ap-divider{height:1px;background:var(--border);margin:10px 0}
.ap-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
.ap-stat{background:var(--bg2);border-radius:var(--rsm);padding:8px;text-align:center}
.ap-stat-num{font-size:18px;font-weight:800;color:var(--navy)}
.ap-stat-lbl{font-size:10px;color:var(--muted)}
footer{background:#13273D;color:rgba(255,255,255,.7);padding:32px 24px 20px;margin-top:44px}
.ft-inner{max-width:920px;margin:0 auto}
.ft-top{display:grid;grid-template-columns:2fr 1fr 1fr;gap:24px;margin-bottom:22px}
@media(max-width:600px){.ft-top{grid-template-columns:1fr;gap:16px}}
.ft-brand{color:#fff;font-size:19px;font-weight:800;margin-bottom:8px;display:flex;align-items:center;gap:8px}
.ft-brand-ico{width:26px;height:26px;background:var(--gold);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:13px}
.ft-desc{font-size:13px;line-height:1.6;max-width:240px}
.ft-col h4{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.8px;color:#fff;margin-bottom:9px}
.ft-col a{display:block;font-size:13px;color:rgba(255,255,255,.55);text-decoration:none;margin-bottom:5px;transition:color .15s;cursor:pointer}
.ft-col a:hover{color:#fff}
.ft-bot{border-top:1px solid rgba(255,255,255,.1);padding-top:14px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
.ft-copy{font-size:12px}
.ft-made{font-size:12px;color:var(--gold)}
.wa-float{position:fixed;bottom:24px;right:20px;z-index:999}
.wa-float a{display:flex;align-items:center;gap:8px;background:#25D366;color:#fff;text-decoration:none;padding:11px 17px;border-radius:99px;font-size:13px;font-weight:700;box-shadow:0 4px 16px rgba(37,211,102,.4);transition:all .2s}
.wa-float a:hover{transform:translateY(-2px)}
.toast{position:fixed;bottom:80px;left:50%;transform:translateX(-50%) translateY(20px);background:var(--navy);color:#fff;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:600;z-index:9999;box-shadow:var(--shm);opacity:0;transition:all .3s;pointer-events:none;white-space:nowrap}
.toast.show{transform:translateX(-50%) translateY(0);opacity:1}
@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
.fup{animation:fadeUp .35s ease forwards}
@keyframes spin{to{transform:rotate(360deg)}}
.spin{animation:spin .8s linear infinite;display:inline-block}
.loading-txt{text-align:center;color:var(--hint);font-size:13px;padding:20px}
@media(max-width:680px){
  .hdr-nav{display:none}.hbg{display:flex}
  .hero{padding:34px 16px 28px}
  .hero-stats{gap:18px}
  .main{padding:16px 12px}
  .pkg-grid{grid-template-columns:repeat(auto-fit,minmax(155px,1fr))}
  .topbar-l{gap:10px;font-size:11px}
}
</style>
</head>
<body>
<div class="topbar">
  <div class="topbar-l"><span>📍 Jl. Merdeka No. 88, Surabaya</span><span>🕐 Buka 07.00–21.00</span></div>
  <div class="topbar-r" id="topRating">⭐ Loading...</div>
</div>
<header class="hdr">
  <a class="logo" href="#hero">
    <div class="logo-ico">🧺</div>
    <div><div class="logo-tx">Bersih Laundry</div><div class="logo-sub">Bersih · Wangi · Tepat Waktu</div></div>
  </a>
  <nav class="hdr-nav">
    <a onclick="goto('harga')" class="on">💰 Harga</a>
    <a onclick="goto('status')">📦 Status</a>
    <a onclick="goto('order')">🛒 Order</a>
    <a onclick="goto('kontak')">📞 Kontak</a>
    <a onclick="goto('diskusi')">💬 Diskusi</a>
    <a onclick="goto('rating')">⭐ Rating</a>
  </nav>
  <button class="hbg" onclick="toggleMenu()"><span></span><span></span><span></span></button>
</header>
<div class="mnav" id="mnav">
  <a onclick="goto('harga');toggleMenu()">💰 Harga Paket</a>
  <a onclick="goto('status');toggleMenu()">📦 Cek Status</a>
  <a onclick="goto('order');toggleMenu()">🛒 Buat Order</a>
  <a onclick="goto('kontak');toggleMenu()">📞 Kontak & Bayar</a>
  <a onclick="goto('diskusi');toggleMenu()">💬 Diskusi</a>
  <a onclick="goto('rating');toggleMenu()">⭐ Rating</a>
</div>
<div class="hero" id="hero">
  <div class="hero-c">
    <div class="hero-tag">✨ Laundry Terpercaya Surabaya</div>
    <h1>Cuci Bersih,<br/><span>Harga Hemat!</span></h1>
    <p class="hero-desc">Layanan laundry profesional dengan mesin modern. Antar jemput tersedia, hasil rapi dan wangi terjamin.</p>
    <div class="hero-stats">
      <div><div class="hs-num" id="heroOrders">–</div><div class="hs-lbl">Total Order</div></div>
      <div><div class="hs-num" id="heroRating">–</div><div class="hs-lbl">Rating Pelanggan</div></div>
      <div><div class="hs-num">3 Jam</div><div class="hs-lbl">Layanan Ekspres</div></div>
    </div>
    <div class="hero-btns">
      <a onclick="goto('harga')" class="btn-g">🧺 Lihat Paket</a>
      <a onclick="goto('order')" class="btn-g" style="background:#fff;color:var(--navy)">🛒 Buat Order</a>
      <a onclick="goto('status')" class="btn-o">📦 Cek Status</a>
    </div>
  </div>
</div>
<div class="pbar">
  <div class="pbar-lbl">PROMO</div>
  <div class="pbar-item">🎉 Cuci Basah mulai <strong>Rp 1.000/kg</strong></div>
  <span class="pbar-sep">·</span>
  <div class="pbar-item">⚡ Ekspres selesai <strong>3 jam</strong></div>
  <span class="pbar-sep">·</span>
  <div class="pbar-item">🚗 Antar jemput Surabaya</div>
</div>
<div class="main">
<section id="harga">
  <div class="sec-title">💰 Paket Harga</div>
  <div class="sec-sub">Pilih paket sesuai kebutuhan — semua menggunakan detergen premium dan mesin modern.</div>
  <div class="pkg-grid">
    <div class="pkg"><div class="pbadge gold">⬇ Termurah!</div><div class="pkg-ico">🚿</div><div class="pkg-name">Cuci Basah</div><div class="pkg-pr"><div class="pkg-price">Rp 1.000</div><div class="pkg-unit">/kg</div><div class="pkg-promo">1K/KG</div></div><div class="pkg-est">⏱ 2–3 jam</div><div class="pkg-desc">Dicuci & dibilas wangi. Diserahkan kondisi basah — tidak termasuk pengeringan & lipat.</div><div class="pkg-tags"><span class="pt y">✓ Cuci</span><span class="pt n">✗ Kering</span><span class="pt n">✗ Lipat</span></div><div class="pkg-note">* Min. 1 kg</div></div>
    <div class="pkg"><div class="pkg-ico">💨</div><div class="pkg-name">Cuci Kering</div><div class="pkg-pr"><div class="pkg-price">Rp 3.000</div><div class="pkg-unit">/kg</div></div><div class="pkg-est">⏱ 3–5 jam</div><div class="pkg-desc">Dicuci lalu dikeringkan dengan mesin. Siap pakai, tidak perlu dijemur lagi.</div><div class="pkg-tags"><span class="pt y">✓ Cuci</span><span class="pt y">✓ Kering</span><span class="pt n">✗ Lipat</span></div><div class="pkg-note">* Min. 1 kg</div></div>
    <div class="pkg feat"><div class="pbadge navy">⭐ Terlaris!</div><div class="pkg-ico">👔</div><div class="pkg-name">Cuci Lipat</div><div class="pkg-pr"><div class="pkg-price">Rp 5.000</div><div class="pkg-unit">/kg</div></div><div class="pkg-est">⏱ 1–2 hari</div><div class="pkg-desc">Dicuci, dikeringkan, dilipat rapi & dikemas. Langsung bisa disimpan ke lemari.</div><div class="pkg-tags"><span class="pt y">✓ Cuci</span><span class="pt y">✓ Kering</span><span class="pt y">✓ Lipat</span></div><div class="pkg-note">* Termasuk pengemasan plastik</div></div>
    <div class="pkg"><div class="pbadge red">⚡ Prioritas!</div><div class="pkg-ico">🚀</div><div class="pkg-name">Cuci Ekspres</div><div class="pkg-pr"><div class="pkg-price">Rp 8.000</div><div class="pkg-unit">/kg</div></div><div class="pkg-est">⚡ 2–3 jam</div><div class="pkg-desc">Layanan prioritas selesai 3 jam! Dicuci, dikeringkan, dilipat & dikemas. Cocok keperluan mendadak.</div><div class="pkg-tags"><span class="pt y">✓ Cuci</span><span class="pt y">✓ Kering</span><span class="pt y">✓ Lipat</span><span class="pt y">✓ Prioritas</span></div><div class="pkg-note">* Min. 2 kg</div></div>
  </div>
  <div class="ibox"><div class="ibox-title">📋 Ketentuan & Keterangan</div><ul class="ilist"><li>Berat minimum 1 kg per order (Ekspres: min. 2 kg).</li><li>Noda membandel (darah, cat, oli) dikenakan biaya tambahan.</li><li>Beritahu jika pakaian berbahan sensitif (linen, sutra, wol).</li><li>Ambil di toko atau kirim via ojek online (biaya ojek ditanggung pelanggan).</li><li>Bayar saat ambil (tunai) atau transfer sebelum pengiriman.</li><li>Antar jemput Rp 5.000–15.000 tergantung jarak area Surabaya.</li><li>Tidak diambil &gt;3 hari: biaya penyimpanan Rp 2.000/hari.</li></ul></div>
</section>
<div class="divider"></div>
<section id="status">
  <div class="sec-title">📦 Cek Status Laundry</div>
  <div class="sec-sub">Masukkan nomor order atau nama untuk melihat progress pengerjaan real-time.</div>
  <div class="tracker">
    <div>
      <div class="tform">
        <label>Nomor Order / Nama</label>
        <input class="tinput" id="orderQ" placeholder="Contoh: BL-001 atau Budi" onkeydown="if(event.key==='Enter')cekStatus()"/>
        <button class="btn-search" onclick="cekStatus()">🔍 Cek Sekarang</button>
        <div style="margin-top:12px;font-size:11px;color:var(--hint)">Order contoh:</div>
        <div class="qchips" id="qchips">
          <span class="qchip" onclick="showOrder('BL-001')">🧺 BL-001</span>
          <span class="qchip" onclick="showOrder('BL-002')">🚿 BL-002</span>
          <span class="qchip" onclick="showOrder('BL-003')">⚡ BL-003</span>
          <span class="qchip" onclick="showOrder('BL-004')">💨 BL-004</span>
        </div>
      </div>
    </div>
    <div class="sresult" id="sresult"><div class="sph"><div class="sph-ico">🧺</div><p style="font-size:13px;color:var(--muted)">Masukkan nomor order untuk<br/>melihat status laundry kamu</p></div></div>
  </div>
</section>
<div class="divider"></div>
<section id="order">
  <div class="sec-title">🛒 Buat Order Baru</div>
  <div class="sec-sub">Isi form di bawah — nomor order otomatis dibuat dan tersimpan di database MySQL.</div>
  <div class="order-form">
    <h3>📝 Form Order Laundry</h3>
    <div class="row2">
      <div class="fg"><label>Nama Lengkap *</label><input id="oNama" placeholder="Nama kamu"/></div>
      <div class="fg"><label>Nomor Telepon</label><input id="oTelp" placeholder="08xx-xxxx-xxxx"/></div>
    </div>
    <div class="row2">
      <div class="fg"><label>Paket *</label>
        <select id="oPaket" onchange="hitungHarga()">
          <option value="">-- Pilih Paket --</option>
          <option value="Cuci Basah">Cuci Basah (Rp 1.000/kg)</option>
          <option value="Cuci Kering">Cuci Kering (Rp 3.000/kg)</option>
          <option value="Cuci Lipat">Cuci Lipat (Rp 5.000/kg)</option>
          <option value="Cuci Ekspres">Cuci Ekspres (Rp 8.000/kg)</option>
        </select>
      </div>
      <div class="fg"><label>Berat (kg) *</label><input id="oBerat" type="number" min="1" placeholder="Contoh: 3" oninput="hitungHarga()"/></div>
    </div>
    <div class="fg"><label>Catatan Khusus</label><textarea id="oCatatan" placeholder="Misal: ada baju sensitif, butuh antar jemput, dll..."></textarea></div>
    <div id="previewHarga" style="display:none;background:var(--bg2);border:1px solid var(--border);border-radius:var(--rsm);padding:10px 14px;margin-bottom:10px;font-size:13px;color:var(--navy)">💰 Estimasi total: <strong id="previewVal">–</strong></div>
    <button class="btn-order" onclick="buatOrder()">✅ Buat Order Sekarang</button>
    <div class="order-result" id="orderResult"><div class="order-success"><strong id="orderSuccessId"></strong><span id="orderSuccessMsg"></span></div></div>
  </div>
</section>
<div class="divider"></div>
<section id="kontak">
  <div class="sec-title">📞 Kontak & Hubungi Kami</div>
  <div class="sec-sub">Siap membantu setiap hari pukul 07.00–21.00 WIB.</div>
  <div class="kgrid">
    <div class="kcard"><div class="kico kw">📱</div><div class="kinfo"><h4>WhatsApp</h4><p>+62 812-3456-7890</p><small>Respon cepat &lt;15 menit</small></div></div>
    <div class="kcard"><div class="kico ki">📸</div><div class="kinfo"><h4>Instagram</h4><p>@bersih.laundry</p><small>Promo & info terbaru</small></div></div>
    <div class="kcard"><div class="kico kl">📍</div><div class="kinfo"><h4>Alamat</h4><p>Jl. Merdeka No. 88, Surabaya</p><small>Dekat Alfamart pojok</small></div></div>
    <div class="kcard"><div class="kico kt">🕐</div><div class="kinfo"><h4>Jam Buka</h4><p>Senin–Minggu: 07.00–21.00</p><small>Termasuk hari libur</small></div></div>
  </div>
  <div style="margin-top:22px"><div class="sec-title" style="font-size:16px">💳 Metode Pembayaran</div>
  <div class="pgrid">
    <div class="pcard"><div class="pemo">🏦</div><div class="pnm">BCA</div><div class="pnum">1234 5678 90</div><div class="pan">a.n. Bersih Laundry</div></div>
    <div class="pcard"><div class="pemo">🟢</div><div class="pnm">GoPay</div><div class="pnum">0812-3456-7890</div></div>
    <div class="pcard"><div class="pemo">🔵</div><div class="pnm">OVO</div><div class="pnum">0812-3456-7890</div></div>
    <div class="pcard"><div class="pemo">🟣</div><div class="pnm">DANA</div><div class="pnum">0812-3456-7890</div></div>
    <div class="pcard"><div class="pemo">💵</div><div class="pnm">Tunai</div><div class="pnum">Bayar saat ambil</div></div>
    <div class="pcard"><div class="pemo">📱</div><div class="pnm">QRIS</div><div class="pnum">Scan di kasir</div></div>
  </div></div>
</section>
<div class="divider"></div>
<section id="diskusi">
  <div class="sec-title">💬 Diskusi & Tanya Jawab</div>
  <div class="sec-sub">Tanya apa saja — admin aktif setiap hari.</div>
  <div class="dwrap">
    <div class="dform">
      <h3>✏️ Kirim Pesan</h3>
      <div class="fg"><label>Nama</label><input id="dNama" placeholder="Nama kamu"/></div>
      <div class="fg"><label>Topik</label><select id="dTopik"><option>Pertanyaan Harga</option><option>Antar Jemput</option><option>Status Order</option><option>Komplain</option><option>Lainnya</option></select></div>
      <div class="fg"><label>Pesan</label><textarea id="dPesan" placeholder="Tulis pertanyaan atau masukan..."></textarea></div>
      <button class="btn-send" onclick="kirimDiskusi()">📤 Kirim</button>
    </div>
    <div class="dthread" id="dthread"><div class="loading-txt"><span class="spin">⟳</span> Memuat diskusi...</div></div>
  </div>
</section>
<div class="divider"></div>
<section id="rating">
  <div class="sec-title">⭐ Rating & Ulasan</div>
  <div class="sec-sub">Kepuasan pelanggan adalah prioritas kami.</div>
  <div class="rlayout">
    <div class="rsum">
      <div class="rnum" id="rAvg">–</div>
      <div class="rstars" id="rStars">☆☆☆☆☆</div>
      <div class="rtotal" id="rTotal">– ulasan</div>
      <div class="rbars">
        <div class="rbar"><span class="rbl">5</span><div class="rbt"><div class="rbf" id="rb5" style="width:0%"></div></div><span class="rbc" id="rc5">0</span></div>
        <div class="rbar"><span class="rbl">4</span><div class="rbt"><div class="rbf" id="rb4" style="width:0%"></div></div><span class="rbc" id="rc4">0</span></div>
        <div class="rbar"><span class="rbl">3</span><div class="rbt"><div class="rbf" id="rb3" style="width:0%"></div></div><span class="rbc" id="rc3">0</span></div>
        <div class="rbar"><span class="rbl">2</span><div class="rbt"><div class="rbf" id="rb2" style="width:0%"></div></div><span class="rbc" id="rc2">0</span></div>
        <div class="rbar"><span class="rbl">1</span><div class="rbt"><div class="rbf" id="rb1" style="width:0%"></div></div><span class="rbc" id="rc1">0</span></div>
      </div>
      <div class="rbadge">✓ Terpercaya</div>
    </div>
    <div class="revlist" id="revlist"><div class="loading-txt"><span class="spin">⟳</span> Memuat ulasan...</div></div>
  </div>
  <div class="rfform">
    <h3>✍️ Tulis Ulasanmu</h3>
    <div class="row2">
      <div class="fg"><label>Nama</label><input id="rNama" placeholder="Nama kamu"/></div>
      <div class="fg"><label>Paket</label><select id="rPaket"><option>Cuci Basah</option><option>Cuci Kering</option><option selected>Cuci Lipat</option><option>Cuci Ekspres</option></select></div>
    </div>
    <div style="margin-bottom:8px;font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.4px">Rating</div>
    <div class="spick" id="spick"><span onclick="setRating(1)" data-v="1">★</span><span onclick="setRating(2)" data-v="2">★</span><span onclick="setRating(3)" data-v="3">★</span><span onclick="setRating(4)" data-v="4">★</span><span onclick="setRating(5)" data-v="5">★</span></div>
    <div class="fg"><label>Ceritakan Pengalamanmu</label><textarea id="rTeks" placeholder="Apa yang kamu suka? Ada masukan?"></textarea></div>
    <button class="btn-rate" onclick="kirimRating()">📤 Kirim Ulasan</button>
  </div>
</section>
</div>
<footer>
  <div class="ft-inner">
    <div class="ft-top">
      <div><div class="ft-brand"><div class="ft-brand-ico">🧺</div>Bersih Laundry</div><p class="ft-desc">Layanan laundry profesional di Surabaya — bersih, wangi, tepat waktu. Mesin modern & detergen premium sejak 2019.</p></div>
      <div class="ft-col"><h4>Layanan</h4><a onclick="goto('harga')">Cuci Basah</a><a onclick="goto('harga')">Cuci Kering</a><a onclick="goto('harga')">Cuci Lipat</a><a onclick="goto('harga')">Cuci Ekspres</a></div>
      <div class="ft-col"><h4>Info</h4><a onclick="goto('status')">Cek Status Order</a><a onclick="goto('order')">Buat Order</a><a onclick="goto('diskusi')">Diskusi & Tanya</a><a onclick="goto('rating')">Beri Ulasan</a></div>
    </div>
    <div class="ft-bot"><span class="ft-copy">© 2026 Bersih Laundry, Surabaya.</span><span class="ft-made">⚙️ Node.js + Express + MySQL</span></div>
  </div>
</footer>
<button class="admin-toggle" onclick="toggleAdmin()">🔧 Admin</button>
<div class="admin-panel" id="adminPanel">
  <div class="ap-title">🔐 Panel Admin</div>
  <input class="ap-field" id="apKey" type="password" placeholder="Admin key"/>
  <div style="font-size:12px;color:var(--muted);margin-bottom:6px">Update Status Order:</div>
  <input class="ap-field" id="apOrder" placeholder="Nomor Order (BL-001)"/>
  <select class="ap-field" id="apStep">
    <option value="terima">✅ Diterima</option>
    <option value="cuci">🫧 Sedang Dicuci</option>
    <option value="kering">💨 Dikeringkan</option>
    <option value="lipat">👔 Dilipat</option>
    <option value="selesai">🎉 Selesai</option>
  </select>
  <button class="ap-btn" onclick="adminUpdate()">Update Status</button>
  <a class="ap-link" onclick="exportSQL()">⬇ Export SQL (backup database)</a>
  <div class="ap-msg" id="apMsg">✅ Berhasil diupdate!</div>
  <div class="ap-err" id="apErr"></div>
  <div class="ap-divider"></div>
  <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px">📊 Statistik Live</div>
  <div class="ap-stats">
    <div class="ap-stat"><div class="ap-stat-num" id="stTotal">–</div><div class="ap-stat-lbl">Total Order</div></div>
    <div class="ap-stat"><div class="ap-stat-num" id="stSelesai">–</div><div class="ap-stat-lbl">Selesai</div></div>
    <div class="ap-stat"><div class="ap-stat-num" id="stRating">–</div><div class="ap-stat-lbl">Rating</div></div>
    <div class="ap-stat"><div class="ap-stat-num" id="stOmzet">–</div><div class="ap-stat-lbl">Omzet</div></div>
  </div>
</div>
<div class="wa-float"><a href="https://wa.me/6281234567890" target="_blank">📱 WhatsApp</a></div>
<div class="toast" id="toast"></div>
<script>
var curRating=0,adminOpen=false;
function toast(msg,dur){var t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');setTimeout(function(){t.classList.remove('show')},dur||2800)}
function goto(id){document.getElementById(id).scrollIntoView({behavior:'smooth'})}
function toggleMenu(){document.getElementById('mnav').classList.toggle('open')}
function toggleAdmin(){adminOpen=!adminOpen;document.getElementById('adminPanel').classList.toggle('open',adminOpen);if(adminOpen)loadStats()}
function fmt(n){return n>=1000000?'Rp '+(n/1000000).toFixed(1)+'Jt':n>=1000?'Rp '+(n/1000).toFixed(0)+'K':'Rp '+n}
function timeStr(dt){var d=new Date(dt);return d.getHours().toString().padStart(2,'0')+'.'+d.getMinutes().toString().padStart(2,'0')}

function loadStats(){
  fetch('/api/stats').then(function(r){return r.json()}).then(function(d){
    document.getElementById('heroOrders').textContent=d.totalOrders+'+ Order';
    document.getElementById('heroRating').textContent=d.avgRating+'★';
    document.getElementById('topRating').textContent='⭐ '+d.avgRating+'/5 ('+d.totalReviews+' ulasan)';
    document.getElementById('stTotal').textContent=d.totalOrders;
    document.getElementById('stSelesai').textContent=d.selesai;
    document.getElementById('stRating').textContent=d.avgRating;
    document.getElementById('stOmzet').textContent=fmt(d.totalOmzet);
  }).catch(function(){});
}

function cekStatus(){
  var q=document.getElementById('orderQ').value.trim();
  if(!q){toast('⚠️ Masukkan nomor order atau nama!');return}
  document.getElementById('sresult').innerHTML='<div class="sph"><div class="spin" style="font-size:28px">⟳</div><p style="margin-top:8px;font-size:13px;color:var(--muted)">Mencari di database...</p></div>';
  fetch('/api/orders/cari?q='+encodeURIComponent(q))
    .then(function(r){if(!r.ok)throw new Error('notfound');return r.json()})
    .then(function(o){renderStatus(o)})
    .catch(function(){document.getElementById('sresult').innerHTML='<div class="sph"><div class="sph-ico">🔍</div><p style="font-size:14px;color:var(--muted)">Order tidak ditemukan.<br/><span style="font-size:12px">Cek kembali nomor atau hubungi kami.</span></p></div>'});
}
function showOrder(id){document.getElementById('orderQ').value=id;cekStatus()}
function renderStatus(o){
  var bdg=o.status==='selesai'?'done':'act';
  var bdgT=o.status==='selesai'?'✓ Selesai':'⟳ Diproses';
  var tl='';
  for(var i=0;i<o.steps.length;i++){
    var s=o.steps[i],isL=i===o.steps.length-1;
    var dc=s.done?'done':s.current?'cur':'';
    var lc=s.done?'done':s.current?'cur':'pen';
    var ln=s.done?'done':'';
    tl+='<div class="tli"><div class="tll"><div class="tldot '+dc+'"></div>'+(!isL?'<div class="tlln '+ln+'"></div>':'')+'</div>'+
      '<div class="tlr"><div class="tllbl '+lc+'">'+s.label+'</div><div class="tltm">'+s.time+'</div>'+(s.note?'<div class="tlnt">'+s.note+'</div>':'')+'</div></div>';
  }
  document.getElementById('sresult').innerHTML='<div class="sc fup"><div class="stoph"><div><div class="soid">'+o.orderId+'</div><div class="soname">👤 '+o.nama+' · 🧺 '+o.paket+' · ⚖ '+o.berat+'kg · 💰 Rp '+Number(o.harga).toLocaleString()+'</div></div><span class="sbadge '+bdg+'">'+bdgT+'</span></div><div class="tl">'+tl+'</div></div>';
}

function hitungHarga(){
  var p=document.getElementById('oPaket').value;
  var b=parseFloat(document.getElementById('oBerat').value)||0;
  var hm={'Cuci Basah':1000,'Cuci Kering':3000,'Cuci Lipat':5000,'Cuci Ekspres':8000};
  var ph=document.getElementById('previewHarga');
  if(p&&b>0){document.getElementById('previewVal').textContent='Rp '+((hm[p]||0)*b).toLocaleString()+' ('+b+'kg × Rp '+(hm[p]||0).toLocaleString()+')';ph.style.display='block'}
  else ph.style.display='none';
}
function buatOrder(){
  var nama=document.getElementById('oNama').value.trim();
  var telp=document.getElementById('oTelp').value.trim();
  var paket=document.getElementById('oPaket').value;
  var berat=parseFloat(document.getElementById('oBerat').value);
  var catatan=document.getElementById('oCatatan').value.trim();
  if(!nama||!paket||!berat||berat<1){toast('⚠️ Isi semua field wajib!');return}
  if(paket==='Cuci Ekspres'&&berat<2){toast('⚠️ Cuci Ekspres minimal 2 kg!');return}
  fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nama,telepon:telp,paket,berat,catatan})})
    .then(function(r){return r.json()})
    .then(function(d){
      document.getElementById('orderSuccessId').textContent='✅ Order '+d.orderId+' berhasil dibuat!';
      document.getElementById('orderSuccessMsg').textContent='Simpan nomor ini untuk cek status kapanpun. Data tersimpan di MySQL.';
      document.getElementById('orderResult').style.display='block';
      toast('🎉 Order '+d.orderId+' berhasil! Data tersimpan di MySQL.');
      loadStats();
      var c=document.createElement('span');c.className='qchip';c.textContent='🆕 '+d.orderId;
      c.onclick=function(){showOrder(d.orderId)};
      document.getElementById('qchips').prepend(c);
    })
    .catch(function(){toast('❌ Gagal membuat order. Coba lagi.')});
}

function loadDiskusi(){
  fetch('/api/diskusi').then(function(r){return r.json()}).then(function(msgs){
    var c=document.getElementById('dthread');
    if(!msgs.length){c.innerHTML='<div class="loading-txt">Belum ada diskusi.</div>';return}
    c.innerHTML=msgs.map(function(m){
      return '<div class="msg '+(m.isAdmin?'adm':'')+' fup"><div class="mhd"><span class="muser '+(m.isAdmin?'adm':'')+'">'+
        (m.isAdmin?'👩‍💼 ':'')+m.nama+'<span class="mtopic">'+m.topik+'</span></span>'+
        '<span class="mtime">'+timeStr(m.createdAt||m.created_at)+'</span></div><div class="mtxt">'+m.pesan+'</div></div>';
    }).join('');
    c.scrollTop=c.scrollHeight;
  }).catch(function(){document.getElementById('dthread').innerHTML='<div class="loading-txt">Gagal memuat.</div>'});
}
function kirimDiskusi(){
  var nama=document.getElementById('dNama').value.trim();
  var topik=document.getElementById('dTopik').value;
  var pesan=document.getElementById('dPesan').value.trim();
  if(!nama||!pesan){toast('⚠️ Nama dan pesan tidak boleh kosong!');return}
  fetch('/api/diskusi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nama,topik,pesan})})
    .then(function(r){return r.json()}).then(function(){
      document.getElementById('dPesan').value='';
      toast('✅ Pesan terkirim & tersimpan di MySQL!');
      loadDiskusi();
      var replies={'Pertanyaan Harga':'Halo '+nama+'! Info harga ada di bagian atas ya. Mau tanya spesifik paket apa? 😊',
        'Antar Jemput':'Halo '+nama+'! Antar jemput tersedia di seluruh Surabaya. WA kami untuk jadwal pickup! 🚗',
        'Status Order':'Halo '+nama+'! Cek status bisa langsung di bagian "Cek Status" ya. 📦',
        'Komplain':'Halo '+nama+', kami mohon maaf. Tim segera menindaklanjuti. Hubungi WA untuk penanganan cepat! 🙏',
        'Lainnya':'Halo '+nama+'! Terima kasih sudah menghubungi. Tim kami akan segera membalas. 😊'};
      setTimeout(function(){
        fetch('/api/diskusi',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({nama:'Admin',topik,pesan:replies[topik]||replies['Lainnya'],isAdmin:true,adminKey:'admin123'})})
          .then(function(){loadDiskusi()});
      },1200);
    }).catch(function(){toast('❌ Gagal kirim.')});
}

function setRating(v){curRating=v;document.querySelectorAll('#spick span').forEach(function(s){s.classList.toggle('lit',parseInt(s.getAttribute('data-v'))<=v)})}
function loadReviews(){
  fetch('/api/reviews').then(function(r){return r.json()}).then(function(revs){
    var c=document.getElementById('revlist');
    if(!revs.length){c.innerHTML='<div class="loading-txt">Belum ada ulasan.</div>';return}
    c.innerHTML=revs.map(function(r){
      var st='';for(var i=1;i<=5;i++)st+=i<=r.bintang?'★':'☆';
      return '<div class="rev fup"><div class="revtop"><div><span class="revuser">'+r.nama+'</span><span class="revpkg">· '+r.paket+'</span></div><span class="revstars">'+st+'</span></div><div class="revtxt">'+r.teks+'</div></div>';
    }).join('');
    var tot=revs.length,avg=revs.reduce(function(a,b){return a+b.bintang},0)/tot;
    document.getElementById('rAvg').textContent=avg.toFixed(1);
    document.getElementById('rTotal').textContent='dari '+tot+' ulasan';
    var st='';for(var i=1;i<=5;i++)st+=i<=Math.round(avg)?'★':'☆';
    document.getElementById('rStars').textContent=st;
    for(var b=1;b<=5;b++){var cnt=revs.filter(function(r){return r.bintang===b}).length;document.getElementById('rb'+b).style.width=(tot?Math.round(cnt/tot*100):0)+'%';document.getElementById('rc'+b).textContent=cnt}
  }).catch(function(){document.getElementById('revlist').innerHTML='<div class="loading-txt">Gagal memuat.</div>'});
}
function kirimRating(){
  var nama=document.getElementById('rNama').value.trim();
  var teks=document.getElementById('rTeks').value.trim();
  var paket=document.getElementById('rPaket').value;
  if(!nama||!teks){toast('⚠️ Nama dan ulasan tidak boleh kosong!');return}
  if(!curRating){toast('⚠️ Pilih rating bintang dulu!');return}
  fetch('/api/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nama,paket,bintang:curRating,teks})})
    .then(function(r){return r.json()}).then(function(){
      document.getElementById('rNama').value='';document.getElementById('rTeks').value='';setRating(0);
      toast('🎉 Ulasan tersimpan di MySQL! Terima kasih.');
      loadReviews();loadStats();
    }).catch(function(){toast('❌ Gagal kirim.')});
}

function adminUpdate(){
  var key=document.getElementById('apKey').value.trim();
  var order=document.getElementById('apOrder').value.trim().toUpperCase();
  var step=document.getElementById('apStep').value;
  if(!order){toast('⚠️ Masukkan nomor order!');return}
  var msg=document.getElementById('apMsg'),err=document.getElementById('apErr');
  msg.style.display='none';err.style.display='none';
  fetch('/api/orders/'+order+'/step',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({stepId:step,adminKey:key})})
    .then(function(r){if(!r.ok)throw new Error();return r.json()})
    .then(function(){msg.style.display='block';setTimeout(function(){msg.style.display='none'},2500);if(document.getElementById('orderQ').value.toUpperCase()===order)cekStatus()})
    .catch(function(){err.textContent='❌ Gagal. Cek admin key & nomor order.';err.style.display='block';setTimeout(function(){err.style.display='none'},2500)});
}
function exportSQL(){
  var key=document.getElementById('apKey').value.trim();
  if(!key){toast('⚠️ Masukkan admin key dulu!');return}
  window.open('/api/export-sql?key='+encodeURIComponent(key),'_blank');
}

window.addEventListener('scroll',function(){
  var secs=['harga','status','order','kontak','diskusi','rating'];
  var maps={'harga':'💰 Harga','status':'📦 Status','order':'🛒 Order','kontak':'📞 Kontak','diskusi':'💬 Diskusi','rating':'⭐ Rating'};
  var cur='';
  secs.forEach(function(id){var el=document.getElementById(id);if(el&&window.scrollY>=el.offsetTop-80)cur=id});
  document.querySelectorAll('.hdr-nav a').forEach(function(a){a.classList.toggle('on',a.textContent.trim()===maps[cur])});
});

loadStats();loadDiskusi();loadReviews();
</script>
</body>
</html>`;

app.get('/', (req, res) => res.send(HTML));

// ─── START ────────────────────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════╗');
    console.log('  🧺  BERSIH LAUNDRY — Server Aktif!');
    console.log('  🌐  http://localhost:' + PORT);
    console.log('  🗄️   MySQL: ' + dbConfig.host + ':' + dbConfig.port + '/' + dbConfig.database);
    console.log('  🔑  Admin key: ' + (process.env.ADMIN_KEY || 'admin123'));
    console.log('  📥  Export SQL: /api/export-sql?key=admin123');
    console.log('╚══════════════════════════════════════════════╝');
  });
}).catch(err => {
  console.error('❌ Gagal koneksi MySQL:', err.message);
  console.error('   Pastikan XAMPP MySQL sudah berjalan!');
  process.exit(1);
});
