export const fullPage = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

export function validCrop(points) {
  if (!Array.isArray(points) || points.length !== 4) return false;
  return points.every(([x, y], index) => {
    const [bx, by] = points[(index + 1) % 4];
    const [cx, cy] = points[(index + 2) % 4];
    const cross = (bx - x) * (cy - by) - (by - y) * (cx - bx);
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 && cross > 0.002;
  });
}

// Compute projective transform coefficients mapping unit square (u, v) -> quad points.
export function pageProjection([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;
  return {
    a: x1 - x0 + g * x1,
    b: x3 - x0 + h * x3,
    c: x0,
    d: y1 - y0 + g * y1,
    e: y3 - y0 + h * y3,
    f: y0,
    g,
    h,
  };
}

export function cropSize(points, width, height) {
  const dist = (i, j) =>
    Math.hypot((points[i][0] - points[j][0]) * width, (points[i][1] - points[j][1]) * height);
  return [
    Math.round(Math.max(dist(0, 1), dist(3, 2))),
    Math.round(Math.max(dist(0, 3), dist(1, 2))),
  ];
}
