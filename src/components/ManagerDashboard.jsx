import React, { useEffect, useState } from 'react';

const AGENTS = ['Scout', 'Picker', 'Maker', 'Checker', 'Poster'];

export default function ManagerDashboard() {
  const [internal, setInternal] = useState(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('Picker');

  useEffect(() => {
    fetch('/__internal/studio_data.json')
      .then((r) => { if (!r.ok) throw new Error('Internal studio feed is only available locally.'); return r.json(); })
      .then(setInternal)
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="studio-wrap"><div className="empty-box"><h2>Private Studio Unavailable</h2><p style={{ marginTop: 8 }}>{err}</p></div></div>;
  if (!internal) return <div className="state-screen"><div className="loader-dot" /><p>Loading private Studio…</p></div>;

  const subTable = internal.subcategory_table || [];
  const totalLive = internal.total_live || 0;
  const fullSubcats = subTable.filter((r) => r.count >= 50).length;
  const researchSites = internal.trend_research_registry?.sources || [];
  const platforms = internal.platform_registry?.platforms || [];
  const audits = Object.values(internal.review_audits?.audits || {});

  return (
    <div className="studio-wrap">
      <div className="studio-banner">
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 30, fontWeight: 500 }}>Manager Studio · Private</h1>
          <p style={{ fontSize: 12, opacity: 0.85 }}>{totalLive.toLocaleString('en-IN')} live unique entries · rolling uncapped catalog</p>
        </div>
        <span className="status-chip pass">₹0 – ₹10,000</span>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card"><div className="kpi-val">{totalLive.toLocaleString('en-IN')}</div><div className="kpi-lbl">Total Live Entries</div></div>
        <div className="kpi-card"><div className="kpi-val">{fullSubcats} / 50</div><div className="kpi-lbl">Subcategories ≥ 50</div></div>
        <div className="kpi-card"><div className="kpi-val">{internal.discovered_stores_count || 0}</div><div className="kpi-lbl">Live Discovered Stores</div></div>
        <div className="kpi-card"><div className="kpi-val">{researchSites.length}</div><div className="kpi-lbl">Trend Research Sites</div></div>
      </div>

      <div className="studio-tabs">
        {AGENTS.map((a) => <button key={a} className={tab === a ? 'active' : ''} onClick={() => setTab(a)}>{a}</button>)}
      </div>

      {tab === 'Picker' && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead><tr><th>Category</th><th>Subcategory</th><th>Count</th><th>Target</th><th>Status</th></tr></thead>
            <tbody>
              {subTable.map((r) => (
                <tr key={`${r.c}-${r.sc}`}>
                  <td>{r.cl}</td><td>{r.scl}</td><td><strong>{r.count}</strong></td><td>50</td>
                  <td><span className={`status-chip ${r.count >= 50 ? 'pass' : 'warn'}`}>{r.count >= 50 ? 'READY' : 'GAP'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Scout' && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead><tr><th>#</th><th>Trend Site</th><th>Category</th><th>Access</th><th>Priority</th></tr></thead>
            <tbody>
              {researchSites.map((s) => (
                <tr key={s.id}><td>{s.id}</td><td><a href={s.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{s.name}</a></td><td>{s.category}</td><td><span className="status-chip">{s.access_mode}</span></td><td>{s.priority}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Maker' && (
        <div className="empty-box" style={{ textAlign: 'left' }}>
          <h3>Sharded Architecture Active</h3>
          <p style={{ marginTop: 8 }}>Public data is sharded into <code>index.json</code>, <code>all_lite.json</code>, and 10 lazy-loaded category shards under <code>catalog/</code>. Full Fits reserved SKUs: <strong>{internal.full_fits_reserved_skus || 0}</strong>.</p>
        </div>
      )}

      {tab === 'Checker' && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead><tr><th>Item ID</th><th>Platform</th><th>Score</th><th>Rating</th><th>Verdict</th></tr></thead>
            <tbody>
              {audits.slice(0, 80).map((a) => (
                <tr key={a.item_id}><td>{a.item_id}</td><td>{a.platform}</td><td><strong>{a.quality_score}</strong>/100</td><td>{a.rating_source}</td><td><span className="status-chip pass">{a.verdict}</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'Poster' && (
        <div className="audit-table-wrap">
          <table className="audit-table">
            <thead><tr><th>Platform</th><th>Primary Hub</th><th>Status</th><th>Access</th></tr></thead>
            <tbody>
              {platforms.map((p) => (
                <tr key={p.name}><td>{p.name}</td><td>{p.primary_hub}</td><td><span className={`status-chip ${p.status === 'LIVE' ? 'pass' : 'warn'}`}>{p.status}</span></td><td>{p.access_method}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
