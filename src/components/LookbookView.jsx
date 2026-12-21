import React, { useMemo, useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';
import BoutiqueReceiptCard from './BoutiqueReceiptCard.jsx';

const FILTERS = [
  { id: 'all', label: 'All Fits' },
  { id: 'y2k', label: 'Y2K Street' },
  { id: 'quiet', label: 'Quiet Luxury' },
  { id: 'under1500', label: 'Under ₹1,500' },
  { id: 'elevated', label: '₹1,500–₹2,500' },
];

export default function LookbookView({ data }) {
  const [filter, setFilter] = useState('all');
  const [activeByOutfit, setActiveByOutfit] = useState({});
  const [realViewByOutfit, setRealViewByOutfit] = useState({});
  const [drawerOutfit, setDrawerOutfit] = useState(null);
  const [copied, setCopied] = useState(false);

  const outfits = useMemo(() => data.catalog.outfits || [], [data.catalog.outfits]);
  const filtered = useMemo(() => {
    return outfits.filter((o) => {
      const tag = (o.style_tag || '').toLowerCase();
      const tot = Number(o.total_inr || 0);
      if (filter === 'y2k') return tag.includes('y2k');
      if (filter === 'quiet') return tag.includes('quiet') || tag.includes('old money') || tag.includes('clean girl');
      if (filter === 'under1500') return tot < 1500;
      if (filter === 'elevated') return tot >= 1500 && tot <= 2500;
      return true;
    });
  }, [outfits, filter]);

  const setHoveredPin = (key, pin) => setActiveByOutfit((prev) => ({ ...prev, [key]: pin }));
  const toggleRealView = (key) => setRealViewByOutfit((prev) => ({ ...prev, [key]: !prev[key] }));

  const copyAllLinks = async (outfit) => {
    const lines = [
      `${outfit.style_name} (Total ₹${outfit.total_inr.toLocaleString('en-IN')}) — @justanother_potato`,
      ...outfit.items.map(
        (it) =>
          `• ${it.display_name} [${it.platform} · ${it.selected_variant} · ₹${it.exact_live_price}]: ${it.exact_product_url}`
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="lookbook-page">
      <section className="hero-banner">
        <div className="hero-kicker">DIRECT 1-TAP SHOPPING · NO COMMENTING NEEDED</div>
        <h1>Tap straight on the top, bottoms, bag, or shoes to shop.</h1>
        <p className="hero-copy">
          Live-verified across <strong>{(data.catalog.distinct_platforms || []).length} Indian stores</strong> on{' '}
          <strong>{data.catalog.verified_date}</strong>. Hard cap <strong>≤ ₹2,500</strong> per outfit.
        </p>

        <div className="filter-bar">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              className={`filter-pill ${filter === f.id ? 'active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      <div className="lookbook-grid">
        {filtered.map((outfit, idx) => {
          const key = `${outfit.post_id}-${outfit.style_name}`;
          const activePin = activeByOutfit[key] || null;
          const activeItem = activePin ? outfit.items.find((i) => i.pin_number === activePin) : null;
          const showRealPhotos = !!realViewByOutfit[key];
          const vDate = (outfit.items[0]?.price_verified_at || '').slice(0, 10) || data.catalog.verified_date;

          return (
            <article key={key} className={`look-card ${idx % 2 === 0 ? 'stage-ivory' : 'stage-gallery'}`}>
              <div className="look-head">
                <div>
                  <span className="look-tag">
                    {outfit.style_tag} · {outfit.funnel_stage}
                  </span>
                  <h2>{outfit.style_name}</h2>
                  <p className="look-note">{outfit.quality_note}</p>
                </div>
                <span className="tier-pill">{outfit.budget_tier}</span>
              </div>

              <div className="look-split">
                <div className="outfit-stage">
                  <div className="stage-toggle-row">
                    <span className="stage-hint">
                      {showRealPhotos
                        ? 'Real listing photos · tap any card to open store'
                        : 'Tap directly on any garment to open store'}
                    </span>
                    <button
                      type="button"
                      className={`view-toggle-btn ${showRealPhotos ? 'active' : ''}`}
                      onClick={() => toggleRealView(key)}
                    >
                      {showRealPhotos ? '← Model Look' : 'Prices / Real Photos'}
                    </button>
                  </div>

                  {!showRealPhotos && outfit.model_image_url ? (
                    <div
                      className="vto-stage-frame"
                      onMouseLeave={() => setHoveredPin(key, null)}
                    >
                      <img
                        src={assetUrl(outfit.model_image_url)}
                        alt={`${outfit.style_name} styled look`}
                        className="vto-model-img"
                      />

                      {outfit.items.map((item) => {
                        const hs = item.hotspot;
                        if (!hs) return null;
                        const isActive = activePin === item.pin_number;
                        return (
                          <React.Fragment key={item.item_id}>
                            <a
                              href={item.exact_product_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`hotspot-zone ${isActive ? 'active' : ''}`}
                              style={{
                                left: `${hs.zone.x}%`,
                                top: `${hs.zone.y}%`,
                                width: `${hs.zone.width}%`,
                                height: `${hs.zone.height}%`,
                                zIndex: hs.z || 2,
                              }}
                              aria-label={`Shop ${item.display_name} on ${item.platform} for ₹${item.exact_live_price}`}
                              onMouseEnter={() => setHoveredPin(key, item.pin_number)}
                              onFocus={() => setHoveredPin(key, item.pin_number)}
                            />
                            <a
                              href={item.exact_product_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`hotspot-pin ${isActive ? 'active' : ''}`}
                              style={{
                                left: `${hs.pin.x}%`,
                                top: `${hs.pin.y}%`,
                                zIndex: 10 + (isActive ? 2 : 0),
                              }}
                              aria-label={`Pin ${item.pin_number}: Shop ${item.display_name}`}
                              onMouseEnter={() => setHoveredPin(key, item.pin_number)}
                              onFocus={() => setHoveredPin(key, item.pin_number)}
                            >
                              {isActive ? '↗' : item.pin_number}
                              <span className="pin-pulse" />
                            </a>
                          </React.Fragment>
                        );
                      })}

                      {activeItem && (
                        <div className="vto-hover-tooltip">
                          <img
                            className="glass-thumb"
                            src={assetUrl(activeItem.public_image_url)}
                            alt={activeItem.display_name}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="glass-meta">
                              PIN {activeItem.pin_number} · <b>{activeItem.platform}</b> · {activeItem.selected_variant}
                            </div>
                            <div className="glass-title">{activeItem.display_name}</div>
                            <div className="glass-price">
                              ₹{Number(activeItem.exact_live_price).toLocaleString('en-IN')}
                              <span className="glass-verified"> · Verified {vDate}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className={`real-photo-grid ${outfit.items.length === 5 ? 'rpg-5' : 'rpg-4'}`}>
                      {outfit.items.map((item) => {
                        const isActive = activePin === item.pin_number;
                        return (
                          <a
                            key={item.item_id}
                            href={item.exact_product_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`rpg-card ${isActive ? 'active' : ''}`}
                            onMouseEnter={() => setHoveredPin(key, item.pin_number)}
                          >
                            <div className="rpg-img-wrap">
                              <span className={`rpg-pin ${isActive ? 'active' : ''}`}>{item.pin_number}</span>
                              <img src={assetUrl(item.public_image_url)} alt={item.display_name} />
                            </div>
                            <div className="rpg-meta">
                              <div className="rpg-name">{item.display_name}</div>
                              <div className="rpg-var">{item.selected_variant}</div>
                              <div className="rpg-sub">
                                <span>{item.platform}</span>
                                <b>₹{Number(item.exact_live_price).toLocaleString('en-IN')}</b>
                              </div>
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  )}

                  <p className="look-footnote">
                    Model image is a styled preview of the exact linked pieces. Live prices verified {vDate}; may vary by size/sale.
                  </p>
                </div>

                <BoutiqueReceiptCard
                  outfit={outfit}
                  index={idx}
                  activePin={activePin}
                  onHoverItem={(num) => setHoveredPin(key, num)}
                  onOpenDrawer={setDrawerOutfit}
                />
              </div>
            </article>
          );
        })}
      </div>

      {drawerOutfit && (
        <div className="drawer-backdrop" onClick={() => setDrawerOutfit(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <div className="look-tag">
                  {drawerOutfit.style_tag} · {drawerOutfit.budget_tier}
                </div>
                <h3>{drawerOutfit.style_name}</h3>
              </div>
              <button className="drawer-close" onClick={() => setDrawerOutfit(null)}>✕</button>
            </div>
            <div className="drawer-summary">
              <span>Live Total Look</span>
              <strong>₹{Number(drawerOutfit.total_inr).toLocaleString('en-IN')}</strong>
            </div>
            <div className="drawer-items">
              {drawerOutfit.items.map((it) => (
                <div key={it.item_id} className="drawer-row">
                  <img className="drawer-thumb" src={assetUrl(it.public_image_url)} alt={it.display_name} />
                  <div style={{ flex: 1 }}>
                    <div className="drawer-item-name">
                      {it.pin_number}. {it.display_name}
                    </div>
                    <div className="drawer-item-sub">
                      {it.platform} · {it.selected_variant} · ₹{Number(it.exact_live_price).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <a
                    href={it.exact_product_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-store"
                  >
                    Shop →
                  </a>
                </div>
              ))}
            </div>
            <button className="btn-copy-all" onClick={() => copyAllLinks(drawerOutfit)}>
              {copied ? '✓ Copied All Verified Links!' : 'Copy All Links'}
            </button>
            <p className="drawer-disclaimer">
              Model image is a styled preview of the exact linked pieces. Live prices verified {data.catalog.verified_date}; may vary by size/sale.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
