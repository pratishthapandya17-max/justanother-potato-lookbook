import React from 'react';
import LookCard from './LookCard.jsx';

export default function ClosetPage({ data, wishlist, onClear, onToggleOutfit, onNav }) {
  const savedLooks = data.looks.filter((l) => wishlist.outfits.includes(l.slug));

  return (
    <div className="page-wrap">
      <div className="breadcrumb">
        <button onClick={() => onNav('/')}>Shop</button>
        <span>/</span>
        <span>Saved</span>
      </div>
      <div className="section-head" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="section-title">Saved Looks</h1>
          <p className="section-sub">Your personal shortlist saved on this device.</p>
        </div>
        {savedLooks.length > 0 && (
          <button className="btn-ghost" onClick={onClear}>Clear all</button>
        )}
      </div>
      {savedLooks.length === 0 ? (
        <div className="empty-box">
          <p>Tap the heart icon on any look to save it here.</p>
          <button className="btn-dark" style={{ marginTop: 14 }} onClick={() => onNav('/')}>Explore Looks</button>
        </div>
      ) : (
        <div className="look-grid">
          {savedLooks.map((look) => (
            <LookCard
              key={look.slug}
              look={look}
              saved
              onToggleSave={onToggleOutfit}
              onOpen={(slug) => onNav(`/look/${slug}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
