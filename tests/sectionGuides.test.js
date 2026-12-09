import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ORDERED_GUIDES, SECTION_GUIDES } from '../src/data/sectionGuides.js';

test('all 22 section guides have valid bilingual (hi & en) structure and unique order', () => {
  assert.equal(ORDERED_GUIDES.length, 22);
  const seenOrders = new Set();

  for (const guide of ORDERED_GUIDES) {
    assert.ok(guide.key && SECTION_GUIDES[guide.key] === guide, `Missing or mismatched key ${guide.key}`);
    assert.ok(Number.isInteger(guide.order) && guide.order > 0, `Invalid order on ${guide.key}`);
    assert.ok(!seenOrders.has(guide.order), `Duplicate order ${guide.order} on ${guide.key}`);
    seenOrders.add(guide.order);

    assert.ok(guide.roleScope?.hi && guide.roleScope?.en, `Missing roleScope on ${guide.key}`);

    for (const lang of ['hi', 'en']) {
      const content = guide[lang];
      assert.ok(content, `Missing ${lang} copy for ${guide.key}`);
      assert.ok(content.title?.trim().length > 2, `Missing ${lang}.title for ${guide.key}`);
      assert.ok(content.badge?.trim().length > 1, `Missing ${lang}.badge for ${guide.key}`);
      assert.ok(content.summary?.trim().length > 10, `Missing ${lang}.summary for ${guide.key}`);
      assert.ok(Array.isArray(content.steps) && content.steps.length >= 2, `Expected >= 2 steps in ${lang} for ${guide.key}`);
      assert.ok(Array.isArray(content.tips) && content.tips.length >= 1, `Expected >= 1 tip in ${lang} for ${guide.key}`);
    }
  }
});

test('every SectionInfoButton guideKey referenced in src/ maps to a real SECTION_GUIDES entry', () => {
  const srcRoot = path.resolve('c:/Users/arpit/Desktop/RoomKhata/src');
  const referencedKeys = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith('.jsx') || entry.name.endsWith('.js')) {
        const text = fs.readFileSync(full, 'utf8');
        const matches = text.matchAll(/guideKey=["']([a-zA-Z0-9_]+)["']/g);
        for (const m of matches) {
          referencedKeys.push({ file: entry.name, key: m[1] });
        }
      }
    }
  }

  walk(srcRoot);
  assert.ok(referencedKeys.length >= 20, `Expected >= 20 SectionInfoButton references, found ${referencedKeys.length}`);

  for (const { file, key } of referencedKeys) {
    assert.ok(SECTION_GUIDES[key], `Unknown guideKey "${key}" referenced in ${file}`);
  }
});
