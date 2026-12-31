// Small, shared outline icons. All artwork is selected from this fixed set.
const shapes={
  hanger:'<path d="M10 7a2 2 0 1 1 4 0c0 1-2 2-2 3l9 5v3H3v-3l9-5"/>',
  food:'<path d="M3 6h18l-2 14H5L3 6zm0 0 2-3h14l2 3M8 11h8"/>',
  perfume:'<rect x="5" y="9" width="14" height="12" rx="2"/><path d="M9 9V5h6v4m-3-4V3h5m-8 12h6"/>',
  magnet:'<path d="M4 4h5v9a3 3 0 0 0 6 0V4h5v9a8 8 0 0 1-16 0V4zm0 5h5m6 0h5"/>',
  drawer:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 12h18m-11-3h4m-4 7h4"/>',
  inventory:'<path d="M3 21V3h18v18M3 12h18M7 6h4v6H7zm6 9h4v6h-4zM3 21h18"/>',
  alert:'<path d="M12 4 2.5 20h19L12 4zm0 6v4m0 3h.01"/>',
  boxPlus:'<path d="m12 2 9 5v7m-9 8-9-5V7l9-5zm0 20v-9l-9-5m9 5 9-5m-2 8v6m-3-3h6"/>',
  menu:'<path d="M4 8h16M10 16h10"/>',
  cartPlus:'<path d="M2 3h3l3 12h11l2-5M7 8h6m5-5v6m-3-3h6"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>',
  cart:'<path d="M2 3h3l3 12h11l3-8H6"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>',
  heart:'<path d="M20.8 8.4c0 4-8.8 9.6-8.8 9.6S3.2 12.4 3.2 8.4a4.5 4.5 0 0 1 8.8-1.2 4.5 4.5 0 0 1 8.8 1.2Z"/>',
  box:'<path d="M21 8l-9 5-9-5m9 5v9M3 7l9-5 9 5v10l-9 5-9-5zM7.5 4.5l9 5"/>',
  bags:'<path d="M5 8h14l2 13H3L5 8zm4 2V6a3 3 0 0 1 6 0v4"/>',
  person:'<circle cx="12" cy="7.5" r="3.5"/><path d="M4.5 21v-2.5a7.5 7.5 0 0 1 15 0V21"/>',
  mail:'<rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="m3 6 9 7 9-7"/>',
  phone:'<path d="M8 3H5a2 2 0 0 0-2 2 16 16 0 0 0 16 16 2 2 0 0 0 2-2v-3l-5-2-2 2a11 11 0 0 1-6-6l2-2z"/>',
  message:'<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.5-.7L4 21l1.2-4.4a8.5 8.5 0 1 1 15.3-5.1zM8 12h8m-8-3h6"/>',
  facebook:'<path d="M14 22v-9h3l.5-4H14V7c0-1 .3-2 2-2h2V2h-3c-3 0-5 2-5 5v2H7v4h3v9"/>',
  instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  sliders:'<path d="M4 7h8m4 0h4M4 17h4m4 0h8"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  ruler:'<path d="m3 16 13-13 5 5L8 21zM7 12l2 2m2-6 2 2m2-6 2 2"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8.5" r="1"/>',
  orbit:'<ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-35 12 12)"/><path d="M15.5 5.5V3h-3"/><circle cx="12" cy="12" r="1"/>',
  arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',
  left:'<path d="M20 12H4m6 6-6-6 6-6"/>',
  external:'<path d="M6 18 18 6M8 6h10v10"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  orders:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6m-6 4h6"/>',
  wholesale:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18m-11 0v3h4v-3"/>',
  tag:'<path d="M3 4h8l10 10-7 7L3 10z"/><circle cx="7.5" cy="7.5" r="1"/>',
  card:'<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/>',
  chart:'<path d="M3 3v18h18M8 16V11m5 5V7m5 9V5"/>',
  storefront:'<path d="M3 10l2-6h14l2 6c0 2-3 3-4.5 1.5-1.5 1-3 .8-4.5 0-1.5.8-3 1-4.5 0C6 13 3 12 3 10zM5 12v8h14v-8m-9 8v-5h4v5"/>',
  truck:'<path d="M2 5h12v12H2zm12 4h4l4 4v4h-8"/><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/>',
  gift:'<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8m-7-4v12m0-12C5 9 5 3 8 3s4 6 4 6zm0 0c7 0 7-6 4-6s-4 6-4 6z"/>'
};

export function icon(name){
  const path=Object.hasOwn(shapes,name)?shapes[name]:"";
  return path?`<svg class="px-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`:"";
}
