import * as si from 'simple-icons';

const SI_MAP = {
  kotlin: 'siKotlin',
  jetpackcompose: 'siJetpackcompose',
  android: 'siAndroid',
  cplusplus: 'siCplusplus',
  python: 'siPython',
  flask: 'siFlask',
  html5: 'siHtml5',
  css: 'siCss',
  css3: 'siCss',
  javascript: 'siJavascript',
  typescript: 'siTypescript',
  nextdotjs: 'siNextdotjs',
  react: 'siReact',
  tailwindcss: 'siTailwindcss',
  git: 'siGit',
  instagram: 'siInstagram',
  github: 'siGithub',
  gmail: 'siGmail',
};

/**
 * Simple 24x24 line icons for brands/tools not present in simple-icons.
 */
const LINE_ICONS = {
  java: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 12h10v4a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-4z"/>
      <path d="M15 13h2.2a2.3 2.3 0 0 1 0 4.6H15"/>
      <path d="M4 21.5h13"/>
      <path d="M8.5 9c0-1.5 1.8-2 1.8-3.8C10.3 4 9.5 3 9 2.5"/>
      <path d="M12.2 9c0-1.3 1.4-1.8 1.4-3.3 0-1-.6-1.7-1-2.2"/>
    </g>
  `,
  room: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/>
      <path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13"/>
      <path d="M4.5 10c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/>
      <path d="M4.5 14.5c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/>
    </g>
  `,
  linkedin: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="4"/>
      <path d="M8 10.5v6"/>
      <circle cx="8" cy="7.5" r="0.8" fill="${color}" stroke="none"/>
      <path d="M12 16.5v-6"/>
      <path d="M12 12.5a2.5 2.5 0 0 1 5 0v4"/>
    </g>
  `,
  email: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2.5"/>
      <path d="M3.5 6.5l8.5 6.2 8.5-6.2"/>
    </g>
  `,
  fallback: (color) => `
    <g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <rect x="4" y="4" width="7" height="7" rx="1.5"/>
      <rect x="13" y="4" width="7" height="7" rx="1.5"/>
      <rect x="4" y="13" width="7" height="7" rx="1.5"/>
      <rect x="13" y="13" width="7" height="7" rx="1.5"/>
    </g>
  `,
};

/**
 * Renders an icon centered at (x, y) with bounding size `size` (scaled from 24x24).
 */
export function renderIcon(iconKey, { x, y, size, color }) {
  const key = String(iconKey || '').toLowerCase();
  const scale = size / 24;
  const siExportName = SI_MAP[key];

  if (siExportName && si[siExportName]) {
    const icon = si[siExportName];
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${icon.path}" fill="${color}"/></g>`;
  }

  const lineFn = LINE_ICONS[key] ?? LINE_ICONS.fallback;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${lineFn(color)}</g>`;
}
