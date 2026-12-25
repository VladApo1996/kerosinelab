// Builds the static site from src/ into the repo root (GitHub Pages serves the root).
//   node build.mjs
// Texts: src/i18n/<lang>.json · games: src/games.json · privacy: src/privacy/<lang>.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = 'https://kerosinelab.com';
const LANGS = ['en', 'ru', 'ro']; // first one is the default, served from the root
const DEFAULT = LANGS[0];
// Closed tests: one Google Group (anyone can join) for all games → each game's Play opt-in page → its store page.
const BETA_GROUP = 'https://groups.google.com/g/wobblox-testers';
const BETA_GAMES = [
  { name: 'Wobblox', pkg: 'com.kerosinelab.blocks' },
  { name: 'Floppy Tower', pkg: 'com.kerosinelab.tower' },
  { name: 'DProtect: Survivor', pkg: 'com.kerosinelab.dprotectsurvivor' },
];
const betaButtons = (url) => BETA_GAMES.map((g) => `<a class="btn" href="${url(g.pkg)}" rel="noopener">${g.name}</a>`).join(' ');
const BETA = {
  groupUrl: BETA_GROUP,
  optInButtons: betaButtons((p) => `https://play.google.com/apps/testing/${p}`),
  storeButtons: betaButtons((p) => `https://play.google.com/store/apps/details?id=${p}`),
};

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const written = [];
function write(p, s) {
  const file = path.join(ROOT, p);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, s);
  written.push(p);
}

// ---------- data ----------
const dict = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(read(`src/i18n/${l}.json`))]));
for (const l of LANGS) {
  for (const k of Object.keys(dict[DEFAULT])) if (!(k in dict[l])) throw new Error(`src/i18n/${l}.json is missing "${k}"`);
  for (const [k, v] of Object.entries(dict[l])) if (v.includes('"')) throw new Error(`src/i18n/${l}.json "${k}": use “typographic” quotes, not "`);
}
const games = JSON.parse(read('src/games.json'));
for (const g of games) {
  for (const f of ['genre', 'desc', 'alt']) for (const l of LANGS) if (!g[f]?.[l]) throw new Error(`games.json "${g.id}" is missing ${f}.${l}`);
  if (!(`status_${g.status}` in dict[DEFAULT])) throw new Error(`games.json "${g.id}": unknown status "${g.status}"`);
  // platform: one string for every language ("Android") or a text per language
  if (typeof g.platform !== 'string') for (const l of LANGS) if (!g.platform?.[l]) throw new Error(`games.json "${g.id}" is missing platform.${l}`);
}
const layout = read('src/layout.html');

// ---------- helpers ----------
const base = (l) => (l === DEFAULT ? '' : `/${l}`);
// Clean URLs: links say /beta, GitHub Pages serves beta.html for it (the .html address keeps working too).
const slug = (file) => (file === 'index.html' ? '' : file.replace(/\.html$/, ''));
const pageUrl = (l, file) => `${SITE}${base(l)}/${slug(file)}`;
const pad2 = (n) => String(n).padStart(2, '0');

function fill(tpl, vars, where) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in vars)) throw new Error(`Unknown placeholder {{${k}}} in ${where}`);
    return vars[k];
  });
}

function langSwitch(current, file) {
  return LANGS.map((l) => {
    const href = `${base(l)}/${slug(file)}`;
    const cur = l === current ? ' aria-current="true"' : '';
    return `<a href="${href}" hreflang="${l}" lang="${l}" title="${dict[l].langName}"${cur}>${l.toUpperCase()}</a>`;
  }).join('\n      ');
}

function alternates(file) {
  const links = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${pageUrl(l, file)}">`);
  links.push(`<link rel="alternate" hreflang="x-default" href="${pageUrl(DEFAULT, file)}">`);
  return links.join('\n');
}

function renderGames(l) {
  const t = dict[l];
  const cards = games.map((g) => {
    const no = pad2(g.level);
    const wt = g.workingTitle ? ` <span class="wt">${t.workingTitle}</span>` : '';
    // a store link says «Google Play», a game played on the web says «Play»
    const playLabel = /^https:\/\/play\.google\.com\//.test(g.play ?? '') ? t.playOn : t.playNow;
    const play = g.play
      ? `\n            <p class="level-play"><a class="btn" href="${g.play}" rel="noopener">${playLabel}</a></p>`
      : g.beta
        ? `\n            <p class="level-play"><a class="btn" href="${base(l)}${g.beta}">${t.joinBeta}</a></p>`
        : '';
    return `<article class="level frame frame-hover" data-label="level_${no}">
          <div class="level-art"><img src="${g.art}" width="262" height="262" alt="${g.alt[l]}" loading="lazy"></div>
          <div>
            <p class="level-no">${t.levelWord} ${no}</p>
            <h3>${g.name}${wt}</h3>
            <p>${g.desc[l]}</p>
            <dl class="spec">
              <div><dt>${t.specGenre}</dt><dd>${g.genre[l]}</dd></div>
              <div><dt>${t.specPlatform}</dt><dd>${typeof g.platform === 'string' ? g.platform : g.platform[l]}</dd></div>
              <div><dt>${t.specStatus}</dt><dd><span class="dot dot-${g.status}"></span>${t[`status_${g.status}`]}</dd></div>
            </dl>${play}
          </div>
        </article>`;
  });
  cards.push(`<article class="level-next">
          <p class="level-no">${t.levelWord} ${pad2(games.length + 1)}</p>
          <p class="loading">${t.nextLoading}<span class="caret"></span></p>
          <p>${t.nextText}</p>
        </article>`);
  return cards.join('\n        ');
}

function page(l, file, { title, description, main, scripts = '', head = null, privacyCurrent = false, switchTo = file }) {
  const t = dict[l];
  const vars = {
    ...t,
    lang: l,
    base: base(l),
    title,
    description,
    main,
    scripts,
    privacyCurrent: privacyCurrent ? ' aria-current="page"' : '',
    langSwitch: langSwitch(l, switchTo),
    head:
      head ??
      [
        `<link rel="canonical" href="${pageUrl(l, file)}">`,
        alternates(file),
        `<meta property="og:type" content="website">`,
        `<meta property="og:title" content="${title}">`,
        `<meta property="og:description" content="${description}">`,
        `<meta property="og:url" content="${pageUrl(l, file)}">`,
        `<meta property="og:image" content="${SITE}/assets/og.png">`,
        `<meta property="og:image:width" content="1200">`,
        `<meta property="og:image:height" content="630">`,
        `<meta name="twitter:card" content="summary_large_image">`,
      ].join('\n'),
  };
  return fill(layout, vars, `layout (${l}/${file})`);
}

// ---------- pages ----------
const homeTpl = read('src/home.html');
for (const l of LANGS) {
  const t = dict[l];
  const main = fill(homeTpl, { ...t, base: base(l), games: renderGames(l), levelsClass: games.length === 1 ? 'levels levels-one' : 'levels' }, `home (${l})`);
  write(`${base(l).slice(1)}/index.html`.replace(/^\//, ''), page(l, 'index.html', {
    title: t.homeTitle,
    description: t.homeDesc,
    main,
    scripts: '<script src="/assets/site.js" defer></script>',
  }));
  write(`${base(l).slice(1)}/privacy.html`.replace(/^\//, ''), page(l, 'privacy.html', {
    title: t.privacyTitle,
    description: t.privacyDesc,
    main: read(`src/privacy/${l}.html`),
    privacyCurrent: true,
  }));
}
const betaTpl = read('src/beta.html');
for (const l of LANGS) {
  const t = dict[l];
  write(`${base(l).slice(1)}/beta.html`.replace(/^\//, ''), page(l, 'beta.html', {
    title: t.betaTitle,
    description: t.betaDesc,
    main: fill(betaTpl, { ...t, ...BETA }, `beta (${l})`),
  }));
}
write('404.html', page(DEFAULT, '404.html', {
  title: dict[DEFAULT].notFoundTitle,
  description: dict[DEFAULT].homeDesc,
  main: read('src/404.html'),
  head: '<meta name="robots" content="noindex">',
  switchTo: 'index.html',
}));

// ---------- sitemap + robots ----------
const urls = [];
for (const file of ['index.html', 'beta.html', 'privacy.html']) {
  for (const l of LANGS) {
    const alts = LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${pageUrl(a, file)}"/>`).join('\n');
    urls.push(`  <url>\n    <loc>${pageUrl(l, file)}</loc>\n${alts}\n  </url>`);
  }
}
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`built ${written.length} files:\n  ${written.join('\n  ')}`);
