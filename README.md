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


### Ringkasan Fitur Statistik

![Fitur Statistik Statly](docs/screenshots/fiturygada.png)

## Tampilan Aplikasi

### Dashboard
![Dashboard Statly](docs/screenshots/inidashboard.png)

### Upload Dataset
![Upload Dataset](docs/screenshots/inibagianupload.png)

### Pemilihan dan Penamaan Variabel
![Pemilihan Variabel](docs/screenshots/tentukanVariabel.png)
![Penamaan Variabel](docs/screenshots/penamaanVariabel.png)

### Statistik Deskriptif
![Statistik Deskriptif](docs/screenshots/hitungDeskriptif.png)

### Analisis Statistik
![Analisis Korelasi](docs/screenshots/analisisKorelasi.png)
![Analisis Regresi](docs/screenshots/analisisRegresi.png)
![Analisis Determinasi](docs/screenshots/AnalisisDeterminasi.png)

### Pengujian Asumsi
![Uji Normalitas](docs/screenshots/ujiNormalitas.png)
![Uji Multikolinearitas](docs/screenshots/ujiMultikolinearitas.png)
![Uji Heteroskedastisitas](docs/screenshots/ujiHeteroskedastisitas.png)
![Uji Autokorelasi](docs/screenshots/ujiAutokorelasi.png)

### Pengujian Hipotesis
![Uji T](docs/screenshots/ujiT.png)
![Uji F](docs/screenshots/ujiF.png)
![Hasil Hipotesis](docs/screenshots/Hipotesis.png)

### Kesimpulan
![Kesimpulan Analisis](docs/screenshots/Kesimpulan.png)

### Panduan Penggunaan
![Panduan Statly](docs/screenshots/menupanduan.png)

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

## Hak Cipta dan Ketentuan Penggunaan

Statly merupakan karya perangkat lunak yang dikembangkan sebagai **modul pembelajaran, sarana edukasi, dan alat bantu akademik**. Hak cipta atas kode sumber, rancangan, serta pengembangan asli Statly tetap menjadi milik author (pembuat).

### Dukungan Penuh untuk Pendidikan

Author Statly sangat berterima kasih dan merasa senang apabila karya ini dimanfaatkan untuk hal-hal positif, khususnya:

- Sebagai modul pembelajaran statistika dan pemrograman.
- Sebagai alat bantu mahasiswa dalam mengerjakan tugas, praktikum, dan penelitian.
- Sebagai sarana edukasi untuk memahami pengolahan data dan metode analisis statistik.
- Sebagai referensi pembelajaran bagi pelajar, mahasiswa, pendidik, maupun pengembang.
- Sebagai dasar pengembangan lebih lanjut untuk kepentingan pendidikan dan nonkomersial.

Author dengan tulus berharap Statly dapat memberikan manfaat nyata, mempermudah tugas mahasiswa, dan membantu lebih banyak orang memahami statistika. **Jika Statly dapat menjadi bagian dari proses belajar seseorang, maka itu merupakan salah satu bentuk keberhasilan terbesar dari proyek ini.**

### Penolakan Tegas terhadap Penggunaan Komersial

Author **mengecam keras penggunaan, pemanfaatan, penjualan kembali, maupun pendistribusian Statly untuk kepentingan bisnis dan komersial tanpa persetujuan tertulis dari author**.

Statly tidak dibuat untuk menjadi produk bisnis yang dimanfaatkan demi keuntungan pribadi atau kelompok tanpa izin dari pemilik karya.

Dengan demikian:

- Penggunaan untuk pendidikan, pembelajaran, dan kegiatan akademik nonkomersial sangat didukung.
- Penggunaan untuk bisnis, layanan berbayar, penjualan produk, atau tujuan komersial lainnya tidak diizinkan tanpa persetujuan tertulis dari author.
- Pengguna wajib menghormati hak cipta dan tidak mengklaim karya asli Statly sebagai milik sendiri.
- Penggunaan maupun pengembangan turunan tetap harus mencantumkan atribusi kepada author.

### Pesan dari Author

Statly dibuat dengan semangat berbagi ilmu, bukan semata-mata untuk mencari keuntungan.

Author sangat terbuka dan berterima kasih kepada siapa pun yang ingin menggunakan, mempelajari, atau mengembangkan Statly sebagai sarana pendidikan. Namun, author tidak mendukung dan mengecam keras apabila karya ini dialihkan menjadi sarana bisnis atau komersialisasi tanpa izin.

**Gunakan untuk belajar, manfaatkan untuk pendidikan, dan bagikan untuk kebaikan. Bukan untuk dikomersialkan tanpa izin.**

---

## Catatan
Statly dikembangkan sebagai proyek pembelajaran dan alat bantu analisis statistik.
