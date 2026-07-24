"use client";

import { useEffect, useMemo, useState } from "react";
import type { Vacancy } from "@/lib/kemnaker";

type SortKey = "terbaru" | "kuota" | "sepi";
type StatusFilter = "semua" | "terbuka" | "kompetitif";

function timeAgo(iso: string, now: number): string {
  const diffMs = now - new Date(iso).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return "hari ini";
  if (days === 1) return "kemarin";
  if (days < 30) return `${days} hari lalu`;
  return `${Math.floor(days / 30)} bulan lalu`;
}

const DEFAULT_STATE = {
  query: "",
  sort: "terbaru" as SortKey,
  status: "semua" as StatusFilter,
  kota: "",
  minKuota: "",
  maxHariLalu: "",
};

export default function VacancyExplorer({
  vacancies,
}: {
  vacancies: Vacancy[];
}) {
  const [query, setQuery] = useState(DEFAULT_STATE.query);
  const [sort, setSort] = useState<SortKey>(DEFAULT_STATE.sort);
  const [status, setStatus] = useState<StatusFilter>(DEFAULT_STATE.status);
  const [kota, setKota] = useState(DEFAULT_STATE.kota);
  const [minKuota, setMinKuota] = useState(DEFAULT_STATE.minKuota);
  const [maxHariLalu, setMaxHariLalu] = useState(DEFAULT_STATE.maxHariLalu);
  const [showFilters, setShowFilters] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const kotaOptions = useMemo(() => {
    const set = new Set<string>();
    vacancies.forEach((v) => v.city?.name && set.add(v.city.name));
    return Array.from(set).sort();
  }, [vacancies]);

  const activeFilterCount = [
    status !== "semua",
    kota !== "",
    minKuota !== "",
    maxHariLalu !== "",
  ].filter(Boolean).length;

  function resetFilters() {
    setStatus(DEFAULT_STATE.status);
    setKota(DEFAULT_STATE.kota);
    setMinKuota(DEFAULT_STATE.minKuota);
    setMaxHariLalu(DEFAULT_STATE.maxHariLalu);
  }

  const filtered = useMemo(() => {
    if (now === null) return vacancies; // belum mounted, tampilkan apa adanya dulu

    const q = query.trim().toLowerCase();
    const minK = minKuota === "" ? null : Number(minKuota);
    const maxDays = maxHariLalu === "" ? null : Number(maxHariLalu);

    const list = vacancies.filter((v) => {
      const ratio =
        v.quantity_needed > 0 ? v.total_applications / v.quantity_needed : 0;

      if (q) {
        const hit =
          v.position_name?.toLowerCase().includes(q) ||
          v.organizer?.name?.toLowerCase().includes(q) ||
          v.city?.name?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (status === "terbuka" && ratio >= 1) return false;
      if (status === "kompetitif" && ratio < 1) return false;
      if (kota && v.city?.name !== kota) return false;
      if (minK !== null && v.quantity_needed < minK) return false;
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
          a.total_applications / a.quantity_needed -
          b.total_applications / b.quantity_needed
      );
    }
    return sorted;
  }, [vacancies, query, sort, status, kota, minKuota, maxHariLalu, now]);

  return (
    <div>
      <div className="controls">
        <input
          type="text"
          placeholder="Cari posisi, perusahaan, atau kota…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="search-input"
        />
        <button
          className={showFilters ? "filter-toggle active" : "filter-toggle"}
          onClick={() => setShowFilters((s) => !s)}>
          Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </button>
      </div>

      {showFilters && (
        <div className="filter-panel">
          <div className="filter-field">
            <label htmlFor="f-status">Status</label>
            <select
              id="f-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}>
              <option value="semua">Semua</option>
              <option value="terbuka">Masih terbuka</option>
              <option value="kompetitif">Kompetitif (pelamar ≥ kuota)</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="f-kota">Kota</label>
            <select
              id="f-kota"
              value={kota}
              onChange={(e) => setKota(e.target.value)}>
              <option value="">Semua kota</option>
              {kotaOptions.map((k) => (
                <option
                  key={k}
                  value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="f-kuota">Kuota minimum</label>
            <input
              id="f-kuota"
              type="number"
              min={0}
              placeholder="misal 5"
              value={minKuota}
              onChange={(e) => setMinKuota(e.target.value)}
            />
          </div>

          <div className="filter-field">
            <label htmlFor="f-hari">Diposting dalam</label>
            <select
              id="f-hari"
              value={maxHariLalu}
              onChange={(e) => setMaxHariLalu(e.target.value)}>
              <option value="">Kapan saja</option>
              <option value="1">24 jam terakhir</option>
              <option value="7">7 hari terakhir</option>
              <option value="30">30 hari terakhir</option>
            </select>
          </div>

          {activeFilterCount > 0 && (
            <button
              className="filter-reset"
              onClick={resetFilters}>
              Reset filter
            </button>
          )}
        </div>
      )}

      <div
        className="sort-group"
        role="group"
        aria-label="Urutkan">
        <button
          className={sort === "terbaru" ? "sort-btn active" : "sort-btn"}
          onClick={() => setSort("terbaru")}>
          Terbaru
        </button>
        <button
          className={sort === "kuota" ? "sort-btn active" : "sort-btn"}
          onClick={() => setSort("kuota")}>
          Kuota terbesar
        </button>
        <button
          className={sort === "sepi" ? "sort-btn active" : "sort-btn"}
          onClick={() => setSort("sepi")}>
          Paling sepi peminat
        </button>
      </div>

      <p className="result-count mono">
        {filtered.length} dari {vacancies.length} lowongan
      </p>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p>Tidak ada lowongan yang cocok dengan filter ini.</p>
          {activeFilterCount > 0 && (
            <button
              className="filter-reset"
              onClick={resetFilters}>
              Reset filter
            </button>
          )}
        </div>
      ) : (
        <ul className="vacancy-list">
          {filtered.map((v) => {
            const ratio =
              v.quantity_needed > 0
                ? v.total_applications / v.quantity_needed
                : 0;
            const fill = Math.min(ratio, 1) * 100;
            const competitive = ratio >= 1;
            return (
              <li
                key={v.id}
                className="vacancy-card">
                <div className="vacancy-main">
                  <h3 className="vacancy-title">{v.position_name}</h3>
                  <p className="vacancy-org">{v.organizer?.name}</p>
                  <p className="vacancy-meta">
                    {v.city?.name} ·{" "}
                    {now !== null ? timeAgo(v.published_at, now) : "…"}
                  </p>
                </div>
                <div className="vacancy-stats">
                  <div className="stat-numbers mono">
                    <span>{v.total_applications}</span>
                    <span className="stat-sep">/</span>
                    <span>{v.quantity_needed}</span>
                  </div>
                  <div className="stat-bar-track">
                    <div
                      className="stat-bar-fill"
                      style={{
                        width: `${fill}%`,
                        background: competitive
                          ? "var(--warn)"
                          : "var(--accent)",
                      }}
                    />
                  </div>
                  <span className="stat-label">
                    {competitive ? "kompetitif" : "pelamar / kuota"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
