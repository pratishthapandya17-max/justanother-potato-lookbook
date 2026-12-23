import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import LookCard from './LookCard.jsx';
import ShopTheLookCard from './ShopTheLookCard.jsx';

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
  { num: '03', name: 'Maker', role: 'Full-body editorial styling' },
  { num: '04', name: 'Checker', role: 'Live INR & modesty audit' },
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
  onNav,
}) {
  const [minPrice, setMinPrice] = useState(ABS_MIN);
  const [maxPrice, setMaxPrice] = useState(ABS_MAX);
  const [stageFilter, setStageFilter] = useState('ALL');
  const [selectedDate, setSelectedDate] = useState('ALL');
  const [sortBy, setSortBy] = useState('featured');
  const [visibleCount, setVisibleCount] = useState(CHUNK);
  const dropRef = useRef(null);
  const sentinelRef = useRef(null);

  const defMin = useDeferredValue(minPrice);
  const defMax = useDeferredValue(maxPrice);

  const pool = allLite && allLite.length > 0 ? allLite : (indexData.featuredLooks || []);
  const dateGroups = useMemo(() => {
    if (Array.isArray(dailyDrops?.drops_by_date) && dailyDrops.drops_by_date.length > 0) {
      return dailyDrops.drops_by_date;
    }
    if (Array.isArray(dailyDrops?.outfits) && dailyDrops.outfits.length > 0) {
      return [{ date: dailyDrops.date || '2026-12-23', label: 'WEDNESDAY · 23 DECEMBER 2026', short_label: '23 Dec', outfit_count: dailyDrops.outfits.length, outfits: dailyDrops.outfits }];
    }
    return [];
  }, [dailyDrops]);

  const shownGroups = useMemo(() => {
    if (selectedDate === 'ALL') return dateGroups;
    return dateGroups.filter((g) => g.date === selectedDate);
  }, [dateGroups, selectedDate]);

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
      {/* Compact Glam Closet Hero */}
      <section className="glam-hero">
        <div className="glam-hero-inner">
          <div>
            <span className="glam-hero-eyebrow">MIDNIGHT STARLIGHT · DAILY EDIT</span>
            <h1 className="glam-hero-title">
              Today&rsquo;s Five. <em>Styled Sharp.</em>
            </h1>
            <div className="glam-hero-stats">
              <span className="glam-stat-pill">{dailyDrops?.total_outfits || 5} New Looks</span>
              <span className="glam-stat-pill">High-Low INR</span>
              <span className="glam-stat-pill">{pool.length.toLocaleString('en-IN')} Synced Pieces</span>
            </div>
          </div>
          <button
            type="button"
            className="glam-cta-btn"
            onClick={() => dropRef.current?.scrollIntoView({ behavior: 'smooth' })}
          >
            Shop Today&rsquo;s Drop →
          </button>
        </div>
      </section>

      {/* Date-Grouped Today's Drop */}
      {dateGroups.length > 0 && (
        <section className="store-section glam-drop-section" ref={dropRef}>
          <div className="glam-drop-toolbar">
            <div className="glam-date-bar" role="tablist" aria-label="Filter drops by date">
              <button
                type="button"
                className={`glam-date-chip ${selectedDate === 'ALL' ? 'active' : ''}`}
                onClick={() => setSelectedDate('ALL')}
              >
                All Dates
              </button>
              {dateGroups[0] && (
                <button
                  type="button"
                  className={`glam-date-chip ${selectedDate === dateGroups[0].date ? 'active' : ''}`}
                  onClick={() => setSelectedDate(dateGroups[0].date)}
                >
                  Today
                </button>
              )}
              {dateGroups.map((g) => (
                <button
                  key={g.date}
                  type="button"
                  className={`glam-date-chip ${selectedDate === g.date ? 'active' : ''}`}
                  onClick={() => setSelectedDate(g.date)}
                >
                  {g.short_label || g.date}
                </button>
              ))}
            </div>
            {onNav && (
              <button type="button" className="glam-outline-btn" onClick={() => onNav('/category/todays-drop')}>
                Full Drop Archive →
              </button>
            )}
          </div>

          <p className="glam-tap-cue">Tap directly on any garment to shop it.</p>

          {shownGroups.map((group) => (
            <div key={group.date} className="glam-date-group">
              <div className="glam-date-divider">
                <h2 className="glam-date-heading">{group.label || group.date}</h2>
                <span className="glam-gold-rule" aria-hidden="true" />
                <span className="glam-looks-pill">{group.outfit_count} Curated Looks</span>
              </div>
              <div className="glam-looks-grid">
                {(group.outfits || []).map((outfit) => (
                  <ShopTheLookCard
                    key={outfit.id}
                    outfit={outfit}
                    saved={(wishlist.outfits || []).includes(outfit.id)}
                    onToggleSave={onToggleSave}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Glossy ₹0–₹10,000 Budget Slider & Filter Dock */}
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

      {/* Deep Wine Atelier Strip (01–05) */}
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
