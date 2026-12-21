import React, { useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';
import { LookTile } from './StorefrontHome.jsx';

function SawEdge({ flip = false }) {
  const pts = [];
  for (let x = 0; x <= 400; x += 16) pts.push(!flip ? `L${x + 8},0 L${x + 16},12` : `L${x + 8},12 L${x + 16},0`);
  const d = !flip ? `M0,12 ${pts.join(' ')} L400,12 Z` : `M0,0 ${pts.join(' ')} L400,0 Z`;
  return <svg className="saw-edge" viewBox="0 0 400 12" preserveAspectRatio="none"><path d={d} fill="#FFFEFA" /></svg>;
}

export default function LookDetailPage({ data, slug, wishlist, onToggleOutfit, onToggleItem, onNav }) {
  const [showReal, setShowReal] = useState(false);
  const [rcOpen, setRcOpen] = useState(true);
  const [hoverPin, setHoverPin] = useState(null);

  const o = (data.catalog.outfits || []).find((x) => x.slug === slug);
  if (!o) return <div className="empty-state-box"><h3>Look not found</h3><button className="btn-load-more" onClick={() => onNav('/')}>← Home</button></div>;

  const activeItem = hoverPin ? o.items.find((i) => i.pin_number === hoverPin) : null;
  const saved = wishlist.outfits.includes(slug);
  const moreInOcc = data.catalog.outfits.filter((x) => x.slug !== slug && (x.occasion_section === o.occasion_section || (x.secondary_occasions || []).includes(o.occasion_section))).slice(0, 4);

  return (
    <div>
      <section style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <button className="back-link" style={{ margin: 0 }} onClick={() => onNav(`/section/${o.occasion_section}`)}>← Back to {o.occasion_label}</button>
        <button className={`closet-pill ${saved ? 'active' : ''}`} onClick={() => onToggleOutfit(slug)}>{saved ? '♥ Saved in Closet' : '♡ Save Outfit'}</button>
      </section>
      <div className="detail-grid">
        <div>
          <div className="stage-toggle-row">
            <span className="stage-hint">{showReal ? 'Unstyled real listing photos' : 'Tap directly on any garment to open store'}</span>
            <button className={`view-toggle-btn ${showReal ? 'active' : ''}`} onClick={() => setShowReal((v) => !v)}>{showReal ? '← Model Look' : 'Real Photos'}</button>
          </div>
          {!showReal && o.model_image_url ? (
            <div className="vto-stage-frame" onMouseLeave={() => setHoverPin(null)}>
              <img src={assetUrl(o.model_image_url)} alt={o.style_name} className="vto-model-img" />
              {o.items.map((it) => {
                const hs = it.hotspot;
                if (!hs) return null;
                const isA = hoverPin === it.pin_number;
                return (
                  <React.Fragment key={it.item_id}>
                    <a className={`hotspot-zone ${isA ? 'active' : ''}`} href={it.exact_product_url} target="_blank" rel="noopener noreferrer"
                      style={{ left: `${hs.zone.x}%`, top: `${hs.zone.y}%`, width: `${hs.zone.width}%`, height: `${hs.zone.height}%`, zIndex: hs.z || 2 }}
                      onMouseEnter={() => setHoverPin(it.pin_number)} />
                    <a className={`hotspot-pin ${isA ? 'active' : ''}`} href={it.exact_product_url} target="_blank" rel="noopener noreferrer"
                      style={{ left: `${hs.pin.x}%`, top: `${hs.pin.y}%`, zIndex: 10 }}
                      onMouseEnter={() => setHoverPin(it.pin_number)}>
                      {it.pin_number}<span className="pin-pulse" />
                    </a>
                  </React.Fragment>
                );
              })}
              {activeItem && (
                <div className="vto-hover-tooltip">
                  <img className="glass-thumb" src={assetUrl(activeItem.public_image_url)} alt={activeItem.display_name} />
                  <div>
                    <div className="glass-meta">PIN {activeItem.pin_number} · <b>{activeItem.platform}</b> · {activeItem.selected_variant}</div>
                    <div className="glass-title">{activeItem.display_name}</div>
                    <div className="glass-price">₹{Number(activeItem.exact_live_price).toLocaleString('en-IN')}<span className="glass-verified"> · Verified {o.verified_date}</span></div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="real-photo-grid">
              {o.items.map((it) => (
                <a key={it.item_id} className="rpg-card" href={it.exact_product_url} target="_blank" rel="noopener noreferrer">
                  <div className="rpg-img-wrap"><span className="rpg-pin">{it.pin_number}</span><img src={assetUrl(it.public_image_url)} alt={it.display_name} /></div>
                  <div className="rpg-name">{it.display_name}</div><div className="rpg-var">{it.selected_variant}</div>
                  <div className="rpg-sub"><span>{it.platform}</span><b>₹{Number(it.exact_live_price).toLocaleString('en-IN')}</b></div>
                </a>
              ))}
            </div>
          )}
          <p className="look-footnote">Model image is a styled preview of the exact linked pieces. Live prices verified {o.verified_date}; may vary by size/sale.</p>
        </div>

        <div className="detail-side">
          <div className="section-head" style={{ margin: 0 }}>
            <div className="hero-kicker">{o.occasion_label} · {o.trend_capsule} · {o.piece_count} PIECES</div>
            <h1 style={{ fontSize: 32 }}>{o.style_name}</h1>
            <div className="hero-stats">
              <span className="stat-chip"><b>₹{Number(o.total_inr).toLocaleString('en-IN')}</b> Total Look</span>
              <span className="stat-chip">{o.budget_tier}</span>
              <span className="stat-chip">{o.color_story}</span>
            </div>
          </div>
          <div className="receipt-wrap-card">
            <button className="receipt-toggle-btn" onClick={() => setRcOpen((v) => !v)}>
              <span>Luxury Boutique Receipt ({o.piece_count} Pieces · ₹{Number(o.total_inr).toLocaleString('en-IN')})</span>
              <span>{rcOpen ? '−' : '+'}</span>
            </button>
            {rcOpen && (
              <div className="receipt-shell">
                <SawEdge />
                <div className="receipt-paper">
                  <div className="rc-brand">@JUSTANOTHER_POTATO</div>
                  <div className="rc-sub">LIVE ARCHIVE RECEIPT · #AFFILIATE</div>
                  <div className="rc-meta"><span>VERIFIED: {o.verified_date}</span><span>{o.blueprint_id}</span></div>
                  {o.items.map((it) => (
                    <div key={it.item_id} className={`rc-row ${hoverPin === it.pin_number ? 'active' : ''}`} onMouseEnter={() => setHoverPin(it.pin_number)}>
                      <a className="rc-item-link" href={it.exact_product_url} target="_blank" rel="noopener noreferrer">
                        <div className="rc-title">{it.pin_number}. {it.display_name}</div>
                        <div className="rc-plat">[{it.platform}] · {it.selected_variant}</div>
                      </a>
                      <div className="rc-price">₹{Number(it.exact_live_price).toLocaleString('en-IN')}</div>
                      <button className={`rc-heart ${wishlist.items.includes(it.item_id) ? 'saved' : ''}`} onClick={() => onToggleItem(it.item_id)}>
                        {wishlist.items.includes(it.item_id) ? '♥' : '♡'}
                      </button>
                    </div>
                  ))}
                  <div className="rc-dots" />
                  <div className="rc-total"><span>TOTAL LOOK:</span><strong>₹{Number(o.total_inr).toLocaleString('en-IN')}</strong></div>
                  <div className="rc-vibe"><span>EST. DESIGNER VIBE</span><b>{o.est_designer_vibe}</b></div>
                  <div className="rc-footer">TAP ANY PIECE OR ROW TO SHOP DIRECT<br />Prices verified {o.verified_date}; may vary by size/sale</div>
                </div>
                <SawEdge flip />
              </div>
            )}
          </div>
          <div className="why-card">
            <h3>Why This Outfit Works</h3>
            <div className="why-grid">
              <div className="why-box"><span>Occasion Fit</span>{o.occasion_label}</div>
              <div className="why-box"><span>Trend / Pattern</span>{o.trend_capsule} · {o.color_story}</div>
              <div className="why-box"><span>Style Persona</span>{(o.style_personas || []).join(', ')}</div>
              <div className="why-box"><span>Coverage &amp; Fit</span>{(o.coverage_tags || []).join(' · ')}</div>
              <div className="why-box"><span>Fabric Cue</span>{o.fabric_cue}</div>
              <div className="why-box"><span>Climate / Season</span>{(o.season_tags || []).join(' · ')}</div>
            </div>
            <div className="swap-line"><strong>Swap Idea:</strong> {o.swap_idea}</div>
          </div>
        </div>
      </div>

      {o.also_styled_in_looks?.length > 0 && (
        <section className="shelf" style={{ marginTop: 28 }}>
          <div className="shelf-head"><h2>Also Styled In</h2></div>
          <div className="explore-grid">
            {o.also_styled_in_looks.map((lk) => {
              const f = data.catalog.outfits.find((x) => x.slug === lk.slug);
              return f ? <LookTile key={f.slug} outfit={f} saved={wishlist.outfits.includes(f.slug)} onToggleSave={onToggleOutfit} onNav={onNav} /> : null;
            })}
          </div>
        </section>
      )}
      {moreInOcc.length > 0 && (
        <section className="shelf" style={{ marginTop: 28 }}>
          <div className="shelf-head"><h2>More in {o.occasion_label}</h2></div>
          <div className="explore-grid">
            {moreInOcc.map((x) => <LookTile key={x.slug} outfit={x} saved={wishlist.outfits.includes(x.slug)} onToggleSave={onToggleOutfit} onNav={onNav} />)}
          </div>
        </section>
      )}
    </div>
  );
}
