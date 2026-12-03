/** Admin module: Manage Buses, Routes, Schedules (3.2.5) & Generate Reports (3.2.6). */

import { apiFetch, esc, isoDateOffset, showToast, statusBadge } from "./api.js";
import { exportReportCsvClient } from "./local_engine.js";
import { refreshSearchMeta } from "./passenger.js";

export async function loadAdminData() {
  try {
    const data = await apiFetch("/api/admin/overview");
    populateScheduleDropdowns(data);
    renderSchedulesTable(data.schedules);
    renderBusesTable(data.buses);
    renderRoutesTable(data.routes);
  } catch (err) {
    showToast(err.message, "err");
  }
}

function populateScheduleDropdowns(data) {
  const busSel = document.getElementById("sched-bus-id");
  const routeSel = document.getElementById("sched-route-id");
  const drvSel = document.getElementById("sched-driver-id");
  const cndSel = document.getElementById("sched-conductor-id");

  busSel.innerHTML = data.buses
    .filter((b) => b.status === "ACTIVE")
    .map((b) => `<option value="${b.id}">${esc(b.bus_number)} — ${esc(b.operator_name)} (${b.total_seats} seats)</option>`)
    .join("");

  routeSel.innerHTML = data.routes
    .map((r) => `<option value="${r.id}">${esc(r.route_code)}: ${esc(r.source)} → ${esc(r.destination)} (₹${r.base_fare})</option>`)
    .join("");

  const drivers = data.staff.filter((s) => s.role === "DRIVER");
  const conductors = data.staff.filter((s) => s.role === "CONDUCTOR");
  drvSel.innerHTML = drivers.map((d) => `<option value="${d.id}">${esc(d.name)} (${esc(d.staff_code)})</option>`).join("");
  cndSel.innerHTML = conductors.map((c) => `<option value="${c.id}">${esc(c.name)} (${esc(c.staff_code)})</option>`).join("");
}

function renderSchedulesTable(schedules) {
  const el = document.getElementById("admin-schedules-table");
  el.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Date &amp; Time</th>
          <th>Bus</th>
          <th>Route</th>
          <th>Crew</th>
          <th>Booked</th>
          <th>Fare</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${schedules
          .map(
            (s) => `
          <tr>
            <td><strong>${esc(s.travel_date)}</strong><br/><span class="muted">${esc(s.departure_time)} - ${esc(s.arrival_time)}</span></td>
            <td>${esc(s.bus_number)}<br/><span class="muted">${esc(s.bus_type)}</span></td>
            <td>${esc(s.source)} → ${esc(s.destination)}</td>
            <td>${esc(s.driver_name || "-")}<br/><span class="muted">${esc(s.conductor_name || "-")}</span></td>
            <td>${s.booked_count} / ${s.total_seats}</td>
            <td>₹${Number(s.fare).toFixed(0)}</td>
            <td>${statusBadge(s.status)} ${s.delay_minutes ? `<small class="muted">+${s.delay_minutes}m</small>` : ""}</td>
            <td>
              <div style="display:flex; gap:4px; flex-wrap:wrap;">
                <button class="btn btn-secondary btn-sm btn-delay-sched" data-id="${s.id}" data-delay="${s.delay_minutes}">+15m Delay</button>
                <button class="btn btn-danger btn-sm btn-del-sched" data-id="${s.id}">Delete</button>
              </div>
            </td>
          </tr>
        `
          )
          .join("")}
      </tbody>
    </table>
  `;

  el.querySelectorAll(".btn-delay-sched").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        const nextDelay = Number(btn.dataset.delay || 0) + 15;
        await apiFetch(`/api/admin/schedules/${btn.dataset.id}`, {
          method: "PUT",
          body: JSON.stringify({ status: "DELAYED", delay_minutes: nextDelay }),
        });
        showToast("Schedule updated with delay notification.", "ok");
        loadAdminData();
      } catch (err) {
        showToast(err.message, "err");
      }
    });
  });

  el.querySelectorAll(".btn-del-sched").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await apiFetch(`/api/admin/schedules/${btn.dataset.id}`, { method: "DELETE" });
        showToast("Schedule deleted.", "ok");
        loadAdminData();
      } catch (err) {
        showToast(err.message, "err");
      }
    });
  });
}

function renderBusesTable(buses) {
  const el = document.getElementById("admin-buses-table");
  el.innerHTML = `
    <table>
      <thead>
        <tr><th>Bus No.</th><th>Operator</th><th>Type</th><th>Seats</th><th>Status</th><th>Action</th></tr>
      </thead>
      <tbody>
        ${buses
          .map(
            (b) => `
          <tr>
            <td><strong>${esc(b.bus_number)}</strong></td>
            <td>${esc(b.operator_name)}</td>
            <td>${esc(b.bus_type)}</td>
            <td>${b.total_seats}</td>
            <td>${statusBadge(b.status)}</td>
            <td>
              <div style="display:flex; gap:6px;">
                <button class="btn btn-secondary btn-sm btn-toggle-bus" data-id="${b.id}" data-status="${b.status}">
                  ${b.status === "ACTIVE" ? "Set Maintenance" : "Activate"}
                </button>
                <button class="btn btn-danger btn-sm btn-del-bus" data-id="${b.id}">Delete</button>
              </div>
            </td>
          </tr>
        `
          )
          .join("")}
      </tbody>
    </table>
  `;

  el.querySelectorAll(".btn-toggle-bus").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const nextStatus = btn.dataset.status === "ACTIVE" ? "MAINTENANCE" : "ACTIVE";
      try {
        await apiFetch(`/api/admin/buses/${btn.dataset.id}`, {
          method: "PUT",
          body: JSON.stringify({ status: nextStatus }),
        });
        showToast(`Bus status updated to ${nextStatus}.`, "ok");
        loadAdminData();
      } catch (err) {
        showToast(err.message, "err");
      }
    });
  });

  el.querySelectorAll(".btn-del-bus").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await apiFetch(`/api/admin/buses/${btn.dataset.id}`, { method: "DELETE" });
        showToast("Bus removed from fleet.", "ok");
        loadAdminData();
      } catch (err) {
        showToast(err.message, "err");
      }
    });
  });
}

function renderRoutesTable(routes) {
  const el = document.getElementById("admin-routes-table");
  el.innerHTML = `
    <table>
      <thead>
        <tr><th>Code</th><th>Origin → Destination</th><th>Stops</th><th>Distance</th><th>Base Fare</th></tr>
      </thead>
      <tbody>
        ${routes
          .map(
            (r) => `
          <tr>
            <td><strong>${esc(r.route_code)}</strong></td>
            <td>${esc(r.source)} → ${esc(r.destination)}</td>
            <td style="font-size:0.78rem;">${esc((r.stops || []).map((s) => s.name).join(" • "))}</td>
            <td>${r.distance_km} km</td>
            <td>₹${Number(r.base_fare).toFixed(0)}</td>
          </tr>
        `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

// ---------------------------------------------------------------------------
// 3.2.6 Operational Reports
// ---------------------------------------------------------------------------

export async function generateAdminReport(e) {
  if (e) e.preventDefault();
  const type = document.getElementById("report-type").value;
  const startDate = document.getElementById("report-start").value;
  const endDate = document.getElementById("report-end").value;
  const out = document.getElementById("report-output");

  try {
    const qs = new URLSearchParams({ type, start_date: startDate, end_date: endDate });
    const data = await apiFetch(`/api/reports?${qs.toString()}`);
    const s = data.summary;
    const maxVal = Math.max(1, ...data.chart_bars.map((b) => Number(b.value) || 0));

    out.innerHTML = `
      <div class="kpi-grid-5">
        <div class="card" style="margin:0;"><label class="muted">Confirmed Bookings</label><div style="font-size:1.5rem;font-weight:800;">${s.confirmed_bookings}</div></div>
        <div class="card" style="margin:0;"><label class="muted">Net Revenue</label><div style="font-size:1.5rem;font-weight:800;color:#0f766e;">₹${s.net_revenue.toFixed(2)}</div></div>
        <div class="card" style="margin:0;"><label class="muted">Total Refunds</label><div style="font-size:1.5rem;font-weight:800;color:#b45309;">₹${s.total_refunds.toFixed(2)}</div></div>
        <div class="card" style="margin:0;"><label class="muted">Avg Occupancy</label><div style="font-size:1.5rem;font-weight:800;">${s.avg_occupancy_pct}%</div></div>
        <div class="card" style="margin:0;"><label class="muted">Delayed Trips</label><div style="font-size:1.5rem;font-weight:800;">${s.delayed_trips} <small class="muted">(avg ${s.avg_delay_minutes}m)</small></div></div>
      </div>

      <div class="card">
        <h3 style="margin:0 0 8px;">Visual Breakdown (${esc(type.replace("_", " ").toUpperCase())})</h3>
        ${
          data.chart_bars.length
            ? `<div class="bar-chart">
                ${data.chart_bars
                  .map((b) => {
                    const pct = Math.min(100, Math.round(((Number(b.value) || 0) / maxVal) * 100));
                    return `
                      <div class="bar-row">
                        <div>${esc(b.label)}</div>
                        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
                        <div style="text-align:right;font-weight:700;">${esc(b.value)}</div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>`
            : `<p class="muted">No chart data available in this date range.</p>`
        }
      </div>

      <div class="card">
        <h3 style="margin:0 0 10px;">Detailed Report Data (${esc(s.start_date)} to ${esc(s.end_date)})</h3>
        ${
          data.rows.length
            ? `<div class="table-wrap">
                <table>
                  <thead><tr>${data.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
                  <tbody>
                    ${data.rows
                      .map((r) => `<tr>${data.columns.map((c) => `<td>${esc(r[c])}</td>`).join("")}</tr>`)
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="status-banner status-warn" style="margin:0;">No records found for the selected date range.</div>`
        }
      </div>
    `;
  } catch (err) {
    out.innerHTML = `<div class="status-banner status-err">${esc(err.message)}</div>`;
  }
}

export function initAdmin() {
  document.getElementById("sched-date").value = isoDateOffset(1);
  document.getElementById("report-start").value = isoDateOffset(-1);
  document.getElementById("report-end").value = isoDateOffset(2);

  document.querySelectorAll(".subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".subtab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".admin-subpanel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`admin-sub-${btn.dataset.subtab}`).classList.add("active");
      if (btn.dataset.subtab === "reports") {
        generateAdminReport();
      }
    });
  });

  document.getElementById("admin-schedule-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/schedules", {
        method: "POST",
        body: JSON.stringify({
          bus_id: Number(document.getElementById("sched-bus-id").value),
          route_id: Number(document.getElementById("sched-route-id").value),
          driver_id: Number(document.getElementById("sched-driver-id").value),
          conductor_id: Number(document.getElementById("sched-conductor-id").value),
          travel_date: document.getElementById("sched-date").value,
          departure_time: document.getElementById("sched-dep").value,
          arrival_time: document.getElementById("sched-arr").value,
          fare: Number(document.getElementById("sched-fare").value),
        }),
      });
      showToast("Schedule created and published to passengers.", "ok");
      loadAdminData();
      refreshSearchMeta();
    } catch (err) {
      showToast(err.message, "err");
    }
  });

  document.getElementById("admin-bus-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/buses", {
        method: "POST",
        body: JSON.stringify({
          bus_number: document.getElementById("bus-number").value,
          operator_name: document.getElementById("bus-operator").value,
          bus_type: document.getElementById("bus-type").value,
          total_seats: Number(document.getElementById("bus-seats").value),
        }),
      });
      showToast("Bus added to fleet.", "ok");
      e.target.reset();
      document.getElementById("bus-seats").value = 32;
      loadAdminData();
      refreshSearchMeta();
    } catch (err) {
      showToast(err.message, "err");
    }
  });

  document.getElementById("admin-route-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/routes", {
        method: "POST",
        body: JSON.stringify({
          route_code: document.getElementById("route-code").value,
          source: document.getElementById("route-source").value,
          destination: document.getElementById("route-dest").value,
          stops_text: document.getElementById("route-stops").value,
          distance_km: Number(document.getElementById("route-distance").value),
          base_fare: Number(document.getElementById("route-fare").value),
        }),
      });
      showToast("Route created.", "ok");
      e.target.reset();
      loadAdminData();
      refreshSearchMeta();
    } catch (err) {
      showToast(err.message, "err");
    }
  });

  document.getElementById("report-filter-form").addEventListener("submit", generateAdminReport);

  document.getElementById("btn-export-csv").addEventListener("click", () => {
    try {
      exportReportCsvClient(
        document.getElementById("report-type").value,
        document.getElementById("report-start").value,
        document.getElementById("report-end").value
      );
    } catch (err) {
      showToast(err.message, "err");
    }
  });

  document.getElementById("btn-print-report").addEventListener("click", () => window.print());

  loadAdminData();
}
