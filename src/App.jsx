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
import { assetUrl, fetchFreshJson } from './utils/assetUrl.js';
import { CATEGORIES, CATEGORY_REDIRECTS, HEADER_NAV_SLUGS } from './data/categories.js';
import { GlamGlyph } from './components/GlamIcons.jsx';
import StorefrontHome from './components/StorefrontHome.jsx';
import CategoryPage from './components/CategoryPage.jsx';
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
function LegacyHubRedirect() {
  const { slug } = useParams();
  return <Navigate to={CATEGORY_REDIRECTS[slug] || '/'} replace />;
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
  const [dailyDrops, setDailyDrops] = useState(null);
  const [error, setError] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [megaOpen, setMegaOpen] = useState(false);
  const [activeCat, setActiveCat] = useState('western-wear');
  const [menuOpen, setMenuOpen] = useState(false);
  const [openAcc, setOpenAcc] = useState('western-wear');
  const shardCache = useRef({});
  const menuRef = useRef(null);
  const closeTimerRef = useRef(null);
  const lastHoverOpenAtRef = useRef(0);

  const [wishlist, setWishlist] = useState(() => {
    try { return JSON.parse(localStorage.getItem('potato_closet_v1') || '{"outfits":[]}'); }
    catch { return { outfits: [] }; }
  });
  const [dailyFav, setDailyFav] = useState(() => {
    try { return localStorage.getItem('potato_daily_fav_2026_12_23') || ''; }
    catch { return ''; }
  });

  useEffect(() => { localStorage.setItem('potato_closet_v1', JSON.stringify(wishlist)); }, [wishlist]);
  useEffect(() => { localStorage.setItem('potato_daily_fav_2026_12_23', dailyFav); }, [dailyFav]);

  const toggleDailyFav = (id) => setDailyFav((prev) => (prev === id ? '' : id));

  useEffect(() => {
    fetchFreshJson('data/index.json')
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
      .then((idx) => {
        setIndexData(idx);
        return Promise.all([
          fetchFreshJson('data/all_lite.json').then((r) => (r.ok ? r.json() : [])),
          fetchFreshJson('data/daily_drops.json').then((r) => (r.ok ? r.json() : null)),
        ]);
      })
      .then(([lite, drops]) => {
        if (Array.isArray(lite)) setAllLite(lite);
        if (drops && (Array.isArray(drops.outfits) || Array.isArray(drops.drops_by_date))) setDailyDrops(drops);
      })
      .catch((err) => setError(err.message));
  }, []);

  const loadShard = useCallback(async (catSlug) => {
    if (shardCache.current[catSlug]) return shardCache.current[catSlug];
    try {
      const res = await fetchFreshJson(`data/catalog/${catSlug}.json`);
      if (!res.ok) return [];
      const doc = await res.json();
      const items = doc.items || [];
      shardCache.current[catSlug] = items;
      return items;
    } catch {
      return [];
    }
  }, []);

  // Bulletproof click-outside + Escape key handlers for desktop dropdown
  useEffect(() => {
    if (!megaOpen) return;
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMegaOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMegaOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [megaOpen]);

  // Clear pending hover-close timer on unmount
  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setMenuOpen(false);
    setMegaOpen(false);
  }, [location.pathname, location.search]);

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => setMegaOpen(false), 150);
  };
  const openMega = (byHover = false) => {
    cancelClose();
    setMegaOpen((wasOpen) => {
      if (byHover && !wasOpen) lastHoverOpenAtRef.current = Date.now();
      return true;
    });
  };
  const closeMega = () => {
    cancelClose();
    lastHoverOpenAtRef.current = 0;
    setMegaOpen(false);
  };
  const toggleMega = () => {
    cancelClose();
    // Prevent hover-then-click race: if mouseenter just opened it, pin it open instead of closing.
    if (megaOpen && lastHoverOpenAtRef.current && Date.now() - lastHoverOpenAtRef.current < 450) {
      lastHoverOpenAtRef.current = 0;
      return;
    }
    lastHoverOpenAtRef.current = 0;
    setMegaOpen((v) => !v);
  };

  const nav = (to) => {
    cancelClose();
    setMenuOpen(false);
    setMegaOpen(false);
    const dest = to === '/studio' && !STUDIO_ENABLED ? '/' : to;
    navigate(dest);
    if (dest === '/') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openLook = (slug, cat) => nav(`/look/${slug}${cat ? `?c=${encodeURIComponent(cat)}` : ''}`);

  const toggleSave = (id) =>
    setWishlist((prev) => ({
      ...prev,
      outfits: prev.outfits.includes(id) ? prev.outfits.filter((x) => x !== id) : [...prev.outfits, id],
    }));

  if (error) return <div className="state-screen"><h2>Couldn&rsquo;t load looks</h2><p>{error}</p></div>;
  if (!indexData) return <div className="state-screen"><div className="loader-dot" /><p>Loading…</p></div>;

  const categories = indexData.categories || CATEGORIES;
  const currentCatObj = categories.find((c) => c.slug === activeCat) || categories[0];
  const savedCount = (wishlist.outfits || []).length;

  return (
    <div className="app-shell">
      <div className="glam-velvet-bar" role="note">
        5 FULL OUTFITS DROPPED DAILY &nbsp;✦&nbsp; 50+ BRANDS MIXED FOR YOU &nbsp;✦&nbsp; TAP ANY PIECE TO SHOP
      </div>

      <header className="site-header glam-header" ref={menuRef} onMouseLeave={scheduleClose} onMouseEnter={cancelClose}>
        <div className="header-inner">
          <button type="button" className="brand-wordmark glam-wordmark" onClick={() => nav('/')}>
            <GlamGlyph size={14} />
            <span>{indexData.brandName}</span>
          </button>

          <nav className="header-links" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-home-link ${location.pathname === '/' ? 'active' : ''}`}
              onClick={() => nav('/')}
            >
              Home
            </button>
            <button
              type="button"
              className={`nav-drop-pill ${location.pathname === '/category/todays-drop' ? 'active' : ''}`}
              onClick={() => nav('/category/todays-drop')}
            >
              Today&rsquo;s Drop
            </button>
            <div className="mega-trigger-wrap" onMouseEnter={() => openMega(true)}>
              <button
                type="button"
                className={megaOpen ? 'active' : ''}
                aria-expanded={megaOpen}
                aria-controls="ed-mega-panel"
                onClick={toggleMega}
              >
                Categories ▾
              </button>
            </div>
            {HEADER_NAV_SLUGS.filter((s) => s !== 'todays-drop').map((slug) => {
              const c = categories.find((x) => x.slug === slug);
              if (!c) return null;
              return (
                <button
                  key={slug}
                  type="button"
                  className={location.pathname === `/category/${slug}` ? 'active' : ''}
                  onClick={() => nav(`/category/${slug}`)}
                >
                  {c.label}
                </button>
              );
            })}
            <button type="button" className={location.pathname === '/stores' ? 'active' : ''} onClick={() => nav('/stores')}>Brands</button>
            {STUDIO_ENABLED && <button type="button" onClick={() => nav('/studio')}>Studio</button>}
          </nav>

          <div className="header-actions">
            <button type="button" className="icon-btn" aria-label="Search" onClick={() => setSearchOpen((v) => !v)}><SearchIcon /></button>
            <button type="button" className="icon-btn" aria-label="Saved" onClick={() => nav('/closet')}>
              <HeartIcon filled={location.pathname === '/closet' || savedCount > 0} />
              {savedCount > 0 && <span className="icon-badge">{savedCount}</span>}
            </button>
            <button type="button" className="icon-btn mobile-menu-btn" aria-label="Menu" onClick={() => setMenuOpen(true)}><MenuIcon /></button>
          </div>
        </div>

        {megaOpen && currentCatObj && (
          <div
            id="ed-mega-panel"
            className="ed-mega-panel"
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
          >
            <div className="ed-mega-inner">
              {/* Zone 1: Deep Wine Velvet Binder Rail */}
              <div className="ed-left-rail glam-wine-rail">
                <div className="ed-rail-kicker">CLOSET INDEX</div>
                {categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    className={`ed-rail-item ${cat.slug === currentCatObj.slug ? 'active' : ''} ${cat.slug === 'todays-drop' ? 'exclusive' : ''}`}
                    onMouseEnter={() => setActiveCat(cat.slug)}
                    onFocus={() => setActiveCat(cat.slug)}
                    onClick={() => (cat.slug === 'todays-drop' ? nav('/category/todays-drop') : setActiveCat(cat.slug))}
                  >
                    <span className="ed-rail-name">{cat.label}</span>
                    <span className="ed-rail-count">{cat.liveCount || 0}</span>
                  </button>
                ))}
              </div>

              {/* Zone 2: Center 2-Column Subcategory Pill Cards */}
              <div className="ed-center-zone">
                <div className="ed-center-head">
                  <h3 className="ed-center-title">{currentCatObj.label}</h3>
                  <button type="button" className="ed-center-all" onClick={() => nav(`/category/${currentCatObj.slug}`)}>
                    View All ({currentCatObj.liveCount || 0}) →
                  </button>
                </div>
                <div className="ed-sub-grid">
                  {currentCatObj.slug === 'todays-drop' ? (
                    <button
                      type="button"
                      className="ed-sub-card"
                      style={{ gridColumn: '1 / -1' }}
                      onClick={() => nav('/category/todays-drop')}
                    >
                      <span className="ed-sub-label">Date-grouped rolling archive · Tap any garment to shop</span>
                      <span className="ed-sub-right"><span>{currentCatObj.liveCount || 5}</span><span className="ed-sub-arrow">→</span></span>
                    </button>
                  ) : (
                    (currentCatObj.subcategories || []).filter((sc) => (sc.liveCount || 0) > 0).map((sc) => (
                      <button
                        key={sc.slug}
                        type="button"
                        className="ed-sub-card"
                        onClick={() => nav(`/category/${currentCatObj.slug}/${sc.slug}`)}
                      >
                        <span className="ed-sub-label">{sc.label}</span>
                        <span className="ed-sub-right">
                          <span>{sc.liveCount || 0}</span>
                          <span className="ed-sub-arrow">→</span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Zone 3: Right Live 3:4 Spotlight */}
              <div className="ed-right-spot">
                {currentCatObj.spotlight && (
                  <a
                    className="ed-spot-card"
                    href={currentCatObj.spotlight.url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <div className="ed-spot-img-wrap">
                      <img src={assetUrl(currentCatObj.spotlight.img)} alt={currentCatObj.spotlight.title} />
                    </div>
                    <div className="ed-spot-meta">
                      <div className="ed-spot-brand">{currentCatObj.spotlight.brand}</div>
                      <div className="ed-spot-title">{currentCatObj.spotlight.title}</div>
                    </div>
                  </a>
                )}
                <button type="button" className="ed-spot-cta" onClick={() => nav(`/category/${currentCatObj.slug}`)}>
                  Flip to {currentCatObj.label} →
                </button>
              </div>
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
                placeholder={`Search ${indexData.totalCount.toLocaleString('en-IN')}+ dresses, tops, sarees, bags…`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) nav(`/catalog?q=${encodeURIComponent(searchQuery.trim())}`);
                }}
              />
              {searchQuery && <button type="button" className="search-clear" onClick={() => setSearchQuery('')}>Clear</button>}
            </div>
          </div>
        )}
      </header>

      {menuOpen && (
        <div className="drawer-backdrop" onClick={() => setMenuOpen(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <button type="button" className="brand-wordmark glam-wordmark" style={{ fontSize: 18 }} onClick={() => nav('/')}>
                <GlamGlyph size={13} />
                <span>{indexData.brandName}</span>
              </button>
              <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close">✕</button>
            </div>
            <div className="drawer-nav">
              <button type="button" className="mob-home-pin" onClick={() => nav('/')}>
                ⌂ Home
              </button>
              {categories.map((cat) => {
                const open = openAcc === cat.slug;
                return (
                  <div key={cat.slug} className="mob-acc-item">
                    <button type="button" className="mob-acc-head" onClick={() => setOpenAcc(open ? '' : cat.slug)} aria-expanded={open}>
                      {cat.spotlight?.img && <img className="mob-acc-thumb" src={assetUrl(cat.spotlight.img)} alt={cat.label} loading="eager" decoding="async" />}
                      <div className="mob-acc-text">
                        <div className="mob-acc-title">{cat.label}</div>
                        <div className="mob-acc-count">{cat.liveCount || 0} picks</div>
                      </div>
                      <span className={`mob-acc-chev ${open ? 'open' : ''}`}>›</span>
                    </button>
                    {open && (
                      <div className="mob-acc-body">
                        {(cat.subcategories || []).filter((sc) => (sc.liveCount || 0) > 0).map((sc) => (
                          <button
                            key={sc.slug}
                            type="button"
                            className="mob-sub-pill"
                            onClick={() => nav(`/category/${cat.slug}/${sc.slug}`)}
                          >
                            {sc.label} ({sc.liveCount || 0})
                          </button>
                        ))}
                        <button type="button" className="mob-sub-pill all" onClick={() => nav(`/category/${cat.slug}`)}>
                          View all {cat.label} →
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <button type="button" onClick={() => nav('/stores')}>Brands</button>
              <button type="button" onClick={() => nav('/closet')}>Saved ({savedCount})</button>
              {STUDIO_ENABLED && <button type="button" onClick={() => nav('/studio')}>Manager Studio</button>}
            </div>
          </div>
        </div>
      )}

      <main className="main-content">
        <Routes>
          <Route path="/" element={<StorefrontHome indexData={indexData} allLite={allLite} dailyDrops={dailyDrops} searchQuery={searchQuery} wishlist={wishlist} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/category/:cat" element={<CategoryPage indexData={indexData} allLite={allLite} dailyDrops={dailyDrops} loadShard={loadShard} wishlist={wishlist} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/category/:cat/:sub" element={<CategoryPage indexData={indexData} allLite={allLite} dailyDrops={dailyDrops} loadShard={loadShard} wishlist={wishlist} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/catalog" element={<CatalogPage indexData={indexData} allLite={allLite} wishlist={wishlist} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/section/:occasion" element={<LegacySectionRedirect />} />
          <Route path="/tops-blouses" element={<Navigate to="/category/western-wear/statement-tops-corsets" replace />} />
          <Route path="/hub/:slug" element={<LegacyHubRedirect />} />
          <Route path="/look/:slug" element={<LookRoute allLite={allLite} loadShard={loadShard} wishlist={wishlist} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/stores" element={<StoresDirectory data={indexData} onNav={nav} />} />
          <Route path="/closet" element={<ClosetPage indexData={indexData} allLite={allLite} wishlist={wishlist} onClear={() => setWishlist({ outfits: [] })} onToggleSave={toggleSave} onOpenLook={openLook} onNav={nav} />} />
          <Route path="/studio" element={STUDIO_ENABLED ? <ManagerDashboard /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="site-footer glam-footer">
        <div className="footer-inner">
          <div>
            <div className="footer-brand"><GlamGlyph size={14} /> {indexData.brandName}</div>
            <p className="footer-note">
              Bold high-low fashion curation. Every garment zone opens the official INR store page directly; prices and stock may vary by size.
            </p>
          </div>
          <div className="footer-links">
            <button type="button" onClick={() => nav('/')}>Home</button>
            <button type="button" onClick={() => nav('/category/todays-drop')}>Today&rsquo;s Drop</button>
            <button type="button" onClick={() => nav('/category/western-wear')}>Western Wear</button>
            <button type="button" onClick={() => nav('/category/indian-wear')}>Indian Wear</button>
            <button type="button" onClick={() => nav('/stores')}>Brands</button>
            <button type="button" onClick={() => nav('/closet')}>Saved</button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return <HashRouter><AppShell /></HashRouter>;
}
