// The site around the paint workshop: sidebar, theme and controls come from the files the live site uses right now, so the
// workshop never carries a copy of its own. Read from the feedback page, the smallest one with everything.
const SITE = 'https://wtwikiapp.com';

export async function paintShell() {
  const page = await (
    await fetch(`${SITE}/feedback/`, { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/140.0' } })
  ).text();
  const one = (pattern) => {
    const found = page.match(pattern);
    if (!found) throw Error(`The feedback page has no ${pattern}`);
    return found[0];
  };
  const header = one(/\/assets\/[\w.-]*SiteHeader-[\w-]+\.js/);
  return [
    one(/<script type="importmap">.*?<\/script>/s),
    `<script>try{localStorage.getItem('wt-theme')||localStorage.setItem('wt-theme','light');document.documentElement.dataset.theme=localStorage.getItem('wt-theme')==='dark'||(localStorage.getItem('wt-theme')==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}catch{document.documentElement.dataset.theme='light'}</script>`,
    one(/<script>try\{if\(localStorage\.getItem\('wt-sidebar'\).*?<\/script>/s),
    `<link rel="modulepreload" crossorigin href="${header}" />`,
    '<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=3" />',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3" />',
    '<link rel="stylesheet" href="/fonts/vehicle-names.css" />',
    ...['SiteHeader', 'wt-language', 'wt-controls', 'wt-tablet', 'wt-workbench'].map(
      (name) => `<link rel="stylesheet" href="${one(RegExp(`/assets/${name}-[\\w-]+\\.css`))}" />`,
    ),
    // The switch of the sidebar, since 2026-12-26 together with an assistant that keeps off buttons.
    ...['wt-controls', 'wt-(?:nav-clear|sidebar)', 'wt-glass'].map(
      (name) => `<script defer src="${one(RegExp(`/assets/${name}-[\\w-]+\\.js`))}"></script>`,
    ),
    // j: the JSX runtime, S: SiteHeader, a: renderSite. The workshop belongs to the models page, which links to it.
    `<script type="module">import{j,S,a}from"${header}";a(j.jsx(S,{current:"/models/"}))</script>`,
  ].join('\n    ');
}

/** The page with the site around it and the addresses of the built files. */
export async function paintPage(html, { script, style }) {
  const out = html
    .replace('<!--shell-->', await paintShell())
    .replace('/src/paint/main.ts', script)
    .replace('/src/paint/paint.css', style);
  if (out.includes('/src/paint/') || out.includes('<!--shell-->'))
    throw Error('A placeholder of the page is left');
  return out;
}
