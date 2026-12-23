import React from 'react';

export default function StoresDirectory({ data, onNav }) {
  return (
    <div className="page-wrap">
      <div className="back-home-row">
        <button type="button" className="back-home-tab" onClick={() => onNav('/')}>← Back to Home</button>
        <div className="breadcrumb" style={{ marginBottom: 0 }}>
          <button type="button" onClick={() => onNav('/')}>Home</button>
          <span>/</span>
          <span>Featured Brands</span>
        </div>
      </div>
      <div className="section-head" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="section-title">Featured Brands</h1>
          <p className="section-sub">Explore live edits linked directly to each brand&rsquo;s official store.</p>
        </div>
      </div>
      <div className="brand-grid">
        {data.stores.map((s) => (
          <a key={s.name} href={s.url || '#'} target="_blank" rel="noopener noreferrer" className="brand-card">
            <div className="brand-card-name">{s.name}</div>
            <div className="brand-card-meta">
              {s.count} {s.count === 1 ? 'pick' : 'picks'}
            </div>
            <span className="brand-card-link">Visit Store →</span>
          </a>
        ))}
      </div>
    </div>
  );
}
