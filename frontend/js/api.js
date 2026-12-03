/** Shared API client, HTML escaping, and toast notifications. */

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function showToast(message, kind = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast toast-${kind}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4200);
}

export async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || "Unexpected server response" };
  }
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function isoDateOffset(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function statusBadge(status) {
  const s = String(status || "").toUpperCase();
  if (["CONFIRMED", "PAID", "ON_TIME", "ACTIVE", "ONLINE", "COMPLETED", "RESOLVED", "REVIEWED"].includes(s)) {
    return `<span class="badge badge-green">${esc(s)}</span>`;
  }
  if (["IN_TRANSIT", "IN_REVIEW"].includes(s)) {
    return `<span class="badge badge-blue">${esc(s)}</span>`;
  }
  if (["DELAYED", "PENDING_COUNTER", "MAINTENANCE", "PROCESSED", "OPEN"].includes(s)) {
    return `<span class="badge badge-amber">${esc(s)}</span>`;
  }
  if (["CANCELLED", "SIGNAL_LOST", "REFUNDED", "INACTIVE"].includes(s)) {
    return `<span class="badge badge-red">${esc(s)}</span>`;
  }
  return `<span class="badge badge-gray">${esc(s)}</span>`;
}
