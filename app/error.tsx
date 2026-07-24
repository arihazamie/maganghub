"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  console.error(error);
  return (
    <main className="page">
      <div className="empty-state">
        <p>Gagal memuat data lowongan. Kemnaker API mungkin sedang lambat.</p>
        <button
          className="filter-reset"
          onClick={() => reset()}>
          Coba lagi
        </button>
      </div>
    </main>
  );
}
