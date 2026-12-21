import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { assetUrl } from './utils/assetUrl.js';
import StorefrontHome from './components/StorefrontHome.jsx';
import CatalogPage from './components/CatalogPage.jsx';
import StoresDirectory from './components/StoresDirectory.jsx';
import LookDetailPage from './components/LookDetailPage.jsx';
import ClosetPage from './components/ClosetPage.jsx';
import ManagerDashboard from './components/ManagerDashboard.jsx';

const STUDIO_ENABLED = import.meta.env.VITE_ENABLE_STUDIO === 'true';

function SearchIcon() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
}
function HeartIcon({ filled }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8"><path d="M12 20.5s-7.5-4.7-9.5-9.1C1.1 8.3 2.9 5 6.4 5c2 0 3.5 1.1 4.4 2.4h2.4C14.1 6.1 15.6 5 17.6 5c3.5 0 5.3 3.3 3.9 6.4-2 4.4-9.5 9.1-9.5 9.1z" /></svg>;
}
function MenuIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
}

function LegacySectionRedirect() {
  const { occasion } = useParams();
  return <Navigate to={`/catalog?moment=${encodeURIComponent(occasion || '')}`} replace />;
}
function LookRoute({ allLite, loadShard, wishlist, onToggleSave, onOpenLook, onNav }) {
  const { slug } = useParams();
  return <LookDetailPage slug={slug} allLite={allLite} loadShard={loadShard} wishlist={wishlist} onToggleSave={onToggleSave} onOpenLook={onOpenLook} onNav={onNav} />;
}

function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [indexData, setIndexData] = useState(null);
  const [allLite, setAllLite] = useState([]);
  const [error, setError] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [megaOpen, setMegaOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openAcc, setOpenAcc] = useState('discover');
  const shardCache = useRef({});
  const [wishlist, setWishlist] = useState(() => {
    try { return JSON.parse(localStorage.getItem('potato_closet_v1') || '{"outfits":[]}'); }
    catch { return { outfits: [] }; }
  });

  useEffect(() => { localStorage.setItem('potato_closet_v1', JSON.stringify(wishlist)); }, [wishlist]);

  // Fast paint: fetch tiny index.json first, then stream all_lite.json in background
  useEffect(() => {
    fetch(assetUrl('data/index.json'))
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
      .then((idx) => {
        setIndexData(idx);
        return fetch(assetUrl('data/all_lite.json')).then((r) => r.ok ? r.json() : []);
      })
      .then((lite) => { if (Array.isArray(lite)) setAllLite(lite); })
      .catch((err) => setError(err.message));
  }, []);

  const loadShard = useCallback(async (catSlug) => {
    if (shardCache.current[catSlug]) return shardCache.current[catSlug];
    try {
      const res = await fetch(assetUrl(`data/catalog/${catSlug}.json`));
      if (!res.ok) return [];
      const doc = await res.json();
      const items = doc.items || [];
      shardCache.current[catSlug] = items;
      return items;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setMenuOpen(false);
    setMegaOpen(false);
  }, [location.pathname, location.search]);

  const nav = (to) => {
    navigate(to === '/studio' && !STUDIO_ENABLED ? '/' : to);
    setMenuOpen(false);
    setMegaOpen(false);
  };
  const openLook = (slug, cat) => nav(`/look/${slug}${cat ? `?c=${encodeURIComponent(cat)}` : ''}`);

  const toggleSave = (id) =>
    setWishlist((prev) => ({
      ...prev,
      outfits: prev.outfits.includes(id) ? prev.outfits.filter((x) => x !== id) : [...prev.outfits, id],
    }));

  if (error) return <div className="state-screen"><h2>Couldn’t load looks</h2><p>{error}</p></div>;
  if (!indexData) return <div className="state-screen"><div className="loader-dot" /><p>Loading…</p></div>;

  const megaCols = indexData.megaMenu || [];
  const savedCount = (wishlist.outfits || []).length;

  return (
    <div className="app-shell">
      <header className="site-header" onMouseLeave={() => setMegaOpen(false)}>
        <div className="header-inner">
          <button className="brand-wordmark" onClick={() => nav('/')}>
            <span className="brand-wordmark-dot" />
            {indexData.brandName}
          </button>

          <nav className="header-links">
            <div className="mega-trigger-wrap" onMouseEnter={() => setMegaOpen(true)}>
              <button className={megaOpen ? 'active' : ''} onClick={() => setMegaOpen((v) => !v)}>Categories ▾</button>
            </div>
            <button onClick={() => nav('/catalog?category=full-fits')}>Full Fits</button>
            <button onClick={() => nav('/catalog?category=modern-desi')}>Modern Desi</button>
            <button onClick={() => nav('/catalog?category=everyday-runway')}>Everyday Runway</button>
            <button onClick={() => nav('/stores')}>Brands</button>
            {STUDIO_ENABLED && <button onClick={() => nav('/studio')}>Studio</button>}
          </nav>

          <div className="header-actions">
            <button className="icon-btn" aria-label="Search" onClick={() => setSearchOpen((v) => !v)}><SearchIcon /></button>
            <button className="icon-btn" aria-label="Saved" onClick={() => nav('/closet')}>
              <HeartIcon filled={location.pathname === '/closet' || savedCount > 0} />
              {savedCount > 0 && <span className="icon-badge">{savedCount}</span>}
            </button>
            <button className="icon-btn mobile-menu-btn" aria-label="Menu" onClick={() => setMenuOpen(true)}><MenuIcon /></button>
          </div>
        </div>

        {megaOpen && (
          <div className="mega-panel">
            <div className="mega-inner">
              {megaCols.map((col) => (
                <div key={col.id} className="mega-col">
                  <div className="mega-col-title">{col.label}</div>
                  {col.groups.map((grp) => (
                    <div key={grp.slug} className="mega-group">
                      <button className="mega-group-btn" onClick={() => nav(`/catalog?category=${grp.slug}`)}>
                        {grp.category} ({grp.liveCount || 0})
                      </button>
                      {grp.subcategories.map((sc) => (
                        <button key={sc.slug} className="mega-sub-btn" onClick={() => nav(`/catalog?category=${grp.slug}&sub=${sc.slug}`)}>
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {searchOpen && (
          <div className="header-search-bar">
            <div className="header-search-inner">
              <SearchIcon />
              <input
                autoFocus
                type="text"
                placeholder={`Search ${indexData.totalCount.toLocaleString('en-IN')}+ sarees, dresses, watches, bags…`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) nav(`/catalog?q=${encodeURIComponent(searchQuery.trim())}`);
                }}
              />
              {searchQuery && <button className="search-clear" onClick={() => setSearchQuery('')}>Clear</button>}
            </div>
          </div>
        )}
      </header>

      {menuOpen && (
        <div className="drawer-backdrop" onClick={() => setMenuOpen(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <span className="brand-wordmark" style={{ fontSize: 20 }}>
                <span className="brand-wordmark-dot" />
                {indexData.brandName}
              </span>
              <button className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close">✕</button>
            </div>
            <div className="drawer-nav">
              <button onClick={() => nav('/')}>Home</button>
              <button onClick={() => nav('/catalog')}>All Looks</button>
              {megaCols.map((col) => {
                const open = openAcc === col.id;
                return (
                  <div key={col.id} className="acc-item">
                    <button className="acc-head" onClick={() => setOpenAcc(open ? '' : col.id)}>
                      <span>{col.label}</span><span>{open ? '−' : '+'}</span>
                    </button>
                    {open && (
                      <div className="acc-body">
                        {col.groups.map((grp) => (
                          <div key={grp.slug}>
                            <div className="acc-group-lbl" onClick={() => nav(`/catalog?category=${grp.slug}`)}>
                              {grp.category} ({grp.liveCount || 0})
                            </div>
                            {grp.subcategories.map((sc) => (
                              <button key={sc.slug} className="acc-sub" onClick={() => nav(`/catalog?category=${grp.slug}&sub=${sc.slug}`)}>
                                {sc.label}
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              <button onClick={() => nav('/stores')}>Brands</button>
              <button onClick={() => nav('/closet')}>Saved ({savedCount})</button>
              {STUDIO_ENABLED && <button onClick={() => nav('/studio')}>Manager Studio</button>}
            </div>
          </div>
        </div>
      )}

      <main className="main-content">
        <Routes>
          <Route path="/" element={<StorefrontHome indexData={indexData} allLite={allLite} searchQuery={searchQuery} wishlist={wishlist} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/catalog" element={<CatalogPage indexData={indexData} allLite={allLite} wishlist={wishlist} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/section/:occasion" element={<LegacySectionRedirect />} />
          <Route path="/hub/:slug" element={<Navigate to="/catalog" replace />} />
          <Route path="/look/:slug" element={<LookRoute allLite={allLite} loadShard={loadShard} wishlist={wishlist} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/stores" element={<StoresDirectory data={indexData} onNav={nav} />} />
          <Route path="/closet" element={<ClosetPage indexData={indexData} allLite={allLite} wishlist={wishlist} onClear={() => setWishlist({ outfits: [] })} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/studio" element={STUDIO_ENABLED ? <ManagerDashboard /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <div className="footer-brand">{indexData.brandName}</div>
            <p className="footer-note">
              Independent style curation. Links take you directly to each brand’s store page; prices and availability may vary by size or promotion.
            </p>
          </div>
          <div className="footer-links">
            <button onClick={() => nav('/')}>Shop</button>
            <button onClick={() => nav('/catalog?category=modern-desi')}>Modern Desi</button>
            <button onClick={() => nav('/catalog?category=everyday-runway')}>Everyday Runway</button>
            <button onClick={() => nav('/stores')}>Brands</button>
            <button onClick={() => nav('/closet')}>Saved</button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return <HashRouter><AppShell /></HashRouter>;
}
