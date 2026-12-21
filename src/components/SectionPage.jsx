import React, { useMemo, useState } from 'react';
import { LookTile } from './StorefrontHome.jsx';

export default function SectionPage({ data, occId, wishlist, onToggleOutfit, onNav }) {
  const [search, setSearch] = useState('');
  const [persona, setPersona] = useState('all');
  const [budget, setBudget] = useState('all');
  const [pieces, setPieces] = useState('all');
  const [platform, setPlatform] = useState('all');
  const [coverage, setCoverage] = useState('all');

  const sec = data.occasion_sections.find((s) => s.id === occId);
  const secOutfits = useMemo(
    () => (data.catalog.outfits || []).filter((o) => o.occasion_section === occId || (o.secondary_occasions || []).includes(occId)),
    [data.catalog.outfits, occId]
  );
  const covTags = useMemo(() => [...new Set(secOutfits.flatMap((o) => o.coverage_tags || []))].sort(), [secOutfits]);
  const filtered = useMemo(
    () =>
      secOutfits.filter((o) => {
        if (persona !== 'all' && !(o.style_personas || []).includes(persona)) return false;
        if (budget === 'under-1000' && o.total_inr >= 1000) return false;
        if (budget === 'under-1500' && o.total_inr >= 1500) return false;
        if (budget === '1500-2500' && (o.total_inr < 1500 || o.total_inr >= 2500)) return false;
        if (budget === '2500-3000' && (o.total_inr < 2500 || o.total_inr > 3000)) return false;
        if (pieces === '2' && o.piece_count !== 2) return false;
        if (pieces === '3' && o.piece_count !== 3) return false;
        if (pieces === '4+' && o.piece_count < 4) return false;
        if (platform !== 'all' && !(o.platforms || []).includes(platform)) return false;
        if (coverage !== 'all' && !(o.coverage_tags || []).includes(coverage)) return false;
        if (search.trim()) {
          const hay = [o.style_name, o.trend_capsule, o.color_story, o.fabric_cue, ...o.items.map((i) => `${i.display_name} ${i.platform}`)].join(' ').toLowerCase();
          if (!hay.includes(search.toLowerCase())) return false;
        }
        return true;
      }),
    [secOutfits, persona, budget, pieces, platform, coverage, search]
  );

  if (!sec) return <div className="empty-state-box"><h3>Section not found</h3><button className="btn-load-more" onClick={() => onNav('/')}>← Home</button></div>;

  return (
    <div>
      <section className="section-head">
        <button className="back-link" onClick={() => onNav('/')}>← All 12 Occasions</button>
        <div className="hero-kicker">{sec.emoji} OCCASION SECTION · {sec.live_verified} / {sec.total_target} LIVE</div>
        <h1>{sec.label}</h1>
        <p className="hero-copy">{sec.mood}</p>
      </section>
      <div className="subfilter-panel">
        <input placeholder="Search outfits, colors, trends, stores…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={persona} onChange={(e) => setPersona(e.target.value)}><option value="all">All Style Vibes</option>{data.customer_personas.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        <select value={budget} onChange={(e) => setBudget(e.target.value)}><option value="all">All Under ₹3,000</option><option value="under-1000">Under ₹1,000</option><option value="under-1500">Under ₹1,500</option><option value="1500-2500">₹1,500–₹2,500</option><option value="2500-3000">₹2,500–₹3,000</option></select>
        <select value={pieces} onChange={(e) => setPieces(e.target.value)}><option value="all">Any Piece Count</option><option value="2">2-Piece Minimal</option><option value="3">3-Piece Core</option><option value="4+">4–5 Piece Elevated</option></select>
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}><option value="all">All Stores</option>{data.catalog.distinct_platforms.map((p) => <option key={p} value={p}>{p}</option>)}</select>
      </div>
      {covTags.length > 0 && (
        <div className="filter-bar" style={{ marginBottom: 14 }}>
          <button className={`filter-pill ${coverage === 'all' ? 'active' : ''}`} onClick={() => setCoverage('all')}>All Coverage</button>
          {covTags.map((t) => <button key={t} className={`filter-pill ${coverage === t ? 'active' : ''}`} onClick={() => setCoverage(t)}>{t}</button>)}
        </div>
      )}
      {filtered.length > 0 ? (
        <div className="explore-grid">
          {filtered.map((o) => <LookTile key={o.slug} outfit={o} saved={wishlist.outfits.includes(o.slug)} onToggleSave={onToggleOutfit} onNav={onNav} />)}
        </div>
      ) : (
        <div className="empty-state-box">
          <h3>{secOutfits.length ? 'No looks match your filters' : 'Fresh Batch Queued'}</h3>
          <p>{secOutfits.length ? 'Try clearing one of the filters above.' : 'Planned in our 120-outfit blueprint (10 outfits) and queued for the next verified batch.'}</p>
        </div>
      )}
    </div>
  );
}
