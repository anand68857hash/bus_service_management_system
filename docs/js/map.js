/** Interactive SVG Live Route & GPS Telemetry Map renderer. */

import { esc } from "./api.js";

export function renderRouteMapSvg(tracking) {
  const stops = tracking.stops || [];
  const width = 680;
  const height = 380;
  const padX = 70;
  const padY = 55;

  if (!stops.length) {
    return `<div class="muted">No route geometry available.</div>`;
  }

  const lats = stops.map((s) => Number(s.lat));
  const lngs = stops.map((s) => Number(s.lng));
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const spanLat = Math.max(0.01, maxLat - minLat);
  const spanLng = Math.max(0.01, maxLng - minLng);

  const project = (lat, lng, idxFallback = 0) => {
    // If coordinates are identical/tiny, spread cleanly left-to-right
    if (maxLat - minLat < 0.001 && maxLng - minLng < 0.001) {
      const t = stops.length > 1 ? idxFallback / (stops.length - 1) : 0.5;
      return {
        x: padX + t * (width - padX * 2),
        y: height / 2,
      };
    }
    const x = padX + ((lng - minLng) / spanLng) * (width - padX * 2);
    const y = height - padY - ((lat - minLat) / spanLat) * (height - padY * 2);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  };

  const points = stops.map((s, idx) => ({
    ...s,
    ...project(Number(s.lat), Number(s.lng), idx),
  }));

  const fullPath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const busPt = project(Number(tracking.current_lat), Number(tracking.current_lng), 0);

  // Completed segment up to current_stop_index + busPt
  const passedPts = points.slice(0, Math.min(points.length, Number(tracking.current_stop_index) + 1));
  const donePath =
    passedPts.length > 0
      ? [...passedPts, busPt].map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ")
      : "";

  const gridLines = [];
  for (let gx = 60; gx < width; gx += 80) {
    gridLines.push(`<line x1="${gx}" y1="15" x2="${gx}" y2="${height - 15}" stroke="#e2e8f0" stroke-width="1"/>`);
  }
  for (let gy = 40; gy < height; gy += 65) {
    gridLines.push(`<line x1="15" y1="${gy}" x2="${width - 15}" y2="${gy}" stroke="#e2e8f0" stroke-width="1"/>`);
  }

  const stopMarkers = points
    .map((p, idx) => {
      const isPassed = p.state === "PASSED";
      const isNext = p.state === "NEXT";
      const fill = isPassed ? "#0f766e" : isNext ? "#1d4ed8" : "#ffffff";
      const stroke = isPassed ? "#0f766e" : isNext ? "#1d4ed8" : "#64748b";
      const labelDy = idx % 2 === 0 ? -16 : 22;
      const shortName = p.name.length > 22 ? p.name.slice(0, 20) + "…" : p.name;
      return `
        <g>
          <circle cx="${p.x}" cy="${p.y}" r="${isNext ? 8 : 6}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
          <text x="${p.x}" y="${p.y + labelDy}" text-anchor="middle" font-size="11" font-weight="${isNext ? "700" : "600"}" fill="#0f172a">${esc(shortName)}</text>
          <text x="${p.x}" y="${p.y + labelDy + (labelDy < 0 ? -12 : 12)}" text-anchor="middle" font-size="10" fill="#64748b">ETA ${esc(p.eta)}</text>
        </g>
      `;
    })
    .join("");

  const gpsColor = tracking.gps_available ? "#2563eb" : "#b91c1c";

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" style="width:100%; height:auto; background:#f8fafc; border-radius:10px; border:1px solid #e2e8f0;">
      ${gridLines.join("")}
      <path d="${fullPath}" fill="none" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      ${donePath ? `<path d="${donePath}" fill="none" stroke="#0f766e" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
      ${stopMarkers}
      <g transform="translate(${busPt.x}, ${busPt.y})">
        <circle r="18" fill="${gpsColor}" opacity="0.18">
          <animate attributeName="r" values="14;22;14" dur="2s" repeatCount="indefinite"/>
        </circle>
        <circle r="12" fill="${gpsColor}" stroke="#ffffff" stroke-width="2.5"/>
        <text y="4" text-anchor="middle" font-size="11" fill="#ffffff" font-weight="700">B</text>
      </g>
    </svg>
  `;
}
