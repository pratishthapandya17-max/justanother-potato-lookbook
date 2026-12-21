import React from 'react';

export default function StoresDirectory({ data, onNav }) {
  const hubMap = Object.fromEntries(data.hubs.map((h) => [h.id, h.shortLabel]));

  return (
    <div className="page-wrap">
      <div className="breadcrumb">
        <button onClick={() => onNav('/')}>Shop</button>
        <span>/</span>
        <span>Featured Brands</span>
      </div>
      <div className="section-head" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="section-title">Featured Brands</h1>
          <p className="section-sub">Explore live edits linked directly to each brand’s official store.</p>
        </div>
      </div>
      <div className="brand-grid">
        {data.stores.map((s) => (
          <a key={s.name} href={s.url || '#'} target="_blank" rel="noopener noreferrer" className="brand-card">
            <div className="brand-card-name">{s.name}</div>
            <div className="brand-card-meta">
              {hubMap[s.hub] || 'Curated'} · {s.count} {s.count === 1 ? 'pick' : 'picks'}
            </div>
            <span className="brand-card-link">Visit Store →</span>
          </a>
        ))}
      </div>
    </div>
  );
}
