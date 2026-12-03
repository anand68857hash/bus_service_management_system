/**
 * Database-free in-browser BSMS engine backed by localStorage (for GitHub Pages / static deployment).
 * Implements all 6 SRS functional modules identically to the Python REST API.
 */

const STORAGE_KEY = "bsms_static_state_v1";

function dateOffsetIso(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function nowIso() {
  return new Date().toISOString().slice(0, 19);
}

function seatLabels(totalSeats) {
  const cols = ["A", "B", "C", "D"];
  const out = [];
  let row = 1;
  while (out.length < totalSeats) {
    for (const c of cols) {
      if (out.length < totalSeats) out.push(`${row}${c}`);
    }
    row += 1;
  }
  return out;
}

function parseTimeMinutes(hhmm) {
  const parts = String(hhmm || "").trim().split(":");
  if (parts.length !== 2) throw new Error("Invalid time format. Expected HH:MM.");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    throw new Error("Invalid time format. Expected HH:MM.");
  }
  return h * 60 + m;
}

function addMinutesToTime(hhmm, mins) {
  const total = (parseTimeMinutes(hhmm) + mins) % (24 * 60);
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function interpolatePosition(stops, progressPct) {
  if (!stops.length) return { lat: 22.5726, lng: 88.3639, idx: 0 };
  if (stops.length === 1 || progressPct <= 0) {
    return { lat: stops[0].lat, lng: stops[0].lng, idx: 0 };
  }
  if (progressPct >= 100) {
    const last = stops[stops.length - 1];
    return { lat: last.lat, lng: last.lng, idx: stops.length - 1 };
  }
  const segments = stops.length - 1;
  const scaled = (progressPct / 100) * segments;
  const idx = Math.min(segments - 1, Math.floor(scaled));
  const frac = scaled - idx;
  const s0 = stops[idx];
  const s1 = stops[idx + 1];
  return {
    lat: Number((s0.lat + (s1.lat - s0.lat) * frac).toFixed(5)),
    lng: Number((s0.lng + (s1.lng - s0.lng) * frac).toFixed(5)),
    idx,
  };
}

function buildSeedState() {
  const dPrev = dateOffsetIso(-1);
  const d0 = dateOffsetIso(0);
  const d1 = dateOffsetIso(1);
  const d2 = dateOffsetIso(2);
  const ts = nowIso();

  const buses = [
    { id: 1, bus_number: "WB-02-AC-4102", operator_name: "WBTC Electric Express", bus_type: "Electric AC Shuttle", total_seats: 28, amenities: ["AC", "GPS", "USB Charging", "CCTV"], status: "ACTIVE" },
    { id: 2, bus_number: "WB-04-VL-9018", operator_name: "WBTC Volvo Multi-Axle", bus_type: "Volvo Multi-Axle", total_seats: 40, amenities: ["AC", "WiFi", "GPS", "Recliner", "CCTV"], status: "ACTIVE" },
    { id: 3, bus_number: "WB-01-CT-2215", operator_name: "CSTC Metro Link", bus_type: "AC Seater", total_seats: 32, amenities: ["AC", "GPS", "CCTV"], status: "ACTIVE" },
    { id: 4, bus_number: "WB-11-NS-5530", operator_name: "Bengal Highway Cruiser", bus_type: "Non-AC Seater", total_seats: 36, amenities: ["GPS", "Luggage Rack"], status: "ACTIVE" },
    { id: 5, bus_number: "WB-06-SL-7741", operator_name: "Royal Bengal Sleeper", bus_type: "AC Sleeper", total_seats: 24, amenities: ["AC", "WiFi", "GPS", "Blanket", "USB Charging"], status: "ACTIVE" },
    { id: 6, bus_number: "WB-02-EV-3089", operator_name: "Salt Lake Tech Shuttle", bus_type: "Electric AC Shuttle", total_seats: 24, amenities: ["AC", "WiFi", "GPS", "Student Pass"], status: "ACTIVE" },
  ];

  const routes = [
    {
      id: 1,
      route_code: "RT-SL-ESP",
      source: "Salt Lake Sector V",
      destination: "Esplanade",
      distance_km: 14.5,
      base_fare: 45,
      stops: [
        { name: "Salt Lake Sector V (Techno Main)", offset_min: 0, lat: 22.5758, lng: 88.4274, km: 0.0 },
        { name: "Karunamoyee Bus Stand", offset_min: 12, lat: 22.5835, lng: 88.4192, km: 3.2 },
        { name: "Ultadanga Hudco More", offset_min: 25, lat: 22.5920, lng: 88.3932, km: 7.4 },
        { name: "Sealdah Station", offset_min: 42, lat: 22.5653, lng: 88.3708, km: 11.8 },
        { name: "Esplanade Bus Terminus", offset_min: 55, lat: 22.5646, lng: 88.3526, km: 14.5 },
      ],
    },
    {
      id: 2,
      route_code: "RT-SL-HWH",
      source: "Salt Lake Sector V",
      destination: "Howrah Station",
      distance_km: 17.2,
      base_fare: 55,
      stops: [
        { name: "Salt Lake Sector V (Techno Main)", offset_min: 0, lat: 22.5758, lng: 88.4274, km: 0.0 },
        { name: "Chingrighata Crossing", offset_min: 10, lat: 22.5610, lng: 88.4090, km: 3.5 },
        { name: "Science City", offset_min: 20, lat: 22.5393, lng: 88.3958, km: 6.8 },
        { name: "Park Circus", offset_min: 32, lat: 22.5432, lng: 88.3670, km: 10.6 },
        { name: "Esplanade", offset_min: 45, lat: 22.5646, lng: 88.3526, km: 13.9 },
        { name: "Howrah Station", offset_min: 60, lat: 22.5839, lng: 88.3426, km: 17.2 },
      ],
    },
    {
      id: 3,
      route_code: "RT-KOL-DGH",
      source: "Kolkata (Esplanade)",
      destination: "Digha",
      distance_km: 185,
      base_fare: 380,
      stops: [
        { name: "Esplanade Bus Terminus", offset_min: 0, lat: 22.5646, lng: 88.3526, km: 0.0 },
        { name: "Santragachi", offset_min: 35, lat: 22.5836, lng: 88.2852, km: 14.0 },
        { name: "Kolaghat", offset_min: 95, lat: 22.4357, lng: 87.8712, km: 68.0 },
        { name: "Nandakumar", offset_min: 135, lat: 22.1920, lng: 87.8935, km: 102.0 },
        { name: "Contai", offset_min: 195, lat: 21.7781, lng: 87.7519, km: 148.0 },
        { name: "Digha New Bus Stand", offset_min: 255, lat: 21.6266, lng: 87.5074, km: 185.0 },
      ],
    },
    {
      id: 4,
      route_code: "RT-KOL-SLG",
      source: "Kolkata (Esplanade)",
      destination: "Siliguri",
      distance_km: 565,
      base_fare: 950,
      stops: [
        { name: "Esplanade Bus Terminus", offset_min: 0, lat: 22.5646, lng: 88.3526, km: 0.0 },
        { name: "Dankuni", offset_min: 45, lat: 22.6716, lng: 88.2943, km: 22.0 },
        { name: "Bardhaman Bypass", offset_min: 135, lat: 23.2324, lng: 87.8615, km: 105.0 },
        { name: "Baharampur", offset_min: 270, lat: 24.0988, lng: 88.2679, km: 210.0 },
        { name: "Malda", offset_min: 420, lat: 25.0108, lng: 88.1411, km: 335.0 },
        { name: "Siliguri Tenzing Norgay Terminus", offset_min: 660, lat: 26.7271, lng: 88.4263, km: 565.0 },
      ],
    },
    {
      id: 5,
      route_code: "RT-HWH-BDN",
      source: "Howrah Station",
      destination: "Bardhaman",
      distance_km: 102,
      base_fare: 180,
      stops: [
        { name: "Howrah Station", offset_min: 0, lat: 22.5839, lng: 88.3426, km: 0.0 },
        { name: "Bally Halt", offset_min: 25, lat: 22.6512, lng: 88.3401, km: 11.0 },
        { name: "Singur", offset_min: 60, lat: 22.8117, lng: 88.2325, km: 38.0 },
        { name: "Gurap", offset_min: 95, lat: 23.0298, lng: 88.0956, km: 70.0 },
        { name: "Bardhaman Bus Stand", offset_min: 140, lat: 23.2324, lng: 87.8615, km: 102.0 },
      ],
    },
  ];

  const staff = [
    { id: 1, staff_code: "DRV-101", name: "Subhajit Chatterjee", role: "DRIVER", phone: "9830011201", license_or_badge: "WB-DL-2018-4410", status: "ON_DUTY" },
    { id: 2, staff_code: "DRV-102", name: "Ramesh Mondal", role: "DRIVER", phone: "9830011202", license_or_badge: "WB-DL-2016-8821", status: "ON_DUTY" },
    { id: 3, staff_code: "DRV-103", name: "Arjun Das", role: "DRIVER", phone: "9830011203", license_or_badge: "WB-DL-2020-1190", status: "AVAILABLE" },
    { id: 4, staff_code: "DRV-104", name: "Pradip Roy", role: "DRIVER", phone: "9830011204", license_or_badge: "WB-DL-2019-5504", status: "AVAILABLE" },
    { id: 5, staff_code: "CND-201", name: "Bikash Ghosh", role: "CONDUCTOR", phone: "9830022101", license_or_badge: "WB-CND-901", status: "ON_DUTY" },
    { id: 6, staff_code: "CND-202", name: "Sanjay Sarkar", role: "CONDUCTOR", phone: "9830022102", license_or_badge: "WB-CND-902", status: "ON_DUTY" },
    { id: 7, staff_code: "CND-203", name: "Tapas Pal", role: "CONDUCTOR", phone: "9830022103", license_or_badge: "WB-CND-903", status: "AVAILABLE" },
    { id: 8, staff_code: "CND-204", name: "Manoj Sen", role: "CONDUCTOR", phone: "9830022104", license_or_badge: "WB-CND-904", status: "AVAILABLE" },
  ];

  const schedSpecs = [
    [1, 1, 1, 5, dPrev, "08:30", "09:25", 45, "COMPLETED", 0, 100, 0, "ONLINE"],
    [2, 3, 2, 6, dPrev, "07:00", "11:15", 420, "COMPLETED", 12, 100, 0, "ONLINE"],
    [6, 1, 1, 5, d0, "08:45", "09:40", 45, "IN_TRANSIT", 4, 48, 38.5, "ONLINE"],
    [3, 2, 3, 7, d0, "10:15", "11:15", 55, "IN_TRANSIT", 0, 32, 42, "ONLINE"],
    [2, 3, 2, 6, d0, "14:00", "18:15", 440, "ON_TIME", 0, 0, 0, "ONLINE"],
    [5, 4, 4, 8, d0, "20:30", "07:30", 1150, "DELAYED", 18, 15, 54, "ONLINE"],
    [4, 5, 3, 7, d0, "16:30", "18:50", 180, "ON_TIME", 0, 0, 0, "SIGNAL_LOST"],
    [6, 1, 1, 5, d1, "08:30", "09:25", 45, "ON_TIME", 0, 0, 0, "ONLINE"],
    [1, 2, 3, 7, d1, "09:30", "10:30", 60, "ON_TIME", 0, 0, 0, "ONLINE"],
    [2, 3, 2, 6, d1, "07:00", "11:15", 440, "ON_TIME", 0, 0, 0, "ONLINE"],
    [5, 4, 4, 8, d1, "20:30", "07:30", 1150, "ON_TIME", 0, 0, 0, "ONLINE"],
    [4, 5, 3, 7, d1, "11:00", "13:20", 180, "ON_TIME", 0, 0, 0, "ONLINE"],
    [2, 3, 2, 6, d2, "07:00", "11:15", 440, "ON_TIME", 0, 0, 0, "ONLINE"],
    [6, 1, 1, 5, d2, "08:30", "09:25", 45, "ON_TIME", 0, 0, 0, "ONLINE"],
  ];

  const schedules = [];
  const telemetry = {};
  schedSpecs.forEach((sp, i) => {
    const id = i + 1;
    const [bus_id, route_id, driver_id, conductor_id, travel_date, departure_time, arrival_time, fare, status, delay_minutes, progress_pct, speed_kmph, gps_status] = sp;
    schedules.push({ id, bus_id, route_id, driver_id, conductor_id, travel_date, departure_time, arrival_time, fare, status, delay_minutes });
    const route = routes.find((r) => r.id === route_id);
    const pos = interpolatePosition(route.stops, progress_pct);
    telemetry[id] = {
      schedule_id: id,
      current_lat: pos.lat,
      current_lng: pos.lng,
      progress_pct,
      speed_kmph,
      current_stop_index: pos.idx,
      gps_status,
      last_updated: ts,
    };
  });

  const bookings = [
    { id: 1, pnr: "BSMS-2026-1001", schedule_id: 1, passenger_name: "Ananya Mukherjee", passenger_age: 21, passenger_gender: "Female", passenger_phone: "9831044501", passenger_email: "ananya@tmsl.edu.in", seats: ["1A", "1B"], total_fare: 90, payment_method: "UPI", payment_status: "PAID", transaction_id: "UPI-TXN-884101", booking_status: "CONFIRMED", refund_amount: 0, refund_status: "NONE", cancellation_reason: null, created_at: ts, cancelled_at: null },
    { id: 2, pnr: "BSMS-2026-1002", schedule_id: 2, passenger_name: "Ritwik Sen", passenger_age: 24, passenger_gender: "Male", passenger_phone: "9831044502", passenger_email: "ritwik@example.com", seats: ["2A", "2B", "2C"], total_fare: 1260, payment_method: "CARD", payment_status: "PAID", transaction_id: "CRD-TXN-884102", booking_status: "CONFIRMED", refund_amount: 0, refund_status: "NONE", cancellation_reason: null, created_at: ts, cancelled_at: null },
    { id: 3, pnr: "BSMS-2026-1003", schedule_id: 3, passenger_name: "Soham Banerjee", passenger_age: 20, passenger_gender: "Male", passenger_phone: "9831044503", passenger_email: "soham@tmsl.edu.in", seats: ["1C", "1D", "2A"], total_fare: 135, payment_method: "UPI", payment_status: "PAID", transaction_id: "UPI-TXN-884103", booking_status: "CONFIRMED", refund_amount: 0, refund_status: "NONE", cancellation_reason: null, created_at: ts, cancelled_at: null },
    { id: 4, pnr: "BSMS-2026-1004", schedule_id: 5, passenger_name: "Priya Roy", passenger_age: 29, passenger_gender: "Female", passenger_phone: "9831044504", passenger_email: "priya.roy@example.com", seats: ["3A", "3B"], total_fare: 880, payment_method: "NET_BANKING", payment_status: "PAID", transaction_id: "NB-TXN-884104", booking_status: "CONFIRMED", refund_amount: 0, refund_status: "NONE", cancellation_reason: null, created_at: ts, cancelled_at: null },
    { id: 5, pnr: "BSMS-2026-1005", schedule_id: 10, passenger_name: "Anand Kishor", passenger_age: 22, passenger_gender: "Male", passenger_phone: "9831044505", passenger_email: "anand68857@gmail.com", seats: ["1A", "1B"], total_fare: 880, payment_method: "UPI", payment_status: "PAID", transaction_id: "UPI-TXN-884105", booking_status: "CONFIRMED", refund_amount: 0, refund_status: "NONE", cancellation_reason: null, created_at: ts, cancelled_at: null },
    { id: 6, pnr: "BSMS-2026-1006", schedule_id: 10, passenger_name: "Debolina Paul", passenger_age: 23, passenger_gender: "Female", passenger_phone: "9831044506", passenger_email: "debolina@example.com", seats: ["4C"], total_fare: 440, payment_method: "UPI", payment_status: "REFUNDED", transaction_id: "UPI-TXN-884106", booking_status: "CANCELLED", refund_amount: 396, refund_status: "PROCESSED", cancellation_reason: "Change of travel plans", created_at: ts, cancelled_at: ts },
  ];

  const notifications = bookings.map((b) => ({
    pnr: b.pnr,
    channel: "SMS",
    recipient: b.passenger_phone,
    message: `BSMS Ticket ${b.pnr} ${b.booking_status}. Seats: ${b.seats.join(", ")}. Fare: INR ${b.total_fare.toFixed(2)}.`,
    sent_at: ts,
  }));

  const feedbacks = [
    { id: 1, pnr: "BSMS-2026-1001", passenger_name: "Ananya Mukherjee", category: "FEEDBACK", rating: 5, comments: "Clean electric shuttle and punctual arrival at Esplanade.", status: "REVIEWED", created_at: ts },
    { id: 2, pnr: "BSMS-2026-1003", passenger_name: "Soham Banerjee", category: "COMPLAINT", rating: 3, comments: "Bus departed 4 minutes late from Sector V due to traffic.", status: "OPEN", created_at: ts },
  ];

  return {
    buses,
    routes,
    staff,
    schedules,
    telemetry,
    bookings,
    notifications,
    feedbacks,
    nextIds: { bus: 7, route: 6, schedule: 15, booking: 7, feedback: 3 },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors and fall back to seed
  }
  const seeded = buildSeedState();
  saveState(seeded);
  return seeded;
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function bookedSeatSetForSchedule(state, scheduleId) {
  const set = new Set();
  state.bookings.forEach((b) => {
    if (b.schedule_id === scheduleId && b.booking_status === "CONFIRMED") {
      b.seats.forEach((s) => set.add(s));
    }
  });
  return set;
}

function computeRefundPolicy(booking, schedule) {
  if (booking.booking_status === "CANCELLED") {
    return {
      cancellable: false,
      reason: "Ticket is already cancelled.",
      refund_pct: 0,
      refund_amount: booking.refund_amount,
      policy_note: "Already cancelled",
    };
  }
  const depDt = new Date(`${schedule.travel_date}T${schedule.departure_time}:00`);
  const hoursLeft = (depDt.getTime() - Date.now()) / 3600000;
  if (hoursLeft < 1.0) {
    return {
      cancellable: false,
      reason: "Cancellation is not allowed within 1 hour of departure or after departure.",
      refund_pct: 0,
      refund_amount: 0,
      policy_note: "Past cancellation cut-off",
    };
  }
  if (booking.payment_status !== "PAID") {
    return {
      cancellable: true,
      reason: "",
      refund_pct: 0,
      refund_amount: 0,
      policy_note: "Pay-at-counter booking cancelled (no online charge to refund)",
    };
  }
  const tiers = [
    [24, 0.9, "Cancelled > 24 hours before departure (90% refund)"],
    [4, 0.75, "Cancelled 4-24 hours before departure (75% refund)"],
    [1, 0.5, "Cancelled 1-4 hours before departure (50% refund)"],
  ];
  for (const [minH, pct, note] of tiers) {
    if (hoursLeft >= minH) {
      return {
        cancellable: true,
        reason: "",
        refund_pct: Number((pct * 100).toFixed(1)),
        refund_amount: Number((booking.total_fare * pct).toFixed(2)),
        policy_note: note,
      };
    }
  }
  return { cancellable: false, reason: "Past cancellation cut-off.", refund_pct: 0, refund_amount: 0, policy_note: "Past cancellation cut-off" };
}

function enrichBooking(state, bk, includeNotes = false) {
  const s = state.schedules.find((x) => x.id === bk.schedule_id);
  const b = state.buses.find((x) => x.id === s.bus_id);
  const r = state.routes.find((x) => x.id === s.route_id);
  return {
    ...bk,
    bus_number: b.bus_number,
    operator_name: b.operator_name,
    bus_type: b.bus_type,
    route_code: r.route_code,
    source: r.source,
    destination: r.destination,
    travel_date: s.travel_date,
    departure_time: s.departure_time,
    arrival_time: s.arrival_time,
    schedule_status: s.status,
    refund_preview: computeRefundPolicy(bk, s),
    qr_payload: `BSMS|PNR:${bk.pnr}|BUS:${b.bus_number}|DATE:${s.travel_date}|SEATS:${bk.seats.join(",")}`,
    notifications: includeNotes
      ? state.notifications.filter((n) => n.pnr.toUpperCase() === bk.pnr.toUpperCase()).reverse()
      : [],
  };
}

function buildTrackingPayload(state, sched) {
  const t = state.telemetry[sched.id];
  const b = state.buses.find((x) => x.id === sched.bus_id);
  const r = state.routes.find((x) => x.id === sched.route_id);
  const prog = Number(t.progress_pct);
  const delay = Number(sched.delay_minutes);

  const stopsWithEta = r.stops.map((st, idx) => {
    const stopPct = (idx / Math.max(1, r.stops.length - 1)) * 100;
    const nextIdx = Math.min(r.stops.length - 1, t.current_stop_index + (prog > 0 ? 1 : 0));
    const stateLabel = prog > stopPct + 2 ? "PASSED" : idx === nextIdx ? "NEXT" : "UPCOMING";
    return {
      ...st,
      eta: addMinutesToTime(sched.departure_time, st.offset_min + delay),
      state: stateLabel,
    };
  });
  const nextStopIdx = Math.min(r.stops.length - 1, t.current_stop_index + (prog > 0 && prog < 100 ? 1 : 0));
  const nextStop = stopsWithEta[nextStopIdx] || { name: "Terminus", eta: sched.arrival_time };
  const gpsOk = t.gps_status === "ONLINE";

  return {
    schedule_id: sched.id,
    bus_number: b.bus_number,
    operator_name: b.operator_name,
    bus_type: b.bus_type,
    route_code: r.route_code,
    source: r.source,
    destination: r.destination,
    travel_date: sched.travel_date,
    departure_time: sched.departure_time,
    arrival_time: sched.arrival_time,
    schedule_status: sched.status,
    delay_minutes: delay,
    gps_available: gpsOk,
    gps_status: t.gps_status,
    gps_warning: gpsOk ? null : "GPS signal temporarily unavailable for this bus. Showing last known stop.",
    current_lat: t.current_lat,
    current_lng: t.current_lng,
    progress_pct: prog,
    speed_kmph: gpsOk ? t.speed_kmph : 0,
    current_stop_index: t.current_stop_index,
    next_stop: nextStop.name,
    next_stop_eta: nextStop.eta,
    last_updated: t.last_updated,
    stops: stopsWithEta,
  };
}

export function buildReportData(state, reportType, startDate, endDate) {
  if (!startDate || !endDate || startDate > endDate) {
    throw new Error("Invalid date range: start date cannot be after end date.");
  }
  const schedRows = state.schedules
    .filter((s) => s.travel_date >= startDate && s.travel_date <= endDate)
    .map((s) => {
      const b = state.buses.find((x) => x.id === s.bus_id);
      const r = state.routes.find((x) => x.id === s.route_id);
      const bks = state.bookings.filter((bk) => bk.schedule_id === s.id);
      const confirmedCount = bks.filter((bk) => bk.booking_status === "CONFIRMED").length;
      const cancelledCount = bks.filter((bk) => bk.booking_status === "CANCELLED").length;
      const collected = bks.filter((bk) => bk.booking_status === "CONFIRMED" && bk.payment_status === "PAID").reduce((acc, bk) => acc + bk.total_fare, 0);
      const refunds = bks.reduce((acc, bk) => acc + bk.refund_amount, 0);
      const bookedSeats = bookedSeatSetForSchedule(state, s.id).size;
      return { s, b, r, confirmedCount, cancelledCount, collected, refunds, bookedSeats };
    });

  const bookingRows = state.bookings
    .filter((bk) => {
      const s = state.schedules.find((x) => x.id === bk.schedule_id);
      return s && s.travel_date >= startDate && s.travel_date <= endDate;
    })
    .map((bk) => enrichBooking(state, bk, false))
    .reverse();

  const totalCap = schedRows.reduce((a, x) => a + x.b.total_seats, 0);
  const totalBooked = schedRows.reduce((a, x) => a + x.bookedSeats, 0);
  const grossRev = bookingRows.filter((b) => b.payment_status === "PAID" || b.payment_status === "REFUNDED").reduce((a, b) => a + b.total_fare, 0);
  const totalRef = bookingRows.reduce((a, b) => a + b.refund_amount, 0);
  const delayedTrips = schedRows.filter((x) => x.s.delay_minutes > 0 || x.s.status === "DELAYED").length;
  const avgDelay = schedRows.length ? Number((schedRows.reduce((a, x) => a + x.s.delay_minutes, 0) / schedRows.length).toFixed(1)) : 0;

  const summary = {
    report_type: reportType,
    start_date: startDate,
    end_date: endDate,
    total_schedules: schedRows.length,
    confirmed_bookings: bookingRows.filter((b) => b.booking_status === "CONFIRMED").length,
    cancelled_bookings: bookingRows.filter((b) => b.booking_status === "CANCELLED").length,
    gross_revenue: Number(grossRev.toFixed(2)),
    total_refunds: Number(totalRef.toFixed(2)),
    net_revenue: Number((grossRev - totalRef).toFixed(2)),
    avg_occupancy_pct: totalCap ? Number(((totalBooked / totalCap) * 100).toFixed(1)) : 0,
    delayed_trips: delayedTrips,
    avg_delay_minutes: avgDelay,
  };

  let columns = [];
  let rows = [];
  let chart_bars = [];

  if (reportType === "bookings") {
    columns = ["PNR", "Passenger", "Bus", "Route", "Travel Date", "Seats", "Fare (INR)", "Payment", "Status"];
    rows = bookingRows.map((b) => ({
      PNR: b.pnr,
      Passenger: b.passenger_name,
      Bus: b.bus_number,
      Route: `${b.source} -> ${b.destination}`,
      "Travel Date": `${b.travel_date} ${b.departure_time}`,
      Seats: b.seats.join(", "),
      "Fare (INR)": Number(b.total_fare.toFixed(2)),
      Payment: `${b.payment_method} (${b.payment_status})`,
      Status: b.booking_status,
    }));
    const byMethod = {};
    bookingRows.forEach((b) => { byMethod[b.payment_method] = (byMethod[b.payment_method] || 0) + 1; });
    chart_bars = Object.entries(byMethod).map(([label, value]) => ({ label, value }));
  } else if (reportType === "revenue") {
    columns = ["Date", "Bus", "Route", "Confirmed", "Cancelled", "Collected (INR)", "Refunds (INR)", "Net Revenue (INR)"];
    schedRows.forEach((x) => {
      const col = Number((x.collected + x.refunds).toFixed(2));
      const ref = Number(x.refunds.toFixed(2));
      const net = Number((col - ref).toFixed(2));
      rows.push({
        Date: `${x.s.travel_date} ${x.s.departure_time}`,
        Bus: x.b.bus_number,
        Route: `${x.r.source} -> ${x.r.destination}`,
        Confirmed: x.confirmedCount,
        Cancelled: x.cancelledCount,
        "Collected (INR)": col,
        "Refunds (INR)": ref,
        "Net Revenue (INR)": net,
      });
      chart_bars.push({ label: `${x.r.route_code} (${x.s.travel_date.slice(-5)})`, value: net });
    });
  } else if (reportType === "occupancy") {
    columns = ["Date", "Bus", "Bus Type", "Route", "Booked Seats", "Capacity", "Occupancy %"];
    schedRows.forEach((x) => {
      const occ = x.b.total_seats ? Number(((x.bookedSeats / x.b.total_seats) * 100).toFixed(1)) : 0;
      rows.push({
        Date: `${x.s.travel_date} ${x.s.departure_time}`,
        Bus: x.b.bus_number,
        "Bus Type": x.b.bus_type,
        Route: `${x.r.source} -> ${x.r.destination}`,
        "Booked Seats": x.bookedSeats,
        Capacity: x.b.total_seats,
        "Occupancy %": occ,
      });
      chart_bars.push({ label: `${x.b.bus_number} (${x.s.travel_date.slice(-5)})`, value: occ });
    });
  } else if (reportType === "delays") {
    columns = ["Date", "Bus", "Route", "Scheduled Dep", "Status", "Delay (min)"];
    schedRows.forEach((x) => {
      rows.push({
        Date: x.s.travel_date,
        Bus: x.b.bus_number,
        Route: `${x.r.source} -> ${x.r.destination}`,
        "Scheduled Dep": x.s.departure_time,
        Status: x.s.status,
        "Delay (min)": x.s.delay_minutes,
      });
      chart_bars.push({ label: `${x.b.bus_number} (${x.s.travel_date.slice(-5)})`, value: x.s.delay_minutes });
    });
  } else {
    columns = ["Bus Number", "Operator", "Bus Type", "Trips", "Seats Booked", "Net Revenue (INR)", "Avg Delay (min)"];
    const byBus = {};
    schedRows.forEach((x) => {
      const bn = x.b.bus_number;
      if (!byBus[bn]) {
        byBus[bn] = { "Bus Number": bn, Operator: x.b.operator_name, "Bus Type": x.b.bus_type, Trips: 0, "Seats Booked": 0, "Net Revenue (INR)": 0, _d: 0 };
      }
      byBus[bn].Trips += 1;
      byBus[bn]["Seats Booked"] += x.bookedSeats;
      byBus[bn]["Net Revenue (INR)"] = Number((byBus[bn]["Net Revenue (INR)"] + x.collected).toFixed(2));
      byBus[bn]._d += x.s.delay_minutes;
    });
    Object.values(byBus).forEach((item) => {
      item["Avg Delay (min)"] = Number((item._d / Math.max(1, item.Trips)).toFixed(1));
      delete item._d;
      rows.push(item);
      chart_bars.push({ label: item["Bus Number"], value: item["Net Revenue (INR)"] });
    });
  }

  return { summary, columns, rows, chart_bars };
}

export function exportReportCsvClient(reportType, startDate, endDate) {
  const state = loadState();
  const report = buildReportData(state, reportType, startDate, endDate);
  const escapeCell = (val) => {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    report.columns.map(escapeCell).join(","),
    ...report.rows.map((r) => report.columns.map((c) => escapeCell(r[c])).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `bsms_${reportType}_${startDate}_to_${endDate}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function handleLocalApi(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const parsed = new URL(url, window.location.origin);
  const path = parsed.pathname;
  const qs = parsed.searchParams;
  const state = loadState();

  if (path === "/api/meta" && method === "GET") {
    const locs = new Set();
    state.routes.forEach((r) => {
      locs.add(r.source);
      locs.add(r.destination);
      r.stops.forEach((st) => locs.add(st.name));
    });
    const bus_types = [...new Set(state.buses.filter((b) => b.status === "ACTIVE").map((b) => b.bus_type))].sort();
    const today = dateOffsetIso(0);
    const dates = [...new Set(state.schedules.filter((s) => s.travel_date >= today).map((s) => s.travel_date))].sort();
    return { locations: [...locs].sort(), bus_types, dates, today };
  }

  if (path === "/api/schedules/search" && method === "GET") {
    const src = (qs.get("source") || "").trim();
    const dst = (qs.get("destination") || "").trim();
    const date = (qs.get("date") || "").trim();
    const busType = (qs.get("bus_type") || "").trim();
    if (!src || !dst) throw new Error("Both source and destination are required.");
    if (src.toLowerCase() === dst.toLowerCase()) throw new Error("Source and destination cannot be the same.");
    if (!date || date < dateOffsetIso(0)) throw new Error("Travel date cannot be in the past.");

    const srcLow = src.toLowerCase();
    const dstLow = dst.toLowerCase();
    const matches = [];
    state.schedules
      .filter((s) => s.travel_date === date && s.status !== "CANCELLED")
      .sort((a, b) => a.departure_time.localeCompare(b.departure_time))
      .forEach((s) => {
        const bus = state.buses.find((x) => x.id === s.bus_id);
        const route = state.routes.find((x) => x.id === s.route_id);
        if (!bus || bus.status !== "ACTIVE" || !route) return;
        if (busType && busType.toLowerCase() !== "all" && bus.bus_type.toLowerCase() !== busType.toLowerCase()) return;

        const names = route.stops.map((st) => st.name.toLowerCase());
        const direct = route.source.toLowerCase().includes(srcLow) && route.destination.toLowerCase().includes(dstLow);
        const si = names.findIndex((n) => n.includes(srcLow));
        const di = names.findIndex((n) => n.includes(dstLow));
        if (!direct && !(si !== -1 && di !== -1 && si < di)) return;

        const bookedCount = bookedSeatSetForSchedule(state, s.id).size;
        const drv = state.staff.find((x) => x.id === s.driver_id);
        const cnd = state.staff.find((x) => x.id === s.conductor_id);
        matches.push({
          schedule_id: s.id,
          bus_id: bus.id,
          bus_number: bus.bus_number,
          operator_name: bus.operator_name,
          bus_type: bus.bus_type,
          amenities: bus.amenities,
          route_id: route.id,
          route_code: route.route_code,
          source: route.source,
          destination: route.destination,
          stops: route.stops,
          distance_km: route.distance_km,
          travel_date: s.travel_date,
          departure_time: s.departure_time,
          arrival_time: s.arrival_time,
          fare: s.fare,
          status: s.status,
          delay_minutes: s.delay_minutes,
          total_seats: bus.total_seats,
          booked_count: bookedCount,
          available_seats: Math.max(0, bus.total_seats - bookedCount),
          driver_name: drv ? drv.name : "Unassigned",
          conductor_name: cnd ? cnd.name : "Unassigned",
        });
      });
    return { schedules: matches };
  }

  let m = path.match(/^\/api\/schedules\/(\d+)$/);
  if (m && method === "GET") {
    const sid = Number(m[1]);
    const s = state.schedules.find((x) => x.id === sid);
    if (!s) throw new Error("Schedule not found.");
    const bus = state.buses.find((x) => x.id === s.bus_id);
    const route = state.routes.find((x) => x.id === s.route_id);
    const drv = state.staff.find((x) => x.id === s.driver_id);
    const cnd = state.staff.find((x) => x.id === s.conductor_id);
    const bookedSet = bookedSeatSetForSchedule(state, sid);
    return {
      schedule_id: s.id,
      bus_number: bus.bus_number,
      operator_name: bus.operator_name,
      bus_type: bus.bus_type,
      amenities: bus.amenities,
      route_code: route.route_code,
      source: route.source,
      destination: route.destination,
      stops: route.stops,
      distance_km: route.distance_km,
      travel_date: s.travel_date,
      departure_time: s.departure_time,
      arrival_time: s.arrival_time,
      fare: s.fare,
      status: s.status,
      delay_minutes: s.delay_minutes,
      total_seats: bus.total_seats,
      available_seats: bus.total_seats - bookedSet.size,
      driver_name: drv ? drv.name : "Unassigned",
      conductor_name: cnd ? cnd.name : "Unassigned",
      seats: seatLabels(bus.total_seats).map((lbl) => ({ label: lbl, booked: bookedSet.has(lbl) })),
    };
  }

  if (path === "/api/bookings" && method === "POST") {
    const sid = Number(body.schedule_id);
    const s = state.schedules.find((x) => x.id === sid);
    if (!s) throw new Error("Selected bus schedule does not exist.");
    if (s.status === "CANCELLED" || s.status === "COMPLETED") throw new Error(`Cannot book tickets for a ${s.status} schedule.`);
    const cleanSeats = (body.seats || []).map((x) => String(x).trim().toUpperCase()).filter(Boolean);
    if (!cleanSeats.length) throw new Error("Please select at least one seat.");
    if (String(body.passenger_name || "").trim().length < 2) throw new Error("Passenger full name is required.");
    const age = Number(body.passenger_age);
    if (!age || age < 1 || age > 120) throw new Error("Passenger age must be between 1 and 120.");
    if (String(body.passenger_phone || "").trim().length < 10) throw new Error("Valid 10-digit mobile number is required.");
    if (!String(body.passenger_email || "").includes("@")) throw new Error("Valid email address is required.");
    if (body.simulate_payment_failure || String(body.payment_ref || "").trim().toLowerCase() === "fail@upi") {
      throw new Error("Payment authorization failed at gateway. No seats were charged or locked.");
    }
    const bookedSet = bookedSeatSetForSchedule(state, sid);
    const clash = cleanSeats.filter((st) => bookedSet.has(st));
    if (clash.length) throw new Error(`Seat(s) already booked: ${clash.join(", ")}.`);

    const payMethod = String(body.payment_method || "UPI").toUpperCase();
    const payStatus = payMethod === "CASH" ? "PENDING_COUNTER" : "PAID";
    const totalFare = Number((s.fare * cleanSeats.length).toFixed(2));
    const randHex = Math.random().toString(16).slice(2, 8).toUpperCase();
    const pnr = `BSMS-${new Date().getFullYear()}-${randHex}`;
    const txnId = `${payMethod.slice(0, 3)}-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
    const ts = nowIso();
    const newBooking = {
      id: state.nextIds.booking++,
      pnr,
      schedule_id: sid,
      passenger_name: body.passenger_name.trim(),
      passenger_age: age,
      passenger_gender: body.passenger_gender || "Other",
      passenger_phone: body.passenger_phone.trim(),
      passenger_email: body.passenger_email.trim(),
      seats: cleanSeats,
      total_fare: totalFare,
      payment_method: payMethod,
      payment_status: payStatus,
      transaction_id: txnId,
      booking_status: "CONFIRMED",
      refund_amount: 0,
      refund_status: "NONE",
      cancellation_reason: null,
      created_at: ts,
      cancelled_at: null,
    };
    state.bookings.push(newBooking);
    const r = state.routes.find((x) => x.id === s.route_id);
    const msg = `Confirmed! PNR ${pnr} for ${r.source} -> ${r.destination} on ${s.travel_date} ${s.departure_time}. Seats: ${cleanSeats.join(", ")}. Fare: INR ${totalFare.toFixed(2)} (${payStatus}).`;
    state.notifications.push({ pnr, channel: "SMS", recipient: newBooking.passenger_phone, message: msg, sent_at: ts });
    state.notifications.push({ pnr, channel: "EMAIL", recipient: newBooking.passenger_email, message: msg, sent_at: ts });
    saveState(state);
    return enrichBooking(state, newBooking, true);
  }

  if (path === "/api/bookings" && method === "GET") {
    const pnr = (qs.get("pnr") || "").trim().toUpperCase();
    const phone = (qs.get("phone") || "").trim();
    const filtered = state.bookings
      .filter((b) => (!pnr || b.pnr.toUpperCase().includes(pnr)) && (!phone || b.passenger_phone.includes(phone)))
      .slice()
      .reverse()
      .slice(0, 50)
      .map((b) => enrichBooking(state, b, false));
    return { bookings: filtered };
  }

  m = path.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
  if (m && method === "POST") {
    const pnr = decodeURIComponent(m[1]).trim().toUpperCase();
    const bk = state.bookings.find((b) => b.pnr.toUpperCase() === pnr);
    if (!bk) throw new Error(`Invalid PNR '${pnr}'.`);
    const s = state.schedules.find((x) => x.id === bk.schedule_id);
    const policy = computeRefundPolicy(bk, s);
    if (!policy.cancellable) throw new Error(policy.reason);
    const ts = nowIso();
    bk.booking_status = "CANCELLED";
    if (bk.payment_status === "PAID") bk.payment_status = "REFUNDED";
    bk.refund_amount = policy.refund_amount;
    bk.refund_status = "PROCESSED";
    bk.cancellation_reason = (body.reason || "").trim() || "Passenger requested cancellation";
    bk.cancelled_at = ts;
    const msg = `Cancelled PNR ${pnr}. Refund INR ${bk.refund_amount.toFixed(2)} processed (${policy.policy_note}). Seats released.`;
    state.notifications.push({ pnr, channel: "SMS", recipient: bk.passenger_phone, message: msg, sent_at: ts });
    state.notifications.push({ pnr, channel: "EMAIL", recipient: bk.passenger_email, message: msg, sent_at: ts });
    saveState(state);
    return enrichBooking(state, bk, true);
  }

  m = path.match(/^\/api\/bookings\/([^/]+)$/);
  if (m && method === "GET") {
    const pnr = decodeURIComponent(m[1]).trim().toUpperCase();
    const bk = state.bookings.find((b) => b.pnr.toUpperCase() === pnr);
    if (!bk) throw new Error(`No booking found with PNR '${pnr}'.`);
    return enrichBooking(state, bk, true);
  }

  if (path === "/api/tracking/list" && method === "GET") {
    const today = dateOffsetIso(0);
    const rank = { IN_TRANSIT: 0, DELAYED: 1 };
    const buses = state.schedules
      .filter((s) => s.travel_date >= today && s.status !== "CANCELLED")
      .sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2) || a.travel_date.localeCompare(b.travel_date))
      .map((s) => buildTrackingPayload(state, s));
    return { buses };
  }

  if (path === "/api/tracking" && method === "GET") {
    const q = (qs.get("query") || "").trim();
    if (!q) throw new Error("Please enter a Bus Number, Route Code, Schedule ID, or PNR.");
    let sched = null;
    if (q.toUpperCase().startsWith("BSMS-")) {
      const bk = state.bookings.find((b) => b.pnr.toUpperCase() === q.toUpperCase());
      if (!bk) throw new Error(`No booking found for PNR '${q}'.`);
      sched = state.schedules.find((s) => s.id === bk.schedule_id);
    } else if (/^\d+$/.test(q)) {
      sched = state.schedules.find((s) => s.id === Number(q));
    } else {
      const qu = q.toUpperCase();
      sched = state.schedules.find((s) => {
        const b = state.buses.find((x) => x.id === s.bus_id);
        const r = state.routes.find((x) => x.id === s.route_id);
        return (b && b.bus_number.toUpperCase() === qu) || (r && r.route_code.toUpperCase() === qu);
      });
    }
    if (!sched) throw new Error(`No active bus found matching '${q}'.`);
    return buildTrackingPayload(state, sched);
  }

  if (path === "/api/tracking/simulate" && method === "POST") {
    const sid = Number(body.schedule_id);
    const sched = state.schedules.find((s) => s.id === sid);
    const t = state.telemetry[sid];
    if (!sched || !t) throw new Error("Schedule telemetry not found.");
    const route = state.routes.find((r) => r.id === sched.route_id);
    if (body.toggle_gps) {
      t.gps_status = t.gps_status === "ONLINE" ? "SIGNAL_LOST" : "ONLINE";
    }
    const addDelay = Number(body.add_delay_minutes || 0);
    sched.delay_minutes = Math.max(0, sched.delay_minutes + addDelay);
    if (addDelay > 0) sched.status = "DELAYED";

    if (!body.toggle_gps && t.gps_status === "ONLINE") {
      let nextProg = Number(t.progress_pct) + Number(body.advance_pct ?? 10);
      if (nextProg >= 100) {
        nextProg = Number(t.progress_pct) >= 100 ? 0 : 100;
      }
      t.progress_pct = Number(nextProg.toFixed(1));
      if (t.progress_pct > 0 && t.progress_pct < 100) {
        t.speed_kmph = sched.delay_minutes > 0 ? 28.0 : 42.5;
        sched.status = sched.delay_minutes > 0 ? "DELAYED" : "IN_TRANSIT";
      } else if (t.progress_pct >= 100) {
        t.speed_kmph = 0;
        sched.status = "COMPLETED";
      }
    }
    const pos = interpolatePosition(route.stops, t.progress_pct);
    t.current_lat = pos.lat;
    t.current_lng = pos.lng;
    t.current_stop_index = pos.idx;
    t.last_updated = nowIso();
    saveState(state);
    return buildTrackingPayload(state, sched);
  }

  if (path === "/api/admin/overview" && method === "GET") {
    const schedules = state.schedules
      .slice()
      .sort((a, b) => b.travel_date.localeCompare(a.travel_date) || a.departure_time.localeCompare(b.departure_time))
      .map((s) => {
        const b = state.buses.find((x) => x.id === s.bus_id);
        const r = state.routes.find((x) => x.id === s.route_id);
        const d = state.staff.find((x) => x.id === s.driver_id);
        const c = state.staff.find((x) => x.id === s.conductor_id);
        return {
          ...s,
          bus_number: b.bus_number,
          operator_name: b.operator_name,
          bus_type: b.bus_type,
          total_seats: b.total_seats,
          route_code: r.route_code,
          source: r.source,
          destination: r.destination,
          driver_name: d ? d.name : "Unassigned",
          conductor_name: c ? c.name : "Unassigned",
          booked_count: bookedSeatSetForSchedule(state, s.id).size,
        };
      });
    return { buses: state.buses.slice().reverse(), routes: state.routes.slice().reverse(), staff: state.staff, schedules };
  }

  if (path === "/api/admin/buses" && method === "POST") {
    const bus_number = String(body.bus_number || "").trim().toUpperCase();
    const operator_name = String(body.operator_name || "").trim();
    const bus_type = String(body.bus_type || "").trim();
    const total_seats = Number(body.total_seats || 32);
    if (!bus_number || !operator_name || !bus_type) throw new Error("bus_number, operator_name, and bus_type are required.");
    if (total_seats < 12 || total_seats > 60) throw new Error("total_seats must be between 12 and 60.");
    if (state.buses.some((b) => b.bus_number === bus_number)) throw new Error(`Bus '${bus_number}' already exists.`);
    const nb = { id: state.nextIds.bus++, bus_number, operator_name, bus_type, total_seats, amenities: ["AC", "GPS"], status: "ACTIVE" };
    state.buses.push(nb);
    saveState(state);
    return nb;
  }

  m = path.match(/^\/api\/admin\/buses\/(\d+)$/);
  if (m && method === "PUT") {
    const bid = Number(m[1]);
    const bus = state.buses.find((b) => b.id === bid);
    if (!bus) throw new Error("Bus not found.");
    if (body.status) bus.status = body.status;
    if (body.operator_name) bus.operator_name = body.operator_name;
    saveState(state);
    return bus;
  }
  if (m && method === "DELETE") {
    const bid = Number(m[1]);
    const hasBooked = state.bookings.some((bk) => {
      const s = state.schedules.find((x) => x.id === bk.schedule_id);
      return s && s.bus_id === bid && bk.booking_status === "CONFIRMED";
    });
    if (hasBooked) throw new Error("Cannot delete a bus that has confirmed passenger bookings.");
    state.buses = state.buses.filter((b) => b.id !== bid);
    saveState(state);
    return { deleted: "true" };
  }

  if (path === "/api/admin/routes" && method === "POST") {
    const route_code = String(body.route_code || "").trim().toUpperCase();
    const source = String(body.source || "").trim();
    const destination = String(body.destination || "").trim();
    const distance_km = Number(body.distance_km || 0);
    const base_fare = Number(body.base_fare || 0);
    if (!route_code || !source || !destination) throw new Error("route_code, source, and destination are required.");
    if (source.toLowerCase() === destination.toLowerCase()) throw new Error("Source and destination must be different.");
    if (distance_km <= 0 || base_fare <= 0) throw new Error("distance_km and base_fare must be greater than 0.");
    if (state.routes.some((r) => r.route_code === route_code)) throw new Error(`Route '${route_code}' already exists.`);

    const names = String(body.stops_text || "").split(",").map((x) => x.trim()).filter(Boolean);
    if (!names.length) names.push(source, destination);
    if (names[0].toLowerCase() !== source.toLowerCase()) names.unshift(source);
    if (names[names.length - 1].toLowerCase() !== destination.toLowerCase()) names.push(destination);
    const totalN = Math.max(1, names.length - 1);
    const stops = names.map((name, i) => {
      const frac = i / totalN;
      return {
        name,
        offset_min: Math.round(frac * Math.max(30, distance_km * 1.4)),
        lat: Number((22.57 + frac * 0.45).toFixed(4)),
        lng: Number((88.36 - frac * 0.35).toFixed(4)),
        km: Number((frac * distance_km).toFixed(1)),
      };
    });
    const nr = { id: state.nextIds.route++, route_code, source, destination, stops, distance_km, base_fare };
    state.routes.push(nr);
    saveState(state);
    return nr;
  }

  if (path === "/api/admin/schedules" && method === "POST") {
    const bus_id = Number(body.bus_id);
    const route_id = Number(body.route_id);
    const driver_id = body.driver_id ? Number(body.driver_id) : null;
    const conductor_id = body.conductor_id ? Number(body.conductor_id) : null;
    const travel_date = String(body.travel_date || "").trim();
    const dep = String(body.departure_time || "").trim();
    const arr = String(body.arrival_time || "").trim();
    const fare = Number(body.fare || 0);
    const bus = state.buses.find((b) => b.id === bus_id);
    const route = state.routes.find((r) => r.id === route_id);
    if (!bus || !route) throw new Error("Selected bus or route does not exist.");
    if (bus.status !== "ACTIVE") throw new Error("Cannot schedule a bus that is not ACTIVE.");
    if (fare <= 0) throw new Error("Fare must be positive.");

    const depMin = parseTimeMinutes(dep);
    const arrMin = parseTimeMinutes(arr);
    const endMin = arrMin > depMin ? arrMin : arrMin + 1440;

    for (const ex of state.schedules) {
      if (ex.travel_date !== travel_date || ex.status === "CANCELLED") continue;
      const exS = parseTimeMinutes(ex.departure_time);
      const exARaw = parseTimeMinutes(ex.arrival_time);
      const exE = exARaw > exS ? exARaw : exARaw + 1440;
      if (endMin <= exS || depMin >= exE) continue;
      if (ex.bus_id === bus_id) throw new Error("Schedule conflict: this bus already has an overlapping trip on that date.");
      if (driver_id && ex.driver_id === driver_id) throw new Error("Staff conflict: selected driver is already assigned to an overlapping schedule.");
      if (conductor_id && ex.conductor_id === conductor_id) throw new Error("Staff conflict: selected conductor is already assigned to an overlapping schedule.");
    }

    const ns = { id: state.nextIds.schedule++, bus_id, route_id, driver_id, conductor_id, travel_date, departure_time: dep, arrival_time: arr, fare, status: "ON_TIME", delay_minutes: 0 };
    state.schedules.push(ns);
    state.telemetry[ns.id] = {
      schedule_id: ns.id,
      current_lat: route.stops[0].lat,
      current_lng: route.stops[0].lng,
      progress_pct: 0,
      speed_kmph: 0,
      current_stop_index: 0,
      gps_status: "ONLINE",
      last_updated: nowIso(),
    };
    saveState(state);
    return ns;
  }

  m = path.match(/^\/api\/admin\/schedules\/(\d+)$/);
  if (m && method === "PUT") {
    const sid = Number(m[1]);
    const s = state.schedules.find((x) => x.id === sid);
    if (!s) throw new Error("Schedule not found.");
    if (body.status) s.status = body.status;
    if (body.delay_minutes !== undefined) s.delay_minutes = Math.max(0, Number(body.delay_minutes));
    saveState(state);
    return s;
  }
  if (m && method === "DELETE") {
    const sid = Number(m[1]);
    if (state.bookings.some((bk) => bk.schedule_id === sid && bk.booking_status === "CONFIRMED")) {
      throw new Error("Cannot delete schedule with active confirmed bookings.");
    }
    state.schedules = state.schedules.filter((s) => s.id !== sid);
    delete state.telemetry[sid];
    saveState(state);
    return { deleted: "true" };
  }

  if (path === "/api/feedback" && method === "GET") {
    const items = (state.feedbacks || []).slice().reverse();
    return { feedbacks: items };
  }

  if (path === "/api/feedback" && method === "POST") {
    const pnr = String(body.pnr || "").trim().toUpperCase();
    const category = String(body.category || "FEEDBACK").trim().toUpperCase();
    const rating = Number(body.rating || 0);
    const comments = String(body.comments || "").trim();
    if (!pnr) throw new Error("Booking ID / PNR is required.");
    const bk = state.bookings.find((b) => b.pnr.toUpperCase() === pnr);
    if (!bk) throw new Error(`Invalid Booking ID / PNR '${pnr}'.`);
    if (!["FEEDBACK", "COMPLAINT"].includes(category)) throw new Error("Category must be FEEDBACK or COMPLAINT.");
    if (rating < 1 || rating > 5) throw new Error("Rating must be between 1 and 5.");
    if (comments.length < 4) throw new Error("Please enter detailed feedback or complaint comments.");
    if (!state.feedbacks) state.feedbacks = [];
    if (!state.nextIds.feedback) state.nextIds.feedback = state.feedbacks.length + 1;
    const item = {
      id: state.nextIds.feedback++,
      pnr: bk.pnr,
      passenger_name: bk.passenger_name,
      category,
      rating,
      comments,
      status: category === "COMPLAINT" ? "OPEN" : "REVIEWED",
      created_at: nowIso(),
    };
    state.feedbacks.push(item);
    saveState(state);
    return item;
  }

  m = path.match(/^\/api\/feedback\/(\d+)$/);
  if (m && method === "PUT") {
    const fid = Number(m[1]);
    const item = (state.feedbacks || []).find((f) => f.id === fid);
    if (!item) throw new Error("Feedback / complaint record not found.");
    const st = String(body.status || "").trim().toUpperCase();
    if (!["OPEN", "IN_REVIEW", "RESOLVED", "REVIEWED"].includes(st)) throw new Error("Invalid feedback status.");
    item.status = st;
    saveState(state);
    return item;
  }

  if (path === "/api/reports" && method === "GET") {
    return buildReportData(
      state,
      (qs.get("type") || "bookings").toLowerCase(),
      qs.get("start_date") || "",
      qs.get("end_date") || ""
    );
  }

  if (path === "/api/admin/reset-demo" && method === "POST") {
    const fresh = buildSeedState();
    saveState(fresh);
    return { status: "reset", message: "Demo data restored to initial seed state." };
  }

  throw new Error(`Unsupported endpoint: ${method} ${path}`);
}
