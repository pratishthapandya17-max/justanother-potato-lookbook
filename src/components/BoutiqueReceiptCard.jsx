import React from 'react';

function Barcode({ seed }) {
  const widths = [2, 1, 3, 1, 2, 2, 1, 4, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 4, 1, 2, 1, 3, 1, 2, 2, 1, 3, 1, 2];
  let x = 4;
  const bars = [];
  for (let i = 0; i < widths.length; i++) {
    const bw = Math.max(1, widths[i] + (i % 3 === 0 ? seed.charCodeAt(i % seed.length) % 2 : 0));
    if (i % 2 === 0) {
      bars.push(<rect key={i} x={x} y="0" width={bw * 2.1} height="40" fill="#1B1816" />);
    }
    x += bw * 2.3 + 2.1;
    if (x > 250) break;
  }
  return (
    <svg className="receipt-barcode" viewBox="0 0 256 42" aria-hidden="true">
      {bars}
    </svg>
  );
}

function SawEdge({ flip = false }) {
  const pts = [];
  for (let x = 0; x <= 400; x += 16) {
    pts.push(!flip ? `L${x + 8},0 L${x + 16},12` : `L${x + 8},12 L${x + 16},0`);
  }
  const d = !flip ? `M0,12 ${pts.join(' ')} L400,12 Z` : `M0,0 ${pts.join(' ')} L400,0 Z`;
  return (
    <svg className="saw-edge" viewBox="0 0 400 12" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="#FFFEFA" />
    </svg>
  );
}

export default function BoutiqueReceiptCard({
  outfit,
  index,
  activePin,
  onHoverItem,
  onOpenDrawer,
}) {
  const total = outfit.items.reduce((acc, it) => acc + Number(it.exact_live_price), 0);
  const verifiedDay = (outfit.items[0]?.price_verified_at || '').slice(0, 10) || '2026-12-21';
  const sku = `JP-${verifiedDay.replaceAll('-', '')}-LOOK${String(index + 1).padStart(2, '0')}`;

  return (
    <div className="receipt-shell">
      <SawEdge />
      <div className="receipt-paper">
        <div className="rc-brand">@JUSTANOTHER_POTATO</div>
        <div className="rc-sub">CURATED ARCHIVE • LIVE RECEIPT</div>

        <div className="rc-meta">
          <span>VERIFIED: {verifiedDay}</span>
          <span>LOOK #{String(index + 1).padStart(2, '0')}</span>
        </div>

        <div className="rc-items">
          {outfit.items.map((item) => {
            const isActive = activePin === item.pin_number;
            return (
              <a
                key={item.item_id}
                href={item.exact_product_url}
                target="_blank"
                rel="noopener noreferrer"
                className={`rc-row ${isActive ? 'active' : ''}`}
                onMouseEnter={() => onHoverItem(item.pin_number)}
                onFocus={() => onHoverItem(item.pin_number)}
                title={`Open ${item.platform} · ${item.display_name} (${item.selected_variant})`}
              >
                <div>
                  <div className="rc-title">
                    {item.pin_number}. {item.display_name}
                  </div>
                  <div className="rc-plat">
                    [{item.platform}] · {item.selected_variant}
                  </div>
                </div>
                <div className="rc-price">₹{Number(item.exact_live_price).toLocaleString('en-IN')}</div>
              </a>
            );
          })}
        </div>

        <div className="rc-dots" />

        <div className="rc-total">
          <span>TOTAL LOOK:</span>
          <strong>₹{total.toLocaleString('en-IN')}</strong>
        </div>

        <div className="rc-vibe">
          <span>EST. DESIGNER VIBE</span>
          <b>{outfit.est_designer_vibe}</b>
        </div>

        <button className="btn-full-look" onClick={() => onOpenDrawer(outfit)}>
          All {outfit.items.length} Links &amp; Real Photos →
        </button>

        <Barcode seed={sku} />
        <div className="rc-sku">{sku}</div>

        <div className="rc-footer">
          ✓ 1-TAP DIRECT STORE LINKS · #AFFILIATE
          <br />
          TAP ANY PIECE OR ROW TO SHOP NOW
        </div>
      </div>
      <SawEdge flip />
    </div>
  );
}
