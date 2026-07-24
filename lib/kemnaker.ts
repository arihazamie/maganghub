// Baca lowongan dari file JSON hasil scripts/fetch-vacancies.mjs.
// Data tidak lagi di-fetch live + cache Next.js -- refresh data pakai
// script itu (cron/GitHub Action), bukan revalidate.

import { readFile } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");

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

async function readJson(filename: string): Promise<Vacancy[]> {
  const raw = await readFile(path.join(DATA_DIR, filename), "utf-8");
  return JSON.parse(raw);
}

export async function getAllVacancies(): Promise<Vacancy[]> {
  return readJson("all-vacancies.json");
}

export async function getSistemInformasiVacancies(): Promise<Vacancy[]> {
  return readJson("si-vacancies.json");
}

export type FetchMeta = {
  fetched_at: string;
  total_all: number;
  total_si: number;
};

export async function getFetchMeta(): Promise<FetchMeta | null> {
  try {
    const raw = await readFile(path.join(DATA_DIR, "meta.json"), "utf-8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
