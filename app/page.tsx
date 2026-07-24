import { getSistemInformasiVacancies } from "@/lib/kemnaker";
import VacancyExplorer from "@/components/VacancyExplorer";
import { Card } from "@/components/ui/card";

export const revalidate = 900;

export default async function Home() {
  const vacancies = await getSistemInformasiVacancies();
  const totalKuota = vacancies.reduce(
    (sum, v) => sum + (v.quantity_needed || 0),
    0
  );
  const kotaCount = new Set(vacancies.map((v) => v.city?.id)).size;

  return (
    <main className="page">
      <header className="header">
        <div className="eyebrow">
          <span
            className="live-dot"
            aria-hidden="true"
          />
          Data diperbarui otomatis tiap 15 menit
        </div>
        <h1 className="title">Lowongan Magang Sistem Informasi</h1>
        <p className="subtitle">
          Ditarik langsung dari MagangHub Kemnaker RI, digabung dari semua
          variasi penulisan nama program studi.
        </p>

        <div className="grid grid-cols-3 gap-3 mt-4">
          <Card className="p-4 text-center">
            <div className="text-2xl font-semibold font-mono">
              {vacancies.length}
            </div>
            <div className="text-xs text-[var(--ink-muted)]">
              lowongan aktif
            </div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-2xl font-semibold font-mono">{totalKuota}</div>
            <div className="text-xs text-[var(--ink-muted)]">
              total kuota peserta
            </div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-2xl font-semibold font-mono">{kotaCount}</div>
            <div className="text-xs text-[var(--ink-muted)]">
              kota/kabupaten
            </div>
          </Card>
        </div>
      </header>

      <VacancyExplorer vacancies={vacancies} />

      <footer className="footer">
        Sumber data:{" "}
        <a
          href="https://maganghub.kemnaker.go.id"
          target="_blank"
          rel="noreferrer">
          maganghub.kemnaker.go.id
        </a>
      </footer>
    </main>
  );
}
