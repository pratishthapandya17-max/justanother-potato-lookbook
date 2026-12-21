import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { cdnSized } from '../utils/assetUrl.js';
import LookCard from './LookCard.jsx';

export default function LookDetailPage({ slug, allLite, loadShard, wishlist, onToggleSave, onOpenLook, onNav }) {
  const location = useLocation();
  const catHint = new URLSearchParams(location.search).get('c') || '';
  const liteMatch = (allLite || []).find((x) => x.id === slug);
  const targetCat = catHint || liteMatch?.c || '';

  const [look, setLook] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const load = async () => {
      if (targetCat) {
        const items = await loadShard(targetCat);
        const found = items.find((i) => i.slug === slug);
        if (found && active) { setLook(found); setLoading(false); return; }
      }
      // Fallback: check known category shards sequentially if deep-linked without ?c=
      const fallbackCats = ['full-fits', 'modern-desi', 'everyday-runway', 'every-body', 'studio-athleisure', 'it-shoes', 'it-bags-travel', 'viral-jewels', 'style-add-ons', 'fresh-drops'];
      for (const cs of fallbackCats) {
        if (cs === targetCat) continue;
        const items = await loadShard(cs);
        const found = items.find((i) => i.slug === slug);
        if (found && active) { setLook(found); setLoading(false); return; }
      }
      if (active) { setLook(null); setLoading(false); }
    };
    load();
    return () => { active = false; };
  }, [slug, targetCat, loadShard]);

  if (loading) {
    return <div className="state-screen"><div className="loader-dot" /><p>Loading…</p></div>;
  }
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
  const related = (allLite || []).filter((l) => l.id !== look.slug && l.sc === look.sc).slice(0, 4);

  return (
    <div className="page-wrap">
      <div className="breadcrumb">
        <button onClick={() => onNav('/')}>Shop</button>
        <span>/</span>
        <button onClick={() => onNav(`/catalog?category=${encodeURIComponent(look.c)}`)}>{look.cl}</button>
        <span>/</span>
        <button onClick={() => onNav(`/catalog?category=${encodeURIComponent(look.c)}&sub=${encodeURIComponent(look.sc)}`)}>{look.scl}</button>
      </div>

      <div className="detail-grid">
        <div className="detail-stage">
          <img src={cdnSized(look.img, 1000)} alt={look.t} decoding="async" />
          {(look.items || []).map((it) => {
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

        <div className="detail-info">
          <div className="detail-kicker">{look.trendStage === '2027_FORECAST' ? '2027 Edit' : look.scl}</div>
          <h1 className="detail-title">{look.t}</h1>
          <div className="detail-price-bar">
            <span className="detail-price">₹{Number(look.p).toLocaleString('en-IN')}</span>
            <span className="live-count">{look.items.length} {look.items.length === 1 ? 'piece' : 'pieces'}</span>
            {look.rating ? <span className="rating-chip">★ {look.rating}</span> : null}
          </div>

          {look.note ? <p className="detail-note">{look.note}</p> : null}
          {look.fabric ? <div><span className="detail-fabric">{look.fabric}</span></div> : null}

          <div className="piece-list">
            {look.items.map((it) => (
              <div key={it.pin} className="piece-card">
                <div className="piece-thumb">
                  <img src={cdnSized(it.image || look.img, 600)} alt={it.name} loading="lazy" />
                </div>
                <div className="piece-meta">
                  <div className="piece-pin">{it.pin} · {it.brand}</div>
                  <div className="piece-name">{it.name}</div>
                  {it.variant ? <div className="piece-sub">{it.variant}</div> : null}
                  <div className="piece-price-row">
                    <span>₹{Number(it.price).toLocaleString('en-IN')}</span>
                    {it.mrp && it.mrp > it.price ? <span className="mrp-strike">₹{Number(it.mrp).toLocaleString('en-IN')}</span> : null}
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
            <button className="btn-ghost" onClick={() => onToggleSave(look.slug)}>
              {saved ? '♥ Saved to List' : '♡ Save Look'}
            </button>
          </div>
          <p className="section-sub" style={{ fontSize: 12 }}>
            Store prices and availability may vary by size or ongoing promotion.
          </p>
        </div>
      </div>

      {related.length > 0 && (
        <section style={{ marginTop: 56 }}>
          <div className="section-head"><h2 className="section-title">More in {look.scl}</h2></div>
          <div className="look-grid">
            {related.map((rl) => (
              <LookCard key={rl.id} look={rl} saved={wishlist.outfits.includes(rl.id)} onToggleSave={onToggleSave} onOpen={onOpenLook} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
