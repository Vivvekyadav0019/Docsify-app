import { RATE_LIMIT_MAX_OPS, RATE_LIMIT_WINDOW_MS } from '../config/limits.js';

const timestamps = [];

export function checkRateLimit() {
  const now = Date.now();
  while (timestamps.length && timestamps[0] <= now - RATE_LIMIT_WINDOW_MS) {
    timestamps.shift();
  }
  if (timestamps.length >= RATE_LIMIT_MAX_OPS) {
    const waitSeconds = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - timestamps[0])) / 1000);
    throw new Error(`Too many jobs in a row. Wait ${waitSeconds}s before running another.`);
  }
  timestamps.push(now);
}

export function resetRateLimit() {
  timestamps.length = 0;
}
