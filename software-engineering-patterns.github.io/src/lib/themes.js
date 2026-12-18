// The themes the theme picker offers: slug (the stylesheet name in
// @lilydesignsystem/themes) to the name shown. After changing this list, run
// `pnpm run themes` to copy the stylesheets into static/assets/themes/, and
// update the slug list in the inline script in src/app.html.
/** @type {Record<string, string>} */
export const THEME_LABELS = {
  light: 'Light',
  dark: 'Dark',
  'united-kingdom-national-health-service-wales-dhcw-design-system': 'NHS Wales DHCW Light',
  'united-kingdom-national-health-service-wales-dhcw-design-system-dark': 'NHS Wales DHCW Dark'
};

export const THEMES = Object.keys(THEME_LABELS);
