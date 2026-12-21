import React from 'react';
import { assetUrl } from '../utils/assetUrl.js';

export default function LookCard({ look, saved, onToggleSave, onOpen }) {
  const isForecast = look.trendStage === '2027_FORECAST';
  const brandLine = look.brands.slice(0, 2).join(' · ') + (look.brands.length > 2 ? ` +${look.brands.length - 2}` : '');

  return (
    <article className="look-card" onClick={() => onOpen(look.slug)}>
      <div className="look-img-box">
        <img src={assetUrl(look.image)} alt={look.title} loading="lazy" />
        <span className={`look-tag ${isForecast ? 'forecast' : ''}`}>
          {isForecast ? '2027 Edit' : look.trendTag === "Editor's Pick" ? "Editor's Pick" : 'Trending'}
        </span>
        <button
          className={`wish-btn ${saved ? 'saved' : ''}`}
          aria-label={saved ? 'Remove from saved' : 'Save look'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(look.slug);
          }}
        >
          {saved ? '♥' : '♡'}
        </button>
      </div>
      <div className="look-meta">
        <div className="look-title">{look.title}</div>
        <div className="look-brand">{brandLine}</div>
        <div className="look-price-row">
          <span>₹{Number(look.price).toLocaleString('en-IN')}</span>
          {look.rating ? <span className="rating-chip">★ {look.rating}</span> : null}
        </div>
      </div>
    </article>
  );
}
