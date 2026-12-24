import React, { useEffect, useRef, useState } from 'react';
import { assetUrl, cdnSized } from '../utils/assetUrl.js';

function inr(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`;
}

function prettySlot(slot) {
  const map = {
    top: 'Top', bottom: 'Bottom', dress: 'Dress', 'co-ord': 'Co-ord',
    saree: 'Saree', 'kurta-set': 'Kurta Set', footwear: 'Shoes',
    handbag: 'Bag', jewellery: 'Jewellery', watch: 'Watch',
    belt: 'Belt', scarf: 'Scarf', hair: 'Hair',
  };
  return map[slot] || slot;
}

/**
 * Midnight Royal 3:4 Straight Wardrobe Mirror Card (0deg, zero visible pin badges!).
 * Supports BOTH:
 *   - `render_type === 'ai_model'`        -> full-body virtual model portrait + calibrated invisible bounding boxes
 *   - `render_type === 'curated_lookbook'` -> ₹0 free unified editorial bento grid of real HTTPS product photos
 *                                             inside ONE Midnight Royal frame + #D4A44A hairline dividers
 */
export default function ShopTheLookCard({ outfit, saved, onToggleSave }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [piecesOpen, setPiecesOpen] = useState(false);
  const popRef = useRef(null);

  const pieces = outfit.pieces || [];
  const hotspots = outfit.hotspots || [];
  const isLookbook = outfit.render_type === 'curated_lookbook';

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
    <article className={`glam-look-card ${isLookbook ? 'is-lookbook' : ''}`} data-outfit-id={outfit.id} data-render-type={outfit.render_type || 'ai_model'}>
      <div className="glam-mirror-frame">
        {isLookbook ? (
          <div className={`glam-bento count-${Math.min(Math.max(pieces.length, 4), 6)}`} aria-label={outfit.title}>
            {pieces.slice(0, 6).map((p, idx) => (
              <div key={`${p.id || idx}-bg`} className={`glam-bento-cell cell-${idx}`}>
                <img
                  src={cdnSized(p.image, idx === 0 ? 720 : 480)}
                  alt={`${p.brand} ${p.short_title || p.title}`}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            ))}
          </div>
        ) : (
          <img
            src={assetUrl(outfit.image)}
            alt={outfit.title}
            className="glam-model-img"
            loading="eager"
            decoding="async"
          />
        )}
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
