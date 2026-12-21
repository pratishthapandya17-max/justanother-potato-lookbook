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

// Strictly defaults to false in production builds so /#/studio is hidden on GitHub Pages.
const STUDIO_ENABLED = import.meta.env.VITE_ENABLE_STUDIO === 'true';

function HubRoute({ data, onNav, onSelectStore }) {
  const { slug } = useParams();
  return <HubPage data={data} hubId={slug} onNav={onNav} onSelectStore={onSelectStore} />;
}

function SectionRoute({ data, wishlist, onToggleOutfit, onNav }) {
  const { occasion } = useParams();
  return (
    <SectionPage
      data={data}
      occId={occasion}
      wishlist={wishlist}
      onToggleOutfit={onToggleOutfit}
      onNav={onNav}
    />
  );
}

function LookRoute({ data, wishlist, onToggleOutfit, onToggleItem, onNav }) {
  const { slug } = useParams();
  return (
    <LookDetailPage
      data={data}
      slug={slug}
      wishlist={wishlist}
      onToggleOutfit={onToggleOutfit}
      onToggleItem={onToggleItem}
      onNav={onNav}
    />
  );
}

function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [storeFilter, setStoreFilter] = useState('');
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
        if (!res.ok) throw new Error(`HTTP ${res.status} loading studio_data.json`);
        return res.json();
      })
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  const nav = (to) => {
    const target = to === '/studio' && !STUDIO_ENABLED ? '/' : to;
    navigate(target);
  };

  const toggleSaveOutfit = (slug) =>
    setWishlist((prev) => ({
      ...prev,
      outfits: prev.outfits.includes(slug)
        ? prev.outfits.filter((x) => x !== slug)
        : [...prev.outfits, slug],
    }));

  const toggleSaveItem = (iid) =>
    setWishlist((prev) => ({
      ...prev,
      items: prev.items.includes(iid)
        ? prev.items.filter((x) => x !== iid)
        : [...prev.items, iid],
    }));

  if (error) {
    return (
      <div className="state-screen">
        <h2>Load Error</h2>
        <p>{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="state-screen">
        <div className="loader-dot" />
        <p className="muted">Loading storefront…</p>
      </div>
    );
  }

  const inStudio = STUDIO_ENABLED && location.pathname.startsWith('/studio');
  const inCloset = location.pathname.startsWith('/closet');
  const inStores = location.pathname.startsWith('/stores');
  const closetCount = wishlist.outfits.length + wishlist.items.length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-mark" onClick={() => nav('/')}>
            <span className="brand-dot" />
            <div>
              <div className="brand-handle">{data.brand.handle}</div>
              <div className="brand-sub">
                5 HUBS · 12 OCCASIONS · 50 BRANDS · CAP ≤ ₹{data.brand.max_total_outfit_price.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
          <div className="top-nav">
            <nav className="mode-switch">
              <button
                className={!inStudio && !inCloset && !inStores ? 'active' : ''}
                onClick={() => nav('/')}
              >
                Shop
              </button>
              <button
                className={inStores ? 'active' : ''}
                onClick={() => nav('/stores')}
              >
                50 Brands
              </button>
              {STUDIO_ENABLED && (
                <button
                  className={inStudio ? 'active' : ''}
                  onClick={() => nav('/studio')}
                >
                  Manager Studio
                </button>
              )}
            </nav>
            <button
              className={`closet-pill ${inCloset ? 'active' : ''}`}
              onClick={() => nav('/closet')}
            >
              ♡ Closet <span className="closet-count">{closetCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <Routes>
          <Route
            path="/"
            element={
              <StorefrontHome
                data={data}
                wishlist={wishlist}
                onToggleOutfit={toggleSaveOutfit}
                onNav={nav}
              />
            }
          />
          <Route
            path="/hub/:slug"
            element={<HubRoute data={data} onNav={nav} onSelectStore={setStoreFilter} />}
          />
          <Route
            path="/section/:occasion"
            element={
              <SectionRoute
                data={data}
                wishlist={wishlist}
                onToggleOutfit={toggleSaveOutfit}
                onNav={nav}
              />
            }
          />
          <Route
            path="/look/:slug"
            element={
              <LookRoute
                data={data}
                wishlist={wishlist}
                onToggleOutfit={toggleSaveOutfit}
                onToggleItem={toggleSaveItem}
                onNav={nav}
              />
            }
          />
          <Route
            path="/stores"
            element={
              <StoresDirectory
                data={data}
                storeFilter={storeFilter}
                onSelectStore={setStoreFilter}
                onNav={nav}
              />
            }
          />
          <Route
            path="/closet"
            element={
              <ClosetPage
                data={data}
                wishlist={wishlist}
                onClear={() => setWishlist({ outfits: [], items: [] })}
                onToggleOutfit={toggleSaveOutfit}
                onToggleItem={toggleSaveItem}
                onNav={nav}
              />
            }
          />
          <Route
            path="/studio"
            element={STUDIO_ENABLED ? <ManagerDashboard data={data} /> : <Navigate to="/" replace />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="app-footer">
        <div>
          Model images are styled previews of the exact linked pieces. Live prices verified {data.verified_date}; may vary by size/sale.
        </div>
        <div className="footer-muted">
          {data.brand.handle} · 5 Hubs · 12 Occasions · 50 Brands (+ Savana) · Hard Cap ≤ ₹{data.brand.max_total_outfit_price.toLocaleString('en-IN')}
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
