/** Deterministic QR-style 21x21 matrix SVG generator for BSMS e-tickets. */

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function drawFinder(grid, row, col) {
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const border = r === 0 || r === 6 || c === 0 || c === 6;
      const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      grid[row + r][col + c] = border || center ? 1 : 0;
    }
  }
}

export function renderQrSvg(payload, size = 128) {
  const n = 21;
  const grid = Array.from({ length: n }, () => Array(n).fill(0));
  drawFinder(grid, 0, 0);
  drawFinder(grid, 0, n - 7);
  drawFinder(grid, n - 7, 0);

  let state = hashSeed(payload);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const inFinder =
        (r < 8 && c < 8) ||
        (r < 8 && c >= n - 8) ||
        (r >= n - 8 && c < 8);
      if (inFinder) continue;
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0 ? 1 : 0;
        continue;
      }
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      grid[r][c] = (state >>> 24) & 1;
    }
  }

  let rects = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c]) {
        rects += `<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#0f172a"/>`;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2} ${n + 2}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="Ticket QR Code">
    <rect width="${n + 2}" height="${n + 2}" fill="#ffffff"/>
    ${rects}
  </svg>`;
}
