"use client";

import { useState } from "react";
import type { VacancyStats } from "@/lib/stats";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ViewKey = "all" | "si";

function StatCard({
  label,
  value,
  desc,
}: {
  label: string;
  value: string | number;
  desc: string;
}) {
  return (
    <Card className="p-4">
      <div className="text-2xl font-semibold font-mono">{value}</div>
      <div className="text-xs font-medium text-foreground/80 mt-0.5">
        {label}
      </div>
      <div className="text-xs text-muted-foreground mt-1 leading-snug">
        {desc}
      </div>
    </Card>
  );
}

export default function StatsPanel({
  allStats,
  siStats,
}: {
  allStats: VacancyStats;
  siStats: VacancyStats;
}) {
  const [view, setView] = useState<ViewKey>("si");
  const stats = view === "all" ? allStats : siStats;
  const label = view === "all" ? "semua jurusan" : "Sistem Informasi";

  return (
    <section className="mb-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Statistik lowongan</h2>
        <div
          className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5"
          role="tablist"
          aria-label="Pilih cakupan statistik">
          {(
            [
              ["si", "Sistem Informasi"],
              ["all", "Semua jurusan"],
            ] as [ViewKey, string][]
          ).map(([key, text]) => (
            <button
              key={key}
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={cn(
                "rounded-[7px] px-3 py-1.5 text-sm font-medium transition-colors",
                view === key
                  ? "bg-card text-foreground shadow-sm ring-1 ring-foreground/10"
                  : "text-muted-foreground hover:text-foreground"
              )}>
              {text}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        Menampilkan statistik untuk lowongan {label}.
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total lowongan"
          value={stats.total}
          desc="Jumlah lowongan yang sedang dibuka."
        />
        <StatCard
          label="Total kuota"
          value={stats.totalKuota}
          desc="Jumlah peserta yang dicari di semua lowongan."
        />
        <StatCard
          label="Total pelamar"
          value={stats.totalPelamar}
          desc="Jumlah lamaran yang sudah masuk."
        />
        <StatCard
          label="Estimasi pelamar unik"
          value={Math.round(stats.totalPelamar / 2)}
          desc="Perkiraan jumlah orang, dari total lamaran dibagi 2 (maksimal 2 lamaran per orang)."
        />
      </div>
    </section>
  );
}
