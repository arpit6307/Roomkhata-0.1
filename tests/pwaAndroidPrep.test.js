import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { resolveApiUrl } from '../src/utils/apiUrl.js';

test('PWA manifest declares required PNG 192x192, 512x512, and maskable Android icons', () => {
  const root = path.resolve('c:/Users/arpit/Desktop/RoomKhata');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/manifest.json'), 'utf8'));

  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.ok(Array.isArray(manifest.icons));

  const png192 = manifest.icons.find((i) => i.src === '/icons/icon-192.png' && i.type === 'image/png');
  const png512 = manifest.icons.find((i) => i.src === '/icons/icon-512.png' && i.type === 'image/png');
  const mask512 = manifest.icons.find((i) => i.src === '/icons/icon-maskable-512.png' && i.purpose === 'maskable');

  assert.ok(png192, 'Missing 192x192 PNG manifest icon');
  assert.ok(png512, 'Missing 512x512 PNG manifest icon');
  assert.ok(mask512, 'Missing 512x512 maskable PNG manifest icon');

  assert.ok(fs.existsSync(path.join(root, 'public/icons/icon-192.png')));
  assert.ok(fs.existsSync(path.join(root, 'public/icons/icon-512.png')));
  assert.ok(fs.existsSync(path.join(root, 'public/icons/icon-maskable-512.png')));
});

test('Vercel & Digital Asset Links files exist cleanly for Android TWA verification', () => {
  const root = path.resolve('c:/Users/arpit/Desktop/RoomKhata');
  const assetLinks = JSON.parse(fs.readFileSync(path.join(root, 'public/.well-known/assetlinks.json'), 'utf8'));
  assert.ok(Array.isArray(assetLinks) && assetLinks.length >= 1);
  assert.equal(assetLinks[0].target.package_name, 'com.roomkhata.app');

  const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  assert.ok(vercel.headers.some((h) => h.source === '/.well-known/assetlinks.json'));
});

test('resolveApiUrl preserves same-origin relative /api routes safely', () => {
  assert.equal(resolveApiUrl('/api/vault?action=status'), '/api/vault?action=status');
  assert.equal(resolveApiUrl('api/security-event'), '/api/security-event');
});
