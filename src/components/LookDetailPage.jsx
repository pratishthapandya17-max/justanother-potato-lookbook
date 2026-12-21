import React from 'react';
import { assetUrl } from '../utils/assetUrl.js';
import LookCard from './LookCard.jsx';

export default function LookDetailPage({ data, slug, wishlist, onToggleOutfit, onNav }) {
  const look = data.looks.find((l) => l.slug === slug);
  if (!look) {
    return (
      <div className="page-wrap">
        <div className="empty-box">
          <h2>Look not found</h2>
          <button className="btn-dark" style={{ marginTop: 14 }} onClick={() => onNav('/')}>Back to Shop</button>
        </div>
      </div>
    );
  }

  const saved = wishlist.outfits.includes(look.slug);
  const related = data.looks
    .filter((l) => l.slug !== look.slug && (l.occasion === look.occasion || l.hub === look.hub))
    .slice(0, 4);

  return (
    <div className="page-wrap">
      <div className="breadcrumb">
        <button onClick={() => onNav('/')}>Shop</button>
        <span>/</span>
        <button onClick={() => onNav(`/section/${look.occasion}`)}>{look.occasionLabel}</button>
        <span>/</span>
        <span>{look.title}</span>
      </div>

      <div className="detail-grid">
        {/* Hero Image with Direct Tap Pins */}
        <div className="detail-stage">
          <img src={assetUrl(look.image)} alt={look.title} />
          {look.items.map((it) => {
            const p = it.hotspot?.pin;
            if (!p) return null;
            return (
              <a
                key={it.pin}
                href={it.url}
                target="_blank"
                rel="noopener noreferrer"
                className="pin-dot"
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                title={`${it.name} · ${it.brand} · ₹${Number(it.price).toLocaleString('en-IN')}`}
              >
                {it.pin}
              </a>
            );
          })}
        </div>

        {/* Clean Shop Column */}
        <div className="detail-info">
          <div className="detail-kicker">
            {look.trendStage === '2027_FORECAST' ? '2027 Edit' : look.occasionLabel}
          </div>
          <h1 className="detail-title">{look.title}</h1>
          <div className="detail-price-bar">
            <span className="detail-price">₹{Number(look.price).toLocaleString('en-IN')}</span>
            <span className="live-count">
              {look.pieceCount} {look.pieceCount === 1 ? 'piece' : 'pieces'}
            </span>
            {look.rating ? <span className="rating-chip">★ {look.rating}</span> : null}
          </div>

          {look.editorNote ? <p className="detail-note">{look.editorNote}</p> : null}
          {look.fabricCue ? (
            <div>
              <span className="detail-fabric">{look.fabricCue}</span>
            </div>
          ) : null}

          <div className="piece-list">
            {look.items.map((it) => (
              <div key={it.pin} className="piece-card">
                <div className="piece-thumb">
                  <img src={assetUrl(it.image || look.image)} alt={it.name} />
                </div>
                <div className="piece-meta">
                  <div className="piece-pin">{it.pin} · {it.brand}</div>
                  <div className="piece-name">{it.name}</div>
                  {it.variant ? <div className="piece-sub">{it.variant}</div> : null}
                  <div className="piece-price-row">
                    <span>₹{Number(it.price).toLocaleString('en-IN')}</span>
                    {it.mrp && it.mrp > it.price ? (
                      <span className="mrp-strike">₹{Number(it.mrp).toLocaleString('en-IN')}</span>
                    ) : null}
                    {it.rating ? <span className="rating-chip">★ {it.rating}</span> : null}
                  </div>
                </div>
                <a className="shop-btn" href={it.url} target="_blank" rel="noopener noreferrer">
                  Shop on {it.brand} →
                </a>
              </div>
            ))}
          </div>

          <div className="detail-actions">
            <button className="btn-ghost" onClick={() => onToggleOutfit(look.slug)}>
              {saved ? '♥ Saved to List' : '♡ Save Look'}
            </button>
          </div>
          <p className="section-sub" style={{ fontSize: 12 }}>
            Prices checked {data.updatedAt}; store prices and availability may vary by size or promotion.
          </p>
        </div>
      </div>

      {related.length > 0 && (
        <section style={{ marginTop: 56 }}>
          <div className="section-head">
            <h2 className="section-title">You Might Also Like</h2>
          </div>
          <div className="look-grid">
            {related.map((rl) => (
              <LookCard
                key={rl.slug}
                look={rl}
                saved={wishlist.outfits.includes(rl.slug)}
                onToggleSave={onToggleOutfit}
                onOpen={(s) => onNav(`/look/${s}`)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
