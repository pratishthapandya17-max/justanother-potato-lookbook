import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import LookCard from './LookCard.jsx';

const PAGE_SIZE = 24;

export default function CatalogPage({ indexData, allLite, wishlist, onToggleSave, onOpenLook, onNav }) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const cat = params.get('category') || '';
  const sub = params.get('sub') || '';
  const moment = params.get('moment') || '';
  const budget = params.get('budget') || '';
  const q = params.get('q') || '';

  const minP = indexData.priceRange?.min ?? 0;
  const maxP = indexData.priceRange?.max ?? 10000;
  const stepP = indexData.priceRange?.step ?? 250;
  const bands = indexData.priceBands || [];

  const [maxBudget, setMaxBudget] = useState(maxP);
  const [sortBy, setSortBy] = useState('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [cat, sub, moment, budget, q]);

  const { catLabel, subLabel } = useMemo(() => {
    let cl = '', sl = '';
    for (const col of indexData.megaMenu || []) {
      for (const grp of col.groups || []) {
        if (grp.slug === cat || grp.category.toLowerCase() === cat.toLowerCase()) cl = grp.category;
        for (const sc of grp.subcategories || []) {
          if (sc.slug === sub || sc.label.toLowerCase() === sub.toLowerCase()) {
            cl = cl || grp.category;
            sl = sc.label;
          }
        }
      }
    }
    return { catLabel: cl || cat, subLabel: sl || sub };
  }, [indexData.megaMenu, cat, sub]);

  const activeBand = bands.find((b) => b.id === budget);

  const looks = useMemo(() => {
    const pool = allLite || indexData.featuredLooks || [];
    let list = pool.filter((l) => {
      if (l.p > maxBudget) return false;
      if (activeBand && (l.p < activeBand.min || l.p > activeBand.max)) return false;
      if (cat && l.c !== cat && !l.c.toLowerCase().includes(cat.toLowerCase())) return false;
      if (sub && l.sc !== sub && !l.sc.toLowerCase().includes(sub.toLowerCase())) return false;
      if (moment) {
        const ml = moment.toLowerCase().replace(/-/g, ' ');
        const hits = (l.m || []).some((m) => m.toLowerCase().includes(ml) || ml.includes(m.toLowerCase()))
          || `${l.c} ${l.sc} ${l.t}`.toLowerCase().includes(ml.split(' ')[0]);
        if (!hits) return false;
      }
      if (q) {
        const ql = q.toLowerCase();
        if (!`${l.t} ${l.b} ${l.c} ${l.sc}`.toLowerCase().includes(ql)) return false;
      }
      return true;
    });
    if (sortBy === 'price-asc') list = [...list].sort((a, b) => a.p - b.p);
    if (sortBy === 'price-desc') list = [...list].sort((a, b) => b.p - a.p);
    return list;
  }, [allLite, indexData.featuredLooks, maxBudget, activeBand, cat, sub, moment, q, sortBy]);

  const heading = subLabel || catLabel || (activeBand ? activeBand.label : '') || moment || (q ? `Search: ${q}` : 'All Looks');
  const shown = looks.slice(0, visibleCount);
  const pct = ((maxBudget - minP) / Math.max(1, maxP - minP)) * 100;

  return (
    <div className="page-wrap">
      <div className="breadcrumb">
        <button onClick={() => onNav('/')}>Shop</button>
        <span>/</span>
        {cat && sub ? (
          <>
            <button onClick={() => onNav(`/catalog?category=${encodeURIComponent(cat)}`)}>{catLabel}</button>
            <span>/</span>
            <span>{subLabel}</span>
          </>
        ) : (
          <span>{heading}</span>
        )}
      </div>

      <div className="section-head" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title">{heading}</h1>
          <p className="section-sub">{looks.length.toLocaleString('en-IN')} {looks.length === 1 ? 'pick' : 'picks'}</p>
        </div>
        <select className="sort-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort looks">
          <option value="featured">Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>

      <div className="filter-dock" style={{ position: 'static', marginTop: 0, marginBottom: 22 }}>
        <div className="filter-dock-inner" style={{ paddingLeft: 0, paddingRight: 0 }}>
          <div className="budget-slider-group">
            <label className="budget-label" htmlFor="cat-budget">
              ₹0 – <span>₹{maxBudget.toLocaleString('en-IN')}</span>
            </label>
            <input
              id="cat-budget"
              className="budget-range"
              type="range"
              min={minP}
              max={maxP}
              step={stepP}
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              style={{ background: `linear-gradient(to right, #171717 ${pct}%, #eae6e0 ${pct}%)` }}
            />
          </div>
          <div className="pill-row">
            {bands.map((b) => (
              <button
                key={b.id}
                className={`band-chip ${activeBand?.id === b.id ? 'active' : ''}`}
                onClick={() => onNav(`/catalog?budget=${b.id}${cat ? `&category=${encodeURIComponent(cat)}` : ''}`)}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="empty-box">
          <p>No looks match this selection yet.</p>
          <button className="btn-ghost" style={{ marginTop: 12 }} onClick={() => onNav('/catalog')}>View all looks</button>
        </div>
      ) : (
        <>
          <div className="look-grid">
            {shown.map((look) => (
              <LookCard
                key={look.id}
                look={look}
                saved={wishlist.outfits.includes(look.id)}
                onToggleSave={onToggleSave}
                onOpen={onOpenLook}
              />
            ))}
          </div>
          {visibleCount < looks.length && (
            <div className="load-more-wrap">
              <button className="btn-ghost" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
                Load More ({(looks.length - visibleCount).toLocaleString('en-IN')} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
