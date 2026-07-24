import {
  getAllVacancies,
  getSistemInformasiVacancies,
  getFetchMeta,
} from "@/lib/kemnaker";
import { computeStats } from "@/lib/stats";
import VacancyExplorer from "@/components/VacancyExplorer";
import StatsPanel from "@/components/StatsPanel";

function formatWaktuFetch(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
    timeZoneName: "short",
  });
}

export default async function Home() {
  const [allVacancies, siVacancies, meta] = await Promise.all([
    getAllVacancies(),
    getSistemInformasiVacancies(),
    getFetchMeta(),
  ]);

  const allStats = computeStats(allVacancies);
  const siStats = computeStats(siVacancies);

  return (
    <main className="mx-auto w-full max-w-[1600px] px-6 pt-14 pb-20 lg:px-10">
      <header className="mb-10">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-[13px] font-medium text-primary">
          <span
            className="live-dot size-1.5 rounded-full bg-primary"
            aria-hidden="true"
          />
          {meta
            ? `Data diambil terakhir: ${formatWaktuFetch(meta.fetched_at)}`
            : "Data diperbarui otomatis tiap 15 menit"}
        </div>
        <h1 className="mb-3 text-[clamp(28px,4vw,38px)] font-bold">
          MHub Tracker
        </h1>
        <p className="mb-8 max-w-[56ch] text-muted-foreground">
          Ditarik langsung dari MagangHub Kemnaker RI, digabung dari semua
          variasi penulisan nama program studi.
        </p>
      </header>

      <StatsPanel
        allStats={allStats}
        siStats={siStats}
      />

      <VacancyExplorer vacancies={siVacancies} />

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
