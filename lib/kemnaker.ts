// Fetch + filter lowongan Sistem Informasi dari API Kemnaker.
// Tiap fetch pakai revalidate 900s (15 menit) -- Next.js cache otomatis,
// gak perlu cron/DB terpisah. Simple dulu, optimize nanti kalo scale gede.

import { unstable_cache } from "next/cache";

const BASE_URL =
  "https://api.kemnaker.go.id/maganghub/vacancy/v2/vacancies/published";
const PER_PAGE = 100;
const REVALIDATE_SECONDS = 900; // 15 menit

const TARGET_NORM = "sistem informasi";

type StudyProgram = { id: string; name: string };
type City = { id: string; name: string; province_id: string };
type Organizer = { id: string; name: string; address?: string };

export type Vacancy = {
  id: string;
  position_name: string;
  quantity_needed: number;
  total_applications: number;
  study_program: StudyProgram;
  study_programs: StudyProgram[];
  organizer: Organizer;
  city: City;
  address: string;
  published_at: string;
};

type ApiResponse = {
  data: Vacancy[];
  meta: { current_page: number; last_page: number; total: number };
};

function normalize(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchSistemInformasi(v: Vacancy): boolean {
  const programs = [v.study_program, ...(v.study_programs || [])];
  return programs.some((p) => p && normalize(p.name) === TARGET_NORM);
}

async function fetchPage(page: number): Promise<ApiResponse> {
  const url = `${BASE_URL}?page=${page}&limit=${PER_PAGE}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: REVALIDATE_SECONDS },
  });
  if (!res.ok) throw new Error(`Halaman ${page} gagal: ${res.status}`);
  return res.json();
}

async function fetchPageWithRetry(
  page: number,
  retries = 3
): Promise<ApiResponse | null> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fetchPage(page);
    } catch (e) {
      lastError = e;
      if (attempt < retries)
        await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
  // Kemnaker API kadang timeout (504) di satu halaman acak. Daripada
  // gagalkan seluruh fetch (ratusan lowongan lain jadi ikut hilang),
  // skip halaman ini saja dan lanjut. Data jadi sedikit tidak lengkap,
  // tapi lebih baik daripada halaman putih total.
  console.warn(
    `Halaman ${page} dilewati setelah ${retries}x gagal:`,
    lastError
  );
  return null;
}

const CONCURRENCY = 3; // jaga server, jangan naikin sembarangan

async function fetchAllPages(
  lastPage: number,
  firstPageData: Vacancy[]
): Promise<Vacancy[]> {
  const pages = Array.from({ length: lastPage - 1 }, (_, i) => i + 2);
  const results: Vacancy[][] = [];

  for (let i = 0; i < pages.length; i += CONCURRENCY) {
    const batch = pages.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map((page) => fetchPageWithRetry(page))
    );
    for (const r of batchResults) {
      if (r) results.push(r.data);
    }
  }

  return [firstPageData, ...results].flat();
}

export async function getSistemInformasiVacancies(): Promise<Vacancy[]> {
  return unstable_cache(
    async () => {
      const first = await fetchPage(1);
      const lastPage = first.meta.last_page;

      const allVacancies = await fetchAllPages(lastPage, first.data);

      const seen = new Set<string>();
      const filtered: Vacancy[] = [];
      for (const v of allVacancies) {
        if (matchSistemInformasi(v) && !seen.has(v.id)) {
          seen.add(v.id);
          filtered.push(v);
        }
      }
      return filtered;
    },
    ["sistem-informasi-vacancies"], // cache key
    { revalidate: REVALIDATE_SECONDS, tags: ["vacancies"] }
  )();
}
