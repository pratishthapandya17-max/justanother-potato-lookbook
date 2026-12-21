import React from 'react';
import { ItemTile } from './HubPage.jsx';

function normPlat(n) {
  const s = String(n || '').trim().toLowerCase();
  if (['amazon india', 'amazon fashion', 'amazon'].includes(s)) return 'amazon';
  if (['flipkart', 'flipkart fashion'].includes(s)) return 'flipkart';
  if (['newme', 'newme asia'].includes(s)) return 'newme';
  if (["kushal's fashion jewellery", 'kushals'].includes(s)) return 'kushals';
  if (['accessorize london india', 'accessorize'].includes(s)) return 'accessorize';
  return s;
}

export default function StoresDirectory({ data, storeFilter, onSelectStore, onNav }) {
  const allP = [...data.platform_registry.platforms, ...(data.platform_registry.bonus_sister_brands || [])];
  const liveItems = (data.catalog.all_audit_items || []).filter((it) => it.verification_status === 'VERIFIED_OK' && it.public_image_url);
  const filteredItems = storeFilter ? liveItems.filter((it) => normPlat(it.platform) === normPlat(storeFilter)) : [];

  return (
    <div>
      <section className="section-head">
        <button className="back-link" onClick={() => onNav('/')}>← Home Storefront</button>
        <div className="hero-kicker">50 INDIAN FASHION &amp; ACCESSORY PLATFORMS (+ SAVANA)</div>
        <h1>Brand &amp; Store Directory</h1>
        <p className="hero-copy">Grouped across our 5 Category Hubs. Click any store card to view live verified items from that platform.</p>
        {storeFilter && (
          <div style={{ marginTop: 10, display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="stat-chip">Showing: <b>{storeFilter}</b> ({filteredItems.length})</span>
            <button className="btn-outline" style={{ padding: '5px 12px' }} onClick={() => onSelectStore('')}>Clear Store Filter</button>
          </div>
        )}
      </section>
      {storeFilter && (
        <section className="shelf">
          <div className="shelf-head"><h2>Live Finds from {storeFilter}</h2></div>
          {filteredItems.length > 0 ? <div className="store-shelf-grid">{filteredItems.map((it) => <ItemTile key={it.item_id} item={it} />)}</div> : <div className="empty-state-box"><h3>Coming Soon</h3><p>Queued in Scout&apos;s Rotating Site Queue.</p></div>}
        </section>
      )}
      {data.category_hubs.map((h) => {
        const list = allP.filter((p) => p.primary_hub === h.id);
        return (
          <section key={h.id} className="shelf">
            <div className="shelf-head"><h2>{h.emoji} {h.label} ({list.length})</h2></div>
            <div className="brand-dir-grid">
              {list.map((p) => (
                <button key={p.name} className="brand-dir-card" onClick={() => { onSelectStore(p.name); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                  <div className="brand-dir-top">
                    <span className="brand-dir-name">{p.name}{p.sister_of ? ' (sister)' : ''}</span>
                    <span className={`badge ${p.verified_item_count ? 'badge-done' : 'badge-soon'}`}>{p.verified_item_count ? `Verified Live (${p.verified_item_count})` : 'Coming Soon'}</span>
                  </div>
                  <div className="muted-sm">{p.budget_strategy}</div>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
