import React from 'react';
import { cdnSized } from '../utils/assetUrl.js';

export default function LookCard({ look, saved, onToggleSave, onOpen }) {
  const isForecast = look.ts === 'F';
  const isSingleDirect = Number(look.pc || 1) === 1 && /^https?:\/\//i.test(look.u || '');
  const dropTag = look.dd ? `In ${look.dd.slice(8, 10)} Dec Drop` : '';
  const tag = dropTag || (isForecast ? '2027 Edit' : Number(look.pc || 1) >= 2 ? 'Full Fit' : 'Trending');
  const priceNum = Number(look.p) || 0;

  const handleHeart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleSave(look.id);
  };

  const inner = (
    <>
      <div className="look-img-box">
        <img src={cdnSized(look.img, 600)} alt={look.t} loading="lazy" decoding="async" />
        <span className={`look-tag ${dropTag ? 'in-drop' : isForecast ? 'forecast' : ''}`}>{tag}</span>
        {isSingleDirect && <span className="direct-badge">Shop on {look.b} ↗</span>}
        <button
          type="button"
          className={`wish-btn ${saved ? 'saved' : ''}`}
          aria-label={saved ? 'Remove from saved' : 'Save look'}
          onClick={handleHeart}
        >
          {saved ? '♥' : '♡'}
        </button>
      </div>
      <div className="look-meta">
        <div className="look-title">{look.t}</div>
        <div className="look-brand">{look.b}</div>
        <div className="look-price-row">
          <span>₹{priceNum.toLocaleString('en-IN')}</span>
          {look.r ? <span className="rating-chip">★ {look.r}</span> : null}
        </div>
      </div>
    </>
  );

  // Single-product cards navigate DIRECTLY to the real store product page (?variant=<id>)!
  if (isSingleDirect) {
    return (
      <a
        href={look.u}
        target="_blank"
        rel="noopener noreferrer"
        className="look-card"
      >
        {inner}
      </a>
    );
  }

  // Multi-piece Full Fits bundles open the quick-shop page with all piece links
  return (
    <article className="look-card" onClick={() => onOpen(look.id, look.c)}>
      {inner}
    </article>
  );
}
