import React from 'react';

/** Delicate hairline 4-point starlight glyph in soft champagne-starlight for Starlit Velvet */
export function GlamGlyph({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className="glam-glyph">
      <path d="M8 0.8L9.55 6.45L15.2 8L9.55 9.55L8 15.2L6.45 9.55L0.8 8L6.45 6.45L8 0.8Z" fill="#F7D9A8" />
    </svg>
  );
}

/** Refined thin-stroke category icons (strokeWidth=1.5, 22px, zero cartoon emojis!) */
export function CategoryIcon({ slug, size = 22 }) {
  const stroke = slug === 'todays-drop' ? '#F7D9A8' : '#FFF3F8';
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke,
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (slug) {
    case 'todays-drop':
      return (
        <svg {...common}>
          <path d="M12 2.8L13.9 8.1L19.2 10L13.9 11.9L12 17.2L10.1 11.9L4.8 10L10.1 8.1L12 2.8Z" />
          <path d="M18.5 16.5L19.3 18.7L21.5 19.5L19.3 20.3L18.5 22.5L17.7 20.3L15.5 19.5L17.7 18.7L18.5 16.5Z" stroke="#FF6BB5" />
        </svg>
      );
    case 'western-wear':
      return (
        <svg {...common}>
          <path d="M9 3.5L10.5 6.5L12 5.5L13.5 6.5L15 3.5" />
          <path d="M9 3.5L7.5 9L9.2 10.5L6 20.5H18L14.8 10.5L16.5 9L15 3.5" />
          <path d="M9.2 10.5H14.8" />
        </svg>
      );
    case 'indian-wear':
      return (
        <svg {...common}>
          <path d="M12 3.5C14.8 7 15.5 10.5 12 14.5C8.5 10.5 9.2 7 12 3.5Z" />
          <path d="M12 14.5C9.2 13.8 6.4 11.8 5.2 8.8C7.8 9 10.4 10.8 12 14.5Z" />
          <path d="M12 14.5C14.8 13.8 17.6 11.8 18.8 8.8C16.2 9 13.6 10.8 12 14.5Z" />
          <path d="M6.5 18.5C8.3 19.8 10.1 20.4 12 20.4C13.9 20.4 15.7 19.8 17.5 18.5" />
        </svg>
      );
    case 'footwear':
      return (
        <svg {...common}>
          <path d="M4 13.5C6.8 13.5 9.2 11.5 11 8L12.5 9.2C14.5 11.5 17 14 20.5 15C21.3 15.2 21.5 16.5 20.4 17H4V13.5Z" />
          <path d="M5.5 17V20.5" />
          <path d="M16.5 17C16.5 18.2 15.5 18.5 14 18.5" />
        </svg>
      );
    case 'jewellery':
      return (
        <svg {...common}>
          <path d="M7 4.5H17L20.5 9.5L12 20.5L3.5 9.5L7 4.5Z" />
          <path d="M3.5 9.5H20.5" />
          <path d="M7 4.5L9.5 9.5L12 20.5L14.5 9.5L17 4.5" />
        </svg>
      );
    case 'handbags':
      return (
        <svg {...common}>
          <rect x="4.5" y="9" width="15" height="11.5" rx="2.5" />
          <path d="M8.5 9V7A3.5 3.5 0 0 1 15.5 7V9" />
          <path d="M4.5 13H19.5" />
          <circle cx="12" cy="13" r="0.9" fill={stroke} stroke="none" />
        </svg>
      );
    case 'watches-wearables':
      return (
        <svg {...common}>
          <rect x="7.5" y="6.5" width="9" height="11" rx="2" />
          <path d="M9.5 6.5L10 3H14L14.5 6.5" />
          <path d="M9.5 17.5L10 21H14L14.5 17.5" />
          <path d="M12 9.8V12.2L13.6 13.4" />
        </svg>
      );
    case 'belts-scarves-more':
    default:
      return (
        <svg {...common}>
          <path d="M12 11.5C9.5 7.8 4.8 6.8 4.5 10.2C4.2 13 8.8 12.8 12 11.5Z" />
          <path d="M12 11.5C14.5 7.8 19.2 6.8 19.5 10.2C19.8 13 15.2 12.8 12 11.5Z" />
          <circle cx="12" cy="11.5" r="1.5" />
          <path d="M11 12.8L8.8 19.5" />
          <path d="M13 12.8L15.2 19.5" />
        </svg>
      );
  }
}
