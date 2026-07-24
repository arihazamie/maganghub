import { getSistemInformasiVacancies } from "@/lib/kemnaker";
import VacancyExplorer from "@/components/VacancyExplorer";
import { Card } from "@/components/ui/card";

export default async function Home() {
  const vacancies = await getSistemInformasiVacancies();
  const totalKuota = vacancies.reduce(
    (sum, v) => sum + (v.quantity_needed || 0),
    0
  );
  const totalPelamar = vacancies.reduce(
    (sum, v) => sum + (v.total_applications || 0),
    0
  );
  const kotaCount = new Set(vacancies.map((v) => v.city?.id)).size;

  return (
    <main className="mx-auto w-full max-w-[1600px] px-6 pt-14 pb-20 lg:px-10">
      <header className="mb-10">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-[13px] font-medium text-primary">
          <span
            className="live-dot size-1.5 rounded-full bg-primary"
            aria-hidden="true"
          />
          Data diperbarui otomatis tiap 15 menit
        </div>
        <h1 className="mb-3 text-[clamp(28px,4vw,38px)] font-bold">
          Lowongan Magang Sistem Informasi
        </h1>
        <p className="mb-8 max-w-[56ch] text-muted-foreground">
          Ditarik langsung dari MagangHub Kemnaker RI, digabung dari semua
          variasi penulisan nama program studi.
        </p>

        <div className="grid grid-cols-2 gap-3 mt-4 sm:grid-cols-4">
          <Card className="p-4 text-center">
            <div className="text-2xl font-semibold font-mono">
              {vacancies.length}
            </div>
            <div className="text-xs text-muted-foreground">lowongan aktif</div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-2xl font-semibold font-mono">{totalKuota}</div>
            <div className="text-xs text-muted-foreground">
              total kuota peserta
            </div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-2xl font-semibold font-mono">
              {totalPelamar}
            </div>
            <div className="text-xs text-muted-foreground">total pelamar</div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-2xl font-semibold font-mono">{kotaCount}</div>
            <div className="text-xs text-muted-foreground">kota/kabupaten</div>
          </Card>
        </div>
      </header>

      <VacancyExplorer vacancies={vacancies} />

      <footer className="mt-12 border-t border-border pt-5 text-[13px] text-muted-foreground">
        Sumber data:{" "}
        <a
          href="https://maganghub.kemnaker.go.id"
          target="_blank"
          rel="noreferrer"
          className="text-primary underline underline-offset-4">
          maganghub.kemnaker.go.id
        </a>
      </footer>
    </main>
  );
}
