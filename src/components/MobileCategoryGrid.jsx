import React from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../data/categories.js';
import { CategoryIcon } from './GlamIcons.jsx';

const ORDER = [
  'todays-drop',
  'western-wear',
  'indian-wear',
  'footwear',
  'jewellery',
  'handbags',
  'watches-wearables',
  'belts-scarves-more',
];

const SHORT_LABELS = {
  'todays-drop': "Today's Drop",
  'western-wear': 'Western',
  'indian-wear': 'Indian',
  footwear: 'Footwear',
  jewellery: 'Jewellery',
  handbags: 'Handbags',
  'watches-wearables': 'Watches',
  'belts-scarves-more': 'Add-Ons',
};

/**
 * Mobile-Only (<= 768px) 4x2 Category Icon Grid on Homepage.
 * Completely hidden (`display: none`) on desktop (`min-width: 769px`).
 */
export default function MobileCategoryGrid({ indexData }) {
  const source = (indexData && Array.isArray(indexData.categories) && indexData.categories.length > 0)
    ? indexData.categories
    : CATEGORIES;

  const bySlug = Object.fromEntries(source.map((c) => [c.slug, c]));
  const items = ORDER.map((slug) => bySlug[slug] || CATEGORIES.find((c) => c.slug === slug)).filter(Boolean);

  return (
    <nav className="mobile-cat-grid" aria-label="Shop by category">
      {items.map((cat) => {
        const isDrop = cat.slug === 'todays-drop';
        return (
          <Link
            key={cat.slug}
            to={`/category/${cat.slug}`}
            className={`mob-cat-tile ${isDrop ? 'is-drop' : ''}`}
          >
            <span className="mob-cat-icon-box">
              <CategoryIcon slug={cat.slug} size={22} />
            </span>
            <span className="mob-cat-label">{SHORT_LABELS[cat.slug] || cat.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
