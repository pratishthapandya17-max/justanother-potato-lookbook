import React, { useMemo, useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';
import { ItemTile } from './HubPage.jsx';

const BUDGET_CHIPS = [
  ['all', 'All Under ₹3,000'],
  ['under-1000', 'Under ₹1,000'],
  ['under-1500', 'Under ₹1,500'],
  ['1500-2500', '₹1,500–₹2,500'],
  ['2500-3000', '₹2,500–₹3,000'],
];

export function LookTile({ outfit, saved, onToggleSave, onNav }) {
  return (
    <article className="look-tile">
      <div className="tile-media" onClick={() => onNav(`/look/${outfit.slug}`)}>
        <img src={assetUrl(outfit.model_image_url)} alt={outfit.style_name} loading="lazy" />
        <button
          className={`tile-heart ${saved ? 'saved' : ''}`}
          aria-label="Save outfit"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(outfit.slug);
          }}
        >
          {saved ? '♥' : '♡'}
        </button>
        <span className="tile-badge">
          ₹{Number(outfit.total_inr).toLocaleString('en-IN')} • {outfit.piece_count} Pieces
        </span>
      </div>
      <div className="tile-body" onClick={() => onNav(`/look/${outfit.slug}`)}>
        <div className="tile-occ">{outfit.occasion_label} · {outfit.budget_tier}</div>
        <div className="tile-title">{outfit.style_name}</div>
        <div className="tile-meta">{(outfit.platforms || []).join(' · ')}</div>
      </div>
    </article>
  );
}

export default function StorefrontHome({ data, wishlist, onToggleOutfit, onNav }) {
  const [persona, setPersona] = useState('all');
  const [budget, setBudget] = useState('all');
  const [limit, setLimit] = useState(12);

  const outfits = data.catalog.outfits || [];
  const cov = data.coverage_summary || {};
  const hs = data.platform_registry?.health_summary || {};
  const shelves = data.standalone_shelves || {};

  const explore = useMemo(
    () =>
      outfits.filter((o) => {
        if (persona !== 'all' && !(o.style_personas || []).includes(persona)) return false;
        const tot = Number(o.total_inr || 0);
        if (budget === 'under-1000' && tot >= 1000) return false;
        if (budget === 'under-1500' && tot >= 1500) return false;
        if (budget === '1500-2500' && (tot < 1500 || tot >= 2500)) return false;
        if (budget === '2500-3000' && (tot < 2500 || tot > 3000)) return false;
        return true;
      }),
    [outfits, persona, budget]
  );

  return (
    <div>
      <section className="hero-banner">
        <div className="hero-kicker">5 CATEGORY HUBS · 12 OCCASIONS · 50 INDIAN BRANDS (+ SAVANA) · CAP ≤ ₹3,000</div>
        <h1>Curated looks &amp; standalone steals under ₹3,000.</h1>
        <p className="hero-copy">
          Shop directly from real Indian stores — zero commenting or DM gating. All{' '}
          <strong>{hs.total_probed || 51}</strong> sites audited politely (
          <strong>{hs.by_status?.LIVE || 0} Live</strong>,{' '}
          <strong>{hs.by_status?.LIVE_HEADLESS || 0} Headless</strong>,{' '}
          <strong>{hs.by_status?.NEEDS_MANUAL_CHECK || 0} Manual Check</strong>).
        </p>
        <div className="hero-stats">
          <span className="stat-chip"><b>{cov.live_verified_count}</b> / {cov.target_outfits} Outfits Live</span>
          <span className="stat-chip"><b>{cov.total_verified_catalog_items}</b> Verified Live Items</span>
          <span className="stat-chip"><b>{data.catalog.distinct_platforms.length}</b> Active Live Stores</span>
          <span className="stat-chip"><b>≤ ₹3,000</b> Hard Cap</span>
        </div>
      </section>

      <section className="shelf">
        <div className="shelf-head">
          <h2>Shop by Category Hub</h2>
          <span className="shelf-sub">5 curated hubs spanning all 50 platforms (+ Savana)</span>
        </div>
        <div className="hub-grid">
          {(data.category_hubs || []).map((h) => (
            <button key={h.id} className="hub-card" onClick={() => onNav(`/hub/${h.id}`)}>
              <span className="hub-emoji">{h.emoji}</span>
              <div className="hub-title">{h.short_label}</div>
              <div className="hub-desc">{h.description}</div>
              <div className="hub-foot">
                <span>{h.platform_count} brands</span>
                <span>{h.verified_item_count} live →</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="shelf">
        <div className="shelf-head">
          <h2>Shop by Occasion</h2>
          <span className="shelf-sub">12 dedicated sections · 10 outfits planned each</span>
        </div>
        <div className="occasion-grid">
          {data.occasion_sections.map((s) => (
            <button key={s.id} className="occ-card" onClick={() => onNav(`/section/${s.id}`)}>
              <div className="occ-thumb">
                {s.preview_image ? (
                  <img src={assetUrl(s.preview_image)} alt={s.short_label} loading="lazy" />
                ) : (
                  <span className="occ-emoji">{s.emoji}</span>
                )}
                <span className={`occ-live-badge ${s.live_verified ? '' : 'empty'}`}>
                  {s.live_verified}/{s.total_target} LIVE
                </span>
              </div>
              <div className="occ-body">
                <div className="occ-title">{s.short_label}</div>
                <div className="occ-count">{s.live_verified ? 'Browse live looks →' : 'Batch queued'}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="shelf">
        <div className="shelf-head">
          <h2>Shop by Style Vibe</h2>
          <span className="shelf-sub">8 customer personas</span>
        </div>
        <div className="filter-bar">
          <button className={`filter-pill ${persona === 'all' ? 'active' : ''}`} onClick={() => setPersona('all')}>
            All Vibes
          </button>
          {data.customer_personas.map((p) => (
            <button
              key={p.id}
              className={`filter-pill ${persona === p.id ? 'active' : ''}`}
              onClick={() => setPersona(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      <section className="shelf">
        <div className="shelf-head">
          <h2>Filter by Budget Tier</h2>
          <span className="shelf-sub">4 quality-first tiers under ₹3,000</span>
        </div>
        <div className="filter-bar">
          {BUDGET_CHIPS.map(([id, lbl]) => (
            <button
              key={id}
              className={`filter-pill ${budget === id ? 'active' : ''}`}
              onClick={() => setBudget(id)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </section>

      {(shelves.jewellery || []).length > 0 && (
        <section className="shelf">
          <div className="shelf-head">
            <h2>Jewellery &amp; Anti-Tarnish Picks</h2>
            <span className="shelf-sub">Standalone spotlights — zero forced pairing</span>
          </div>
          <div className="store-shelf-grid">
            {shelves.jewellery.slice(0, 4).map((it) => <ItemTile key={it.item_id} item={it} />)}
          </div>
        </section>
      )}

      {(shelves.handbags || []).length > 0 && (
        <section className="shelf">
          <div className="shelf-head">
            <h2>Handbags &amp; Everyday Essentials</h2>
            <span className="shelf-sub">Chumbak, NewMe, Savana &amp; more</span>
          </div>
          <div className="store-shelf-grid">
            {shelves.handbags.slice(0, 4).map((it) => <ItemTile key={it.item_id} item={it} />)}
          </div>
        </section>
      )}

      {(shelves.footwear_active_lounge || []).length > 0 && (
        <section className="shelf">
          <div className="shelf-head">
            <h2>Footwear &amp; Active / Lounge Edit</h2>
            <span className="shelf-sub">Modest thermal/active layers (Blissclub, Enamor) + footwear</span>
          </div>
          <div className="store-shelf-grid">
            {shelves.footwear_active_lounge.slice(0, 4).map((it) => <ItemTile key={it.item_id} item={it} />)}
          </div>
        </section>
      )}

      <section className="shelf">
        <div className="shelf-head">
          <h2>Explore All Styled Looks ({explore.length})</h2>
          <span className="shelf-sub">Showing {Math.min(limit, explore.length)} of {explore.length}</span>
        </div>
        {explore.length > 0 ? (
          <div className="explore-grid">
            {explore.slice(0, limit).map((o) => (
              <LookTile
                key={o.slug}
                outfit={o}
                saved={wishlist.outfits.includes(o.slug)}
                onToggleSave={onToggleOutfit}
                onNav={onNav}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state-box">
            <h3>No styled looks match this filter yet</h3>
            <p>Switch to &ldquo;All Under ₹3,000&rdquo; or check standalone finds in the 50 Brands Directory.</p>
          </div>
        )}
        {explore.length > limit && (
          <div className="load-more-wrap">
            <button className="btn-load-more" onClick={() => setLimit((n) => n + 12)}>Load More</button>
          </div>
        )}
      </section>
    </div>
  );
}
