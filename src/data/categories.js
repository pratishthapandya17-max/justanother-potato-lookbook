/**
 * Single Source of Truth for @justanother_potato's 8 Categories (exclusive Today's Drop + 7 closet categories).
 * Matches config/mega_menu.json & frontend/public/data/index.json strictly.
 * NOTE: `tops` replaces legacy `tops-blouses` (no standalone Blouses anywhere).
 */
export const CATEGORIES = [
  {
    slug: 'todays-drop',
    label: "Today's Drop",
    exclusive: true,
    subcategories: [],
  },
  {
    slug: 'western-wear',
    label: 'Western Wear',
    subcategories: [
      { slug: 'trending-dresses', label: 'Trending Dresses' },
      { slug: 'statement-tops-corsets', label: 'Tops & Corsets' },
      { slug: 'baby-tees-sculpted-basics', label: 'Baby Tees & Basics' },
      { slug: 'wide-leg-baggy-denim', label: 'Wide-Leg & Baggy Denim' },
      { slug: 'tailored-trousers-cargos', label: 'Tailored Trousers & Cargos' },
      { slug: 'mini-midi-scarf-skirts', label: 'Mini, Midi & Scarf Skirts' },
      { slug: 'matching-co-ord-sets', label: 'Matching Co-ord Sets' },
      { slug: 'blazers-tailored-vests', label: 'Blazers & Tailored Vests' },
      { slug: 'bombers-trenches-shrugs', label: 'Bombers, Trenches & Shrugs' },
    ],
  },
  {
    slug: 'indian-wear',
    label: 'Indian Wear',
    subcategories: [
      { slug: 'contemporary-kurta-sets', label: 'Contemporary Kurta Sets' },
      { slug: 'pre-draped-concept-sarees', label: 'Pre-Draped & Concept Sarees' },
      { slug: 'modern-lehengas-corset-sets', label: 'Modern Lehengas & Corset Sets' },
      { slug: 'indo-western-cape-sets', label: 'Indo-Western & Cape Sets' },
      { slug: 'festive-co-ords-shararas', label: 'Festive Co-ords & Shararas' },
      { slug: 'statement-dupattas-ethnic-jackets', label: 'Statement Dupattas & Ethnic Jackets' },
    ],
  },
  {
    slug: 'footwear',
    label: 'Footwear',
    subcategories: [
      { slug: 'ballet-flats-mary-janes', label: 'Ballet Flats & Mary Janes' },
      { slug: 'kitten-block-strappy-heels', label: 'Kitten, Block & Strappy Heels' },
      { slug: 'retro-chunky-sneakers', label: 'Retro & Chunky Sneakers' },
      { slug: 'ankle-knee-boots', label: 'Ankle & Knee Boots' },
      { slug: 'platform-sandals-mules', label: 'Platform Sandals & Mules' },
    ],
  },
  {
    slug: 'jewellery',
    label: 'Jewellery',
    subcategories: [
      { slug: 'sculptural-earrings-jhumkas', label: 'Sculptural Earrings & Jhumkas' },
      { slug: 'layered-chains-chokers', label: 'Layered Chains & Chokers' },
      { slug: 'stackable-rings-cuffs', label: 'Stackable Rings & Cuffs' },
      { slug: 'anti-tarnish-925-silver', label: 'Anti-Tarnish & 925 Silver' },
      { slug: 'modern-bridal-festive-sets', label: 'Modern Bridal & Festive Sets' },
    ],
  },
  {
    slug: 'handbags',
    label: 'Handbags',
    subcategories: [
      { slug: 'shoulder-slouchy-totes', label: 'Shoulder & Slouchy Totes' },
      { slug: 'mini-bags-evening-clutches', label: 'Mini Bags & Evening Clutches' },
      { slug: 'crossbody-sling-bags', label: 'Crossbody & Sling Bags' },
    ],
  },
  {
    slug: 'belts-scarves-more',
    label: 'Belts, Scarves & More',
    subcategories: [
      { slug: 'waist-chains-statement-belts', label: 'Waist Chains & Statement Belts' },
      { slug: 'claw-clips-hair-bows-caps', label: 'Claw Clips, Hair Bows & Caps' },
      { slug: 'silk-scarves-bandanas', label: 'Silk Scarves & Bandanas' },
    ],
  },
  {
    slug: 'watches-wearables',
    label: 'Watches & Wearables',
    subcategories: [
      { slug: 'vintage-dainty-watches', label: 'Vintage & Dainty Watches' },
      { slug: 'minimalist-bracelet-watches', label: 'Minimalist & Bracelet Watches' },
    ],
  },
];

export const HEADER_NAV_SLUGS = [
  'todays-drop',
  'western-wear',
  'indian-wear',
  'footwear',
  'jewellery',
  'handbags',
];

export const CATEGORY_REDIRECTS = {
  'modern-desi': '/category/indian-wear',
  'everyday-runway': '/category/western-wear',
  'it-shoes': '/category/footwear',
  'viral-jewels': '/category/jewellery',
  'it-bags-travel': '/category/handbags',
  'style-add-ons': '/category/belts-scarves-more',
  'tops-blouses': '/category/western-wear/statement-tops-corsets',
  'fresh-drops': '/category/todays-drop',
  'full-fits': '/category/todays-drop',
  'every-body': '/',
  'studio-athleisure': '/',
};

export function findCategory(slug) {
  return CATEGORIES.find((c) => c.slug === slug) || null;
}

export function findSubcategory(catSlug, subSlug) {
  const cat = findCategory(catSlug);
  if (!cat) return null;
  return cat.subcategories.find((s) => s.slug === subSlug) || null;
}
