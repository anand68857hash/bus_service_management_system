/** Passenger module: Search (3.2.1), Book (3.2.2), Cancel/Refund (3.2.3), Live Track (3.2.4). */

import { apiFetch, esc, isoDateOffset, showToast, statusBadge } from "./api.js";
import { renderRouteMapSvg } from "./map.js";
import { renderQrSvg } from "./qr.js";

let currentScheduleModal = null;
let selectedSeats = new Set();
let autoTrackTimer = null;
let activeTrackingScheduleId = null;

export async function refreshSearchMeta() {
  try {
    const meta = await apiFetch("/api/meta");
    const dl = document.getElementById("locations-datalist");
    if (dl) {
      dl.innerHTML = meta.locations.map((loc) => `<option value="${esc(loc)}"></option>`).join("");
    }
    const typeSel = document.getElementById("search-bus-type");
    if (typeSel) {
      const prev = typeSel.value;
      typeSel.innerHTML =
        `<option value="all">All Bus Types</option>` +
        meta.bus_types.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("");
      if ([...typeSel.options].some((o) => o.value === prev)) {
        typeSel.value = prev;
      }
    }
  } catch (err) {
    showToast(err.message, "err");
  }
}

function renderSearchBanner(message, kind = "info") {
  const el = document.getElementById("search-status-bar");
  if (!el) return;
  el.className = `status-banner status-${kind} no-print`;
  el.textContent = message;
  el.classList.remove("hidden");
}

export async function executeSearch(e) {
  if (e) e.preventDefault();
  const source = document.getElementById("search-source").value.trim();
  const destination = document.getElementById("search-destination").value.trim();
  const date = document.getElementById("search-date").value;
  const busType = document.getElementById("search-bus-type").value;
  const container = document.getElementById("search-results");

  try {
    const qs = new URLSearchParams({ source, destination, date, bus_type: busType });
    const data = await apiFetch(`/api/schedules/search?${qs.toString()}`);
    const list = data.schedules || [];

    if (!list.length) {
      renderSearchBanner(`No buses found from "${source}" to "${destination}" on ${date}. Try a quick route above or another date.`, "warn");
      container.innerHTML = "";
      return;
    }

    renderSearchBanner(`Found ${list.length} available bus(es) from ${source} to ${destination} on ${date}.`, "info");
    container.innerHTML = list
      .map((s) => {
        const stopsLine = s.stops.map((st) => st.name).join(" → ");
        const delayTag = s.delay_minutes > 0 ? `<span class="badge badge-amber">+${s.delay_minutes}m Delay</span>` : "";
        return `
          <article class="bus-card">
            <div>
              <div class="bus-title">
                <h3>${esc(s.operator_name)}</h3>
                <span class="badge badge-gray">${esc(s.bus_number)}</span>
                ${statusBadge(s.status)}
                ${delayTag}
              </div>
              <div class="muted">${esc(s.bus_type)} · Route ${esc(s.route_code)} (${s.distance_km} km)</div>
              <div class="amenity-row">
                ${s.amenities.map((a) => `<span class="amenity-tag">${esc(a)}</span>`).join("")}
              </div>
              <div class="muted" style="margin-top:6px; font-size:0.78rem;">
                Crew: ${esc(s.driver_name)} (Driver) · ${esc(s.conductor_name)} (Conductor)
              </div>
            </div>

            <div>
              <div class="time-block">
                <div>
                  <div class="time-big">${esc(s.departure_time)}</div>
                  <div class="muted">${esc(s.source)}</div>
                </div>
                <div class="route-line">${s.stops.length} stops · ${s.distance_km} km</div>
                <div>
                  <div class="time-big">${esc(s.arrival_time)}</div>
                  <div class="muted">${esc(s.destination)}</div>
                </div>
              </div>
              <div class="stops-preview"><strong>Stops:</strong> ${esc(stopsLine)}</div>
            </div>

            <div class="fare-col">
              <div class="fare-price">₹${s.fare.toFixed(0)}</div>
              <div class="muted">${s.available_seats} / ${s.total_seats} seats open</div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end;">
                <button type="button" class="btn btn-secondary btn-sm btn-track-from-search" data-bus="${esc(s.bus_number)}">Track Live</button>
                <button type="button" class="btn btn-primary btn-select-seats" data-id="${s.schedule_id}" ${s.available_seats === 0 ? "disabled" : ""}>
                  ${s.available_seats === 0 ? "Sold Out" : "Select Seats"}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    container.querySelectorAll(".btn-select-seats").forEach((btn) => {
      btn.addEventListener("click", () => openBookingModal(Number(btn.dataset.id)));
    });
    container.querySelectorAll(".btn-track-from-search").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelector('.nav-tab[data-tab="tracking"]').click();
        document.getElementById("tracking-query").value = btn.dataset.bus;
        performTrackLookup(btn.dataset.bus);
      });
    });
  } catch (err) {
    renderSearchBanner(err.message, "err");
    container.innerHTML = "";
  }
}

async function openBookingModal(scheduleId) {
  try {
    const details = await apiFetch(`/api/schedules/${scheduleId}`);
    currentScheduleModal = details;
    selectedSeats = new Set();

    document.getElementById("modal-title").textContent = `${details.operator_name} (${details.bus_number})`;
    document.getElementById("modal-subtitle").textContent =
      `${details.source} → ${details.destination} · ${details.travel_date} at ${details.departure_time} · ₹${details.fare.toFixed(0)}/seat`;

    renderSeatAndCheckoutBody();
    document.getElementById("booking-modal").classList.remove("hidden");
  } catch (err) {
    showToast(err.message, "err");
  }
}

function closeBookingModal() {
  document.getElementById("booking-modal").classList.add("hidden");
  currentScheduleModal = null;
  selectedSeats = new Set();
}

function renderSeatAndCheckoutBody() {
  const d = currentScheduleModal;
  const body = document.getElementById("modal-body");

  // Build 2x2 grid with aisle gap in col 3
  let seatCellsHtml = "";
  d.seats.forEach((seat, idx) => {
    if (idx % 4 === 2) {
      seatCellsHtml += `<div></div>`;
    }
    const isSel = selectedSeats.has(seat.label);
    const cls = seat.booked ? "seat-btn booked" : isSel ? "seat-btn selected" : "seat-btn";
    seatCellsHtml += `<button type="button" class="${cls}" data-seat="${esc(seat.label)}" ${seat.booked ? "disabled" : ""}>${esc(seat.label)}</button>`;
  });

  const selArr = Array.from(selectedSeats);
  const total = selArr.length * d.fare;

  body.innerHTML = `
    <div class="checkout-grid">
      <div>
        <div class="bus-cabin">
          <div class="cabin-front">
            <span>Front Entry</span>
            <span>Driver 🛞</span>
          </div>
          <div class="seat-grid">${seatCellsHtml}</div>
          <div class="seat-legend">
            <span><i class="legend-box" style="background:#fff;border:1px solid #94a3b8;"></i>Available</span>
            <span><i class="legend-box" style="background:#1d4ed8;"></i>Selected</span>
            <span><i class="legend-box" style="background:#e2e8f0;"></i>Booked</span>
          </div>
        </div>
      </div>

      <form id="checkout-form" class="stack-form">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>Passenger &amp; Payment Details</strong>
          <button type="button" id="btn-autofill-passenger" class="btn btn-secondary btn-sm">Auto-fill Demo</button>
        </div>

        <div class="field">
          <label id="selected-seats-label">Selected Seats (${selArr.length})</label>
          <input id="selected-seats-input" value="${selArr.length ? selArr.join(", ") : "None selected — click seats on left"}" readonly />
        </div>

        <div class="field">
          <label>Full Name</label>
          <input id="bk-name" placeholder="e.g. Anand Kishor" required />
        </div>

        <div class="form-row-2">
          <div class="field">
            <label>Age</label>
            <input id="bk-age" type="number" min="1" max="120" value="22" required />
          </div>
          <div class="field">
            <label>Gender</label>
            <select id="bk-gender">
              <option>Male</option>
              <option>Female</option>
              <option>Other</option>
            </select>
          </div>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label>Mobile (for SMS OTP/Ticket)</label>
            <input id="bk-phone" placeholder="9831044599" required />
          </div>
          <div class="field">
            <label>Email (for E-Ticket)</label>
            <input id="bk-email" type="email" placeholder="passenger@example.com" required />
          </div>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label>Payment Method</label>
            <select id="bk-pay-method">
              <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
              <option value="CARD">Debit / Credit Card</option>
              <option value="NET_BANKING">Net Banking</option>
              <option value="CASH">Cash at Bus Counter</option>
            </select>
          </div>
          <div class="field">
            <label>UPI / Payment Ref (optional)</label>
            <input id="bk-pay-ref" placeholder="anand@okaxis" />
          </div>
        </div>

        <details style="font-size:0.82rem; color:#64748b;">
          <summary style="cursor:pointer;">Demo Error Testing (optional)</summary>
          <label style="display:flex; align-items:center; gap:8px; margin-top:6px; cursor:pointer;">
            <input id="bk-fail-sim" type="checkbox" style="width:auto;" />
            Force payment gateway failure (tests SRS 3.2.2 error handling)
          </label>
        </details>

        <div id="checkout-error" class="status-banner status-err hidden" style="margin:0;"></div>

        <div style="display:flex; justify-content:space-between; align-items:center; padding-top:6px; border-top:1px solid #e2e8f0;">
          <div>
            <div class="muted" style="font-size:0.78rem;">Total Payable</div>
            <div id="checkout-total" style="font-size:1.35rem; font-weight:800;">₹${total.toFixed(2)}</div>
          </div>
          <button id="btn-confirm-pay" type="submit" class="btn btn-primary" ${selArr.length === 0 ? "disabled" : ""}>
            Pay &amp; Confirm Ticket
          </button>
        </div>
      </form>
    </div>
  `;

  function updateSeatSelectionUI() {
    const arr = Array.from(selectedSeats);
    const totalFare = arr.length * d.fare;
    body.querySelectorAll(".seat-btn:not(:disabled)").forEach((btn) => {
      btn.classList.toggle("selected", selectedSeats.has(btn.dataset.seat));
    });
    const lbl = document.getElementById("selected-seats-label");
    const inp = document.getElementById("selected-seats-input");
    const tot = document.getElementById("checkout-total");
    const submitBtn = document.getElementById("btn-confirm-pay");
    if (lbl) lbl.textContent = `Selected Seats (${arr.length})`;
    if (inp) inp.value = arr.length ? arr.join(", ") : "None selected — click seats on left";
    if (tot) tot.textContent = `₹${totalFare.toFixed(2)}`;
    if (submitBtn) submitBtn.disabled = arr.length === 0;
  }

  body.querySelectorAll(".seat-btn:not(:disabled)").forEach((btn) => {
    btn.addEventListener("click", () => {
      const seat = btn.dataset.seat;
      if (selectedSeats.has(seat)) selectedSeats.delete(seat);
      else selectedSeats.add(seat);
      updateSeatSelectionUI();
    });
  });

  document.getElementById("btn-autofill-passenger").addEventListener("click", () => {
    document.getElementById("bk-name").value = "Anand Kishor";
    document.getElementById("bk-age").value = "22";
    document.getElementById("bk-gender").value = "Male";
    document.getElementById("bk-phone").value = "9831044599";
    document.getElementById("bk-email").value = "anand68857@gmail.com";
    document.getElementById("bk-pay-ref").value = "anand@upi";
  });

  document.getElementById("checkout-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const errBox = document.getElementById("checkout-error");
    if (errBox) {
      errBox.classList.add("hidden");
      errBox.textContent = "";
    }
    try {
      const payload = {
        schedule_id: d.schedule_id,
        seats: Array.from(selectedSeats),
        passenger_name: document.getElementById("bk-name").value,
        passenger_age: Number(document.getElementById("bk-age").value),
        passenger_gender: document.getElementById("bk-gender").value,
        passenger_phone: document.getElementById("bk-phone").value,
        passenger_email: document.getElementById("bk-email").value,
        payment_method: document.getElementById("bk-pay-method").value,
        payment_ref: document.getElementById("bk-pay-ref").value,
        simulate_payment_failure: Boolean(document.getElementById("bk-fail-sim")?.checked),
      };
      const booking = await apiFetch("/api/bookings", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      showToast(`Ticket booked! PNR: ${booking.pnr}`, "ok");
      renderConfirmedTicketInModal(booking);
      executeSearch();
      loadBookingsList();
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message;
        errBox.classList.remove("hidden");
      }
      showToast(err.message, "err");
    }
  });
}

function renderTicketMarkup(booking, includeCancelControls = false) {
  const qr = renderQrSvg(booking.qr_payload, 130);
  const policy = booking.refund_preview || {};
  const cancelSection =
    includeCancelControls && booking.booking_status === "CONFIRMED"
      ? `
      <div class="card no-print" style="margin-top:16px; border-color:#fecaca;">
        <h4 style="margin:0 0 8px;">Cancel Ticket &amp; Refund (SRS 3.2.3)</h4>
        ${
          policy.cancellable
            ? `
            <p class="muted" style="margin-bottom:10px;">
              Policy: <strong>${esc(policy.policy_note)}</strong> · Estimated Refund:
              <strong>₹${Number(policy.refund_amount).toFixed(2)}</strong> (${policy.refund_pct}%)
            </p>
            <div class="inline-form">
              <input id="cancel-reason-input" placeholder="Cancellation reason (optional)" />
              <button type="button" id="btn-confirm-cancel" class="btn btn-danger" data-pnr="${esc(booking.pnr)}">
                Confirm Cancellation &amp; Refund
              </button>
            </div>
          `
            : `<div class="status-banner status-warn" style="margin:0;">${esc(policy.reason)}</div>`
        }
      </div>
    `
      : "";

  const notesHtml = (booking.notifications || []).length
    ? `
      <div class="card no-print" style="margin-top:16px;">
        <h4 style="margin:0 0 8px;">SMS &amp; Email Dispatch Log</h4>
        ${booking.notifications
          .map(
            (n) => `
          <div style="font-size:0.83rem; padding:6px 0; border-bottom:1px solid #e2e8f0;">
            <span class="badge badge-blue">${esc(n.channel)}</span>
            <strong>${esc(n.recipient)}</strong> — ${esc(n.message)}
            <span class="muted">(${esc(n.sent_at)})</span>
          </div>
        `
          )
          .join("")}
      </div>
    `
    : "";

  return `
    <div class="ticket-card">
      <div class="ticket-banner">
        <div>
          <div style="font-size:0.76rem; opacity:0.8;">BSMS E-TICKET &amp; PAYMENT RECEIPT</div>
          <div style="font-size:1.25rem; font-weight:800;">PNR: ${esc(booking.pnr)}</div>
        </div>
        <div>${statusBadge(booking.booking_status)} ${statusBadge(booking.payment_status)}</div>
      </div>

      <div class="ticket-body">
        <div class="ticket-meta-grid">
          <div class="meta-item"><label>Passenger</label><span>${esc(booking.passenger_name)} (${booking.passenger_age}, ${esc(booking.passenger_gender)})</span></div>
          <div class="meta-item"><label>Contact</label><span>${esc(booking.passenger_phone)}</span></div>
          <div class="meta-item"><label>Route</label><span>${esc(booking.source)} → ${esc(booking.destination)}</span></div>
          <div class="meta-item"><label>Bus</label><span>${esc(booking.operator_name)} (${esc(booking.bus_number)})</span></div>
          <div class="meta-item"><label>Travel Date &amp; Time</label><span>${esc(booking.travel_date)} · ${esc(booking.departure_time)} - ${esc(booking.arrival_time)}</span></div>
          <div class="meta-item"><label>Seats</label><span>${esc(booking.seats.join(", "))}</span></div>
          <div class="meta-item"><label>Fare &amp; Payment</label><span>₹${booking.total_fare.toFixed(2)} via ${esc(booking.payment_method)}</span></div>
          <div class="meta-item"><label>Transaction ID</label><span>${esc(booking.transaction_id)}</span></div>
          ${
            booking.booking_status === "CANCELLED"
              ? `<div class="meta-item"><label>Refund Processed</label><span style="color:#0f766e;">₹${booking.refund_amount.toFixed(2)} (${esc(booking.refund_status)})</span></div>`
              : ""
          }
        </div>

        <div class="qr-box">
          ${qr}
          <small>Conductor Scan QR</small>
        </div>
      </div>
    </div>
    <div class="no-print" style="margin-top:12px; display:flex; gap:10px; flex-wrap:wrap;">
      <button type="button" class="btn btn-secondary btn-print-ticket">Print E-Ticket</button>
      <button type="button" class="btn btn-primary btn-track-ticket" data-pnr="${esc(booking.pnr)}">Track This Bus Live</button>
    </div>
    ${cancelSection}
    ${notesHtml}
  `;
}

function renderConfirmedTicketInModal(booking) {
  const body = document.getElementById("modal-body");
  body.innerHTML = renderTicketMarkup(booking, false);
  body.querySelector(".btn-print-ticket")?.addEventListener("click", () => window.print());
  body.querySelector(".btn-track-ticket")?.addEventListener("click", () => {
    closeBookingModal();
    document.querySelector('.nav-tab[data-tab="tracking"]').click();
    document.getElementById("tracking-query").value = booking.pnr;
    performTrackLookup(booking.pnr);
  });
}

// ---------------------------------------------------------------------------
// 3.2.3 My Bookings & Cancellation
// ---------------------------------------------------------------------------

export async function loadBookingsList(pnr = "", phone = "") {
  try {
    const qs = new URLSearchParams();
    if (pnr) qs.set("pnr", pnr);
    if (phone) qs.set("phone", phone);
    const data = await apiFetch(`/api/bookings?${qs.toString()}`);
    const items = data.bookings || [];
    const listEl = document.getElementById("bookings-list");
    const detailEl = document.getElementById("ticket-detail-pane");

    if (!items.length) {
      listEl.innerHTML = `<div class="status-banner status-warn">No bookings matched your search.</div>`;
      detailEl.innerHTML = "";
      return;
    }

    listEl.innerHTML = items
      .map(
        (b, idx) => `
      <div class="booking-item ${idx === 0 ? "active" : ""}" data-pnr="${esc(b.pnr)}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong>${esc(b.pnr)}</strong>
          ${statusBadge(b.booking_status)}
        </div>
        <div style="font-size:0.9rem; margin-top:4px;">${esc(b.source)} → ${esc(b.destination)}</div>
        <div class="muted" style="font-size:0.8rem;">
          ${esc(b.passenger_name)} · ${esc(b.travel_date)} ${esc(b.departure_time)} · Seats: ${esc(b.seats.join(", "))} · ₹${b.total_fare.toFixed(0)}
        </div>
      </div>
    `
      )
      .join("");

    listEl.querySelectorAll(".booking-item").forEach((card) => {
      card.addEventListener("click", () => {
        listEl.querySelectorAll(".booking-item").forEach((c) => c.classList.remove("active"));
        card.classList.add("active");
        openBookingDetail(card.dataset.pnr);
      });
    });

    openBookingDetail(items[0].pnr);
  } catch (err) {
    showToast(err.message, "err");
  }
}

async function openBookingDetail(pnr) {
  try {
    const booking = await apiFetch(`/api/bookings/${encodeURIComponent(pnr)}`);
    const pane = document.getElementById("ticket-detail-pane");
    pane.innerHTML = renderTicketMarkup(booking, true);

    pane.querySelector(".btn-print-ticket")?.addEventListener("click", () => window.print());
    pane.querySelector(".btn-track-ticket")?.addEventListener("click", () => {
      document.querySelector('.nav-tab[data-tab="tracking"]').click();
      document.getElementById("tracking-query").value = booking.pnr;
      performTrackLookup(booking.pnr);
    });
    pane.querySelector("#btn-confirm-cancel")?.addEventListener("click", async () => {
      const reason = document.getElementById("cancel-reason-input")?.value || "";
      try {
        const updated = await apiFetch(`/api/bookings/${encodeURIComponent(pnr)}/cancel`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        });
        showToast(`Booking ${pnr} cancelled. Refund ₹${updated.refund_amount.toFixed(2)} processed.`, "ok");
        await loadBookingsList(
          document.getElementById("lookup-pnr").value.trim(),
          document.getElementById("lookup-phone").value.trim()
        );
        await openBookingDetail(pnr);
      } catch (err) {
        showToast(err.message, "err");
      }
    });
  } catch (err) {
    showToast(err.message, "err");
  }
}

// ---------------------------------------------------------------------------
// 3.2.4 Live Bus Tracking
// ---------------------------------------------------------------------------

export async function loadTrackingList() {
  try {
    const data = await apiFetch("/api/tracking/list");
    const buses = data.buses || [];
    const chips = document.getElementById("trackable-bus-chips");
    chips.innerHTML =
      `<span class="chip-label">Active Fleet:</span>` +
      buses
        .map(
          (b) => `
        <button type="button" class="chip track-chip" data-query="${esc(b.bus_number)}">
          ${esc(b.bus_number)} (${esc(b.route_code)} · ${esc(b.schedule_status)}${b.gps_available ? "" : " · GPS OFF"})
        </button>
      `
        )
        .join("");

    chips.querySelectorAll(".track-chip").forEach((c) => {
      c.addEventListener("click", () => {
        document.getElementById("tracking-query").value = c.dataset.query;
        performTrackLookup(c.dataset.query);
      });
    });

    if (buses.length && !activeTrackingScheduleId) {
      performTrackLookup(buses[0].bus_number);
    }
  } catch (err) {
    showToast(err.message, "err");
  }
}

async function performTrackLookup(query) {
  try {
    const t = await apiFetch(`/api/tracking?query=${encodeURIComponent(query)}`);
    activeTrackingScheduleId = t.schedule_id;
    renderTrackingView(t);
  } catch (err) {
    if (autoTrackTimer) {
      clearInterval(autoTrackTimer);
      autoTrackTimer = null;
    }
    document.getElementById("tracking-view").innerHTML = `<div class="status-banner status-err">${esc(err.message)}</div>`;
  }
}

function renderTrackingView(t) {
  const view = document.getElementById("tracking-view");
  const warningBanner = t.gps_warning
    ? `<div class="status-banner status-err" style="margin-bottom:12px;">⚠ ${esc(t.gps_warning)}</div>`
    : "";

  view.innerHTML = `
    <div class="map-card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
        <div>
          <h3 style="margin:0;">${esc(t.operator_name)} (${esc(t.bus_number)})</h3>
          <div class="muted">${esc(t.source)} → ${esc(t.destination)} · Route ${esc(t.route_code)}</div>
        </div>
        <div>${statusBadge(t.schedule_status)} ${statusBadge(t.gps_status)}</div>
      </div>
      ${warningBanner}
      ${renderRouteMapSvg(t)}
      <div class="no-print" style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
        <button type="button" id="btn-sim-step" class="btn btn-primary btn-sm">Advance GPS (+10%)</button>
        <button type="button" id="btn-sim-delay" class="btn btn-secondary btn-sm">Simulate +10m Delay</button>
        <button type="button" id="btn-sim-gps" class="btn btn-secondary btn-sm">Toggle GPS Signal</button>
        <button type="button" id="btn-sim-auto" class="btn ${autoTrackTimer ? "btn-danger" : "btn-success"} btn-sm">
          ${autoTrackTimer ? "Stop Auto-Move" : "Auto-Move Live (3s)"}
        </button>
      </div>
    </div>

    <div class="card">
      <h3 style="margin:0 0 12px;">Live Telemetry &amp; Stop ETAs</h3>
      <div class="telemetry-kpis">
        <div class="kpi-box"><label>Next Stop</label><div class="kpi-val" style="font-size:0.98rem;">${esc(t.next_stop)}</div></div>
        <div class="kpi-box"><label>Next Stop ETA</label><div class="kpi-val">${esc(t.next_stop_eta)}</div></div>
        <div class="kpi-box"><label>Live Speed</label><div class="kpi-val">${t.speed_kmph.toFixed(1)} km/h</div></div>
        <div class="kpi-box"><label>Progress / Delay</label><div class="kpi-val">${t.progress_pct}% · +${t.delay_minutes}m</div></div>
      </div>
      <div class="muted" style="font-size:0.78rem; margin-bottom:10px;">
        Coordinates: ${t.current_lat.toFixed(4)}, ${t.current_lng.toFixed(4)} · Updated ${esc(t.last_updated)}
      </div>
      <ul class="stop-timeline">
        ${t.stops
          .map(
            (st) => `
          <li class="${st.state.toLowerCase()}">
            <span>${esc(st.name)} <small class="muted">(${st.km} km)</small></span>
            <span>ETA ${esc(st.eta)}</span>
          </li>
        `
          )
          .join("")}
      </ul>
    </div>
  `;

  document.getElementById("btn-sim-step")?.addEventListener("click", () => simulateTick({ advance_pct: 10 }));
  document.getElementById("btn-sim-delay")?.addEventListener("click", () => simulateTick({ advance_pct: 0, add_delay_minutes: 10 }));
  document.getElementById("btn-sim-gps")?.addEventListener("click", () => simulateTick({ toggle_gps: true }));
  document.getElementById("btn-sim-auto")?.addEventListener("click", () => {
    if (autoTrackTimer) {
      clearInterval(autoTrackTimer);
      autoTrackTimer = null;
      renderTrackingView(t);
    } else {
      autoTrackTimer = setInterval(() => simulateTick({ advance_pct: 8 }), 3000);
      simulateTick({ advance_pct: 8 });
    }
  });
}

async function simulateTick(opts) {
  if (!activeTrackingScheduleId) return;
  try {
    const updated = await apiFetch("/api/tracking/simulate", {
      method: "POST",
      body: JSON.stringify({ schedule_id: activeTrackingScheduleId, ...opts }),
    });
    renderTrackingView(updated);
  } catch (err) {
    showToast(err.message, "err");
  }
}

export async function loadFeedbackList() {
  try {
    const data = await apiFetch("/api/feedback");
    const items = data.feedbacks || [];
    const el = document.getElementById("feedback-list");
    if (!el) return;
    if (!items.length) {
      el.innerHTML = `<div class="status-banner status-info">No feedback or complaints submitted yet.</div>`;
      return;
    }
    el.innerHTML = `
      <table>
        <thead>
          <tr><th>PNR &amp; Passenger</th><th>Type</th><th>Rating</th><th>Comments</th><th>Status</th><th>Action</th></tr>
        </thead>
        <tbody>
          ${items
            .map(
              (f) => `
            <tr>
              <td><strong>${esc(f.pnr)}</strong><br/><span class="muted">${esc(f.passenger_name)}</span></td>
              <td><span class="badge badge-gray">${esc(f.category)}</span></td>
              <td>${"★".repeat(f.rating)}${"☆".repeat(5 - f.rating)} (${f.rating}/5)</td>
              <td>${esc(f.comments)}<br/><small class="muted">${esc(f.created_at)}</small></td>
              <td>${statusBadge(f.status)}</td>
              <td>
                ${
                  f.status === "OPEN" || f.status === "IN_REVIEW"
                    ? `<button type="button" class="btn btn-success btn-sm btn-resolve-fb" data-id="${f.id}">Mark Resolved</button>`
                    : `<span class="muted">—</span>`
                }
              </td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
    el.querySelectorAll(".btn-resolve-fb").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await apiFetch(`/api/feedback/${btn.dataset.id}`, {
            method: "PUT",
            body: JSON.stringify({ status: "RESOLVED" }),
          });
          showToast("Complaint marked as RESOLVED.", "ok");
          loadFeedbackList();
        } catch (err) {
          showToast(err.message, "err");
        }
      });
    });
  } catch (err) {
    showToast(err.message, "err");
  }
}

export function initPassenger() {
  document.getElementById("search-source").value = "Salt Lake Sector V";
  document.getElementById("search-destination").value = "Esplanade";
  document.getElementById("search-date").value = isoDateOffset(0);

  document.getElementById("search-form").addEventListener("submit", executeSearch);
  document.getElementById("btn-swap-locations").addEventListener("click", () => {
    const src = document.getElementById("search-source");
    const dst = document.getElementById("search-destination");
    [src.value, dst.value] = [dst.value, src.value];
  });

  document.querySelectorAll(".preset-route").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.getElementById("search-source").value = chip.dataset.src;
      document.getElementById("search-destination").value = chip.dataset.dst;
      document.getElementById("search-date").value = isoDateOffset(Number(chip.dataset.offset || 0));
      executeSearch();
    });
  });

  document.getElementById("btn-close-modal").addEventListener("click", closeBookingModal);
  document.querySelector(".modal-backdrop").addEventListener("click", closeBookingModal);

  document.getElementById("booking-lookup-form").addEventListener("submit", (e) => {
    e.preventDefault();
    loadBookingsList(
      document.getElementById("lookup-pnr").value.trim(),
      document.getElementById("lookup-phone").value.trim()
    );
  });
  document.getElementById("btn-show-all-bookings").addEventListener("click", () => {
    document.getElementById("lookup-pnr").value = "";
    document.getElementById("lookup-phone").value = "";
    loadBookingsList();
  });

  document.getElementById("tracking-search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    performTrackLookup(document.getElementById("tracking-query").value.trim());
  });

  document.getElementById("feedback-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const created = await apiFetch("/api/feedback", {
        method: "POST",
        body: JSON.stringify({
          pnr: document.getElementById("fb-pnr").value.trim(),
          category: document.getElementById("fb-category").value,
          rating: Number(document.getElementById("fb-rating").value),
          comments: document.getElementById("fb-comments").value.trim(),
        }),
      });
      showToast(`${created.category} recorded (${created.status}) for ${created.pnr}.`, "ok");
      e.target.reset();
      document.getElementById("fb-rating").value = "5";
      loadFeedbackList();
    } catch (err) {
      showToast(err.message, "err");
    }
  });

  refreshSearchMeta().then(() => executeSearch());
}
