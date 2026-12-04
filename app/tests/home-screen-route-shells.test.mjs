import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';

const dist = resolve(import.meta.dirname, '..', 'dist');
const shell = (path) => readFile(resolve(dist, path), 'utf8');

// Safari's Add to Home Screen sheet ignores a data: URL here and shows a letter
// tile instead, so each shell must link the approved PNG by its real path.
async function assertEmbeddedIcon(html, assetPath, expectedHash) {
  const links = html.match(/<link rel="apple-touch-icon"[^>]*>/g) ?? [];
  assert.equal(links.length, 1, 'the initial HTML must expose one unambiguous Apple touch icon');
  assert.doesNotMatch(links[0], /href="data:/, 'Safari ignores a data: URL for the Home Screen icon');
  const href = links[0].match(/href="([^"]+)"/)?.[1];
  assert.ok(href, 'the icon must be linked in the initial HTML');
  assert.equal(href.split('?')[0], `/${assetPath}`, 'the shell must link its own approved artwork');
  assert.match(href, /\?v=[a-f0-9]{16}$/, 'the icon URL must carry a content version');
  const approved = await readFile(resolve(import.meta.dirname, '..', 'public', assetPath));
  assert.equal(approved.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([approved.readUInt32BE(16), approved.readUInt32BE(20)], [180, 180]);
  assert.equal(createHash('sha256').update(approved).digest('hex'), expectedHash);
  assert.equal(href.split('?v=')[1], expectedHash.slice(0, 16), 'the version must track the artwork');
}

test('D&U public route sends branded install metadata in its initial HTML', async () => {
  const html = await shell('dyed-and-unattached/index.html');
  assert.match(html, /<title>Dyed &amp; Unattached · Local Roots<\/title>/);
  assert.match(html, /apple-mobile-web-app-title" content="D&amp;U"/);
  assert.match(html, /rel="manifest" href="\/dyed-and-unattached\/manifest\.webmanifest\?v=ios-icons-20261020"/);
  await assertEmbeddedIcon(html, 'brand/dyed-unattached-icon-180.png', 'a19995150d774de113f6c8e4d10f0fcf8648ae9fbb0c20df592f275455684ecf');
  assert.doesNotMatch(html, /href="\/manifest\.webmanifest\?v=/);
  assert.doesNotMatch(html, /href="\/apple-touch-icon\.png\?v=/);
  assert.match(html, /src="\/assets\/[^"]+\.js"/);
  const redirects = await readFile(resolve(import.meta.dirname, '..', 'public/_redirects'), 'utf8');
  assert.match(redirects, /^\/dyed-and-unattached \/dyed-and-unattached\/ 301$/m);
  assert.match(redirects, /^\/du \/dyed-and-unattached\/ 301$/m);
});

test('D&U admin route sends its standalone queue identity before React loads', async () => {
  const html = await shell('admin/dyed-and-unattached/index.html');
  assert.match(html, /<title>D&amp;U Production Queue · Local Roots<\/title>/);
  assert.match(html, /apple-mobile-web-app-title" content="D&amp;U"/);
  assert.match(html, /rel="manifest" href="\/du-manifest\.webmanifest\?v=ios-icons-20261020"/);
  await assertEmbeddedIcon(html, 'brand/dyed-unattached-icon-180.png', 'a19995150d774de113f6c8e4d10f0fcf8648ae9fbb0c20df592f275455684ecf');
  assert.match(html, /name="robots" content="noindex,nofollow,noarchive"/);
});

test('Dashboard route sends its own install identity before React loads', async () => {
  const html = await shell('admin/index.html');
  assert.match(html, /<title>Dashboard · Local Roots<\/title>/);
  assert.match(html, /apple-mobile-web-app-title" content="Dashboard"/);
  assert.match(html, /rel="manifest" href="\/admin-manifest\.webmanifest\?v=20261204c"/);
  // Plain root path with no query string: iOS fetches this exact URL for the Home Screen icon.
  assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" type="image\/png" href="\/admin-apple-touch-icon\.png" data-app-touch-icon \/>/);
  assert.deepEqual(await readFile(resolve(import.meta.dirname, '..', 'public', 'admin-apple-touch-icon.png')), await readFile(resolve(import.meta.dirname, '..', 'public', 'brand', 'local-roots-admin-icon-180.png')));
  assert.match(html, /name="robots" content="noindex,nofollow,noarchive"/);
  assert.doesNotMatch(html, /href="\/manifest\.webmanifest\?v=/);
});

test('Weather route sends Weather install identity with the Local Roots icon before React loads', async () => {
  const html = await shell('weather/index.html');
  assert.match(html, /<title>Disc Golf Weather · Local Roots<\/title>/);
  assert.match(html, /apple-mobile-web-app-title" content="LR Weather"/);
  assert.match(html, /rel="manifest" href="\/weather\/manifest\.webmanifest"/);
  await assertEmbeddedIcon(html, 'apple-touch-icon.png', 'dcdf2fe1daa8639919f5a25acca30e55bb6eb2157fe448daef71903a47c33dd6');
  assert.doesNotMatch(html, /href="\/manifest\.webmanifest\?v=/);
});

test('Local Roots root and Dye Studio each embed their own approved artwork before scripts load', async () => {
  const root = await shell('index.html');
  assert.match(root, /rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon\.png\?v=[a-f0-9]+" data-app-touch-icon/);
  assert.doesNotMatch(root, /href="data:image\/png/);
  assert.match(root, /apple-mobile-web-app-title" content="Local Roots"/);

  const studio = await shell('dyed-and-unattached/dye-studio/index.html');
  await assertEmbeddedIcon(studio, 'brand/dyed-unattached-icon-180.png', 'a19995150d774de113f6c8e4d10f0fcf8648ae9fbb0c20df592f275455684ecf');
  assert.match(studio, /apple-mobile-web-app-title" content="D&amp;U Studio"/);
  assert.match(studio, /rel="manifest" href="\/dyed-and-unattached\/dye-studio\/manifest\.webmanifest/);
  assert.ok(studio.indexOf('rel="apple-touch-icon"') < studio.indexOf('<script'), 'the initial icon must precede app scripts');

});

