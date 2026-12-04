import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const routeShells = [
  {
    path: 'dyed-and-unattached/index.html',
    title: 'Dyed &amp; Unattached · Local Roots',
    description: 'Request a custom pet portrait disc stencil from Dyed &amp; Unattached, a Local Roots sub-brand.',
    manifest: '/dyed-and-unattached/manifest.webmanifest?v=ios-icons-20261020',
    appTitle: 'D&amp;U',
    iconAsset: 'brand/dyed-unattached-icon-180.png',
    ogImage: 'brand/du-og-1200x630.png',
    ogUrl: 'https://localrootsdg.com/dyed-and-unattached/',
  },
  {
    path: 'dyed-and-unattached/dye-studio/index.html',
    title: 'Dye Studio · Dyed &amp; Unattached · Local Roots',
    description: 'Design a disc dye recipe with the Dyed &amp; Unattached Disc Dye Studio.',
    manifest: '/dyed-and-unattached/dye-studio/manifest.webmanifest?v=ios-icons-20261020',
    appTitle: 'D&amp;U Studio',
    iconAsset: 'brand/dyed-unattached-icon-180.png',
    ogImage: 'brand/du-og-1200x630.png',
    ogUrl: 'https://localrootsdg.com/dyed-and-unattached/dye-studio',
  },
  {
    path: 'dyed-and-unattached/stencil/index.html',
    title: 'Stencil · Dyed &amp; Unattached · Local Roots',
    description: 'Turn a pet photo into a Cricut-ready vinyl disc stencil with Dyed &amp; Unattached.',
    manifest: '/dyed-and-unattached/manifest.webmanifest?v=ios-icons-20261020',
    appTitle: 'D&amp;U',
    iconAsset: 'brand/dyed-unattached-icon-180.png',
    ogImage: 'brand/du-og-1200x630.png',
    ogUrl: 'https://localrootsdg.com/dyed-and-unattached/stencil',
  },
  {
    path: 'weather/index.html',
    title: 'Disc Golf Weather · Local Roots',
    description: 'Compare verified Southern California course forecasts by playing hours.',
    manifest: '/weather/manifest.webmanifest',
    appTitle: 'LR Weather',
    iconAsset: 'apple-touch-icon.png',
  },
  {
    path: 'admin/index.html',
    title: 'Dashboard · Local Roots',
    description: 'Protected owner dashboard for Local Roots, HB Night Flyers, Dyed &amp; Unattached and Good Work.',
    manifest: '/admin-manifest.webmanifest?v=20261204c',
    appTitle: 'Dashboard',
    iconAsset: 'admin-apple-touch-icon.png',
    iconUrl: '/admin-apple-touch-icon.png',
    noindex: true,
  },
  {
    path: 'admin/dyed-and-unattached/index.html',
    title: 'D&amp;U Production Queue · Local Roots',
    description: 'Protected Dyed &amp; Unattached production queue.',
    manifest: '/du-manifest.webmanifest?v=ios-icons-20261020',
    appTitle: 'D&amp;U',
    iconAsset: 'brand/dyed-unattached-icon-180.png',
    noindex: true,
  },
];

function replaceRequired(html, pattern, replacement, name) {
  if (!pattern.test(html)) throw new Error(`Could not find ${name} in the built Local Roots HTML shell`);
  return html.replace(pattern, replacement);
}

// Safari's Add to Home Screen sheet ignores a data: URL in apple-touch-icon and
// falls back to a letter tile, so every shell links the icon by its real path.
export function assertAppleTouchIcon(bytes) {
  if (bytes.toString('ascii', 1, 4) !== 'PNG') throw new Error('Apple touch icon source must be a PNG');
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width !== 180 || height !== 180) throw new Error(`Apple touch icon must be 180x180; got ${width}x${height}`);
  return bytes;
}

export function iconHref(asset, bytes) {
  return `/${asset}?v=${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}`;
}

export function makeRouteShell(rootHtml, { title, description, manifest, appTitle, iconUrl, noindex, ogImage, ogUrl }) {
  let html = rootHtml;
  html = replaceRequired(html, /<link\s+rel="manifest"[^>]*data-app-manifest[^>]*\/?\s*>/i,
    `<link rel="manifest" href="${manifest}" data-app-manifest />`, 'manifest link');
  html = replaceRequired(html, /<link\s+rel="apple-touch-icon"[^>]*data-app-touch-icon[^>]*\/?\s*>/i,
    `<link rel="apple-touch-icon" sizes="180x180" type="image/png" href="${iconUrl}" data-app-touch-icon />`, 'Apple touch icon');
  html = replaceRequired(html, /<meta\s+name="apple-mobile-web-app-title"[^>]*data-app-title[^>]*\/?\s*>/i,
    `<meta name="apple-mobile-web-app-title" content="${appTitle}" data-app-title />`, 'Apple app title');
  html = replaceRequired(html, /<meta\s+name="description"[^>]*\/?\s*>/i,
    `<meta name="description" content="${description}" />`, 'description');
  html = replaceRequired(html, /<title>[^<]*<\/title>/i, `<title>${title}</title>`, 'document title');
  html = html.replace(/(<meta property="og:title" content=")[^"]*(")/i, `$1${title}$2`);
  html = html.replace(/(<meta property="og:description" content=")[^"]*(")/i, `$1${description}$2`);
  if (ogUrl) html = html.replace(/(<meta property="og:url" content=")[^"]*(")/i, `$1${ogUrl}$2`);
  if (ogImage) {
    const imageUrl = `https://localrootsdg.com/${ogImage}?v=20261121`;
    html = html.replace(/(<meta property="og:image" content=")[^"]*(")/i, `$1${imageUrl}$2`);
    html = html.replace(/(<meta name="twitter:image" content=")[^"]*(")/i, `$1${imageUrl}$2`);
  }
  if (noindex) html = html.replace('</head>', '    <meta name="robots" content="noindex,nofollow,noarchive" />\n  </head>');
  return html;
}

export async function generateHomeScreenRouteShells(distDir = resolve(projectRoot, 'dist')) {
  const rootHtml = await readFile(resolve(distDir, 'index.html'), 'utf8');
  assertAppleTouchIcon(await readFile(resolve(projectRoot, 'public/apple-touch-icon.png')));
  for (const route of routeShells) {
    const output = resolve(distDir, route.path);
    await mkdir(dirname(output), { recursive: true });
    const bytes = assertAppleTouchIcon(await readFile(resolve(projectRoot, 'public', route.iconAsset)));
    await writeFile(output, makeRouteShell(rootHtml, { ...route, iconUrl: route.iconUrl ?? iconHref(route.iconAsset, bytes) }));
  }

}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await generateHomeScreenRouteShells();
}
