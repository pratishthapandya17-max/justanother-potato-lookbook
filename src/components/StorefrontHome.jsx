import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';
import LookCard from './LookCard.jsx';

const CHUNK = 48;
const ABS_MIN = 0;
const ABS_MAX = 10000;
const STEP = 100;

const COL_COVERS = {
  discover: '/models/partywear-01.jpg',
  'modern-desi': '/models/wedding-guest-02.jpg',
  'everyday-runway': '/models/winter-edits-02.jpg',
  'active-and-shoes': '/models/blissclub-pleated-korean-pant-03.jpg',
  'bags-jewels-addons': '/models/accessorize-glamora-sling-03.jpg',
};

const QUICK_CHIPS = [
  { label: 'Under ₹1k', min: 0, max: 1000 },
  { label: '₹1k–₹3k', min: 1000, max: 3000 },
  { label: '₹3k–₹6k', min: 3000, max: 6000 },
  { label: '₹6k–₹10k', min: 6000, max: 10000 },
];

export default function StorefrontHome({ indexData, allLite, searchQuery, wishlist, onToggleSave, onOpenLook, onNav }) {
  const megaCols = indexData.megaMenu || [];
  const [minPrice, setMinPrice] = useState(ABS_MIN);
  const [maxPrice, setMaxPrice] = useState(ABS_MAX);
  const [stageFilter, setStageFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('featured');
  const [visibleCount, setVisibleCount] = useState(CHUNK);
  const gridRef = useRef(null);
  const sentinelRef = useRef(null);

  const defMin = useDeferredValue(minPrice);
  const defMax = useDeferredValue(maxPrice);

  // Full master catalog on `/` (no 48/60-card cap!)
  const pool = allLite && allLite.length > 0 ? allLite : (indexData.featuredLooks || []);

  // Reset pagination whenever slider, stage, sort, or search changes
  useEffect(() => { setVisibleCount(CHUNK); }, [defMin, defMax, stageFilter, sortBy, searchQuery]);

  // Filter ENTIRE master array FIRST, THEN slice visible chunk!
  const filteredLooks = useMemo(() => {
    const lo = Math.min(Number(defMin) || 0, Number(defMax) || ABS_MAX);
    const hi = Math.max(Number(defMin) || 0, Number(defMax) || ABS_MAX);
    const q = (searchQuery || '').trim().toLowerCase();
    let list = pool.filter((look) => {
      const p = Number(look.p);
      if (Number.isNaN(p) || p < lo || p > hi) return false;
      if (stageFilter !== 'ALL' && look.ts !== stageFilter) return false;
      if (q && !`${look.t} ${look.b} ${look.c} ${look.sc}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sortBy === 'price-asc') list = [...list].sort((a, b) => Number(a.p) - Number(b.p));
    if (sortBy === 'price-desc') list = [...list].sort((a, b) => Number(b.p) - Number(a.p));
    return list;
  }, [pool, defMin, defMax, stageFilter, sortBy, searchQuery]);

  // Progressive infinite scroll via IntersectionObserver
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((n) => (n < filteredLooks.length ? n + CHUNK : n));
        }
      },
      { rootMargin: '500px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [filteredLooks.length]);

  const shownLooks = filteredLooks.slice(0, visibleCount);
  const loPct = (minPrice / ABS_MAX) * 100;
  const hiPct = (maxPrice / ABS_MAX) * 100;
  const resetFilters = () => { setMinPrice(ABS_MIN); setMaxPrice(ABS_MAX); setStageFilter('ALL'); setSortBy('featured'); };

  return (
    <div>
      {/* Editorial Hero */}
      <section className="hero-banner">
        <div className="hero-frame">
          <div className="hero-panel"><img src={assetUrl('/models/winter-edits-02.jpg')} alt="Belted espresso faux-leather trench coat" /></div>
          <div className="hero-panel"><img src={assetUrl('/models/wedding-guest-02.jpg')} alt="Emerald gotapatti cotton suit set" /></div>
          <div className="hero-panel"><img src={assetUrl('/models/accessorize-glamora-sling-03.jpg')} alt="Burgundy gold-buckle sling bag" /></div>
          <div className="hero-scrim">
            <span className="hero-eyebrow">New Season Edit</span>
            <h1 className="hero-title">Curated style, all in one place.</h1>
            <p className="hero-sub">Tap any piece to open the exact brand product page directly.</p>
            <div className="hero-cta-row">
              <button className="btn-primary" onClick={() => gridRef.current?.scrollIntoView({ behavior: 'smooth' })}>
                Explore {pool.length.toLocaleString('en-IN')} Items
              </button>
              <button className="btn-outline-light" onClick={() => { setStageFilter('F'); gridRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>
                2027 Forecast
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Mega-Menu Column Visual Tiles (NO Browse by Occasion!) */}
      <section className="store-section">
        <div className="section-head"><h2 className="section-title">Shop by Category</h2></div>
        <div className="category-grid">
          {megaCols.map((col) => {
            const firstSlug = col.groups[0]?.slug || '';
            const count = col.groups.reduce((acc, g) => acc + (g.liveCount || 0), 0);
            return (
              <button key={col.id} className="category-tile" onClick={() => onNav(`/catalog?category=${encodeURIComponent(firstSlug)}`)}>
                <img src={assetUrl(COL_COVERS[col.id] || '/models/partywear-01.jpg')} alt={col.label} loading="lazy" />
                <div className="category-tile-overlay">
                  <div className="category-tile-name">{col.label}</div>
                  <div className="category-tile-count">{count.toLocaleString('en-IN')} picks</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sticky Dual-Handle ₹0–₹10,000 Budget Slider & Filter Dock */}
      <div className="filter-dock" ref={gridRef}>
        <div className="filter-dock-inner">
          <div className="pill-row">
            <button className={`filter-pill ${stageFilter === 'ALL' ? 'active' : ''}`} onClick={() => setStageFilter('ALL')}>All</button>
            <button className={`filter-pill ${stageFilter === 'N' ? 'active' : ''}`} onClick={() => setStageFilter('N')}>Trending</button>
            <button className={`filter-pill ${stageFilter === 'F' ? 'active' : ''}`} onClick={() => setStageFilter('F')}>2027 Edit</button>
          </div>

          <div className="dual-slider-wrap">
            <div className="min-max-inputs">
              <span>₹</span>
              <input
                type="number"
                className="num-inp"
                min={ABS_MIN}
                max={maxPrice}
                step={STEP}
                value={minPrice}
                aria-label="Minimum price"
                onChange={(e) => setMinPrice(Math.max(ABS_MIN, Math.min(Number(e.target.value) || 0, maxPrice)))}
              />
              <span>–</span>
              <span>₹</span>
              <input
                type="number"
                className="num-inp"
                min={minPrice}
                max={ABS_MAX}
                step={STEP}
                value={maxPrice}
                aria-label="Maximum price"
                onChange={(e) => setMaxPrice(Math.min(ABS_MAX, Math.max(Number(e.target.value) || 0, minPrice)))}
              />
            </div>
            <div className="dual-track-box">
              <div className="dual-track-bg" />
              <div className="dual-track-fill" style={{ left: `${loPct}%`, width: `${Math.max(0, hiPct - loPct)}%` }} />
              <input
                id="range-min"
                className="dual-range"
                type="range"
                min={ABS_MIN}
                max={ABS_MAX}
                step={STEP}
                value={minPrice}
                aria-label="Minimum budget slider"
                onChange={(e) => setMinPrice(Math.min(Number(e.target.value), maxPrice))}
              />
              <input
                id="range-max"
                className="dual-range"
                type="range"
                min={ABS_MIN}
                max={ABS_MAX}
                step={STEP}
                value={maxPrice}
                aria-label="Maximum budget slider"
                onChange={(e) => setMaxPrice(Math.max(Number(e.target.value), minPrice))}
              />
            </div>
          </div>

          <div className="filter-right">
            <span className="live-count">
              Showing {shownLooks.length.toLocaleString('en-IN')} of {filteredLooks.length.toLocaleString('en-IN')} items
            </span>
            <select className="sort-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort looks">
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>
        <div className="band-row">
          {QUICK_CHIPS.map((ch) => (
            <button
              key={ch.label}
              className={`band-chip ${minPrice === ch.min && maxPrice === ch.max ? 'active' : ''}`}
              onClick={() => { setMinPrice(ch.min); setMaxPrice(ch.max); }}
            >
              {ch.label}
            </button>
          ))}
          {(minPrice > 0 || maxPrice < ABS_MAX || stageFilter !== 'ALL') && (
            <button className="band-chip" onClick={resetFilters}>Reset</button>
          )}
        </div>
      </div>

      {/* Main Progressive Look Grid (ALL active products reachable!) */}
      <section className="store-section" style={{ paddingTop: 26 }}>
        {shownLooks.length === 0 ? (
          <div className="empty-box">
            <p>No items match ₹{minPrice.toLocaleString('en-IN')}–₹{maxPrice.toLocaleString('en-IN')}.</p>
            <button className="btn-ghost" style={{ marginTop: 12 }} onClick={resetFilters}>Reset filters</button>
          </div>
        ) : (
          <>
            <div className="look-grid">
              {shownLooks.map((look) => (
                <LookCard
                  key={look.id}
                  look={look}
                  saved={wishlist.outfits.includes(look.id)}
                  onToggleSave={onToggleSave}
                  onOpen={onOpenLook}
                />
              ))}
            </div>
            <div ref={sentinelRef} className="scroll-sentinel" />
            {visibleCount < filteredLooks.length && (
              <div className="load-more-wrap">
                <button className="btn-ghost" onClick={() => setVisibleCount((n) => n + CHUNK)}>
                  Load More ({(filteredLooks.length - visibleCount).toLocaleString('en-IN')} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
