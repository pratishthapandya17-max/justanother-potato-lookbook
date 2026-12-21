import React, { useEffect, useState } from 'react';

const AGENTS = ['Scout', 'Picker', 'Maker', 'Checker', 'Poster'];

export default function ManagerDashboard() {
  const [internal, setInternal] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('Scout');

  useEffect(() => {
    fetch('/__internal/studio_data.json')
      .then((r) => {
        if (!r.ok) throw new Error('Internal studio feed is only available on the local Python dev server.');
        return r.json();
      })
      .then(setInternal)
      .catch((e) => setErr(e.message));
  }, []);

  if (err) {
    return (
      <div className="studio-wrap">
        <div className="empty-box">
          <h2>Private Studio Unavailable</h2>
          <p style={{ marginTop: 8 }}>{err}</p>
        </div>
      </div>
    );
  }
  if (!internal) {
    return (
      <div className="state-screen">
        <div className="loader-dot" />
        <p>Loading private Manager Studio…</p>
      </div>
    );
  }

  const outfitsObj = internal.progress?.outfits || {};
  const outfitsArr = Object.values(outfitsObj);
  const liveCount = outfitsArr.filter((o) => o.status === 'LIVE_VERIFIED').length;
  const pendingRender = outfitsArr.filter((o) => o.status === 'PENDING_MODEL_RENDER').length;
  const audits = Object.values(internal.review_audits?.audits || {});
  const platforms = internal.platform_registry?.platforms || [];
  const researchSites = internal.trend_research_registry?.sources || internal.trend_research_registry?.sites || [];

  return (
    <div className="studio-wrap">
      <div className="studio-banner">
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 30, fontWeight: 500 }}>
            Manager Studio · Private
          </h1>
          <p style={{ fontSize: 12, opacity: 0.8 }}>
            Local-only feed (`/__internal/studio_data.json`) — never bundled into public GitHub Pages builds.
          </p>
        </div>
        <span className="status-chip pass">Cap ≤ ₹{internal.brand?.max_total_outfit_price?.toLocaleString('en-IN')}</span>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-val">{liveCount} / 120</div>
          <div className="kpi-lbl">Live Verified Outfits</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-val">{pendingRender}</div>
          <div className="kpi-lbl">Pending Model Render</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-val">{audits.length}</div>
          <div className="kpi-lbl">Items Scored (≥ 78)</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-val">{researchSites.length}</div>
          <div className="kpi-lbl">Trend Research Sites</div>
        </div>
      </div>

      <div className="studio-tabs">
        {AGENTS.map((a) => (
          <button key={a} className={tab === a ? 'active' : ''} onClick={() => setTab(a)}>
            {a}
          </button>
        ))}
      </div>

      {tab === 'Scout' && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr>
                <th>#</th><th>Trend Site</th><th>Category</th><th>Access Mode</th><th>Priority</th>
              </tr>
            </thead>
            <tbody>
              {researchSites.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td><a href={s.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{s.name}</a></td>
                  <td>{s.category}</td>
                  <td><span className="status-chip">{s.access_mode}</span></td>
                  <td>{s.priority}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Picker' && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr><th>Blueprint</th><th>Title</th><th>Occasion</th><th>Batch</th><th>Total (₹)</th><th>Status</th></tr>
            </thead>
            <tbody>
              {outfitsArr.slice(0, 30).map((o) => (
                <tr key={o.blueprint_id}>
                  <td>{o.blueprint_id}</td>
                  <td>{o.title}</td>
                  <td>{o.occasion_section}</td>
                  <td>{o.batch_number}</td>
                  <td>{o.total_inr ? `₹${o.total_inr.toLocaleString('en-IN')}` : '—'}</td>
                  <td><span className={`status-chip ${o.status === 'LIVE_VERIFIED' ? 'pass' : 'warn'}`}>{o.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Maker' && (
        <div className="empty-box" style={{ textAlign: 'left' }}>
          <h3>Batches Completed</h3>
          <p style={{ marginTop: 8 }}>{(internal.progress?.batches_completed || []).join(', ')}</p>
          <p style={{ marginTop: 8, fontSize: 12 }}>
            Batch 2 uses 12 crisp real editorial Shopify photos directly (1:1 visual match, zero AI redraw quota spent).
          </p>
        </div>
      )}

      {tab === 'Checker' && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr><th>Item ID</th><th>Platform</th><th>Score</th><th>Rating Source</th><th>Verdict</th><th>Audit Note</th></tr>
            </thead>
            <tbody>
              {audits.map((a) => (
                <tr key={a.item_id}>
                  <td>{a.item_id}</td>
                  <td>{a.platform}</td>
                  <td><strong>{a.quality_score}</strong>/100</td>
                  <td>{a.rating_source}</td>
                  <td><span className={`status-chip ${a.verdict === 'PASS' ? 'pass' : 'warn'}`}>{a.verdict}</span></td>
                  <td>{a.audit_note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Poster' && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead>
              <tr><th>Platform</th><th>Primary Hub</th><th>Status</th><th>Access Method</th></tr>
            </thead>
            <tbody>
              {platforms.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>{p.primary_hub}</td>
                  <td><span className={`status-chip ${p.status === 'LIVE' ? 'pass' : 'warn'}`}>{p.status}</span></td>
                  <td>{p.access_method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
