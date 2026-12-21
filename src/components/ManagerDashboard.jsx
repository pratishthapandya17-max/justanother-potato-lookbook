import React, { useState } from 'react';
import { assetUrl } from '../utils/assetUrl.js';
import MarkdownView from './MarkdownView.jsx';

const TABS = ['Platforms', 'Coverage', 'Research', 'Scout', 'Picker', 'Maker', 'Checker', 'Poster'];

export default function ManagerDashboard({ data }) {
  const [tab, setTab] = useState('Platforms');
  const runDate = data.run_dates[0] || '2026-12-20';
  const run = data.runs[runDate];
  const cov = data.coverage_summary || {};
  const hs = data.platform_registry?.health_summary || {};
  const allP = [
    ...(data.platform_registry?.platforms || []),
    ...(data.platform_registry?.bonus_sister_brands || []),
  ];
  const auditItems = data.catalog.all_audit_items || [];
  const stories = run?.stories || [];
  const posts = run?.slide_deck?.posts || [];

  return (
    <div>
      <section className="studio-header">
        <div>
          <div className="hero-kicker">PRIVATE MANAGER STUDIO</div>
          <h1>50-Platform &amp; 120-Outfit Control Center</h1>
        </div>
      </section>
      {run && (
        <section className="pipeline-bar">
          {run.pipeline_status.map((step, i) => (
            <React.Fragment key={step.agent}>
              <button className={`pipe-node ${tab === step.agent ? 'selected' : ''}`} onClick={() => setTab(step.agent)}>
                <div className="pipe-top"><strong>{step.agent}</strong><span className={`badge badge-${step.status.toLowerCase()}`}>{step.status}</span></div>
                <div className="pipe-role">{step.role}</div>
                <div className="pipe-time">{step.timestamp}</div>
              </button>
              {i < run.pipeline_status.length - 1 && <div className="pipe-arrow">→</div>}
            </React.Fragment>
          ))}
        </section>
      )}
      <div className="studio-tabs">
        {TABS.map((t) => <button key={t} className={`studio-tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>

      {tab === 'Platforms' && (
        <div className="maker-wrap">
          <div className="kpi-grid">
            <div className="kpi-card"><span>Total Audited</span><strong>{hs.total_probed || 51}</strong></div>
            <div className="kpi-card"><span>LIVE</span><strong>{hs.by_status?.LIVE || 0}</strong></div>
            <div className="kpi-card"><span>SHOPIFY_JSON</span><strong>{hs.by_access_method?.SHOPIFY_JSON || 0}</strong></div>
            <div className="kpi-card"><span>LIVE_HEADLESS</span><strong>{hs.by_status?.LIVE_HEADLESS || 0}</strong></div>
            <div className="kpi-card"><span>Manual Check</span><strong>{hs.by_status?.NEEDS_MANUAL_CHECK || 0}</strong></div>
          </div>
          <div className="info-card">
            <h3>50-Site Health &amp; Coverage Matrix (+ Bonus Sister Brand Savana)</h3>
            <div className="audit-table-wrap">
              <table className="audit-table matrix-table">
                <thead>
                  <tr><th>#</th><th>Brand &amp; URL</th><th>Hub</th><th>Access</th><th>Status</th><th>Verified</th><th>Monetization</th><th>Budget Strategy / Note</th></tr>
                </thead>
                <tbody>
                  {allP.map((p) => (
                    <tr key={p.id}>
                      <td>{p.id}</td>
                      <td><strong>{p.name}</strong><a className="matrix-url" href={p.url} target="_blank" rel="noopener noreferrer">{p.url}</a></td>
                      <td className="mono-sm">{p.primary_hub}</td>
                      <td><span className={`badge ${p.access_method === 'SHOPIFY_JSON' ? 'badge-shopify' : p.access_method === 'HEADLESS_EDGE' ? 'badge-headless' : p.access_method === 'BLOCKED_OR_CAPTCHA' ? 'badge-blocked' : 'badge-soon'}`}>{p.access_method}</span></td>
                      <td><span className={`badge ${p.status === 'LIVE' ? 'badge-done' : p.status === 'LIVE_HEADLESS' ? 'badge-headless' : 'badge-blocked'}`}>{p.status}</span></td>
                      <td><strong>{p.verified_item_count || 0}</strong></td>
                      <td className="mono-sm">{p.monetization_status}</td>
                      <td className="muted-sm">{p.budget_strategy}{p.domain_note ? <><br /><em>{p.domain_note}</em></> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'Coverage' && (
        <div className="maker-wrap">
          <div className="kpi-grid">
            <div className="kpi-card"><span>Live Outfits</span><strong>{cov.live_verified_count} / {cov.target_outfits}</strong></div>
            <div className="kpi-card"><span>Verified Items</span><strong>{cov.total_verified_catalog_items}</strong></div>
            <div className="kpi-card"><span>Pending Model</span><strong>{cov.pending_model_count}</strong></div>
            <div className="kpi-card"><span>Active Stores</span><strong>{data.catalog.distinct_platforms.length}</strong></div>
            <div className="kpi-card"><span>Hard Cap</span><strong>≤ ₹3,000</strong></div>
          </div>
          <div className="panel-grid">
            <div className="info-card"><h3>Blueprint Budget Tiers (≤ ₹3,000)</h3>{Object.entries(cov.blueprint_tier_dist || {}).map(([k, v]) => <div key={k} className="kv-row"><span>{k}</span><b>{v} outfits planned</b></div>)}</div>
            <div className="info-card"><h3>Verified Items by Store</h3>{allP.filter((p) => p.verified_item_count > 0).map((p) => <div key={p.name} className="kv-row"><span>{p.name}</span><b>{p.verified_item_count} items</b></div>)}</div>
          </div>
          <div className="info-card">
            <h3>12 Occasion Sections Progress</h3>
            <div className="cov-bar-grid">
              {data.occasion_sections.map((s) => (
                <div key={s.id} className="cov-row">
                  <div className="cov-row-top"><span>{s.emoji} {s.short_label}</span><span>{s.live_verified}/{s.total_target}</span></div>
                  <div className="cov-track"><div className="cov-fill" style={{ width: `${(s.live_verified / s.total_target) * 100}%` }} /></div>
                  <div className="muted-sm" style={{ marginTop: 4 }}>Pend model: {s.pending_model} · Manual: {s.manual_check} · Planned: {s.planned}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'Research' && <div className="info-card"><h3>Scout Deep Research (research/deep_research_2026-12.md)</h3><MarkdownView content={data.deep_research_md} /></div>}

      {tab === 'Checker' && (
        <div className="maker-wrap">
          <div className="info-card">
            <h3>Visual Fidelity &amp; Price Audit ({auditItems.length} audited items)</h3>
            <div className="vto-notes-grid">
              {(data.catalog.outfits || []).map((o) => <div key={o.slug} className="vto-note-card"><strong>{o.blueprint_id} · {o.style_name}</strong><p>{o.vto_audit_note}</p></div>)}
            </div>
            <div className="audit-table-wrap">
              <table className="audit-table">
                <thead><tr><th>Photo</th><th>item_id</th><th>Platform / Variant</th><th>Old ₹</th><th>Live ₹</th><th>Status</th></tr></thead>
                <tbody>{auditItems.map((it) => (
                  <tr key={it.item_id} className={it.active_in_carousel ? '' : 'row-muted'}>
                    <td>{it.public_image_url ? <img className="audit-thumb" src={assetUrl(it.public_image_url)} alt={it.display_name} /> : '—'}</td>
                    <td><a href={it.exact_product_url} target="_blank" rel="noopener noreferrer"><strong>{it.item_id}</strong></a><div className="muted-sm">{it.display_name}</div></td>
                    <td>{it.platform}<div className="muted-sm">{it.selected_variant || '—'}</div></td>
                    <td>₹{it.old_price_before_audit}</td>
                    <td><strong>{it.exact_live_price ? `₹${it.exact_live_price}` : 'N/A'}</strong></td>
                    <td><span className={`badge ${it.verification_status === 'VERIFIED_OK' ? 'badge-done' : 'badge-queued'}`}>{it.verification_status}</span></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
          <div className="info-card"><h3>Full Mismatch Report (mismatch_report.md)</h3><MarkdownView content={run?.docs?.mismatch_report} /></div>
        </div>
      )}

      {tab === 'Maker' && (
        <div className="maker-wrap">
          <div className="info-card"><h3>Captions &amp; SEO</h3><MarkdownView content={run?.docs?.maker_package} /></div>
          {posts.map((p) => (
            <div key={p.post_id} className="info-card"><h3>Boutique Receipt Slides — {p.post_id}</h3>
              <div className="slide-strip">{(p.rendered_slides || []).map((s, i) => <a key={s} href={assetUrl(s)} target="_blank" rel="noopener noreferrer" className="slide-thumb"><img src={assetUrl(s)} alt={`Slide ${i + 1}`} /><span>Slide {String(i + 1).padStart(2, '0')}</span></a>)}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'Poster' && (
        <div className="info-card"><h3>Daily Story Direct-Link Pack (1080×1920)</h3>
          <div className="slide-strip">{stories.map((s, i) => <a key={s} href={assetUrl(s)} target="_blank" rel="noopener noreferrer" className="slide-thumb"><img src={assetUrl(s)} alt={`Story ${i + 1}`} /><span>Story {String(i + 1).padStart(2, '0')}</span></a>)}</div>
          <div style={{ marginTop: 16 }}><MarkdownView content={run?.story_links_md} /></div>
        </div>
      )}

      {(tab === 'Scout' || tab === 'Picker') && <div className="info-card"><h3>{tab} Brief</h3><MarkdownView content={tab === 'Scout' ? run?.docs?.scout_brief : run?.docs?.picker_brief} /></div>}
    </div>
  );
}
