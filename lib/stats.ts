import type { Vacancy } from "@/lib/kemnaker";

export type NamedCount = { name: string; count: number; pct: number };

export type VacancyStats = {
  total: number;
  totalKuota: number;
  totalPelamar: number;
  avgKuotaPerLowongan: number;
  avgPelamarPerLowongan: number;
  rasioPelamarPerKuota: number;
  kompetitif: { count: number; pct: number };
  nolPelamar: { count: number; pct: number };
  baru7Hari: { count: number; pct: number };
  kotaUnik: number;
  perusahaanUnik: number;
  jurusanUnik: number;
  topKota: NamedCount[];
  topPerusahaan: NamedCount[];
  topJurusan: NamedCount[];
  topPosisi: NamedCount[];
  rentangTanggal: { tertua: string; terbaru: string } | null;
};

function topN(
  counter: Map<string, number>,
  total: number,
  n = 8
): NamedCount[] {
  return Array.from(counter.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => ({
      name,
      count,
      pct: total ? Math.round((count / total) * 1000) / 10 : 0,
    }));
}

export function computeStats(
  vacancies: Vacancy[],
  now: number = Date.now()
): VacancyStats {
  const total = vacancies.length;
  const byKota = new Map<string, number>();
  const byPerusahaan = new Map<string, number>();
  const byJurusan = new Map<string, number>();
  const byPosisi = new Map<string, number>();

  let totalKuota = 0;
  let totalPelamar = 0;
  let kompetitif = 0;
  let nolPelamar = 0;
  let baru7Hari = 0;
  const dates: string[] = [];

  for (const v of vacancies) {
    const kota = v.city?.name || "Tidak diketahui";
    byKota.set(kota, (byKota.get(kota) || 0) + 1);

    const perusahaan = v.organizer?.name || "Tidak diketahui";
    byPerusahaan.set(perusahaan, (byPerusahaan.get(perusahaan) || 0) + 1);

    const posisi = v.position_name || "Tidak diketahui";
    byPosisi.set(posisi, (byPosisi.get(posisi) || 0) + 1);

    const programs = [v.study_program, ...(v.study_programs || [])].filter(
      Boolean
    );
    const seen = new Set<string>();
    for (const p of programs) {
      if (p?.name && !seen.has(p.name)) {
        seen.add(p.name);
        byJurusan.set(p.name, (byJurusan.get(p.name) || 0) + 1);
      }
    }

    const kuota = Number(v.quantity_needed) || 0;
    const pelamar = Number(v.total_applications) || 0;
    totalKuota += kuota;
    totalPelamar += pelamar;

    if (kuota > 0 && pelamar >= kuota) kompetitif++;
    if (pelamar === 0) nolPelamar++;

    if (v.published_at) {
      dates.push(v.published_at);
      const diffDays =
        (now - new Date(v.published_at).getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays >= 0 && diffDays <= 7) baru7Hari++;
    }
  }

  dates.sort();
  const pct = (n: number) => (total ? Math.round((n / total) * 1000) / 10 : 0);

  return {
    total,
    totalKuota,
    totalPelamar,
    avgKuotaPerLowongan: total ? Math.round((totalKuota / total) * 10) / 10 : 0,
    avgPelamarPerLowongan: total
      ? Math.round((totalPelamar / total) * 10) / 10
      : 0,
    rasioPelamarPerKuota: totalKuota
      ? Math.round((totalPelamar / totalKuota) * 100) / 100
      : 0,
    kompetitif: { count: kompetitif, pct: pct(kompetitif) },
    nolPelamar: { count: nolPelamar, pct: pct(nolPelamar) },
    baru7Hari: { count: baru7Hari, pct: pct(baru7Hari) },
    kotaUnik: byKota.size,
    perusahaanUnik: byPerusahaan.size,
    jurusanUnik: byJurusan.size,
    topKota: topN(byKota, total),
    topPerusahaan: topN(byPerusahaan, total),
    topJurusan: topN(byJurusan, total),
    topPosisi: topN(byPosisi, total),
    rentangTanggal: dates.length
      ? { tertua: dates[0], terbaru: dates[dates.length - 1] }
      : null,
  };
}
