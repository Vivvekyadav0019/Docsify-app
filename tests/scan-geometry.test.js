import assert from 'node:assert/strict';
import test from 'node:test';
import { cropSize, fullPage, pageProjection, validCrop } from '../src/core/scan-geometry.js';

test('validCrop accepts convex quads and rejects crossed/degenerate quads', () => {
  assert.equal(validCrop(fullPage), true);
  assert.equal(
    validCrop([
      [0.1, 0.1],
      [0.9, 0.15],
      [0.85, 0.9],
      [0.12, 0.85],
    ]),
    true
  );
  // Bowtie / crossed edges
  assert.equal(
    validCrop([
      [0, 0],
      [1, 1],
      [1, 0],
      [0, 1],
    ]),
    false
  );
});

test('pageProjection maps unit square corners to target quadrilateral', () => {
  const quad = [
    [0.1, 0.2],
    [0.8, 0.15],
    [0.9, 0.85],
    [0.05, 0.9],
  ];
  const m = pageProjection(quad);
  const project = (u, v) => {
    const z = m.g * u + m.h * v + 1;
    return [(m.a * u + m.b * v + m.c) / z, (m.d * u + m.e * v + m.f) / z];
  };
  const targets = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  targets.forEach(([u, v], i) => {
    const [x, y] = project(u, v);
    assert.ok(Math.abs(x - quad[i][0]) < 1e-9);
    assert.ok(Math.abs(y - quad[i][1]) < 1e-9);
  });
});

test('cropSize returns rounded pixel dimensions from longest opposing edges', () => {
  assert.deepEqual(cropSize(fullPage, 1000, 1500), [1000, 1500]);
});
