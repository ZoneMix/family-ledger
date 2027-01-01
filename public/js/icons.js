// Hand-drawn icons: 20 px grid, round stroke, no fills. The color is the text color.
const PATHS = {
  // Places
  home: '<path d="M3.5 5.5h7M3.5 10h7M3.5 14.5h7M13.5 5.5l1.25 1.25L17 4.5M13.5 10l1.25 1.25L17 9"/>',
  budget: '<path d="M3.5 16.5h13M5.5 13.5v-3M10 13.5V4M14.5 13.5V7.5"/>',
  entries: '<path d="M4 3h12v14l-2-1.5-2 1.5-2-1.5L8 17l-2-1.5L4 17zM7 7h6M7 10.5h6"/>',
  accounts: '<path d="M3 7.75L10 3.5l7 4.25zM5 7.75v6.5M10 7.75v6.5M15 7.75v6.5M3 16.5h14"/>',
  goals: '<path d="M5 17.25V3.25M5 4h9.5l-2 3.25 2 3.25H5"/>',
  networth: '<path d="M3 3.5V17h14M6.25 12.5l3.5-4 2.75 2.5L17 5.5"/>',
  // Budget groups, each in its own color (js/groups.js)
  'g-giving': '<path d="M10 16.5S3.25 12.5 3.25 7.9A3.5 3.5 0 0 1 10 6.4a3.5 3.5 0 0 1 6.75 1.5c0 4.6-6.75 8.6-6.75 8.6z"/>',
  'g-home': '<path d="M3 9.5l7-6 7 6M5 8v8.5h10V8M8.25 16.5V12h3.5v4.5"/>',
  'g-food': '<path d="M6.25 9v8M3.75 3v3.5a2.5 2.5 0 0 0 5 0V3M6.25 3v5.5M14 17V3c-2 .9-3 3-3 5.5V11h3"/>',
  'g-transport': '<path d="M3 11l1.8-4.6a1.6 1.6 0 0 1 1.5-1h7.4a1.6 1.6 0 0 1 1.5 1L17 11v4H3zM3 11h14M5 15v1.75M15 15v1.75M6 13h.75M13.25 13H14"/>',
  'g-insurance': '<path d="M10 2.75l6 2.25v4.75c0 3.6-2.4 6-6 7.5-3.6-1.5-6-3.9-6-7.5V5zM7.5 10l1.9 1.9 3.4-3.7"/>',
  'g-health': '<path d="M7.75 3.25h4.5v4.5h4.5v4.5h-4.5v4.5h-4.5v-4.5h-4.5v-4.5h4.5z"/>',
  'g-subscriptions': '<path d="M3.5 9a6.6 6.6 0 0 1 11.6-3.2L16.5 7.25M16.5 3.5v3.75h-3.75M16.5 11a6.6 6.6 0 0 1-11.6 3.2L3.5 12.75M3.5 16.5v-3.75h3.75"/>',
  'g-personal': '<circle cx="10" cy="6.5" r="3.25"/><path d="M3.75 17c.5-3.4 3-5 6.25-5s5.75 1.6 6.25 5"/>',
  'g-savings': '<rect x="2.75" y="4.75" width="14.5" height="10.5" rx="2"/><path d="M2.75 8.25h14.5M5.75 12h3"/>',
  'g-investing': '<path d="M3 14.5l4.5-5 3 2.75L17 5.5M12.75 5.25H17V9.5"/>',
  'g-envelope': '<rect x="2.75" y="4.75" width="14.5" height="10.5" rx="2"/><path d="M3.25 6l6.75 5 6.75-5"/>',
  'g-other': '<circle cx="10" cy="10" r="6.5"/><path d="M7 10h.1M10 10h.1M13 10h.1"/>',
  income: '<path d="M10 3v8.5M6.5 8.25L10 11.75l3.5-3.5M3.5 12.5v4h13v-4"/>',
  none: '<circle cx="10" cy="10" r="6.75" stroke-dasharray="3 2.6"/>',
  moved: '<path d="M3.5 7h12M12.5 4l3 3-3 3M16.5 13h-12M7.5 10l-3 3 3 3"/>',
  split: '<path d="M10 3v4.5L5 12.5V17M10 7.5l5 5V17"/>',
  // Controls
  eye: '<path d="M2 10s3-5.5 8-5.5 8 5.5 8 5.5-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.25"/>',
  'eye-off': '<path d="M8 4.7A8 8 0 0 1 10 4.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.3 2.9M12.9 14.9a7.4 7.4 0 0 1-2.9.6C5 15.5 2 10 2 10a14 14 0 0 1 3.9-4.2M3.5 3.5l13 13"/>',
  search: '<circle cx="8.75" cy="8.75" r="5.25"/><path d="M12.75 12.75L17 17"/>',
  'bank-off': '<path d="M1.75 7.75L8 3.75l6.25 4zM3.5 7.75v6M8 7.75v6M12.5 7.75v1.5M1.75 16.25h9.5M16 10.75v3.25M16 16.6v.1"/>',
  twice: '<rect x="3" y="3" width="10" height="10" rx="2"/><path d="M7 16.9h8a2 2 0 0 0 2-2V7"/>',
  done: '<path d="M4 10.5l4 4 8-9"/>',
  go: '<path d="M7.5 4.5L13 10l-5.5 5.5"/>',
  back: '<path d="M12.5 4.5L7 10l5.5 5.5"/>',
  close: '<path d="M5 5l10 10M15 5L5 15"/>',
};

const NS = 'http://www.w3.org/2000/svg';

// Decorative by default: the text or aria-label beside it carries the meaning.
export function icon(name, cls = '') {
  if (!PATHS[name]) throw new Error(`no icon named ${name}`);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('class', cls ? `icon ${cls}` : 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = PATHS[name];
  return svg;
}
