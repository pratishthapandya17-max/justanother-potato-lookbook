import React, { useEffect, useState } from 'react';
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
import HubPage from './components/HubPage.jsx';
import StoresDirectory from './components/StoresDirectory.jsx';
import SectionPage from './components/SectionPage.jsx';
import LookDetailPage from './components/LookDetailPage.jsx';
import ClosetPage from './components/ClosetPage.jsx';
import ManagerDashboard from './components/ManagerDashboard.jsx';

// Strictly false in production builds so /#/studio stays hidden on GitHub Pages.
const STUDIO_ENABLED = import.meta.env.VITE_ENABLE_STUDIO === 'true';

function SearchIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}
function HeartIcon({ filled }) {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M12 20.5s-7.5-4.7-9.5-9.1C1.1 8.3 2.9 5 6.4 5c2 0 3.5 1.1 4.4 2.4h2.4C14.1 6.1 15.6 5 17.6 5c3.5 0 5.3 3.3 3.9 6.4-2 4.4-9.5 9.1-9.5 9.1z" />
    </svg>
  );
}
function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function HubRoute({ data, wishlist, onToggleOutfit, onNav }) {
  const { slug } = useParams();
  return <HubPage data={data} hubId={slug} wishlist={wishlist} onToggleOutfit={onToggleOutfit} onNav={onNav} />;
}
function SectionRoute({ data, wishlist, onToggleOutfit, onNav }) {
  const { occasion } = useParams();
  return <SectionPage data={data} occId={occasion} wishlist={wishlist} onToggleOutfit={onToggleOutfit} onNav={onNav} />;
}
function LookRoute({ data, wishlist, onToggleOutfit, onNav }) {
  const { slug } = useParams();
  return <LookDetailPage data={data} slug={slug} wishlist={wishlist} onToggleOutfit={onToggleOutfit} onNav={onNav} />;
}

function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('potato_closet_v1') || '{"outfits":[],"items":[]}');
    } catch {
      return { outfits: [], items: [] };
    }
  });

  useEffect(() => {
    localStorage.setItem('potato_closet_v1', JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    fetch(assetUrl('data/studio_data.json'))
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setMenuOpen(false);
  }, [location.pathname]);

  const nav = (to) => {
    const target = to === '/studio' && !STUDIO_ENABLED ? '/' : to;
    navigate(target);
    setMenuOpen(false);
  };

  const toggleSaveOutfit = (slug) =>
    setWishlist((prev) => ({
      ...prev,
      outfits: prev.outfits.includes(slug)
        ? prev.outfits.filter((x) => x !== slug)
        : [...prev.outfits, slug],
    }));

  if (error) {
    return (
      <div className="state-screen">
        <h2>Couldn’t load looks</h2>
        <p>{error}</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="state-screen">
        <div className="loader-dot" />
        <p>Loading…</p>
      </div>
    );
  }

  const inHome = location.pathname === '/';
  const inStores = location.pathname.startsWith('/stores');
  const inCloset = location.pathname.startsWith('/closet');
  const inStudio = STUDIO_ENABLED && location.pathname.startsWith('/studio');
  const savedCount = wishlist.outfits.length;

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <button className="brand-wordmark" onClick={() => nav('/')}>
            <span className="brand-wordmark-dot" />
            {data.brandName}
          </button>

          <nav className="header-links">
            <button className={inHome ? 'active' : ''} onClick={() => nav('/')}>Shop</button>
            <button onClick={() => nav('/hub/trendy-genz')}>Western</button>
            <button onClick={() => nav('/hub/ethnic-indo-western')}>Ethnic</button>
            <button onClick={() => nav('/hub/accessories-jewellery-handbags')}>Accessories</button>
            <button className={inStores ? 'active' : ''} onClick={() => nav('/stores')}>Brands</button>
            {STUDIO_ENABLED && (
              <button className={inStudio ? 'active' : ''} onClick={() => nav('/studio')}>Studio</button>
            )}
          </nav>

          <div className="header-actions">
            <button
              className="icon-btn"
              aria-label="Search looks"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (!inHome) nav('/');
              }}
            >
              <SearchIcon />
            </button>
            <button className="icon-btn" aria-label="Saved looks" onClick={() => nav('/closet')}>
              <HeartIcon filled={inCloset || savedCount > 0} />
              {savedCount > 0 && <span className="icon-badge">{savedCount}</span>}
            </button>
            <button className="icon-btn mobile-menu-btn" aria-label="Menu" onClick={() => setMenuOpen(true)}>
              <MenuIcon />
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="header-search-bar">
            <div className="header-search-inner">
              <SearchIcon />
              <input
                autoFocus
                type="text"
                placeholder="Search dresses, lehengas, jeans, bags, brands…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button className="search-clear" onClick={() => setSearchQuery('')}>Clear</button>
              )}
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
                {data.brandName}
              </span>
              <button className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close">✕</button>
            </div>
            <div className="drawer-nav">
              <button className={inHome ? 'active' : ''} onClick={() => nav('/')}>Shop All Looks</button>
              <button className={inStores ? 'active' : ''} onClick={() => nav('/stores')}>Featured Brands</button>
              <button className={inCloset ? 'active' : ''} onClick={() => nav('/closet')}>Saved ({savedCount})</button>
              <div className="drawer-section-label">Categories</div>
              {data.hubs.map((h) => (
                <button key={h.id} onClick={() => nav(`/hub/${h.id}`)}>{h.shortLabel}</button>
              ))}
              {STUDIO_ENABLED && (
                <>
                  <div className="drawer-section-label">Private</div>
                  <button onClick={() => nav('/studio')}>Manager Studio</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="main-content">
        <Routes>
          <Route
            path="/"
            element={
              <StorefrontHome
                data={data}
                searchQuery={searchQuery}
                wishlist={wishlist}
                onToggleOutfit={toggleSaveOutfit}
                onNav={nav}
              />
            }
          />
          <Route path="/hub/:slug" element={<HubRoute data={data} wishlist={wishlist} onToggleOutfit={toggleSaveOutfit} onNav={nav} />} />
          <Route path="/section/:occasion" element={<SectionRoute data={data} wishlist={wishlist} onToggleOutfit={toggleSaveOutfit} onNav={nav} />} />
          <Route path="/look/:slug" element={<LookRoute data={data} wishlist={wishlist} onToggleOutfit={toggleSaveOutfit} onNav={nav} />} />
          <Route path="/stores" element={<StoresDirectory data={data} onNav={nav} />} />
          <Route
            path="/closet"
            element={
              <ClosetPage
                data={data}
                wishlist={wishlist}
                onClear={() => setWishlist({ outfits: [], items: [] })}
                onToggleOutfit={toggleSaveOutfit}
                onNav={nav}
              />
            }
          />
          <Route path="/studio" element={STUDIO_ENABLED ? <ManagerDashboard /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <div className="footer-brand">{data.brandName}</div>
            <p className="footer-note">
              Independent style curation. Links take you directly to each brand’s store page; prices and availability may vary by size or promotion.
            </p>
          </div>
          <div className="footer-links">
            <button onClick={() => nav('/')}>Shop</button>
            <button onClick={() => nav('/hub/ethnic-indo-western')}>Ethnic</button>
            <button onClick={() => nav('/hub/accessories-jewellery-handbags')}>Accessories</button>
            <button onClick={() => nav('/stores')}>Brands</button>
            <button onClick={() => nav('/closet')}>Saved</button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppShell />
    </HashRouter>
  );
}
