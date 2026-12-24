# Jatim Digital Pulse

Dashboard akademik untuk proyek Data Storytelling, bukan dashboard resmi Dinas Komunikasi dan Informatika Provinsi Jawa Timur.

## Menjalankan dashboard statis lokal

Dari folder proyek, jalankan:

```powershell
py -3 -m http.server 8000 --bind 127.0.0.1 --directory "sites-local\dist"
```

Buka `http://127.0.0.1:8000`. Versi ini adalah antarmuka browser lengkap (HTML, JavaScript, Plotly, dan Leaflet) di `sites-local/dist`; perubahan antarmuka statis dilakukan pada `sites-local/dist/app.js` dan `sites-local/dist/style.css`. Perintah ini berbeda dari menjalankan aplikasi Streamlit.

## Menjalankan versi Streamlit

Gunakan Python 3.10 atau lebih baru. Dari folder proyek:

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
streamlit run app.py
```

Di PowerShell, aktifkan lingkungan dengan `.venv\Scripts\Activate.ps1`.

## Data dan metode

- `data/` memuat dua Excel sumber, tabel tujuan penggunaan internet BPS Susenas Maret 2025 dan CSV hasil penggabungan.
- `assets/jatim.geojson` memuat 38 batas wilayah dari geoBoundaries IDN ADM2, rilis `9469f09` ([sumber](https://www.geoboundaries.org/)).
- Siluet Indonesia berasal dari Natural Earth 1:50m, Admin 0 Countries.
- `prepare.py` menormalisasi nama wilayah, memvalidasi pasangan satu-ke-satu, dan menghitung Spearman dengan SciPy.
- Versi Sites menyajikan antarmuka Plotly yang berjalan di browser dan memakai hasil Python yang sudah dihitung saat penyiapan data. Cloudflare Workers yang digunakan Sites tidak menjalankan server Streamlit.
