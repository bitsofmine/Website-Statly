# Statly

**Platform Analisis Statistik**

Statly adalah aplikasi web untuk membantu mahasiswa melakukan analisis statistik secara praktis.

## Fitur
- Upload dataset Excel
- Statistik deskriptif
- Uji normalitas
- Uji multikolinearitas
- Uji heteroskedastisitas
- Uji autokorelasi
- Analisis hipotesis
- Kesimpulan otomatis

## Teknologi
- React dan Vite
- Python dan FastAPI
- Pandas
- NumPy
- SciPy
- Statsmodels

## Struktur Proyek
```text
statly/
├── backend/
│   └── main.py
├── frontend/
│   ├── public/
│   └── src/
├── requirements.txt
├── .gitignore
└── README.md
```

## Instalasi

### Backend
```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev -- --host 0.0.0.0
```

## Konfigurasi
Atur alamat backend melalui variabel `VITE_API_URL` di file `frontend/.env.local`.

## Catatan
Statly dikembangkan sebagai proyek pembelajaran dan alat bantu analisis statistik.
