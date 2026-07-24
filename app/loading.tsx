export default function Loading() {
  return (
    <main
      className="page"
      aria-busy="true"
      aria-live="polite">
      <span className="sr-only">Memuat lowongan…</span>

      <header className="header">
        <div className="skel skel-eyebrow" />
        <div className="skel skel-title" />
        <div className="skel skel-subtitle" />
        <div className="skel skel-subtitle skel-subtitle-short" />

        <div className="stat-row">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              className="stat-block"
              key={i}>
              <div className="skel skel-stat-value" />
              <div className="skel skel-stat-caption" />
            </div>
          ))}
        </div>
      </header>

      <div className="controls">
        <div className="skel skel-search" />
        <div className="skel skel-filter-btn" />
        <div className="skel skel-icon-btn" />
      </div>

      <div className="sort-group">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            className="skel skel-sort-btn"
            key={i}
          />
        ))}
      </div>

      <div className="skel skel-result-count" />

      <ul className="vacancy-list">
        {Array.from({ length: 6 }).map((_, i) => (
          <li
            className="vacancy-card"
            key={i}>
            <div className="skel skel-fav-btn" />
            <div className="vacancy-main skel-main">
              <div className="skel skel-card-title" />
              <div className="skel skel-card-org" />
              <div className="skel skel-card-meta" />
            </div>
            <div className="vacancy-stats skel-stats">
              <div className="skel skel-card-numbers" />
              <div className="skel skel-card-bar" />
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
