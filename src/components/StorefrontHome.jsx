import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import LookCard from './LookCard.jsx';
import ShopTheLookCard from './ShopTheLookCard.jsx';
import MobileCategoryGrid from './MobileCategoryGrid.jsx';

const CHUNK = 48;
const ABS_MIN = 0;
const ABS_MAX = 10000;
const STEP = 100;

const QUICK_CHIPS = [
  { label: '₹350–₹1,000', min: 350, max: 1000 },
  { label: '₹1k–₹3k', min: 1000, max: 3000 },
  { label: '₹3k–₹6k', min: 3000, max: 6000 },
  { label: '₹6k–₹10k', min: 6000, max: 10000 },
  { label: 'All', min: 0, max: 10000 },
];

const ATELIER_TEAM = [
  { num: '01', name: 'Scout', role: '30-day trend radar' },
  { num: '02', name: 'Picker', role: 'High-low brand mixing' },
  { num: '03', name: 'Maker', role: 'Editorial outfit styling' },
  { num: '04', name: 'Checker', role: 'Live INR & trend audit' },
  { num: '05', name: 'Poster', role: 'Daily 8 AM closet drop' },
];

export default function StorefrontHome({
  indexData,
  allLite,
  dailyDrops,
  searchQuery,
  wishlist,
  onToggleSave,
  onOpenLook,
}) {
  const [minPrice, setMinPrice] = useState(ABS_MIN);
  const [maxPrice, setMaxPrice] = useState(ABS_MAX);
  const [stageFilter, setStageFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('featured');
  const [visibleCount, setVisibleCount] = useState(CHUNK);
  const sentinelRef = useRef(null);

  const defMin = useDeferredValue(minPrice);
  const defMax = useDeferredValue(maxPrice);

  const pool = allLite && allLite.length > 0 ? allLite : (indexData.featuredLooks || []);

  // STRICTLY today's newest date group ONLY (max 5 outfits — ZERO past drops on Home `/`)!
  const todayGroup = useMemo(() => {
    const groups = Array.isArray(dailyDrops?.drops_by_date) && dailyDrops.drops_by_date.length > 0
      ? [...dailyDrops.drops_by_date].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      : [];
    if (groups.length > 0) {
      const latest = groups[0];
      const latestFive = (latest.outfits || []).slice(0, 5);
      return { ...latest, outfit_count: latestFive.length, outfits: latestFive };
    }
    if (Array.isArray(dailyDrops?.outfits) && dailyDrops.outfits.length > 0) {
      const five = dailyDrops.outfits.slice(0, 5);
      return { date: dailyDrops.date || '', label: dailyDrops.date || '', outfit_count: five.length, outfits: five };
    }
    return null;
  }, [dailyDrops]);

  useEffect(() => { setVisibleCount(CHUNK); }, [defMin, defMax, stageFilter, sortBy, searchQuery]);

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
    <div className="glam-home">
      {/* Dreamy Starlit Velvet Hero (clean — zero CTA button, zero "New Looks" pill!) */}
      <section className="glam-hero">
        <div className="velvet-stars" aria-hidden="true">
          <span className="v-star s1">✦</span>
          <span className="v-star s2">✦</span>
          <span className="v-star s3">✧</span>
          <span className="v-star s4">✦</span>
          <span className="v-star s5">✧</span>
          <span className="v-star s6">✦</span>
        </div>
        <div className="glam-hero-inner">
          <div>
            <span className="glam-hero-eyebrow">STOP SCROLLING · START WEARING</span>
            <h1 className="glam-hero-title">
              Your Dream Closet. <em>Styled Every Morning.</em>
            </h1>
            <p className="glam-hero-sub">
              Five full outfits styled across 50+ stores every single day&mdash;because scrolling ten shopping apps is so last season.
            </p>
            <div className="glam-hero-stats">
              <span className="glam-stat-pill">High-Low INR</span>
              <span className="glam-stat-pill">{pool.length.toLocaleString('en-IN')} Synced Pieces</span>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile-Only 4x2 Category Icon Grid (display:none on desktop >= 769px) */}
      <MobileCategoryGrid indexData={indexData} />

      {/* STRICTLY Today's Latest 5 Outfits ONLY (no date tabs, no archive button, no past days on /) */}
      {todayGroup && todayGroup.outfits.length > 0 && (
        <section className="store-section glam-drop-section">
          <p className="glam-tap-cue">Tap directly on any garment to shop it.</p>

          <div className="glam-date-group">
            <div className="glam-date-divider">
              <h2 className="glam-date-heading">{todayGroup.label || todayGroup.date}</h2>
              <span className="glam-gold-rule" aria-hidden="true" />
              <span className="glam-looks-pill">{todayGroup.outfit_count} Curated Looks</span>
            </div>
            <div className="glam-looks-grid">
              {todayGroup.outfits.map((outfit) => (
                <ShopTheLookCard
                  key={outfit.id}
                  outfit={outfit}
                  saved={(wishlist.outfits || []).includes(outfit.id)}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Starlit Rose-Quartz ₹0–₹10,000 Budget Slider & Filter Dock */}
      <div className="filter-dock glam-dock">
        <div className="filter-dock-inner">
          <div className="pill-row">
            <button type="button" className={`filter-pill ${stageFilter === 'ALL' ? 'active' : ''}`} onClick={() => setStageFilter('ALL')}>All</button>
            <button type="button" className={`filter-pill ${stageFilter === 'N' ? 'active' : ''}`} onClick={() => setStageFilter('N')}>Trending</button>
            <button type="button" className={`filter-pill ${stageFilter === 'F' ? 'active' : ''}`} onClick={() => setStageFilter('F')}>2027 Edit</button>
          </div>

          <div className="dual-slider-wrap">
            <div className="min-max-inputs">
              <span>₹</span>
              <input type="number" className="num-inp" min={ABS_MIN} max={maxPrice} step={STEP} value={minPrice} aria-label="Minimum price" onChange={(e) => setMinPrice(Math.max(ABS_MIN, Math.min(Number(e.target.value) || 0, maxPrice)))} />
              <span>–</span>
              <span>₹</span>
              <input type="number" className="num-inp" min={minPrice} max={ABS_MAX} step={STEP} value={maxPrice} aria-label="Maximum price" onChange={(e) => setMaxPrice(Math.min(ABS_MAX, Math.max(Number(e.target.value) || 0, minPrice)))} />
            </div>
            <div className="dual-track-box">
              <div className="dual-track-bg" />
              <div className="dual-track-fill" style={{ left: `${loPct}%`, width: `${Math.max(0, hiPct - loPct)}%` }} />
              <input id="range-min" className="dual-range" type="range" min={ABS_MIN} max={ABS_MAX} step={STEP} value={minPrice} aria-label="Minimum budget slider" onChange={(e) => setMinPrice(Math.min(Number(e.target.value), maxPrice))} />
              <input id="range-max" className="dual-range" type="range" min={ABS_MIN} max={ABS_MAX} step={STEP} value={maxPrice} aria-label="Maximum budget slider" onChange={(e) => setMaxPrice(Math.max(Number(e.target.value), minPrice))} />
            </div>
          </div>

          <div className="filter-right">
            <span className="live-count">
              {shownLooks.length.toLocaleString('en-IN')} of {filteredLooks.length.toLocaleString('en-IN')} pieces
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
              type="button"
              className={`band-chip ${minPrice === ch.min && maxPrice === ch.max ? 'active' : ''}`}
              onClick={() => { setMinPrice(ch.min); setMaxPrice(ch.max); }}
            >
              {ch.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Synced Catalog Grid */}
      <section className="store-section" style={{ paddingTop: 28 }}>
        <div className="glam-section-head">
          <h2 className="glam-section-title">The Complete Closet</h2>
          <span className="glam-section-sub">Auto-synced daily drops &amp; fresh finds</span>
        </div>
        {shownLooks.length === 0 ? (
          <div className="empty-box">
            <p>No pieces match ₹{minPrice.toLocaleString('en-IN')}–₹{maxPrice.toLocaleString('en-IN')}.</p>
            <button type="button" className="btn-ghost" style={{ marginTop: 12 }} onClick={resetFilters}>Reset filters</button>
          </div>
        ) : (
          <>
            <div className="look-grid">
              {shownLooks.map((look) => (
                <LookCard
                  key={look.id}
                  look={look}
                  saved={(wishlist.outfits || []).includes(look.id)}
                  onToggleSave={onToggleSave}
                  onOpen={onOpenLook}
                />
              ))}
            </div>
            <div ref={sentinelRef} className="scroll-sentinel" />
            {visibleCount < filteredLooks.length && (
              <div className="load-more-wrap">
                <button type="button" className="glam-outline-btn" onClick={() => setVisibleCount((n) => n + CHUNK)}>
                  Load More ({(filteredLooks.length - visibleCount).toLocaleString('en-IN')} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Starlit Velvet Atelier Strip (01–05) */}
      <section className="glam-atelier-strip" aria-label="Curator Atelier">
        <div className="glam-atelier-inner">
          {ATELIER_TEAM.map((t) => (
            <div key={t.num} className="glam-atelier-item">
              <span className="glam-atelier-num">{t.num}</span>
              <div>
                <div className="glam-atelier-name">{t.name}</div>
                <div className="glam-atelier-role">{t.role}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
