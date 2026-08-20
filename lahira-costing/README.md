# LAHIRA Costing System

Aplikasi Costing untuk bisnis F&B dengan fitur lengkap untuk mengelola bahan baku, produk, penjualan, dan laporan.

## Fitur Utama

- **Dashboard**: KPI dan grafik performa bisnis (pendapatan, profit, biaya, nilai inventori)
- **Master Bahan**: CRUD bahan dengan auto-calculate harga per unit
- **Barang Masuk**: Catat pembelian dan update stok otomatis
- **Produk & Resep**: Buat produk dengan komposisi bahan, auto-calculate biaya dan profit
- **Penjualan**: Catat transaksi dengan kalkulasi profit otomatis
- **Laporan**: Laporan harian/periode dengan share via WhatsApp/Email
- **Import/Export**: Import bahan dari CSV, export data ke CSV
- **Edit Kategori**: Kelola kategori bahan dan produk

## Tech Stack

- **Frontend**: React, Tailwind CSS, Shadcn UI, Recharts
- **Backend**: FastAPI (Python)
- **Database**: MongoDB

## Instalasi

### Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Edit .env dengan konfigurasi MongoDB Anda
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### Frontend

```bash
cd frontend
yarn install
cp .env.example .env
# Edit .env dengan URL backend Anda
yarn start
```

## Environment Variables

### Backend (.env)
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=lahira_costing
```

### Frontend (.env)
```
REACT_APP_BACKEND_URL=http://localhost:8001
```

## API Endpoints

- `GET/POST /api/ingredients` - Master Bahan
- `GET/POST /api/incoming-goods` - Barang Masuk
- `GET/POST /api/products` - Produk & Resep
- `GET/POST /api/sales` - Penjualan
- `GET /api/dashboard/stats` - Dashboard Stats
- `GET /api/dashboard/kpi` - Dashboard KPI
- `GET /api/reports/daily` - Laporan Harian
- `GET /api/reports/period` - Laporan Periode
- `GET/POST /api/categories/{type}` - Kategori
- `POST /api/import/ingredients` - Import Bahan
- `GET /api/export/ingredients` - Export Bahan

## License

MIT
