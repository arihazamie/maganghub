// Ambil semua lowongan dari API Kemnaker, simpan ke dua file JSON:
// - data/all-vacancies.json  -> semua lowongan
// - data/si-vacancies.json   -> filter jurusan Sistem Informasi
//                                + lokasi (DKI Jakarta, Kota Tangerang,
//                                Kota Tangerang Selatan, Kota Bekasi)
//
// Jalankan manual: node scripts/fetch-vacancies.mjs
// Jalankan berkala: cron / GitHub Action tiap 15 menit.

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const BASE_URL =
  "https://api.kemnaker.go.id/maganghub/vacancy/v2/vacancies/published";
const PER_PAGE = 100;
const CONCURRENCY = 8;
const TARGET_NORM = "sistem informasi";
const DATA_DIR = path.join(process.cwd(), "data");

// Kota administratif DKI Jakarta + kota tambahan di luar DKI. Harus tetap
// sinkron dengan TARGET_CITY_NAMES di lib/locations.ts (dipakai kalau ada
// script/tempat lain yang perlu filter sama).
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
  ].map((n) => n.trim().toLowerCase().replace(/\s+/g, " "))
);

function normalize(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchSistemInformasi(v) {
  const programs = [v.study_program, ...(v.study_programs || [])];
  return programs.some((p) => p && normalize(p.name) === TARGET_NORM);
}

function matchTargetLocation(v) {
  const city = v.city?.name;
  return !!city && TARGET_CITY_NAMES.has(normalize(city));
}

async function fetchPage(page) {
  const url = `${BASE_URL}?page=${page}&limit=${PER_PAGE}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Halaman ${page} gagal: ${res.status}`);
  return res.json();
}

async function fetchPageWithRetry(page, retries = 3) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetchPage(page);
    } catch (e) {
      lastError = e;
      if (attempt < retries)
        await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
  console.warn(`Halaman ${page} dilewati setelah ${retries}x gagal:`, lastError);
  return null;
}

async function fetchAllVacancies() {
  const first = await fetchPage(1);
  const lastPage = first.meta.last_page;
  const pages = Array.from({ length: lastPage - 1 }, (_, i) => i + 2);
  const results = [first.data];

  for (let i = 0; i < pages.length; i += CONCURRENCY) {
    const batch = pages.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map((page) => fetchPageWithRetry(page))
    );
    for (const r of batchResults) if (r) results.push(r.data);
  }

  return results.flat();
}

async function main() {
  console.log("Fetch lowongan dari Kemnaker...");
  const all = await fetchAllVacancies();

  const seen = new Set();
  const si = [];
  for (const v of all) {
    if (
      matchSistemInformasi(v) &&
      matchTargetLocation(v) &&
      !seen.has(v.id)
    ) {
      seen.add(v.id);
      si.push(v);
    }
  }

  const fetchedAt = new Date().toISOString();

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(
    path.join(DATA_DIR, "all-vacancies.json"),
    JSON.stringify(all, null, 2)
  );
  await writeFile(
    path.join(DATA_DIR, "si-vacancies.json"),
    JSON.stringify(si, null, 2)
  );
  await writeFile(
    path.join(DATA_DIR, "meta.json"),
    JSON.stringify(
      { fetched_at: fetchedAt, total_all: all.length, total_si: si.length },
      null,
      2
    )
  );

  console.log(`Selesai. Total: ${all.length}, Sistem Informasi: ${si.length}, fetched_at: ${fetchedAt}`);
}

main().catch((err) => {
  console.error("Fetch gagal:", err);
  process.exit(1);
});
