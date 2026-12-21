import React, { useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';
import { LookTile } from './StorefrontHome.jsx';

export default function ClosetPage({ data, wishlist, onClear, onToggleOutfit, onToggleItem, onNav }) {
  const [copied, setCopied] = useState(false);
  const savedOutfits = (data.catalog.outfits || []).filter((o) => wishlist.outfits.includes(o.slug));
  const itemMap = Object.fromEntries((data.catalog.all_audit_items || []).map((i) => [i.item_id, i]));
  const savedItems = wishlist.items.map((id) => itemMap[id]).filter(Boolean);
  const total = savedOutfits.reduce((a, o) => a + o.total_inr, 0) + savedItems.reduce((a, i) => a + Number(i.exact_live_price || 0), 0);

  const copyAll = async () => {
    const lines = [
      '@justanother_potato — My Saved Closet Links',
      ...savedOutfits.flatMap((o) => [`\n[${o.style_name} · ₹${o.total_inr}]`, ...o.items.map((i) => `• ${i.display_name} (${i.platform} · ₹${i.exact_live_price}): ${i.exact_product_url}`)]),
      ...(savedItems.length ? ['\n[Individual Pieces]', ...savedItems.map((i) => `• ${i.display_name} (${i.platform} · ₹${i.exact_live_price}): ${i.exact_product_url}`)] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div>
      <section className="section-head">
        <div className="hero-kicker">MY SAVED CLOSET · LOCAL WISHLIST</div>
        <h1>Saved Outfits &amp; Pieces</h1>
        <p className="hero-copy">No login needed — saved right in your browser. Estimated total: <strong>₹{total.toLocaleString('en-IN')}</strong></p>
        <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-copy-all" onClick={copyAll}>{copied ? '✓ Copied Saved Links!' : 'Copy Saved Links'}</button>
          <button className="btn-outline" onClick={onClear}>Clear Closet</button>
        </div>
      </section>
      {savedOutfits.length > 0 && (
        <section className="shelf">
          <div className="shelf-head"><h2>Saved Outfits ({savedOutfits.length})</h2></div>
          <div className="explore-grid">{savedOutfits.map((o) => <LookTile key={o.slug} outfit={o} saved onToggleSave={onToggleOutfit} onNav={onNav} />)}</div>
        </section>
      )}
      {savedItems.length > 0 && (
        <section className="shelf">
          <div className="shelf-head"><h2>Saved Individual Pieces ({savedItems.length})</h2></div>
          <div className="explore-grid">
            {savedItems.map((it) => (
              <div key={it.item_id} className="rpg-card">
                <a href={it.exact_product_url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="rpg-img-wrap"><img src={assetUrl(it.public_image_url)} alt={it.display_name} /></div>
                  <div className="rpg-name">{it.display_name}</div>
                  <div className="rpg-var">{it.platform} · {it.selected_variant}</div>
                  <div className="rpg-sub"><span>Verified</span><b>₹{Number(it.exact_live_price).toLocaleString('en-IN')}</b></div>
                </a>
                <button className="btn-outline" style={{ padding: '5px 10px', fontSize: 11 }} onClick={() => onToggleItem(it.item_id)}>Remove</button>
              </div>
            ))}
          </div>
        </section>
      )}
      {!savedOutfits.length && !savedItems.length && (
        <div className="empty-state-box"><h3>Your Closet is empty</h3><p>Tap ♡ on any outfit or piece while browsing to build your personal list.</p><button className="btn-load-more" style={{ marginTop: 14 }} onClick={() => onNav('/')}>Explore Lookbook</button></div>
      )}
    </div>
  );
}
