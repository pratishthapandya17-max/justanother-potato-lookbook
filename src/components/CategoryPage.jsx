import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { findCategory, findSubcategory } from '../data/categories.js';
import LookCard from './LookCard.jsx';
import ShopTheLookCard from './ShopTheLookCard.jsx';

const PAGE_SIZE = 48;

export default function CategoryPage({
  indexData,
  allLite,
  dailyDrops,
  loadShard,
  wishlist,
  onToggleSave,
  onOpenLook,
  onNav,
}) {
  const { cat, sub } = useParams();
  const [shardItems, setShardItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState('ALL');
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(10000);
  const [sortBy, setSortBy] = useState('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const isTodaysDrop = cat === 'todays-drop';
  const catMeta = (indexData.categories || []).find((c) => c.slug === cat) || findCategory(cat);
  const subMeta = catMeta?.subcategories?.find((s) => s.slug === sub) || findSubcategory(cat, sub);

  useEffect(() => {
    let alive = true;
    setVisibleCount(PAGE_SIZE);
    if (isTodaysDrop) {
      setShardItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    loadShard(cat).then((items) => {
      if (alive) {
        setShardItems(Array.isArray(items) ? items : []);
        setLoading(false);
      }
    });
    return () => { alive = false; };
  }, [cat, sub, isTodaysDrop, loadShard]);

  // Date-grouped Today's Drop archive (newest date first!)
  if (isTodaysDrop) {
    const dateGroups = Array.isArray(dailyDrops?.drops_by_date) && dailyDrops.drops_by_date.length > 0
      ? dailyDrops.drops_by_date
      : (dailyDrops?.outfits?.length
          ? [{ date: dailyDrops.date || '2026-12-23', label: 'WEDNESDAY · 23 DECEMBER 2026', short_label: '23 Dec', outfit_count: dailyDrops.outfits.length, outfits: dailyDrops.outfits }]
          : []);
    const shownGroups = selectedDate === 'ALL' ? dateGroups : dateGroups.filter((g) => g.date === selectedDate);

    return (
      <div className="page-wrap">
        <div className="back-home-row">
          <button type="button" className="back-home-tab" onClick={() => onNav('/')}>← Back to Home</button>
          <div className="breadcrumb" style={{ marginBottom: 0 }}>
            <button type="button" onClick={() => onNav('/')}>Home</button>
            <span>/</span>
            <span>Today&rsquo;s Drop</span>
          </div>
        </div>

        <div className="glam-section-head" style={{ marginBottom: 18 }}>
          <div>
            <h1 className="glam-section-title" style={{ fontSize: 'clamp(30px, 4vw, 42px)' }}>Today&rsquo;s Drop</h1>
            <p className="glam-section-sub">Date-grouped rolling archive · Newest looks first</p>
          </div>
        </div>

        <div className="glam-date-bar" style={{ marginBottom: 12 }}>
          <button type="button" className={`glam-date-chip ${selectedDate === 'ALL' ? 'active' : ''}`} onClick={() => setSelectedDate('ALL')}>All Dates</button>
          {dateGroups[0] && (
            <button type="button" className={`glam-date-chip ${selectedDate === dateGroups[0].date ? 'active' : ''}`} onClick={() => setSelectedDate(dateGroups[0].date)}>Today</button>
          )}
          {dateGroups.map((g) => (
            <button key={g.date} type="button" className={`glam-date-chip ${selectedDate === g.date ? 'active' : ''}`} onClick={() => setSelectedDate(g.date)}>
              {g.short_label || g.date}
            </button>
          ))}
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
      </div>
    );
  }

  // All 7 Closet Categories (auto-synced drop pieces + standalone finds, ZERO duplicates!)
  const piecePool = useMemo(() => {
    const base = shardItems.length > 0
      ? shardItems.map((it) => ({
          id: it.slug,
          t: it.t,
          b: Array.isArray(it.b) ? it.b[0] : it.b,
          p: it.p,
          c: it.c,
          sc: it.sc,
          img: it.img,
          u: it.items?.[0]?.url || '',
          ts: it.trendStage === '2027_FORECAST' ? 'F' : 'N',
          dd: it.drop_date || '',
          pc: 1,
        }))
      : (allLite || []).filter((x) => x.c === cat);

    let filtered = base.filter((it) => {
      if (sub && it.sc !== sub) return false;
      const p = Number(it.p);
      if (Number.isNaN(p) || p < minPrice || p > maxPrice) return false;
      return true;
    });
    if (sortBy === 'price-asc') filtered = [...filtered].sort((a, b) => Number(a.p) - Number(b.p));
    if (sortBy === 'price-desc') filtered = [...filtered].sort((a, b) => Number(b.p) - Number(a.p));
    return filtered;
  }, [shardItems, allLite, cat, sub, minPrice, maxPrice, sortBy]);

  const activeSubcategories = (catMeta?.subcategories || []).filter(
    (s) => (s.liveCount === undefined ? true : s.liveCount > 0)
  );
  const shownPieces = piecePool.slice(0, visibleCount);
  const heading = subMeta?.label || catMeta?.label || cat;

  return (
    <div className="page-wrap">
      <div className="back-home-row">
        <button type="button" className="back-home-tab" onClick={() => onNav('/')}>← Back to Home</button>
        <div className="breadcrumb" style={{ marginBottom: 0 }}>
          <button type="button" onClick={() => onNav('/')}>Home</button>
          <span>/</span>
          {sub ? (
            <>
              <button type="button" onClick={() => onNav(`/category/${cat}`)}>{catMeta?.label || cat}</button>
              <span>/</span>
              <span>{heading}</span>
            </>
          ) : (
            <span>{heading}</span>
          )}
        </div>
      </div>

      <div className="section-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 className="glam-section-title" style={{ fontSize: 'clamp(28px, 3.6vw, 38px)' }}>{heading}</h1>
          <p className="glam-section-sub">{piecePool.length.toLocaleString('en-IN')} curated pieces</p>
        </div>
        <select className="sort-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort pieces">
          <option value="featured">Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>

      {activeSubcategories.length > 0 && (
        <div className="cat-chip-row">
          <button type="button" className={`band-chip ${!sub ? 'active' : ''}`} onClick={() => onNav(`/category/${cat}`)}>
            All {catMeta?.label || cat}
          </button>
          {activeSubcategories.map((sc) => (
            <button key={sc.slug} type="button" className={`band-chip ${sub === sc.slug ? 'active' : ''}`} onClick={() => onNav(`/category/${cat}/${sc.slug}`)}>
              {sc.label}{sc.liveCount ? ` (${sc.liveCount})` : ''}
            </button>
          ))}
        </div>
      )}

      <section className="cat-section-block" style={{ marginTop: 18 }}>
        <div className="cat-block-head">
          <h2 className="glam-section-title" style={{ fontSize: 22 }}>All Pieces</h2>
          <div className="cat-inline-range">
            <span>₹</span>
            <input type="number" className="num-inp" min={0} max={maxPrice} step={100} value={minPrice} onChange={(e) => setMinPrice(Math.max(0, Math.min(Number(e.target.value) || 0, maxPrice)))} aria-label="Min price" />
            <span>–</span>
            <span>₹</span>
            <input type="number" className="num-inp" min={minPrice} max={10000} step={100} value={maxPrice} onChange={(e) => setMaxPrice(Math.min(10000, Math.max(Number(e.target.value) || 0, minPrice)))} aria-label="Max price" />
            <button type="button" className="band-chip" onClick={() => { setMinPrice(350); setMaxPrice(1000); }}>₹350–₹1,000</button>
            {(minPrice > 0 || maxPrice < 10000) && (
              <button type="button" className="band-chip" onClick={() => { setMinPrice(0); setMaxPrice(10000); }}>Reset</button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="state-screen" style={{ minHeight: 200 }}><div className="loader-dot" /><p>Loading…</p></div>
        ) : shownPieces.length === 0 ? (
          <div className="empty-box">
            <p>No pieces match this filter right now.</p>
            <button type="button" className="btn-ghost" style={{ marginTop: 12 }} onClick={() => { setMinPrice(0); setMaxPrice(10000); }}>Reset price filter</button>
          </div>
        ) : (
          <>
            <div className="look-grid">
              {shownPieces.map((look) => (
                <LookCard
                  key={look.id}
                  look={look}
                  saved={(wishlist.outfits || []).includes(look.id)}
                  onToggleSave={onToggleSave}
                  onOpen={onOpenLook}
                />
              ))}
            </div>
            {visibleCount < piecePool.length && (
              <div className="load-more-wrap">
                <button type="button" className="glam-outline-btn" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
                  Load More ({(piecePool.length - visibleCount).toLocaleString('en-IN')} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
