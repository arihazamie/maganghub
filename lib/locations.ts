import type { Vacancy } from "@/lib/kemnaker";

// Data tidak menyertakan nama provinsi langsung (province_name selalu null),
// tapi alamat lengkap yang di-geocode punya format konsisten:
// "..., <Kota/Kab>, <Provinsi> <kode pos>, Indonesia" -- jadi provinsi
// diambil dari situ.
export function extractProvince(address?: string): string {
  if (!address) return "Tidak diketahui";
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return "Tidak diketahui";
  let idx = parts.length - 1;
  if (parts[idx].toLowerCase() === "indonesia") idx -= 1;
  const seg = parts[idx];
  if (!seg) return "Tidak diketahui";
  return seg.replace(/\s*\d{4,6}$/, "").trim() || "Tidak diketahui";
}

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

// Kota administratif DKI Jakarta + kota tambahan di luar DKI. Semua
// dicocokkan lewat nama kota (city.name), bukan provinsi.
// Contoh nyata dari API: "Kota Adm. Jakarta Pusat".
const TARGET_CITY_NAMES = new Set(
  [
    "Kota Adm. Jakarta Pusat",
    "Kota Adm. Jakarta Utara",
    "Kota Adm. Jakarta Barat",
    "Kota Adm. Jakarta Selatan",
    "Kota Adm. Jakarta Timur",
    "Kabupaten Adm. Kepulauan Seribu",
    "Kota Tangerang",
    "Kota Tangerang Selatan",
    "Kota Bekasi",
  ].map(normalize)
);

// Cek apakah sebuah lowongan berlokasi di salah satu kota target di atas.
export function isTargetLocation(v: Vacancy): boolean {
  const city = normalize(v.city?.name ?? "");
  return TARGET_CITY_NAMES.has(city);
}

export function filterByTargetLocations(vacancies: Vacancy[]): Vacancy[] {
  return vacancies.filter(isTargetLocation);
}
