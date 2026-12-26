/* ==========================================================================
   LitFarms Tracker — appearance presets
   One list each for Colors (colors only), Theme (overall style), and
   Filter Bar Location. The early script in index.html and merch.html reads
   these lists before first paint, and app.js builds the Settings pickers from them.
   ========================================================================== */

window.LIT_THEMES = [
  /* Dark colors. swatchBg and swatchAccent draw the small preview dot in Settings. */
  { id: 'red', label: 'Classic Red (Default)', swatchBg: '#140b0b', swatchAccent: '#e50914' },
  { id: 'blue', label: 'Classic Blue', swatchBg: '#0a1120', swatchAccent: '#2563eb' },
  { id: 'green', label: 'Classic Green', swatchBg: '#08140d', swatchAccent: '#16a34a' },
  { id: 'violet', label: 'Classic Violet', swatchBg: '#120b20', swatchAccent: '#7c3aed' },
  { id: 'modern', label: 'Deep Navy', tonal: true, swatchBg: '#121a2e', swatchAccent: '#4263eb' },
  { id: 'neon', label: 'Ultraviolet', tonal: true, swatchBg: '#0e0a2c', swatchAccent: '#a21caf' },
  { id: 'amber', label: 'Amber Glow', tonal: true, swatchBg: '#17110a', swatchAccent: '#d97706' },
  { id: 'rose', label: 'Rose Noir', tonal: true, swatchBg: '#1a0d15', swatchAccent: '#f43f5e' },
  { id: 'ocean', label: 'Ocean Deep', tonal: true, swatchBg: '#081a29', swatchAccent: '#0891b2' },
  { id: 'sunset', label: 'Sunset', tonal: true, swatchBg: '#1c0e1a', swatchAccent: '#ea580c' },
  { id: 'flat-dark', label: 'Black Gold', tonal: true, swatchBg: '#131313', swatchAccent: '#facc15' },
  /* White colors */
  { id: 'white-red', label: 'White · Red', light: true, swatchBg: '#ffffff', swatchAccent: '#d40a13' },
  { id: 'white-blue', label: 'White · Blue', light: true, swatchBg: '#ffffff', swatchAccent: '#1d4ed8' },
  { id: 'white-green', label: 'White · Green', light: true, swatchBg: '#ffffff', swatchAccent: '#15803d' },
  { id: 'white-violet', label: 'White · Violet', light: true, swatchBg: '#ffffff', swatchAccent: '#6d28d9' },
  /* Light colors: white or tinted light surfaces */
  { id: 'modern-light', label: 'Frost', light: true, swatchBg: '#e8eefa', swatchAccent: '#4263eb' },
  { id: 'sand', label: 'Warm Sand', light: true, swatchBg: '#f1e8d9', swatchAccent: '#b45309' },
  { id: 'mint', label: 'Cool Mint', light: true, swatchBg: '#e8f2ed', swatchAccent: '#0f766e' },
  { id: 'blush', label: 'Soft Blush', light: true, swatchBg: '#f4e9ed', swatchAccent: '#be185d' },
  { id: 'flat-light', label: 'Mono White', light: true, swatchBg: '#f4f4f4', swatchAccent: '#111111' }
];

/* Theme: the overall look, independent of the colors.
   vibe is the class added to <html> and to the Appearance preview; Classic adds none. */
window.LIT_DESIGN_THEMES = [
  { id: 'classic', label: 'Classic', desc: 'The current look: condensed titles, soft edges and standard shadows.' },
  { id: 'modern', label: 'Modern', vibe: 'vibe-modern', desc: 'Clean sans titles, rounded cards and pill-shaped controls.' },
  { id: 'flat', label: 'Flat', vibe: 'vibe-flat', desc: 'Square corners, solid bars and no shadows.' },
  { id: 'neon', label: 'Neon', vibe: 'vibe-neon', desc: 'A strong accent glow on cards, buttons and the floating cart.' }
];

window.LIT_LAYOUTS = [
  { id: 'classic', label: 'Classic', desc: 'Filters above the products.' },
  { id: 'sidebar-left', label: 'Left Sidebar', desc: 'Filters in a fixed left column.' },
  { id: 'sidebar-right', label: 'Right Sidebar', desc: 'Brand, cart and filters in a fixed right column.' }
];

/* Settings saved before Theme was its own option: the old presets that included a
   style start with that style so the look stays the same after the update. */
window.LIT_LEGACY_DESIGN = {
  modern: 'modern',
  'modern-light': 'modern',
  neon: 'neon',
  'flat-dark': 'flat',
  'flat-light': 'flat'
};
