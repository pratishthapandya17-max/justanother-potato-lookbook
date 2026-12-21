import React, { useMemo, useRef, useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';
import LookCard from './LookCard.jsx';

const HUB_COVERS = {
  'trendy-genz': '/models/college-campus-02.jpg',
  'affordable-everyday-western': '/models/workwear-office-01.jpg',
  'ethnic-indo-western': '/models/festive-and-ethnic-02.jpg',
  'accessories-jewellery-handbags': '/models/brunch-and-cafe-02.jpg',
  'lingerie-athleisure-footwear': '/models/athleisure-and-lounge-02.jpg',
};

function ShelfRow({ title, subtitle, items }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="store-section">
      <div className="section-head">
        <div>
          <h2 className="section-title">{title}</h2>
          {subtitle ? <p className="section-sub">{subtitle}</p> : null}
        </div>
      </div>
      <div className="h-scroll-row">
        {items.map((it, idx) => (
          <a
            key={`${it.url}-${idx}`}
            href={it.url}
            target="_blank"
            rel="noopener noreferrer"
            className="shelf-card"
          >
            <div className="shelf-img">
              <img src={assetUrl(it.image)} alt={it.name} loading="lazy" />
            </div>
            <div className="look-title">{it.name}</div>
            <div className="look-brand">{it.brand}</div>
            <div className="look-price-row">
              <span>₹{Number(it.price).toLocaleString('en-IN')}</span>
              {it.rating ? <span className="rating-chip">★ {it.rating}</span> : null}
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

export default function StorefrontHome({ data, searchQuery, wishlist, onToggleOutfit, onNav }) {
  const minP = data.priceRange?.min ?? 500;
  const maxP = data.priceRange?.max ?? 10000;
  const stepP = data.priceRange?.step ?? 250;

  const [maxBudget, setMaxBudget] = useState(maxP);
  const [stageFilter, setStageFilter] = useState('ALL'); // ALL | NOW | 2027_FORECAST
  const [sortBy, setSortBy] = useState('featured');
  const gridRef = useRef(null);

  const scrollToLooks = (nextStage) => {
    if (nextStage) setStageFilter(nextStage);
    setTimeout(() => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  };

  const filteredLooks = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    let list = data.looks.filter((look) => {
      if (look.price > maxBudget) return false;
      if (stageFilter !== 'ALL' && look.trendStage !== stageFilter) return false;
      if (q) {
        const hay = [
          look.title,
          look.occasionLabel,
          ...(look.brands || []),
          ...(look.items || []).map((i) => i.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [data.looks, maxBudget, stageFilter, sortBy, searchQuery]);

  const budgetPct = ((maxBudget - minP) / Math.max(1, maxP - minP)) * 100;

  return (
    <div>
      {/* Editorial Hero Banner */}
      <section className="hero-banner">
        <div className="hero-frame">
          <div className="hero-panel">
            <img src={assetUrl('/models/partywear-02.jpg')} alt="Marigold satin lehenga editorial" />
          </div>
          <div className="hero-panel">
            <img src={assetUrl('/models/brunch-and-cafe-02.jpg')} alt="Structured tan satchel editorial" />
          </div>
          <div className="hero-panel">
            <img src={assetUrl('/models/festive-and-ethnic-02.jpg')} alt="Navy chanderi suit set editorial" />
          </div>
          <div className="hero-scrim">
            <span className="hero-eyebrow">New Season Edit</span>
            <h1 className="hero-title">Curated looks for every occasion.</h1>
            <p className="hero-sub">Shop Western, Ethnic, Jewellery & Bags directly from your favourite Indian brands.</p>
            <div className="hero-cta-row">
              <button className="btn-primary" onClick={() => scrollToLooks('ALL')}>Explore Looks</button>
              <button className="btn-outline-light" onClick={() => scrollToLooks('2027_FORECAST')}>2027 Forecast</button>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Category Visual Tiles */}
      <section className="store-section">
        <div className="section-head">
          <div>
            <h2 className="section-title">Shop by Category</h2>
          </div>
        </div>
        <div className="category-grid">
          {data.hubs.map((hub) => (
            <button key={hub.id} className="category-tile" onClick={() => onNav(`/hub/${hub.id}`)}>
              <img src={assetUrl(HUB_COVERS[hub.id] || '/models/partywear-01.jpg')} alt={hub.shortLabel} loading="lazy" />
              <div className="category-tile-overlay">
                <div className="category-tile-name">{hub.shortLabel}</div>
                <div className="category-tile-count">{hub.liveCount} {hub.liveCount === 1 ? 'edit' : 'edits'}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Horizontal Occasion Strip */}
      <section className="store-section">
        <div className="section-head">
          <div>
            <h2 className="section-title">Browse by Occasion</h2>
          </div>
        </div>
        <div className="h-scroll-row">
          {data.occasions
            .filter((o) => o.liveCount > 0)
            .map((occ) => (
              <button key={occ.id} className="occasion-card" onClick={() => onNav(`/section/${occ.id}`)}>
                <div className="occasion-img-wrap">
                  <img src={assetUrl(occ.previewImage || '/models/partywear-01.jpg')} alt={occ.shortLabel} loading="lazy" />
                </div>
                <div className="occasion-name">{occ.shortLabel}</div>
                <div className="occasion-meta">{occ.liveCount} {occ.liveCount === 1 ? 'look' : 'looks'}</div>
              </button>
            ))}
        </div>
      </section>

      {/* Sticky Budget Slider & Filter Dock */}
      <div className="filter-dock" ref={gridRef}>
        <div className="filter-dock-inner">
          <div className="pill-row">
            <button className={`filter-pill ${stageFilter === 'ALL' ? 'active' : ''}`} onClick={() => setStageFilter('ALL')}>
              All
            </button>
            <button className={`filter-pill ${stageFilter === 'NOW' ? 'active' : ''}`} onClick={() => setStageFilter('NOW')}>
              Trending Now
            </button>
            <button
              className={`filter-pill ${stageFilter === '2027_FORECAST' ? 'active' : ''}`}
              onClick={() => setStageFilter('2027_FORECAST')}
            >
              2027 Forecast
            </button>
          </div>

          <div className="budget-slider-group">
            <label className="budget-label" htmlFor="budget-slider">
              Budget <span>₹{maxBudget.toLocaleString('en-IN')}</span>
            </label>
            <input
              id="budget-slider"
              className="budget-range"
              type="range"
              min={minP}
              max={maxP}
              step={stepP}
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #171717 ${budgetPct}%, #eae6e0 ${budgetPct}%)`,
              }}
            />
          </div>

          <div className="filter-right">
            <span className="live-count">{filteredLooks.length} {filteredLooks.length === 1 ? 'look' : 'looks'}</span>
            <select className="sort-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort looks">
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Editorial Look Grid */}
      <section className="store-section" style={{ paddingTop: 26 }}>
        {filteredLooks.length === 0 ? (
          <div className="empty-box">
            <p>No looks match this filter right now.</p>
            <button
              className="btn-ghost"
              style={{ marginTop: 12 }}
              onClick={() => {
                setMaxBudget(maxP);
                setStageFilter('ALL');
              }}
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="look-grid">
            {filteredLooks.map((look) => (
              <LookCard
                key={look.slug}
                look={look}
                saved={wishlist.outfits.includes(look.slug)}
                onToggleSave={onToggleOutfit}
                onOpen={(slug) => onNav(`/look/${slug}`)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Standalone Shelves */}
      <ShelfRow title="Jewellery Picks" subtitle="Antique jhumkas, emerald drops & statement sets." items={data.shelves?.jewellery} />
      <ShelfRow title="Bags & Accessories" subtitle="Structured silhouettes & retro accents." items={data.shelves?.handbags} />
      <ShelfRow title="Footwear & Active" subtitle="Loafers, heels, breathable flares & everyday comfort." items={data.shelves?.activeFootwear} />
    </div>
  );
}
