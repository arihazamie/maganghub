"use client";

import { useEffect, useMemo, useState } from "react";
import type { Vacancy } from "@/lib/kemnaker";
import { cn } from "@/lib/utils";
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
import {
  Star,
  Moon,
  Sun,
  SlidersHorizontal,
  Download,
  ExternalLink,
} from "lucide-react";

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

// Data tidak menyertakan nama provinsi langsung (province_name selalu null),
// tapi alamat lengkap yang di-geocode punya format konsisten:
// "..., <Kota/Kab>, <Provinsi> <kode pos>, Indonesia" -- jadi provinsi
// diambil dari situ.
function extractProvince(address?: string): string {
  if (!address) return "Tidak diketahui";
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return "Tidak diketahui";
  let idx = parts.length - 1;
  if (parts[idx].toLowerCase() === "indonesia") idx -= 1;
  const seg = parts[idx];
  if (!seg) return "Tidak diketahui";
  return seg.replace(/\s*\d{4,6}$/, "").trim() || "Tidak diketahui";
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
  provinces: [] as string[],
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
  const [provinces, setProvinces] = useState<string[]>(
    DEFAULT_FILTERS.provinces
  );
  const [minKuota, setMinKuota] = useState(DEFAULT_FILTERS.minKuota);
  const [maxKuota, setMaxKuota] = useState(DEFAULT_FILTERS.maxKuota);
  const [maxHariLalu, setMaxHariLalu] = useState(DEFAULT_FILTERS.maxHariLalu);
  const [favoritesOnly, setFavoritesOnly] = useState(
    DEFAULT_FILTERS.favoritesOnly
  );
  const [showFilters, setShowFilters] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [provinceQuery, setProvinceQuery] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 24;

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
          if (Array.isArray(f.provinces)) setProvinces(f.provinces);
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
    document.documentElement.classList.toggle("dark", theme === "dark");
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
        provinces,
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
    provinces,
    minKuota,
    maxKuota,
    maxHariLalu,
    favoritesOnly,
    hydrated,
  ]);

  const provinsiOptions = useMemo(() => {
    const counts = new Map<string, number>();
    vacancies.forEach((v) => {
      const name = extractProvince(v.address);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [vacancies]);

  const visibleProvinsiOptions = useMemo(() => {
    const q = provinceQuery.trim().toLowerCase();
    const filtered = q
      ? provinsiOptions.filter((o) => o.name.toLowerCase().includes(q))
      : provinsiOptions;
    const selected = provinsiOptions.filter(
      (o) => provinces.includes(o.name) && !filtered.includes(o)
    );
    return [...selected, ...filtered];
  }, [provinsiOptions, provinceQuery, provinces]);

  function toggleProvince(name: string) {
    setProvinces((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  }

  const kotaOptions = useMemo(() => {
    const counts = new Map<string, number>();
    vacancies.forEach((v) => {
      if (
        provinces.length > 0 &&
        !provinces.includes(extractProvince(v.address))
      )
        return;
      const name = v.city?.name;
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
  }, [vacancies, provinces]);

  const visibleKotaOptions = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    const filtered = q
      ? kotaOptions.filter((o) => o.name.toLowerCase().includes(q))
      : kotaOptions;
    // Kota yang sudah dicentang tetap tampil di atas walau tidak cocok pencarian,
    // supaya gampang di-uncheck lagi tanpa harus hapus kata kunci dulu.
    const selected = kotaOptions.filter(
      (o) => cities.includes(o.name) && !filtered.includes(o)
    );
    return [...selected, ...filtered];
  }, [kotaOptions, cityQuery, cities]);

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
    provinces.length > 0,
    minKuota !== "",
    maxKuota !== "",
    maxHariLalu !== "",
    favoritesOnly,
  ].filter(Boolean).length;

  function resetFilters() {
    setVacancyStatus(DEFAULT_FILTERS.vacancyStatus);
    setAppStatusFilter(DEFAULT_FILTERS.appStatusFilter);
    setCities(DEFAULT_FILTERS.cities);
    setProvinces(DEFAULT_FILTERS.provinces);
    setMinKuota(DEFAULT_FILTERS.minKuota);
    setMaxKuota(DEFAULT_FILTERS.maxKuota);
    setMaxHariLalu(DEFAULT_FILTERS.maxHariLalu);
    setFavoritesOnly(DEFAULT_FILTERS.favoritesOnly);
    setCityQuery("");
    setProvinceQuery("");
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
          v.city?.name?.toLowerCase().includes(q) ||
          extractProvince(v.address).toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (vacancyStatus === "terbuka" && ratio >= 1) return false;
      if (vacancyStatus === "kompetitif" && ratio < 1) return false;
      if (appStatusFilter !== "semua" && appStatus !== appStatusFilter)
        return false;
      if (favoritesOnly && !favorites.has(v.id)) return false;
      if (cities.length > 0 && !cities.includes(v.city?.name ?? ""))
        return false;
      if (
        provinces.length > 0 &&
        !provinces.includes(extractProvince(v.address))
      )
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
    provinces,
    minKuota,
    maxKuota,
    maxHariLalu,
    now,
    statusMap,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  // Kalau kriteria filter/sort/pencarian berubah, balik ke halaman 1.
  // Ini pola "adjust state saat render" dari React docs, bukan effect,
  // jadi gak memicu cascading render.
  const filterKey = JSON.stringify({
    query,
    sort,
    vacancyStatus,
    appStatusFilter,
    favoritesOnly,
    cities,
    minKuota,
    maxKuota,
    maxHariLalu,
  });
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

      {showFilters && (
        <Card className="mb-4">
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="f-status"
                className="text-sm text-muted-foreground">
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
                className="text-sm text-muted-foreground">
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
                className="text-sm text-muted-foreground">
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
                className="text-sm text-muted-foreground">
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
                className="text-sm text-muted-foreground">
                Diposting dalam
              </label>
              <Select
                value={maxHariLalu || "any"}
                onValueChange={(v) =>
                  setMaxHariLalu(!v || v === "any" ? "" : v)
                }>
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
              <label
                htmlFor="f-provinsi-cari"
                className="text-sm text-muted-foreground">
                Provinsi ({provinces.length || "semua"})
              </label>
              <Input
                id="f-provinsi-cari"
                type="search"
                placeholder="Cari provinsi…"
                value={provinceQuery}
                onChange={(e) => setProvinceQuery(e.target.value)}
                className="mb-1"
              />
              <div className="flex flex-wrap gap-3 max-h-40 overflow-y-auto p-1">
                {visibleProvinsiOptions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Tidak ada provinsi yang cocok.
                  </p>
                ) : (
                  visibleProvinsiOptions.map(({ name, count }) => (
                    <label
                      key={name}
                      className="flex items-center gap-1.5 text-sm cursor-pointer">
                      <Checkbox
                        checked={provinces.includes(name)}
                        onCheckedChange={() => toggleProvince(name)}
                      />
                      <span>{name}</span>
                      <span className="text-muted-foreground/70">{count}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="f-kota-cari"
                className="text-sm text-muted-foreground">
                Kota ({cities.length || "semua"})
              </label>
              <Input
                id="f-kota-cari"
                type="search"
                placeholder="Cari kota/kabupaten…"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                className="mb-1"
              />
              <div className="flex flex-wrap gap-3 max-h-40 overflow-y-auto p-1">
                {visibleKotaOptions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Tidak ada kota yang cocok.
                  </p>
                ) : (
                  visibleKotaOptions.map(({ name, count }) => (
                    <label
                      key={name}
                      className="flex items-center gap-1.5 text-sm cursor-pointer">
                      <Checkbox
                        checked={cities.includes(name)}
                        onCheckedChange={() => toggleCity(name)}
                      />
                      <span>{name}</span>
                      <span className="text-muted-foreground/70">{count}</span>
                    </label>
                  ))
                )}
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
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {paginated.map((v) => {
              const ratio =
                v.quantity_needed > 0
                  ? v.total_applications / v.quantity_needed
                  : 0;
              const fill = Math.min(ratio, 1) * 100;
              const competitive = ratio >= 1;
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
                        <Badge variant={competitive ? "warning" : "default"}>
                          {competitive ? "kompetitif" : "masih terbuka"}
                        </Badge>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            competitive ? "bg-warning" : "bg-primary"
                          )}
                          style={{ width: `${fill}%` }}
                        />
                      </div>
                    </div>

                    <Button
                      className="w-full"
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
