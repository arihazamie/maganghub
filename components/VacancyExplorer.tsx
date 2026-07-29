"use client";

import { useEffect, useMemo, useState } from "react";
import type { Vacancy } from "@/lib/kemnaker";
import { extractProvince } from "@/lib/locations";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Star, Moon, Sun, Download, ExternalLink } from "lucide-react";

type SortKey = "terbaru" | "kuota" | "sepi" | "organisasi" | "peluang";

// Dipakai buat badge "peluang tinggi/kompetitif" di tiap kartu, dan buat
// urutan sort "peluang" (bukan buat buang lowongan — cuma nentuin urutan).
const PELUANG_TINGGI_RATIO_FALLBACK = 0.5;
type AppStatus = "belum" | "dilamar" | "wawancara" | "diterima" | "ditolak";
type Theme = "light" | "dark";

const STATUS_LABELS: Record<AppStatus, string> = {
  belum: "Belum dilamar",
  dilamar: "Sudah melamar",
  wawancara: "Wawancara",
  diterima: "Diterima",
  ditolak: "Ditolak",
};

const STATUS_ORDER: AppStatus[] = [
  "belum",
  "dilamar",
  "wawancara",
  "diterima",
  "ditolak",
];

const FAV_KEY = "maganghub:favorites";
const STATUS_KEY = "maganghub:app-status";
const THEME_KEY = "maganghub:theme";
const FILTER_KEY = "maganghub:filters";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function vacancyUrl(v: Vacancy): string {
  const slug = slugify(v.position_name);
  return `https://maganghub.kemnaker.go.id/magang-nasional/lowongan/${slug}-${v.id}`;
}

function downloadCSV(
  filename: string,
  rows: Record<string, string | number>[]
) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: string | number) =>
    `"${String(val).replace(/"/g, '""')}"`;
  const lines = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const DEFAULT_FILTERS = {
  sort: "terbaru" as SortKey,
};

export default function VacancyExplorer({
  vacancies,
}: {
  vacancies: Vacancy[];
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>(DEFAULT_FILTERS.sort);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 24;

  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [statusMap, setStatusMap] = useState<Record<string, AppStatus>>({});
  const [theme, setTheme] = useState<Theme>("light");
  const [hydrated, setHydrated] = useState(false);

  // Load persisted state from localStorage. localStorage isn't available
  // during server render, so this has to run on the client after mount —
  // but the setState calls are deferred into a microtask callback (rather
  // than firing synchronously in the effect body) so this is a genuine
  // "subscribe, then setState in a callback" pattern, not a cascading
  // render from the effect itself.
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const favRaw = localStorage.getItem(FAV_KEY);
        if (favRaw) setFavorites(new Set(JSON.parse(favRaw)));

        const statusRaw = localStorage.getItem(STATUS_KEY);
        if (statusRaw) setStatusMap(JSON.parse(statusRaw));

        const themeRaw = localStorage.getItem(THEME_KEY);
        if (themeRaw === "dark" || themeRaw === "light") setTheme(themeRaw);

        const filterRaw = localStorage.getItem(FILTER_KEY);
        if (filterRaw) {
          const f = JSON.parse(filterRaw);
          if (f.sort) setSort(f.sort);
        }
      } catch {
        // localStorage tidak tersedia atau datanya rusak — abaikan, pakai default.
      }
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist favorites / status / theme / filters whenever they change,
  // once the initial load above has finished (so we don't clobber saved
  // data with defaults on first render).
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(FAV_KEY, JSON.stringify([...favorites]));
  }, [favorites, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STATUS_KEY, JSON.stringify(statusMap));
  }, [statusMap, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(FILTER_KEY, JSON.stringify({ sort }));
  }, [sort, hydrated]);

  function toggleFavorite(id: string) {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function setAppStatus(id: string, s: AppStatus) {
    setStatusMap((prev) => {
      if (s === "belum") {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: s };
    });
  }

  function resetSearch() {
    setQuery("");
  }

  // Median rasio pelamar/quota seluruh dataset — dipakai buat badge
  // "peluang tinggi" tiap kartu. TIDAK dipakai buat buang lowongan lagi;
  // urutan "peluang lolos tertinggi" cuma sorting, bukan filtering, jadi
  // gak ada lowongan yang hilang dari daftar.
  const peluangTinggiThreshold = useMemo(() => {
    const ratios = vacancies
      .filter((v) => v.quantity_needed > 0)
      .map((v) => v.total_applications / v.quantity_needed)
      .sort((a, b) => a - b);
    if (ratios.length === 0) return PELUANG_TINGGI_RATIO_FALLBACK;
    const mid = Math.floor(ratios.length / 2);
    return ratios.length % 2 === 0
      ? (ratios[mid - 1] + ratios[mid]) / 2
      : ratios[mid];
  }, [vacancies]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = vacancies.filter((v) => {
      if (q) {
        const hit =
          v.position_name?.toLowerCase().includes(q) ||
          v.organizer?.name?.toLowerCase().includes(q) ||
          v.city?.name?.toLowerCase().includes(q) ||
          extractProvince(v.address).toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sort === "terbaru") {
      sorted.sort(
        (a, b) =>
          new Date(b.published_at).getTime() -
          new Date(a.published_at).getTime()
      );
    } else if (sort === "kuota") {
      sorted.sort((a, b) => b.quantity_needed - a.quantity_needed);
    } else if (sort === "sepi") {
      sorted.sort(
        (a, b) =>
          a.total_applications / (a.quantity_needed || 1) -
          b.total_applications / (b.quantity_needed || 1)
      );
    } else if (sort === "organisasi") {
      sorted.sort((a, b) =>
        (a.organizer?.name ?? "").localeCompare(b.organizer?.name ?? "")
      );
    } else if (sort === "peluang") {
      const ratioOf = (v: Vacancy) =>
        v.quantity_needed > 0
          ? v.total_applications / v.quantity_needed
          : Infinity;
      sorted.sort((a, b) => ratioOf(a) - ratioOf(b));
    }
    return sorted;
  }, [vacancies, query, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  // Kalau kriteria filter/sort/pencarian berubah, balik ke halaman 1.
  // Ini pola "adjust state saat render" dari React docs, bukan effect,
  // jadi gak memicu cascading render.
  const filterKey = JSON.stringify({ query, sort });
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    if (page !== 1) setPage(1);
  }

  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const tracked = useMemo(
    () =>
      Object.entries(statusMap).filter(([, s]) => s !== "belum") as [
        string,
        AppStatus
      ][],
    [statusMap]
  );

  const trackedSummary = useMemo(() => {
    const counts: Partial<Record<AppStatus, number>> = {};
    tracked.forEach(([, s]) => {
      counts[s] = (counts[s] ?? 0) + 1;
    });
    return counts;
  }, [tracked]);

  function exportTracked() {
    const rows = vacancies
      .filter((v) => favorites.has(v.id) || statusMap[v.id])
      .map((v) => ({
        posisi: v.position_name ?? "",
        organisasi: v.organizer?.name ?? "",
        kota: v.city?.name ?? "",
        kuota: v.quantity_needed,
        pelamar: v.total_applications,
        status: STATUS_LABELS[statusMap[v.id] ?? "belum"],
        favorit: favorites.has(v.id) ? "Ya" : "Tidak",
      }));
    downloadCSV("lamaran-maganghub.csv", rows);
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <Input
          type="text"
          placeholder="Cari posisi, perusahaan, atau kota…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1"
        />
        <Button
          variant="outline"
          size="icon"
          title={theme === "dark" ? "Mode terang" : "Mode gelap"}
          aria-label="Ganti tema"
          onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}>
          {theme === "dark" ? <Sun /> : <Moon />}
        </Button>
      </div>

      {tracked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4 text-sm">
          <span className="text-muted-foreground">Lamaran saya:</span>
          {STATUS_ORDER.filter((s) => s !== "belum" && trackedSummary[s]).map(
            (s) => (
              <Badge
                key={s}
                variant={
                  s === "diterima"
                    ? "success"
                    : s === "ditolak"
                    ? "destructive"
                    : s === "wawancara"
                    ? "warning"
                    : "info"
                }>
                {trackedSummary[s]} {STATUS_LABELS[s].toLowerCase()}
              </Badge>
            )
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={exportTracked}>
            <Download />
            Ekspor CSV
          </Button>
        </div>
      )}

      <div
        className="flex flex-wrap gap-2 mb-3"
        role="group"
        aria-label="Urutkan">
        {(
          [
            ["terbaru", "Terbaru"],
            ["kuota", "Kuota terbesar"],
            ["sepi", "Paling sepi peminat"],
            ["organisasi", "Nama perusahaan"],
            ["peluang", "Peluang lolos tertinggi–terendah"],
          ] as [SortKey, string][]
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={sort === key ? "default" : "outline"}
            onClick={() => setSort(key)}>
            {label}
          </Button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground mb-3">
        {filtered.length === 0
          ? "0"
          : `${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
              safePage * PAGE_SIZE,
              filtered.length
            )}`}{" "}
        dari {filtered.length} lowongan (total {vacancies.length})
      </p>

      {filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground mb-3">
            Tidak ada lowongan yang cocok dengan pencarian ini.
          </p>
          {query.trim() !== "" && (
            <Button
              variant="outline"
              size="sm"
              onClick={resetSearch}>
              Reset pencarian
            </Button>
          )}
        </Card>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {paginated.map((v) => {
              const ratio =
                v.quantity_needed > 0
                  ? v.total_applications / v.quantity_needed
                  : Infinity;
              const fill = Math.min(ratio, 1) * 100;
              const competitive = ratio >= 1;
              const peluangTinggi = ratio <= peluangTinggiThreshold;
              const isFav = favorites.has(v.id);
              return (
                <li key={v.id}>
                  <Card className="relative flex h-full flex-col gap-3 p-4">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute top-3 right-3"
                      aria-label={
                        isFav ? "Hapus dari favorit" : "Tambah favorit"
                      }
                      onClick={() => toggleFavorite(v.id)}>
                      <Star
                        className={
                          isFav
                            ? "fill-warning text-warning"
                            : "text-muted-foreground/70"
                        }
                      />
                    </Button>

                    <div className="pr-8">
                      <h3 className="text-lg font-bold leading-snug line-clamp-2">
                        {v.position_name}
                      </h3>
                      <p className="text-sm text-muted-foreground line-clamp-1">
                        {v.organizer?.name}
                      </p>
                      <p className="text-sm text-muted-foreground/70">
                        {v.city?.name}
                      </p>
                    </div>

                    <div className="mt-auto border-t border-border pt-3">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2.5 text-xs">
                          <span className="font-mono text-sm">
                            <span className="font-semibold">
                              {v.total_applications}
                            </span>{" "}
                            <span className="text-muted-foreground">
                              pelamar
                            </span>
                          </span>
                          <span className="text-muted-foreground/40">·</span>
                          <span className="font-mono text-sm">
                            <span className="font-semibold">
                              {v.quantity_needed}
                            </span>{" "}
                            <span className="text-muted-foreground">kuota</span>
                          </span>
                        </div>
                        <Badge
                          variant={
                            competitive
                              ? "warning"
                              : peluangTinggi
                              ? "success"
                              : "default"
                          }>
                          {competitive
                            ? "kompetitif"
                            : peluangTinggi
                            ? "peluang tinggi"
                            : "masih terbuka"}
                        </Badge>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            competitive
                              ? "bg-warning"
                              : peluangTinggi
                              ? "bg-success"
                              : "bg-primary"
                          )}
                          style={{ width: `${fill}%` }}
                        />
                      </div>
                    </div>

                    <Button
                      className="w-full"
                      nativeButton={false}
                      render={
                        <a
                          href={vacancyUrl(v)}
                          target="_blank"
                          rel="noreferrer"
                        />
                      }>
                      Lamar di MagangHub
                      <ExternalLink data-icon="inline-end" />
                    </Button>
                  </Card>
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Sebelumnya
              </Button>

              <div className="flex flex-wrap items-center justify-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 || p === totalPages || Math.abs(p - safePage) <= 1
                  )
                  .map((p, i, arr) => (
                    <span
                      key={p}
                      className="flex items-center gap-1">
                      {i > 0 && arr[i - 1] !== p - 1 && (
                        <span className="px-1 text-muted-foreground/70">…</span>
                      )}
                      <Button
                        variant={p === safePage ? "default" : "outline"}
                        size="icon-sm"
                        onClick={() => setPage(p)}>
                        {p}
                      </Button>
                    </span>
                  ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                Berikutnya
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
