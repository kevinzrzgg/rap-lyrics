// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#ff4f8b;--surface:#fff0f5;--text:#2a1020;--accent:#7a1840;--on-accent:#fff7fa;--secondary:#ffd0e0;--line:#7a1840;--radius:16px}html,body{background:var(--background);color:var(--text)}";
