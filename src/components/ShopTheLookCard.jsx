import React, { useEffect, useRef, useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';

function inr(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`;
}

function prettySlot(slot) {
  const map = {
    top: 'Top', bottom: 'Bottom', dress: 'Dress', 'co-ord': 'Co-ord',
    saree: 'Saree', 'kurta-set': 'Kurta Set', footwear: 'Shoes',
    handbag: 'Bag', jewellery: 'Jewellery', watch: 'Watch',
    belt: 'Belt', scarf: 'Scarf', hair: 'Hair', charm: 'Charm',
  };
  return map[slot] || slot;
}

/**
 * Starlit Velvet 3:4 Straight Wardrobe Mirror Card (0deg, AI-MODEL PORTRAITS ONLY, zero visible pin badges!).
 * Invisible calibrated bounding-box <a> zones open each exact live ?variant=<id> store page directly.
 */
export default function ShopTheLookCard({ outfit, saved, onToggleSave }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [piecesOpen, setPiecesOpen] = useState(false);
  const popRef = useRef(null);

  const pieces = outfit.pieces || [];
  const hotspots = outfit.hotspots || [];

  useEffect(() => {
    if (!piecesOpen) return;
    const onOutside = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) setPiecesOpen(false);
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setPiecesOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [piecesOpen]);

  return (
    <article className="glam-look-card" data-outfit-id={outfit.id} data-render-type="ai_model">
      <div className="glam-mirror-frame">
        <img
          src={assetUrl(outfit.image)}
          alt={outfit.title}
          className="glam-model-img"
          loading="eager"
          decoding="async"
        />
        <span className="glam-sheen" aria-hidden="true" />

        {/* Invisible Direct-Tap Bounding-Box Garment Zones (ZERO visible dots/numbers at rest!) */}
        {hotspots.map((hs, i) => {
          const p = pieces[hs.piece_index];
          if (!p || !p.url) return null;
          const isHovered = hoveredIdx === i;
          const cx = hs.x_pct + hs.w_pct * 0.5;
          const flipLeft = cx > 55;
          return (
            <a
              key={`${hs.slot}-${i}`}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`glam-hit-zone ${isHovered ? 'is-hovered' : ''}`}
              style={{
                left: `${hs.x_pct}%`,
                top: `${hs.y_pct}%`,
                width: `${hs.w_pct}%`,
                height: `${hs.h_pct}%`,
                zIndex: hs.z || 12,
              }}
              aria-label={`Shop ${prettySlot(hs.slot)}: ${p.brand} ${p.short_title} ${inr(p.price)}`}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(i)}
              onBlur={() => setHoveredIdx(null)}
            >
              {isHovered && (
                <span className={`glam-glass-tag ${flipLeft ? 'flip' : ''}`}>
                  <span className="glam-tag-brand">{p.brand}</span>
                  <span className="glam-tag-name">{p.short_title}</span>
                  <span className="glam-tag-price">{inr(p.price)} ↗</span>
                </span>
              )}
            </a>
          );
        })}
      </div>

      {/* Single Compact Footer Strip INSIDE The Same Card (zero separate piece boxes!) */}
      <div className="glam-card-footer">
        <div className="glam-footer-main">
          <div className="glam-footer-left">
            <h3 className="glam-look-title">{outfit.title}</h3>
            <span className="glam-look-total">
              {inr(outfit.total_price)}
              {outfit.style_tier ? <span className="glam-tier-dot"> · {outfit.style_tier}</span> : null}
            </span>
          </div>

          <div className="glam-footer-right" ref={popRef}>
            <button
              type="button"
              className={`glam-pieces-btn ${piecesOpen ? 'open' : ''}`}
              aria-expanded={piecesOpen}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setPiecesOpen((v) => !v);
              }}
            >
              Pieces ({pieces.length}) ▾
            </button>
            <button
              type="button"
              className={`glam-heart-btn ${saved ? 'saved' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleSave(outfit.id);
              }}
              aria-label={saved ? 'Remove saved look' : 'Save look'}
            >
              {saved ? '♥' : '♡'}
            </button>

            {piecesOpen && (
              <div className="glam-pieces-popover" role="menu" aria-label="Direct links for this look">
                <div className="glam-pop-head">
                  <span>{outfit.store_count} brands · Direct INR links</span>
                </div>
                {pieces.map((p, idx) => (
                  <a
                    key={`${p.id}-${idx}`}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glam-pop-row"
                    role="menuitem"
                  >
                    <span className="glam-pop-slot">{prettySlot(p.slot)}</span>
                    <span className="glam-pop-brand">{p.brand}</span>
                    <span className="glam-pop-price">{inr(p.price)} ↗</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
