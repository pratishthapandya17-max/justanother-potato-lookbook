import React, { useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';

const BUDGET_CHIPS = [
  ['all', 'All Under ₹3,000'],
  ['under-1000', 'Under ₹1,000'],
  ['under-1500', 'Under ₹1,500'],
  ['1500-2500', '₹1,500–₹2,500'],
  ['2500-3000', '₹2,500–₹3,000'],
];

function normPlat(n) {
  const s = String(n || '').trim().toLowerCase();
  if (['amazon india', 'amazon fashion', 'amazon'].includes(s)) return 'amazon';
  if (['flipkart', 'flipkart fashion'].includes(s)) return 'flipkart';
  if (['newme', 'newme asia'].includes(s)) return 'newme';
  if (["kushal's fashion jewellery", 'kushals'].includes(s)) return 'kushals';
  if (['accessorize london india', 'accessorize'].includes(s)) return 'accessorize';
  return s;
}

export function ItemTile({ item }) {
  return (
    <a className="item-tile" href={item.exact_product_url} target="_blank" rel="noopener noreferrer">
      <div className="item-tile-img">
        <span className="item-plat-pill">{item.platform}</span>
        <img src={assetUrl(item.public_image_url)} alt={item.display_name} loading="lazy" />
      </div>
      <div className="item-tile-name">{item.display_name}</div>
      <div className="item-tile-var">{item.selected_variant || 'Standard'}</div>
      <div className="item-tile-row">
        <span className="item-tile-price">₹{Number(item.exact_live_price).toLocaleString('en-IN')}</span>
        <span className="item-tile-cta">Shop Direct →</span>
      </div>
    </a>
  );
}

export default function HubPage({ data, hubId, onNav, onSelectStore }) {
  const [budget, setBudget] = useState('all');
  const hub = data.category_hubs.find((h) => h.id === hubId);
  if (!hub) return <div className="empty-state-box"><h3>Hub not found</h3><button className="btn-load-more" onClick={() => onNav('/')}>← Home</button></div>;

  const allP = [...data.platform_registry.platforms, ...(data.platform_registry.bonus_sister_brands || [])];
  const hubPlats = allP.filter((p) => p.primary_hub === hubId || (p.secondary_hubs || []).includes(hubId));
  const hubNorms = new Set(hubPlats.map((p) => normPlat(p.name)));
  const liveItems = (data.catalog.all_audit_items || [])
    .filter((it) => it.verification_status === 'VERIFIED_OK' && it.public_image_url && (it.hub === hubId || hubNorms.has(normPlat(it.platform))))
    .filter((it) => {
      const pr = Number(it.exact_live_price || 0);
      if (budget === 'under-1000' && pr >= 1000) return false;
      if (budget === 'under-1500' && pr >= 1500) return false;
      if (budget === '1500-2500' && (pr < 1500 || pr >= 2500)) return false;
      if (budget === '2500-3000' && (pr < 2500 || pr > 3000)) return false;
      return true;
    });

  return (
    <div>
      <section className="section-head">
        <button className="back-link" onClick={() => onNav('/')}>← All 5 Category Hubs</button>
        <div className="hero-kicker">{hub.emoji} CATEGORY HUB · {hubPlats.length} BRANDS · {liveItems.length} LIVE ITEMS</div>
        <h1>{hub.label}</h1>
        <p className="hero-copy">{hub.description}</p>
        <div className="filter-bar" style={{ marginTop: 12 }}>
          {BUDGET_CHIPS.map(([id, lbl]) => (
            <button key={id} className={`filter-pill ${budget === id ? 'active' : ''}`} onClick={() => setBudget(id)}>{lbl}</button>
          ))}
        </div>
      </section>
      <section className="shelf">
        <div className="shelf-head"><h2>Brands in This Hub ({hubPlats.length})</h2></div>
        <div className="brand-dir-grid">
          {hubPlats.map((p) => (
            <button key={p.name} className="brand-dir-card" onClick={() => { onSelectStore(p.name); onNav('/stores'); }}>
              <div className="brand-dir-top">
                <span className="brand-dir-name">{p.name}</span>
                <span className={`badge ${p.verified_item_count ? 'badge-done' : 'badge-soon'}`}>{p.verified_item_count ? `${p.verified_item_count} Live` : 'Soon'}</span>
              </div>
              <div className="muted-sm">{p.budget_strategy}</div>
            </button>
          ))}
        </div>
      </section>
      <section className="shelf">
        <div className="shelf-head"><h2>Live Verified Items ({liveItems.length})</h2></div>
        {liveItems.length > 0 ? <div className="store-shelf-grid">{liveItems.map((it) => <ItemTile key={it.item_id} item={it} />)}</div> : <div className="empty-state-box"><h3>No items in this tier yet</h3></div>}
      </section>
    </div>
  );
}
