import { getSistemInformasiVacancies } from "@/lib/kemnaker";
import VacancyExplorer from "@/components/VacancyExplorer";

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

        <div className="stat-row">
          <div className="stat-block">
            <span className="stat-value mono">{vacancies.length}</span>
            <span className="stat-caption">lowongan aktif</span>
          </div>
          <div className="stat-block">
            <span className="stat-value mono">{totalKuota}</span>
            <span className="stat-caption">total kuota peserta</span>
          </div>
          <div className="stat-block">
            <span className="stat-value mono">{kotaCount}</span>
            <span className="stat-caption">kota/kabupaten</span>
          </div>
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
