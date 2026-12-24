from pathlib import Path
import json
import re
import sys

import numpy as np
import pandas as pd
from scipy.stats import spearmanr

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
DIST_DIR = ROOT / "dist"

CORE = [
    "IMDI_Pilar",
    "Penggunaan_Internet",
    "Kepemilikan_HP",
    "Penggunaan_Komputer",
]

PURPOSES = [
    "Informasi",
    "Email",
    "Media sosial",
    "Pembelian barang/jasa",
    "Penjualan barang/jasa",
    "E-banking",
    "Pembelajaran online",
    "Hiburan",
    "Pembuatan konten digital",
    "Lainnya",
]

CSV_FILES = {
    2022: "IMDI_BPS_Jawa_Timur_2022_38_KabKota_FINAL.csv",
    2023: "IMDI_BPS_Jawa_Timur_2023_38_KabKota_FINAL.csv",
    2024: "IMDI_BPS_Jawa_Timur_2024_38_KabKota_FINAL.csv",
}

CSV_TO_INTERNAL = {
    "Pilar Infrastruktur dan Ekosistem (IMDI)": "IMDI_Pilar",
    "Penggunaan Internet": "Penggunaan_Internet",
    "Kepemilikan HP": "Kepemilikan_HP",
    "Penggunaan Komputer": "Penggunaan_Komputer",
    "Mendapat Informasi/Berita": "Informasi",
    "Mengirim/Menerima Email": "Email",
    "Media Sosial": "Media sosial",
    "Pembelian Barang/Jasa": "Pembelian barang/jasa",
    "Penjualan Barang/Jasa": "Penjualan barang/jasa",
    "Fasilitas Finansial (E-banking)": "E-banking",
    "Pembelajaran Online": "Pembelajaran online",
    "Hiburan": "Hiburan",
    "Pembuatan Konten Digital": "Pembuatan konten digital",
    "Lainnya": "Lainnya",
}


PROVINCE_FILE = "provinsi_jatim.csv"

PROVINCE_INDICATOR_TO_INTERNAL = {
    "Pilar Infrastruktur & Ekosistem IMDI": "IMDI_Pilar",
    "Penggunaan internet": "Penggunaan_Internet",
    "Kepemilikan/penguasaan HP": "Kepemilikan_HP",
    "Penggunaan komputer": "Penggunaan_Komputer",
    "Memperoleh informasi": "Informasi",
    "Mengirim/menerima email": "Email",
    "Media sosial": "Media sosial",
    "Pembelian barang/jasa": "Pembelian barang/jasa",
    "Penjualan barang/jasa": "Penjualan barang/jasa",
    "E-banking": "E-banking",
    "Pembelajaran online": "Pembelajaran online",
    "Hiburan": "Hiburan",
    "Pembuatan konten digital": "Pembuatan konten digital",
    "Lainnya": "Lainnya",
}

# Urutan resmi yang dipakai pada CSV BPS: 29 kabupaten, lalu 9 kota.
def normalize_region(value):
    value = re.sub(r"\s+", " ", str(value).strip()).upper()
    value = re.sub(r"^(KABUPATEN|KAB\.?)\s+", "", value)
    value = re.sub(r"^KOTA\s+", "", value)
    return value

def region_key(value):
    raw = re.sub(r"\s+", " ", str(value).strip()).upper()
    if raw.startswith("KOTA "):
        return raw
    raw = re.sub(r"^(KABUPATEN|KAB\.?)\s+", "", raw)
    return raw

def display_region(key):
    if key.startswith("KOTA "):
        return "Kota " + key[5:].title()
    return "Kabupaten " + key.title()

def read_historical_csv(year):
    path = DATA_DIR / CSV_FILES[year]
    if not path.exists():
        # Mendukung nama unduhan Windows yang mendapat akhiran (1), (2), dst.
        candidates = sorted(DATA_DIR.glob(f"IMDI_BPS_Jawa_Timur_{year}_38_KabKota_FINAL*.csv"))
        if not candidates:
            raise FileNotFoundError(f"CSV tahun {year} tidak ditemukan di {DATA_DIR}")
        path = candidates[0]

    df = pd.read_csv(path, encoding="utf-8-sig")
    required = ["Tahun", "Kabupaten/Kota", *CSV_TO_INTERNAL.keys()]
    missing = [col for col in required if col not in df.columns]
    # Tahun 2022 memang tidak memiliki dua variabel terakhir.
    if year == 2022:
        required.remove("Pembuatan Konten Digital") if "Pembuatan Konten Digital" in required else None
        required.remove("Lainnya") if "Lainnya" in required else None
        allowed_missing = {"Pembuatan Konten Digital", "Lainnya"}
        missing = [col for col in missing if col not in allowed_missing]
    if missing:
        raise ValueError(f"Kolom tidak ditemukan pada CSV {year}: {missing}")

    df = df.rename(columns=CSV_TO_INTERNAL)
    df["Tahun"] = year
    df["key"] = df["Kabupaten/Kota"].map(region_key)

    for col in CORE + PURPOSES:
        if col not in df.columns:
            df[col] = np.nan
        df[col] = pd.to_numeric(df[col], errors="coerce")

    df["Kelompok"] = np.where(df["key"].str.startswith("KOTA "), "Kota", "Kabupaten")
    df["Wilayah"] = df["key"].map(display_region)
    return df[["Tahun", "Wilayah", "key", "Kelompok", *CORE, *PURPOSES]]


def read_2025():
    tik = pd.read_excel(DATA_DIR / "Data1 TIK.xlsx")
    tik.columns = tik.columns.astype(str).str.strip()

    required = [
        "Kabupaten/Kota",
        "Persentase Penduduk Memiliki/Menguasai HP/Nirkabel",
        "Persentase Penduduk Menggunakan Internet",
        "Persentase Penduduk Menggunakan Komputer"
    ]

    missing = [col for col in required if col not in tik.columns]
    if missing:
        raise ValueError(f"Kolom TIK tidak ditemukan: {missing}")

    tik = tik[
        [
            "Kabupaten/Kota",
            "Persentase Penduduk Menggunakan Komputer",
            "Persentase Penduduk Menggunakan Internet",
            "Persentase Penduduk Memiliki/Menguasai HP/Nirkabel"
        ]
    ].copy()

    tik.columns = [
        "Wilayah_TIK",
        "Penggunaan_Komputer",
        "Penggunaan_Internet",
        "Kepemilikan_HP"
    ]


    imdi_raw = pd.read_excel(DATA_DIR / "IMDI 2025.xlsx", skiprows=[1])
    if imdi_raw.shape[1] < 7:
        raise ValueError("Format IMDI 2025.xlsx tidak sesuai dengan struktur yang diharapkan.")
    imdi = imdi_raw.iloc[:, [4, 6]].copy()
    imdi.columns = ["Wilayah_IMDI", "IMDI_Pilar"]

    tik["key"] = tik["Wilayah_TIK"].map(region_key)
    imdi["key"] = imdi["Wilayah_IMDI"].map(region_key)
    data = imdi.merge(tik, on="key", how="inner", validate="one_to_one")

    # Tujuan penggunaan internet tahun 2025 dibaca dari file teks yang sudah dipakai
    # oleh proyek sebelumnya. Urutan nilainya mengikuti PURPOSES.
    records = {}
    purpose_file = DATA_DIR / "susenas-tujuan.txt"
    for line in purpose_file.read_text(encoding="utf-8-sig").splitlines():
        match = re.fullmatch(r"(\d{2})\s+(.+?)\s+((?:\d+,\d+\s*)+)", line.strip())
        if not match:
            continue
        code, name, values = match.groups()
        vals = [float(v.replace(",", ".")) for v in values.split()]
        if len(vals) == len(PURPOSES):
            key = ("KOTA " if int(code) >= 71 else "") + name.upper()
            records[key] = vals

    if set(records) != set(data["key"]):
        raise ValueError(
            "Wilayah tabel tujuan internet 2025 tidak cocok. "
            f"Selisih: {set(records) ^ set(data['key'])}"
        )

    purpose_df = pd.DataFrame.from_dict(records, orient="index", columns=PURPOSES)
    data = data.merge(purpose_df, left_on="key", right_index=True, validate="one_to_one")
    data["Tahun"] = 2025
    data["Kelompok"] = np.where(data["key"].str.startswith("KOTA "), "Kota", "Kabupaten")
    data["Wilayah"] = data["key"].map(display_region)

    for col in CORE + PURPOSES:
        data[col] = pd.to_numeric(data[col], errors="coerce")

    return data[["Tahun", "Wilayah", "key", "Kelompok", *CORE, *PURPOSES]]


def read_province_csv():
    path = DATA_DIR / PROVINCE_FILE
    if not path.exists():
        raise FileNotFoundError(
            f"File {PROVINCE_FILE} tidak ditemukan. Simpan di folder {DATA_DIR}"
        )

    province = pd.read_csv(path, encoding="utf-8-sig")
    required = ["kelompok", "indikator", "satuan", "2022", "2023", "2024", "2025"]
    missing = [col for col in required if col not in province.columns]
    if missing:
        raise ValueError(f"Kolom provinsi_jatim.csv tidak lengkap: {missing}")

    province = province[required].copy()
    province["indikator"] = province["indikator"].astype(str).str.strip()

    unknown = sorted(set(province["indikator"]) - set(PROVINCE_INDICATOR_TO_INTERNAL))
    if unknown:
        raise ValueError(f"Nama indikator provinsi belum dipetakan: {unknown}")

    duplicates = province["indikator"][province["indikator"].duplicated()].tolist()
    if duplicates:
        raise ValueError(f"Indikator provinsi terduplikasi: {duplicates}")

    province["internal"] = province["indikator"].map(PROVINCE_INDICATOR_TO_INTERNAL)

    rows = []
    for year in (2022, 2023, 2024, 2025):
        row = {
            "Tahun": year,
            "Wilayah": "Provinsi Jawa Timur",
            "key": "JAWA TIMUR",
            "Kelompok": "Provinsi",
        }
        values = province.set_index("internal")[str(year)]
        for col in CORE + PURPOSES:
            value = values.get(col, np.nan)
            row[col] = pd.to_numeric(pd.Series([value]), errors="coerce").iloc[0]
        rows.append(row)

    result = pd.DataFrame(rows)
    if len(result) != 4 or result["Tahun"].tolist() != [2022, 2023, 2024, 2025]:
        raise ValueError("Data provinsi harus memiliki satu baris untuk setiap tahun 2022–2025.")

    # Dua indikator ini memang belum tersedia pada data provinsi 2022.
    if not pd.isna(result.loc[result["Tahun"] == 2022, "Pembuatan konten digital"].iloc[0]):
        raise ValueError("Pembuatan konten digital 2022 seharusnya kosong.")
    if not pd.isna(result.loc[result["Tahun"] == 2022, "Lainnya"].iloc[0]):
        raise ValueError("Indikator Lainnya 2022 seharusnya kosong.")

    return result[["Tahun", "Wilayah", "key", "Kelompok", *CORE, *PURPOSES]]

def correlations(data):
    results = {}
    for a in CORE:
        results[a] = {}
        for b in CORE:
            pair = data[[a, b]].dropna()
            if len(pair) < 3 or pair.nunique().min() < 2:
                results[a][b] = [None, None, len(pair)]
            else:
                rho, p_value = spearmanr(pair.iloc[:, 0], pair.iloc[:, 1])
                results[a][b] = [float(rho), float(p_value), len(pair)]
    return results

def main():
    historical = [read_historical_csv(year) for year in (2022, 2023, 2024)]
    current = read_2025()
    province_data = read_province_csv()

    # Urutan wilayah mengikuti urutan pada CSV 2022 (Pacitan sampai Kota Batu).
    region_order = historical[0]["key"].tolist()
    if len(region_order) != 38 or len(set(region_order)) != 38:
        raise ValueError("CSV 2022 harus berisi tepat 38 wilayah unik.")

    for year_df in historical[1:] + [current]:
        if set(year_df["key"]) != set(region_order) or len(year_df) != 38:
            raise ValueError(
                f"Daftar wilayah tahun {int(year_df['Tahun'].iloc[0])} "
                "tidak sama dengan daftar wilayah tahun 2022."
            )

    data = pd.concat([*historical, current], ignore_index=True)
    data["_region_order"] = pd.Categorical(data["key"], categories=region_order, ordered=True)
    data = data.sort_values(["Tahun", "_region_order"]).drop(columns="_region_order").reset_index(drop=True)

    # Pastikan nilai indikator numerik dan pertahankan NA untuk variabel yang
    # memang tidak tersedia pada tahun tertentu.
    for col in CORE + PURPOSES:
        data[col] = pd.to_numeric(data[col], errors="coerce")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    data.to_csv(DATA_DIR / "wilayah.csv", index=False, encoding="utf-8-sig")

    years = sorted(data["Tahun"].dropna().astype(int).unique().tolist())
    correlations_by_year = {}
    for year in years:
        subset = data[data["Tahun"] == year]
        correlations_by_year[str(year)] = {
            group: correlations(group_df)
            for group, group_df in [("Semua", subset), *subset.groupby("Kelompok")]
        }

    # Pertahankan bentuk properti correlations lama agar app.js lama tetap
    # dapat membaca hasil korelasi default (tahun 2025).
    legacy_correlations = correlations_by_year.get("2025", {})

    payload = {
        "rows": json.loads(data.to_json(orient="records", double_precision=12)),
        "province_rows": json.loads(province_data.to_json(orient="records", double_precision=12)),
        "core": CORE,
        "purposes": PURPOSES,
        "years": years,
        "correlations": legacy_correlations,
        "correlations_by_year": correlations_by_year,
    }
    (DIST_DIR / "data.json").write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    boundaries = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "assets" / "jatim.geojson"
    geo = json.loads(boundaries.read_text(encoding="utf-8"))
    keyset = set(region_order)
    features = []
    for feature in geo["features"]:
        key = str(feature["properties"]["shapeName"]).upper()
        key = region_key(key)
        if key in keyset:
            feature["id"] = key
            features.append(feature)

    if {f["id"] for f in features} != keyset or len(features) != 38:
        raise ValueError("GeoJSON tidak cocok dengan 38 kabupaten/kota pada data.")

    geometry = json.dumps(
        {"type": "FeatureCollection", "features": features},
        separators=(",", ":"),
    )
    for folder in ("assets", "dist"):
        (ROOT / folder / "jatim.geojson").write_text(geometry, encoding="utf-8")

    print("Integrasi data selesai.")
    print("Jumlah observasi kabupaten/kota:", len(data))
    print("Jumlah baris data provinsi:", len(province_data))
    print("Data provinsi berhasil dimasukkan:", province_data["Tahun"].tolist())
    print("Tahun:", years)
    print("Jumlah wilayah per tahun:")
    print(data.groupby("Tahun")["key"].nunique().to_string())
    print("Kolom yang kosong per tahun (NA):")
    print(data.groupby("Tahun")[PURPOSES].apply(lambda x: x.isna().sum()).to_string())

if __name__ == "__main__":
    main()
