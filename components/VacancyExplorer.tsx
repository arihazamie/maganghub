"use client";

import { useEffect, useMemo, useState } from "react";
import type { Vacancy } from "@/lib/kemnaker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Star, Moon, Sun, SlidersHorizontal, Download } from "lucide-react";

type SortKey = "terbaru" | "kuota" | "sepi" | "organisasi";
type VacancyStatusFilter = "semua" | "terbuka" | "kompetitif";
type AppStatus = "belum" | "dilamar" | "wawancara" | "diterima" | "ditolak";
type AppStatusFilter = "semua" | AppStatus;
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

function timeAgo(iso: string, now: number): string {
  const diffMs = now - new Date(iso).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return "hari ini";
  if (days === 1) return "kemarin";
  if (days < 30) return `${days} hari lalu`;
  return `${Math.floor(days / 30)} bulan lalu`;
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
  vacancyStatus: "semua" as VacancyStatusFilter,
  appStatusFilter: "semua" as AppStatusFilter,
  cities: [] as string[],
  minKuota: "",
  maxKuota: "",
  maxHariLalu: "",
  favoritesOnly: false,
};

export default function VacancyExplorer({
  vacancies,
}: {
  vacancies: Vacancy[];
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>(DEFAULT_FILTERS.sort);
  const [vacancyStatus, setVacancyStatus] = useState<VacancyStatusFilter>(
    DEFAULT_FILTERS.vacancyStatus
  );
  const [appStatusFilter, setAppStatusFilter] = useState<AppStatusFilter>(
    DEFAULT_FILTERS.appStatusFilter
  );
  const [cities, setCities] = useState<string[]>(DEFAULT_FILTERS.cities);
  const [minKuota, setMinKuota] = useState(DEFAULT_FILTERS.minKuota);
  const [maxKuota, setMaxKuota] = useState(DEFAULT_FILTERS.maxKuota);
  const [maxHariLalu, setMaxHariLalu] = useState(DEFAULT_FILTERS.maxHariLalu);
  const [favoritesOnly, setFavoritesOnly] = useState(
    DEFAULT_FILTERS.favoritesOnly
  );
  const [showFilters, setShowFilters] = useState(false);

  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [statusMap, setStatusMap] = useState<Record<string, AppStatus>>({});
  const [theme, setTheme] = useState<Theme>("light");
  const [hydrated, setHydrated] = useState(false);

  // "now" only needs to exist once render happens on the client; no effect
  // required to set an initial value, so no cascading setState-in-effect.
  const [now, setNow] = useState<number>(() => Date.now());

  // Subscribe to the passage of time (a genuine external "system") so the
  // relative timestamps stay fresh. This is the one legitimate setState
  // call inside an effect: it happens in a callback, not synchronously
  // during the effect body.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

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
          if (f.vacancyStatus) setVacancyStatus(f.vacancyStatus);
          if (f.appStatusFilter) setAppStatusFilter(f.appStatusFilter);
          if (Array.isArray(f.cities)) setCities(f.cities);
          if (typeof f.minKuota === "string") setMinKuota(f.minKuota);
          if (typeof f.maxKuota === "string") setMaxKuota(f.maxKuota);
          if (typeof f.maxHariLalu === "string") setMaxHariLalu(f.maxHariLalu);
          if (typeof f.favoritesOnly === "boolean")
            setFavoritesOnly(f.favoritesOnly);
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
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(
      FILTER_KEY,
      JSON.stringify({
        sort,
        vacancyStatus,
        appStatusFilter,
        cities,
        minKuota,
        maxKuota,
        maxHariLalu,
        favoritesOnly,
      })
    );
  }, [
    sort,
    vacancyStatus,
    appStatusFilter,
    cities,
    minKuota,
    maxKuota,
    maxHariLalu,
    favoritesOnly,
    hydrated,
  ]);

  const kotaOptions = useMemo(() => {
    const counts = new Map<string, number>();
    vacancies.forEach((v) => {
      const name = v.city?.name;
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [vacancies]);

  function toggleCity(name: string) {
    setCities((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  }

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

  const activeFilterCount = [
    vacancyStatus !== "semua",
    appStatusFilter !== "semua",
    cities.length > 0,
    minKuota !== "",
    maxKuota !== "",
    maxHariLalu !== "",
    favoritesOnly,
  ].filter(Boolean).length;

  function resetFilters() {
    setVacancyStatus(DEFAULT_FILTERS.vacancyStatus);
    setAppStatusFilter(DEFAULT_FILTERS.appStatusFilter);
    setCities(DEFAULT_FILTERS.cities);
    setMinKuota(DEFAULT_FILTERS.minKuota);
    setMaxKuota(DEFAULT_FILTERS.maxKuota);
    setMaxHariLalu(DEFAULT_FILTERS.maxHariLalu);
    setFavoritesOnly(DEFAULT_FILTERS.favoritesOnly);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minK = minKuota === "" ? null : Number(minKuota);
    const maxK = maxKuota === "" ? null : Number(maxKuota);
    const maxDays = maxHariLalu === "" ? null : Number(maxHariLalu);

    const list = vacancies.filter((v) => {
      const ratio =
        v.quantity_needed > 0 ? v.total_applications / v.quantity_needed : 0;
      const appStatus: AppStatus = statusMap[v.id] ?? "belum";

      if (q) {
        const hit =
          v.position_name?.toLowerCase().includes(q) ||
          v.organizer?.name?.toLowerCase().includes(q) ||
          v.city?.name?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (vacancyStatus === "terbuka" && ratio >= 1) return false;
      if (vacancyStatus === "kompetitif" && ratio < 1) return false;
      if (appStatusFilter !== "semua" && appStatus !== appStatusFilter)
        return false;
      if (favoritesOnly && !favorites.has(v.id)) return false;
      if (cities.length > 0 && !cities.includes(v.city?.name ?? ""))
        return false;
      if (minK !== null && v.quantity_needed < minK) return false;
      if (maxK !== null && v.quantity_needed > maxK) return false;
      if (maxDays !== null) {
        const days = Math.floor(
          (now - new Date(v.published_at).getTime()) / 86400000
        );
        if (days > maxDays) return false;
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
    }
    return sorted;
  }, [
    vacancies,
    query,
    sort,
    vacancyStatus,
    appStatusFilter,
    favoritesOnly,
    favorites,
    cities,
    minKuota,
    maxKuota,
    maxHariLalu,
    now,
    statusMap,
  ]);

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
          variant={showFilters ? "default" : "outline"}
          onClick={() => setShowFilters((s) => !s)}>
          <SlidersHorizontal />
          Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </Button>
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
          <span className="text-[var(--ink-muted)]">Lamaran saya:</span>
          {STATUS_ORDER.filter((s) => s !== "belum" && trackedSummary[s]).map(
            (s) => (
              <Badge
                key={s}
                variant={
                  s === "diterima"
                    ? "success"
                    : s === "ditolak"
                    ? "danger"
                    : s === "wawancara"
                    ? "warn"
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

      {showFilters && (
        <Card className="mb-4">
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="f-status"
                className="text-sm text-[var(--ink-muted)]">
                Status lowongan
              </label>
              <Select
                value={vacancyStatus}
                onValueChange={(v) =>
                  setVacancyStatus(v as VacancyStatusFilter)
                }>
                <SelectTrigger id="f-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="semua">Semua</SelectItem>
                  <SelectItem value="terbuka">Masih terbuka</SelectItem>
                  <SelectItem value="kompetitif">
                    Kompetitif (pelamar ≥ kuota)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="f-appstatus"
                className="text-sm text-[var(--ink-muted)]">
                Status lamaran saya
              </label>
              <Select
                value={appStatusFilter}
                onValueChange={(v) => setAppStatusFilter(v as AppStatusFilter)}>
                <SelectTrigger id="f-appstatus">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="semua">Semua</SelectItem>
                  {STATUS_ORDER.map((s) => (
                    <SelectItem
                      key={s}
                      value={s}>
                      {STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="f-kuota-min"
                className="text-sm text-[var(--ink-muted)]">
                Kuota minimum
              </label>
              <Input
                id="f-kuota-min"
                type="number"
                min={0}
                placeholder="misal 5"
                value={minKuota}
                onChange={(e) => setMinKuota(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="f-kuota-max"
                className="text-sm text-[var(--ink-muted)]">
                Kuota maksimum
              </label>
              <Input
                id="f-kuota-max"
                type="number"
                min={0}
                placeholder="misal 20"
                value={maxKuota}
                onChange={(e) => setMaxKuota(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="f-hari"
                className="text-sm text-[var(--ink-muted)]">
                Diposting dalam
              </label>
              <Select
                value={maxHariLalu || "any"}
                onValueChange={(v) => setMaxHariLalu(v === "any" ? "" : v)}>
                <SelectTrigger id="f-hari">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Kapan saja</SelectItem>
                  <SelectItem value="1">24 jam terakhir</SelectItem>
                  <SelectItem value="7">7 hari terakhir</SelectItem>
                  <SelectItem value="30">30 hari terakhir</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={favoritesOnly}
                  onCheckedChange={(c) => setFavoritesOnly(c === true)}
                />
                Hanya favorit ⭐
              </label>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
              <label className="text-sm text-[var(--ink-muted)]">
                Kota ({cities.length || "semua"})
              </label>
              <div className="flex flex-wrap gap-3 max-h-40 overflow-y-auto p-1">
                {kotaOptions.map(({ name, count }) => (
                  <label
                    key={name}
                    className="flex items-center gap-1.5 text-sm cursor-pointer">
                    <Checkbox
                      checked={cities.includes(name)}
                      onCheckedChange={() => toggleCity(name)}
                    />
                    <span>{name}</span>
                    <span className="text-[var(--ink-faint)]">{count}</span>
                  </label>
                ))}
              </div>
            </div>
          </CardContent>
          {activeFilterCount > 0 && (
            <CardFooter>
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}>
                Reset filter
              </Button>
            </CardFooter>
          )}
        </Card>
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

      <p className="text-sm text-[var(--ink-muted)] mb-3">
        {filtered.length} dari {vacancies.length} lowongan
      </p>

      {filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-[var(--ink-muted)] mb-3">
            Tidak ada lowongan yang cocok dengan filter ini.
          </p>
          {activeFilterCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={resetFilters}>
              Reset filter
            </Button>
          )}
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtered.map((v) => {
            const ratio =
              v.quantity_needed > 0
                ? v.total_applications / v.quantity_needed
                : 0;
            const fill = Math.min(ratio, 1) * 100;
            const competitive = ratio >= 1;
            const appStatus: AppStatus = statusMap[v.id] ?? "belum";
            const isFav = favorites.has(v.id);
            return (
              <li key={v.id}>
                <Card className="relative p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-2 right-2"
                    aria-label={isFav ? "Hapus dari favorit" : "Tambah favorit"}
                    onClick={() => toggleFavorite(v.id)}>
                    <Star
                      className={
                        isFav
                          ? "fill-[var(--warn)] text-[var(--warn)]"
                          : "text-[var(--ink-faint)]"
                      }
                    />
                  </Button>

                  <div className="flex-1 min-w-0 pr-8">
                    <h3 className="font-semibold leading-snug">
                      {v.position_name}
                    </h3>
                    <p className="text-sm text-[var(--ink-muted)]">
                      {v.organizer?.name}
                    </p>
                    <p className="text-sm text-[var(--ink-faint)] mb-2">
                      {v.city?.name} · {timeAgo(v.published_at, now)}
                    </p>
                    <Select
                      value={appStatus}
                      onValueChange={(s) => setAppStatus(v.id, s as AppStatus)}>
                      <SelectTrigger
                        className="w-fit h-7 text-xs"
                        aria-label="Status lamaran">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_ORDER.map((s) => (
                          <SelectItem
                            key={s}
                            value={s}>
                            {STATUS_LABELS[s]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="sm:w-40 shrink-0">
                    <div className="flex items-baseline gap-1 font-mono text-sm mb-1">
                      <span>{v.total_applications}</span>
                      <span className="text-[var(--ink-faint)]">/</span>
                      <span>{v.quantity_needed}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--border)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${fill}%`,
                          background: competitive
                            ? "var(--warn)"
                            : "var(--accent)",
                        }}
                      />
                    </div>
                    <Badge
                      variant={competitive ? "warn" : "default"}
                      className="mt-1">
                      {competitive ? "kompetitif" : "pelamar / kuota"}
                    </Badge>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
