import React, { useMemo, useState } from 'react';
import LookCard from './LookCard.jsx';

export default function HubPage({ data, hubId, wishlist, onToggleOutfit, onNav }) {
  const hub = data.hubs.find((h) => h.id === hubId) || data.hubs[0];
  const [sortBy, setSortBy] = useState('featured');

  const looks = useMemo(() => {
    let list = data.looks.filter((l) => l.hub === hub.id);
    if (sortBy === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [data.looks, hub.id, sortBy]);

  return (
    <div className="page-wrap">
      <div className="breadcrumb">
        <button onClick={() => onNav('/')}>Shop</button>
        <span>/</span>
        <span>{hub.shortLabel}</span>
      </div>
      <div className="section-head" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="section-title">{hub.label}</h1>
          <p className="section-sub">{hub.description}</p>
        </div>
        <select className="sort-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort looks">
          <option value="featured">Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>
      {looks.length === 0 ? (
        <div className="empty-box">
          <p>More edits coming to {hub.shortLabel} soon.</p>
        </div>
      ) : (
        <div className="look-grid">
          {looks.map((look) => (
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
    </div>
  );
}
