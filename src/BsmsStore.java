
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Thread-safe, database-free in-memory BSMS store implementing all 6 SRS modules. */
public class BsmsStore {
    private static final double CANCELLATION_CUTOFF_HOURS = 1.0;

    private final List<Models.Bus> buses = new ArrayList<>();
    private final List<Models.Route> routes = new ArrayList<>();
    private final List<Models.Staff> staff = new ArrayList<>();
    private final List<Models.Schedule> schedules = new ArrayList<>();
    private final Map<Integer, Models.Telemetry> telemetry = new LinkedHashMap<>();
    private final List<Models.Booking> bookings = new ArrayList<>();
    private final List<Models.Notification> notifications = new ArrayList<>();
    private final List<Models.Feedback> feedbacks = new ArrayList<>();

    private int nextBusId = 1;
    private int nextRouteId = 1;
    private int nextStaffId = 1;
    private int nextScheduleId = 1;
    private int nextBookingId = 1;
    private int nextFeedbackId = 1;

    public BsmsStore() {
        resetDemo();
    }

    public synchronized void resetDemo() {
        buses.clear();
        routes.clear();
        staff.clear();
        schedules.clear();
        telemetry.clear();
        bookings.clear();
        notifications.clear();
        feedbacks.clear();
        nextBusId = 1;
        nextRouteId = 1;
        nextStaffId = 1;
        nextScheduleId = 1;
        nextBookingId = 1;
        nextFeedbackId = 1;

        buses.add(new Models.Bus(nextBusId++, "WB-02-AC-4102", "WBTC Electric Express", "Electric AC Shuttle", 28, List.of("AC", "GPS", "USB Charging", "CCTV"), "ACTIVE"));
        buses.add(new Models.Bus(nextBusId++, "WB-04-VL-9018", "WBTC Volvo Multi-Axle", "Volvo Multi-Axle", 40, List.of("AC", "WiFi", "GPS", "Recliner", "CCTV"), "ACTIVE"));
        buses.add(new Models.Bus(nextBusId++, "WB-01-CT-2215", "CSTC Metro Link", "AC Seater", 32, List.of("AC", "GPS", "CCTV"), "ACTIVE"));
        buses.add(new Models.Bus(nextBusId++, "WB-11-NS-5530", "Bengal Highway Cruiser", "Non-AC Seater", 36, List.of("GPS", "Luggage Rack"), "ACTIVE"));
        buses.add(new Models.Bus(nextBusId++, "WB-06-SL-7741", "Royal Bengal Sleeper", "AC Sleeper", 24, List.of("AC", "WiFi", "GPS", "Blanket", "USB Charging"), "ACTIVE"));
        buses.add(new Models.Bus(nextBusId++, "WB-02-EV-3089", "Salt Lake Tech Shuttle", "Electric AC Shuttle", 24, List.of("AC", "WiFi", "GPS", "Student Pass"), "ACTIVE"));

        routes.add(new Models.Route(nextRouteId++, "RT-SL-ESP", "Salt Lake Sector V", "Esplanade", List.of(
                new Models.Stop("Salt Lake Sector V (Techno Main)", 0, 22.5758, 88.4274, 0.0),
                new Models.Stop("Karunamoyee Bus Stand", 12, 22.5835, 88.4192, 3.2),
                new Models.Stop("Ultadanga Hudco More", 25, 22.5920, 88.3932, 7.4),
                new Models.Stop("Sealdah Station", 42, 22.5653, 88.3708, 11.8),
                new Models.Stop("Esplanade Bus Terminus", 55, 22.5646, 88.3526, 14.5)
        ), 14.5, 45.0));

        routes.add(new Models.Route(nextRouteId++, "RT-SL-HWH", "Salt Lake Sector V", "Howrah Station", List.of(
                new Models.Stop("Salt Lake Sector V (Techno Main)", 0, 22.5758, 88.4274, 0.0),
                new Models.Stop("Chingrighata Crossing", 10, 22.5610, 88.4090, 3.5),
                new Models.Stop("Science City", 20, 22.5393, 88.3958, 6.8),
                new Models.Stop("Park Circus", 32, 22.5432, 88.3670, 10.6),
                new Models.Stop("Esplanade", 45, 22.5646, 88.3526, 13.9),
                new Models.Stop("Howrah Station", 60, 22.5839, 88.3426, 17.2)
        ), 17.2, 55.0));

        routes.add(new Models.Route(nextRouteId++, "RT-KOL-DGH", "Kolkata (Esplanade)", "Digha", List.of(
                new Models.Stop("Esplanade Bus Terminus", 0, 22.5646, 88.3526, 0.0),
                new Models.Stop("Santragachi", 35, 22.5836, 88.2852, 14.0),
                new Models.Stop("Kolaghat", 95, 22.4357, 87.8712, 68.0),
                new Models.Stop("Nandakumar", 135, 22.1920, 87.8935, 102.0),
                new Models.Stop("Contai", 195, 21.7781, 87.7519, 148.0),
                new Models.Stop("Digha New Bus Stand", 255, 21.6266, 87.5074, 185.0)
        ), 185.0, 380.0));

        routes.add(new Models.Route(nextRouteId++, "RT-KOL-SLG", "Kolkata (Esplanade)", "Siliguri", List.of(
                new Models.Stop("Esplanade Bus Terminus", 0, 22.5646, 88.3526, 0.0),
                new Models.Stop("Dankuni", 45, 22.6716, 88.2943, 22.0),
                new Models.Stop("Bardhaman Bypass", 135, 23.2324, 87.8615, 105.0),
                new Models.Stop("Baharampur", 270, 24.0988, 88.2679, 210.0),
                new Models.Stop("Malda", 420, 25.0108, 88.1411, 335.0),
                new Models.Stop("Siliguri Tenzing Norgay Terminus", 660, 26.7271, 88.4263, 565.0)
        ), 565.0, 950.0));

        routes.add(new Models.Route(nextRouteId++, "RT-HWH-BDN", "Howrah Station", "Bardhaman", List.of(
                new Models.Stop("Howrah Station", 0, 22.5839, 88.3426, 0.0),
                new Models.Stop("Bally Halt", 25, 22.6512, 88.3401, 11.0),
                new Models.Stop("Singur", 60, 22.8117, 88.2325, 38.0),
                new Models.Stop("Gurap", 95, 23.0298, 88.0956, 70.0),
                new Models.Stop("Bardhaman Bus Stand", 140, 23.2324, 87.8615, 102.0)
        ), 102.0, 180.0));

        staff.add(new Models.Staff(nextStaffId++, "DRV-101", "Subhajit Chatterjee", "DRIVER", "9830011201", "WB-DL-2018-4410", "ON_DUTY"));
        staff.add(new Models.Staff(nextStaffId++, "DRV-102", "Ramesh Mondal", "DRIVER", "9830011202", "WB-DL-2016-8821", "ON_DUTY"));
        staff.add(new Models.Staff(nextStaffId++, "DRV-103", "Arjun Das", "DRIVER", "9830011203", "WB-DL-2020-1190", "AVAILABLE"));
        staff.add(new Models.Staff(nextStaffId++, "DRV-104", "Pradip Roy", "DRIVER", "9830011204", "WB-DL-2019-5504", "AVAILABLE"));
        staff.add(new Models.Staff(nextStaffId++, "CND-201", "Bikash Ghosh", "CONDUCTOR", "9830022101", "WB-CND-901", "ON_DUTY"));
        staff.add(new Models.Staff(nextStaffId++, "CND-202", "Sanjay Sarkar", "CONDUCTOR", "9830022102", "WB-CND-902", "ON_DUTY"));
        staff.add(new Models.Staff(nextStaffId++, "CND-203", "Tapas Pal", "CONDUCTOR", "9830022103", "WB-CND-903", "AVAILABLE"));
        staff.add(new Models.Staff(nextStaffId++, "CND-204", "Manoj Sen", "CONDUCTOR", "9830022104", "WB-CND-904", "AVAILABLE"));

        LocalDate today = LocalDate.now();
        String dPrev = today.minusDays(1).toString();
        String d0 = today.toString();
        String d1 = today.plusDays(1).toString();
        String d2 = today.plusDays(2).toString();
        String ts = nowIso();

        addSeedSchedule(1, 1, 1, 5, dPrev, "08:30", "09:25", 45, "COMPLETED", 0, 100.0, 0.0, "ONLINE", ts);
        addSeedSchedule(2, 3, 2, 6, dPrev, "07:00", "11:15", 420, "COMPLETED", 12, 100.0, 0.0, "ONLINE", ts);
        addSeedSchedule(6, 1, 1, 5, d0, "08:45", "09:40", 45, "IN_TRANSIT", 4, 48.0, 38.5, "ONLINE", ts);
        addSeedSchedule(3, 2, 3, 7, d0, "10:15", "11:15", 55, "IN_TRANSIT", 0, 32.0, 42.0, "ONLINE", ts);
        addSeedSchedule(2, 3, 2, 6, d0, "14:00", "18:15", 440, "ON_TIME", 0, 0.0, 0.0, "ONLINE", ts);
        addSeedSchedule(5, 4, 4, 8, d0, "20:30", "07:30", 1150, "DELAYED", 18, 15.0, 54.0, "ONLINE", ts);
        addSeedSchedule(4, 5, 3, 7, d0, "16:30", "18:50", 180, "ON_TIME", 0, 0.0, 0.0, "SIGNAL_LOST", ts);
        addSeedSchedule(6, 1, 1, 5, d1, "08:30", "09:25", 45, "ON_TIME", 0, 0.0, 0.0, "ONLINE", ts);
        addSeedSchedule(1, 2, 3, 7, d1, "09:30", "10:30", 60, "ON_TIME", 0, 0.0, 0.0, "ONLINE", ts);
        addSeedSchedule(2, 3, 2, 6, d1, "07:00", "11:15", 440, "ON_TIME", 0, 0.0, 0.0, "ONLINE", ts);
        addSeedSchedule(5, 4, 4, 8, d1, "20:30", "07:30", 1150, "ON_TIME", 0, 0.0, 0.0, "ONLINE", ts);
        addSeedSchedule(4, 5, 3, 7, d1, "11:00", "13:20", 180, "ON_TIME", 0, 0.0, 0.0, "ONLINE", ts);
        addSeedSchedule(2, 3, 2, 6, d2, "07:00", "11:15", 440, "ON_TIME", 0, 0.0, 0.0, "ONLINE", ts);
        addSeedSchedule(6, 1, 1, 5, d2, "08:30", "09:25", 45, "ON_TIME", 0, 0.0, 0.0, "ONLINE", ts);

        addSeedBooking("BSMS-2026-1001", 1, "Ananya Mukherjee", 21, "Female", "9831044501", "ananya@tmsl.edu.in", List.of("1A", "1B"), 90, "UPI", "PAID", "UPI-TXN-884101", "CONFIRMED", 0, "NONE", null, ts);
        addSeedBooking("BSMS-2026-1002", 2, "Ritwik Sen", 24, "Male", "9831044502", "ritwik@example.com", List.of("2A", "2B", "2C"), 1260, "CARD", "PAID", "CRD-TXN-884102", "CONFIRMED", 0, "NONE", null, ts);
        addSeedBooking("BSMS-2026-1003", 3, "Soham Banerjee", 20, "Male", "9831044503", "soham@tmsl.edu.in", List.of("1C", "1D", "2A"), 135, "UPI", "PAID", "UPI-TXN-884103", "CONFIRMED", 0, "NONE", null, ts);
        addSeedBooking("BSMS-2026-1004", 5, "Priya Roy", 29, "Female", "9831044504", "priya.roy@example.com", List.of("3A", "3B"), 880, "NET_BANKING", "PAID", "NB-TXN-884104", "CONFIRMED", 0, "NONE", null, ts);
        addSeedBooking("BSMS-2026-1005", 10, "Anand Kishor", 22, "Male", "9831044505", "anand68857@gmail.com", List.of("1A", "1B"), 880, "UPI", "PAID", "UPI-TXN-884105", "CONFIRMED", 0, "NONE", null, ts);
        addSeedBooking("BSMS-2026-1006", 10, "Debolina Paul", 23, "Female", "9831044506", "debolina@example.com", List.of("4C"), 440, "UPI", "REFUNDED", "UPI-TXN-884106", "CANCELLED", 396, "PROCESSED", "Change of travel plans", ts);

        feedbacks.add(new Models.Feedback(nextFeedbackId++, "BSMS-2026-1001", "Ananya Mukherjee", "FEEDBACK", 5, "Clean electric shuttle and punctual arrival at Esplanade.", "REVIEWED", ts));
        feedbacks.add(new Models.Feedback(nextFeedbackId++, "BSMS-2026-1003", "Soham Banerjee", "COMPLAINT", 3, "Bus departed 4 minutes late from Sector V due to traffic.", "OPEN", ts));
    }

    private void addSeedSchedule(int busId, int routeId, int drvId, int cndId, String date, String dep, String arr,
                                 double fare, String status, int delay, double prog, double speed, String gpsStatus, String ts) {
        int sid = nextScheduleId++;
        schedules.add(new Models.Schedule(sid, busId, routeId, drvId, cndId, date, dep, arr, fare, status, delay));
        Models.Route r = findRoute(routeId);
        double[] pos = interpolate(r.stops, prog);
        telemetry.put(sid, new Models.Telemetry(sid, pos[0], pos[1], prog, speed, (int) pos[2], gpsStatus, ts));
    }

    private void addSeedBooking(String pnr, int schedId, String name, int age, String gender, String phone, String email,
                                List<String> seats, double fare, String method, String payStatus, String txnId,
                                String bkStatus, double refundAmt, String refundStatus, String reason, String ts) {
        Models.Booking b = new Models.Booking();
        b.id = nextBookingId++;
        b.pnr = pnr;
        b.scheduleId = schedId;
        b.passengerName = name;
        b.passengerAge = age;
        b.passengerGender = gender;
        b.passengerPhone = phone;
        b.passengerEmail = email;
        b.seats = new ArrayList<>(seats);
        b.totalFare = fare;
        b.paymentMethod = method;
        b.paymentStatus = payStatus;
        b.transactionId = txnId;
        b.bookingStatus = bkStatus;
        b.refundAmount = refundAmt;
        b.refundStatus = refundStatus;
        b.cancellationReason = reason;
        b.createdAt = ts;
        b.cancelledAt = "CANCELLED".equals(bkStatus) ? ts : null;
        bookings.add(b);
        notifications.add(new Models.Notification(pnr, "SMS", phone,
                "BSMS Ticket " + pnr + " " + bkStatus + ". Seats: " + String.join(", ", seats) + ". Fare: INR " + String.format("%.2f", fare) + ".", ts));
    }

    private static String nowIso() {
        return LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss"));
    }

    private static List<String> seatLabels(int totalSeats) {
        String[] cols = {"A", "B", "C", "D"};
        List<String> out = new ArrayList<>();
        int row = 1;
        while (out.size() < totalSeats) {
            for (String c : cols) {
                if (out.size() < totalSeats) out.add(row + c);
            }
            row++;
        }
        return out;
    }

    private static double[] interpolate(List<Models.Stop> stops, double prog) {
        if (stops.isEmpty()) return new double[]{22.5726, 88.3639, 0};
        if (stops.size() == 1 || prog <= 0) return new double[]{stops.get(0).lat, stops.get(0).lng, 0};
        if (prog >= 100) {
            Models.Stop last = stops.get(stops.size() - 1);
            return new double[]{last.lat, last.lng, stops.size() - 1};
        }
        int segs = stops.size() - 1;
        double scaled = (prog / 100.0) * segs;
        int idx = Math.min(segs - 1, (int) scaled);
        double frac = scaled - idx;
        Models.Stop s0 = stops.get(idx);
        Models.Stop s1 = stops.get(idx + 1);
        return new double[]{
                Math.round((s0.lat + (s1.lat - s0.lat) * frac) * 100000.0) / 100000.0,
                Math.round((s0.lng + (s1.lng - s0.lng) * frac) * 100000.0) / 100000.0,
                idx
        };
    }

    private Models.Bus findBus(int id) {
        return buses.stream().filter(b -> b.id == id).findFirst().orElse(null);
    }

    private Models.Route findRoute(int id) {
        return routes.stream().filter(r -> r.id == id).findFirst().orElse(null);
    }

    private Models.Staff findStaff(Integer id) {
        if (id == null) return null;
        return staff.stream().filter(s -> s.id == id).findFirst().orElse(null);
    }

    private Models.Schedule findSchedule(int id) {
        return schedules.stream().filter(s -> s.id == id).findFirst().orElse(null);
    }

    private Set<String> bookedSeatsForSchedule(int scheduleId) {
        Set<String> set = new HashSet<>();
        for (Models.Booking b : bookings) {
            if (b.scheduleId == scheduleId && "CONFIRMED".equals(b.bookingStatus)) {
                set.addAll(b.seats);
            }
        }
        return set;
    }

    // -----------------------------------------------------------------------
    // 3.2.1 Search Models.Bus & View Models.Schedule
    // -----------------------------------------------------------------------

    public synchronized Map<String, Object> getMeta() {
        TreeSet<String> locs = new TreeSet<>();
        for (Models.Route r : routes) {
            locs.add(r.source);
            locs.add(r.destination);
            for (Models.Stop st : r.stops) locs.add(st.name);
        }
        TreeSet<String> types = new TreeSet<>();
        for (Models.Bus b : buses) if ("ACTIVE".equals(b.status)) types.add(b.busType);
        String today = LocalDate.now().toString();
        TreeSet<String> dates = new TreeSet<>();
        for (Models.Schedule s : schedules) if (s.travelDate.compareTo(today) >= 0) dates.add(s.travelDate);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("locations", new ArrayList<>(locs));
        out.put("bus_types", new ArrayList<>(types));
        out.put("dates", new ArrayList<>(dates));
        out.put("today", today);
        return out;
    }

    public synchronized Map<String, Object> searchSchedules(String source, String destination, String dateStr, String busType) {
        String src = source == null ? "" : source.trim();
        String dst = destination == null ? "" : destination.trim();
        if (src.isEmpty() || dst.isEmpty()) throw new Models.ServiceException("Both source and destination are required.", 400);
        if (src.equalsIgnoreCase(dst)) throw new Models.ServiceException("Source and destination cannot be the same.", 400);

        LocalDate travelDate;
        try {
            travelDate = LocalDate.parse(dateStr == null ? "" : dateStr.trim());
        } catch (Exception e) {
            throw new Models.ServiceException("Invalid date format. Expected YYYY-MM-DD.", 400);
        }
        if (travelDate.isBefore(LocalDate.now())) {
            throw new Models.ServiceException("Travel date cannot be in the past.", 400);
        }

        String srcLow = src.toLowerCase();
        String dstLow = dst.toLowerCase();
        List<Map<String, Object>> results = new ArrayList<>();

        schedules.stream()
                .filter(s -> s.travelDate.equals(travelDate.toString()) && !"CANCELLED".equals(s.status))
                .sorted(Comparator.comparing(s -> s.departureTime))
                .forEach(s -> {
                    Models.Bus bus = findBus(s.busId);
                    Models.Route route = findRoute(s.routeId);
                    if (bus == null || !"ACTIVE".equals(bus.status) || route == null) return;
                    if (busType != null && !busType.isBlank() && !"all".equalsIgnoreCase(busType.trim())
                            && !bus.busType.equalsIgnoreCase(busType.trim())) return;

                    boolean direct = route.source.toLowerCase().contains(srcLow) && route.destination.toLowerCase().contains(dstLow);
                    int si = -1, di = -1;
                    for (int i = 0; i < route.stops.size(); i++) {
                        String n = route.stops.get(i).name.toLowerCase();
                        if (si == -1 && n.contains(srcLow)) si = i;
                        if (n.contains(dstLow)) di = i;
                    }
                    if (!direct && !(si != -1 && di != -1 && si < di)) return;

                    int booked = bookedSeatsForSchedule(s.id).size();
                    Models.Staff drv = findStaff(s.driverId);
                    Models.Staff cnd = findStaff(s.conductorId);
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("schedule_id", s.id);
                    item.put("bus_id", bus.id);
                    item.put("bus_number", bus.busNumber);
                    item.put("operator_name", bus.operatorName);
                    item.put("bus_type", bus.busType);
                    item.put("amenities", bus.amenities);
                    item.put("route_id", route.id);
                    item.put("route_code", route.routeCode);
                    item.put("source", route.source);
                    item.put("destination", route.destination);
                    item.put("stops", stopsToMaps(route.stops));
                    item.put("distance_km", route.distanceKm);
                    item.put("travel_date", s.travelDate);
                    item.put("departure_time", s.departureTime);
                    item.put("arrival_time", s.arrivalTime);
                    item.put("fare", s.fare);
                    item.put("status", s.status);
                    item.put("delay_minutes", s.delayMinutes);
                    item.put("total_seats", bus.totalSeats);
                    item.put("booked_count", booked);
                    item.put("available_seats", Math.max(0, bus.totalSeats - booked));
                    item.put("driver_name", drv != null ? drv.name : "Unassigned");
                    item.put("conductor_name", cnd != null ? cnd.name : "Unassigned");
                    results.add(item);
                });

        return Map.of("schedules", results);
    }

    public synchronized Map<String, Object> getScheduleDetails(int scheduleId) {
        Models.Schedule s = findSchedule(scheduleId);
        if (s == null) throw new Models.ServiceException("Schedule not found.", 404);
        Models.Bus bus = findBus(s.busId);
        Models.Route route = findRoute(s.routeId);
        Models.Staff drv = findStaff(s.driverId);
        Models.Staff cnd = findStaff(s.conductorId);
        Set<String> booked = bookedSeatsForSchedule(scheduleId);

        List<Map<String, Object>> seatMaps = new ArrayList<>();
        for (String lbl : seatLabels(bus.totalSeats)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("label", lbl);
            m.put("booked", booked.contains(lbl));
            seatMaps.add(m);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("schedule_id", s.id);
        out.put("bus_number", bus.busNumber);
        out.put("operator_name", bus.operatorName);
        out.put("bus_type", bus.busType);
        out.put("amenities", bus.amenities);
        out.put("route_code", route.routeCode);
        out.put("source", route.source);
        out.put("destination", route.destination);
        out.put("stops", stopsToMaps(route.stops));
        out.put("distance_km", route.distanceKm);
        out.put("travel_date", s.travelDate);
        out.put("departure_time", s.departureTime);
        out.put("arrival_time", s.arrivalTime);
        out.put("fare", s.fare);
        out.put("status", s.status);
        out.put("delay_minutes", s.delayMinutes);
        out.put("total_seats", bus.totalSeats);
        out.put("available_seats", bus.totalSeats - booked.size());
        out.put("driver_name", drv != null ? drv.name : "Unassigned");
        out.put("conductor_name", cnd != null ? cnd.name : "Unassigned");
        out.put("seats", seatMaps);
        return out;
    }

    // -----------------------------------------------------------------------
    // 3.2.2 Book Ticket
    // -----------------------------------------------------------------------

    public synchronized Map<String, Object> createBooking(Map<String, Object> payload) {
        int scheduleId = asInt(payload.get("schedule_id"), 0);
        Models.Schedule s = findSchedule(scheduleId);
        if (s == null) throw new Models.ServiceException("Selected bus schedule does not exist.", 404);
        if ("CANCELLED".equals(s.status) || "COMPLETED".equals(s.status)) {
            throw new Models.ServiceException("Cannot book tickets for a " + s.status + " schedule.", 400);
        }

        List<String> cleanSeats = new ArrayList<>();
        Object rawSeats = payload.get("seats");
        if (rawSeats instanceof List<?> list) {
            for (Object item : list) {
                String lbl = String.valueOf(item).trim().toUpperCase();
                if (!lbl.isEmpty()) cleanSeats.add(lbl);
            }
        }
        if (cleanSeats.isEmpty()) throw new Models.ServiceException("Please select at least one seat.", 400);
        if (new HashSet<>(cleanSeats).size() != cleanSeats.size()) {
            throw new Models.ServiceException("Duplicate seat selections are not allowed.", 400);
        }

        String pName = asStr(payload.get("passenger_name")).trim();
        String pPhone = asStr(payload.get("passenger_phone")).trim();
        String pEmail = asStr(payload.get("passenger_email")).trim();
        String pGender = asStr(payload.get("passenger_gender")).trim();
        if (pGender.isEmpty()) pGender = "Other";
        int pAge = asInt(payload.get("passenger_age"), 0);

        if (pName.length() < 2) throw new Models.ServiceException("Passenger full name is required.", 400);
        if (pAge < 1 || pAge > 120) throw new Models.ServiceException("Passenger age must be between 1 and 120.", 400);
        if (pPhone.length() < 10) throw new Models.ServiceException("Valid 10-digit mobile number is required.", 400);
        if (!pEmail.contains("@") || !pEmail.contains(".")) throw new Models.ServiceException("Valid email address is required.", 400);

        String payMethod = asStr(payload.getOrDefault("payment_method", "UPI")).trim().toUpperCase();
        if (!List.of("UPI", "CARD", "NET_BANKING", "CASH").contains(payMethod)) {
            throw new Models.ServiceException("Unsupported payment method.", 400);
        }

        String payRef = asStr(payload.get("payment_ref")).trim();
        boolean failSim = Boolean.TRUE.equals(payload.get("simulate_payment_failure"));
        if (failSim || "fail@upi".equalsIgnoreCase(payRef)) {
            throw new Models.ServiceException("Payment authorization failed at gateway. No seats were charged or locked.", 402);
        }

        Models.Bus bus = findBus(s.busId);
        Set<String> validSeats = new HashSet<>(seatLabels(bus.totalSeats));
        for (String seat : cleanSeats) {
            if (!validSeats.contains(seat)) throw new Models.ServiceException("Invalid seat label: " + seat, 400);
        }

        Set<String> booked = bookedSeatsForSchedule(scheduleId);
        List<String> clashes = cleanSeats.stream().filter(booked::contains).toList();
        if (!clashes.isEmpty()) {
            throw new Models.ServiceException("Seat(s) already booked: " + String.join(", ", clashes) + ".", 409);
        }

        double totalFare = Math.round(s.fare * cleanSeats.size() * 100.0) / 100.0;
        String pnr = "BSMS-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        String txnId = payMethod.substring(0, Math.min(3, payMethod.length())) + "-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        String payStatus = "CASH".equals(payMethod) ? "PENDING_COUNTER" : "PAID";
        String ts = nowIso();

        Models.Booking bk = new Models.Booking();
        bk.id = nextBookingId++;
        bk.pnr = pnr;
        bk.scheduleId = scheduleId;
        bk.passengerName = pName;
        bk.passengerAge = pAge;
        bk.passengerGender = pGender;
        bk.passengerPhone = pPhone;
        bk.passengerEmail = pEmail;
        bk.seats = cleanSeats;
        bk.totalFare = totalFare;
        bk.paymentMethod = payMethod;
        bk.paymentStatus = payStatus;
        bk.transactionId = txnId;
        bk.bookingStatus = "CONFIRMED";
        bk.refundAmount = 0.0;
        bk.refundStatus = "NONE";
        bk.createdAt = ts;
        bookings.add(bk);

        Models.Route r = findRoute(s.routeId);
        String msg = "Confirmed! PNR " + pnr + " for " + r.source + " -> " + r.destination + " on " + s.travelDate
                + " " + s.departureTime + ". Seats: " + String.join(", ", cleanSeats) + ". Fare: INR " + String.format("%.2f", totalFare) + ".";
        notifications.add(new Models.Notification(pnr, "SMS", pPhone, msg, ts));
        notifications.add(new Models.Notification(pnr, "EMAIL", pEmail, msg, ts));

        return formatBooking(bk, true);
    }

    // -----------------------------------------------------------------------
    // 3.2.3 Cancel Ticket & Refund
    // -----------------------------------------------------------------------

    public synchronized Map<String, Object> listBookings(String pnr, String phone) {
        String pnrQ = pnr == null ? "" : pnr.trim().toUpperCase();
        String phoneQ = phone == null ? "" : phone.trim();
        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = bookings.size() - 1; i >= 0 && out.size() < 50; i--) {
            Models.Booking b = bookings.get(i);
            if (!pnrQ.isEmpty() && !b.pnr.toUpperCase().contains(pnrQ)) continue;
            if (!phoneQ.isEmpty() && !b.passengerPhone.contains(phoneQ)) continue;
            out.add(formatBooking(b, false));
        }
        return Map.of("bookings", out);
    }

    public synchronized Map<String, Object> getBookingByPnr(String pnr) {
        String clean = pnr == null ? "" : pnr.trim().toUpperCase();
        Models.Booking b = bookings.stream().filter(x -> x.pnr.equalsIgnoreCase(clean)).findFirst().orElse(null);
        if (b == null) throw new Models.ServiceException("No booking found with PNR '" + clean + "'.", 404);
        return formatBooking(b, true);
    }

    public synchronized Map<String, Object> cancelBooking(String pnr, String reason) {
        String clean = pnr == null ? "" : pnr.trim().toUpperCase();
        Models.Booking b = bookings.stream().filter(x -> x.pnr.equalsIgnoreCase(clean)).findFirst().orElse(null);
        if (b == null) throw new Models.ServiceException("Invalid PNR '" + clean + "'.", 404);
        Models.Schedule s = findSchedule(b.scheduleId);
        Map<String, Object> policy = computeRefundPolicy(b, s);
        if (!Boolean.TRUE.equals(policy.get("cancellable"))) {
            throw new Models.ServiceException(String.valueOf(policy.get("reason")), 400);
        }

        String ts = nowIso();
        b.bookingStatus = "CANCELLED";
        if ("PAID".equals(b.paymentStatus)) b.paymentStatus = "REFUNDED";
        b.refundAmount = ((Number) policy.get("refund_amount")).doubleValue();
        b.refundStatus = "PROCESSED";
        b.cancellationReason = (reason == null || reason.isBlank()) ? "Passenger requested cancellation" : reason.trim();
        b.cancelledAt = ts;

        String msg = "Cancelled PNR " + clean + ". Refund INR " + String.format("%.2f", b.refundAmount)
                + " processed (" + policy.get("policy_note") + "). Seats released.";
        notifications.add(new Models.Notification(clean, "SMS", b.passengerPhone, msg, ts));
        notifications.add(new Models.Notification(clean, "EMAIL", b.passengerEmail, msg, ts));

        return formatBooking(b, true);
    }

    private Map<String, Object> computeRefundPolicy(Models.Booking b, Models.Schedule s) {
        Map<String, Object> res = new LinkedHashMap<>();
        if ("CANCELLED".equals(b.bookingStatus)) {
            res.put("cancellable", false);
            res.put("reason", "Ticket is already cancelled.");
            res.put("refund_pct", 0.0);
            res.put("refund_amount", b.refundAmount);
            res.put("policy_note", "Already cancelled");
            return res;
        }
        LocalDateTime depDt = LocalDateTime.parse(s.travelDate + "T" + s.departureTime + ":00");
        double hoursLeft = Duration.between(LocalDateTime.now(), depDt).toMinutes() / 60.0;
        if (hoursLeft < CANCELLATION_CUTOFF_HOURS) {
            res.put("cancellable", false);
            res.put("reason", "Cancellation is not allowed within 1 hour of departure or after departure.");
            res.put("refund_pct", 0.0);
            res.put("refund_amount", 0.0);
            res.put("policy_note", "Past cancellation cut-off");
            return res;
        }
        if (!"PAID".equals(b.paymentStatus)) {
            res.put("cancellable", true);
            res.put("reason", "");
            res.put("refund_pct", 0.0);
            res.put("refund_amount", 0.0);
            res.put("policy_note", "Pay-at-counter booking cancelled (no online charge to refund)");
            return res;
        }
        double pct = hoursLeft >= 24.0 ? 0.90 : hoursLeft >= 4.0 ? 0.75 : 0.50;
        String note = hoursLeft >= 24.0 ? "Cancelled > 24 hours before departure (90% refund)"
                : hoursLeft >= 4.0 ? "Cancelled 4-24 hours before departure (75% refund)"
                : "Cancelled 1-4 hours before departure (50% refund)";
        res.put("cancellable", true);
        res.put("reason", "");
        res.put("refund_pct", Math.round(pct * 1000.0) / 10.0);
        res.put("refund_amount", Math.round(b.totalFare * pct * 100.0) / 100.0);
        res.put("policy_note", note);
        return res;
    }

    private Map<String, Object> formatBooking(Models.Booking b, boolean includeNotes) {
        Models.Schedule s = findSchedule(b.scheduleId);
        Models.Bus bus = findBus(s.busId);
        Models.Route r = findRoute(s.routeId);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", b.id);
        m.put("pnr", b.pnr);
        m.put("schedule_id", b.scheduleId);
        m.put("passenger_name", b.passengerName);
        m.put("passenger_age", b.passengerAge);
        m.put("passenger_gender", b.passengerGender);
        m.put("passenger_phone", b.passengerPhone);
        m.put("passenger_email", b.passengerEmail);
        m.put("seats", b.seats);
        m.put("total_fare", b.totalFare);
        m.put("payment_method", b.paymentMethod);
        m.put("payment_status", b.paymentStatus);
        m.put("transaction_id", b.transactionId);
        m.put("booking_status", b.bookingStatus);
        m.put("refund_amount", b.refundAmount);
        m.put("refund_status", b.refundStatus);
        m.put("cancellation_reason", b.cancellationReason);
        m.put("created_at", b.createdAt);
        m.put("cancelled_at", b.cancelledAt);
        m.put("bus_number", bus.busNumber);
        m.put("operator_name", bus.operatorName);
        m.put("bus_type", bus.busType);
        m.put("route_code", r.routeCode);
        m.put("source", r.source);
        m.put("destination", r.destination);
        m.put("travel_date", s.travelDate);
        m.put("departure_time", s.departureTime);
        m.put("arrival_time", s.arrivalTime);
        m.put("schedule_status", s.status);
        m.put("refund_preview", computeRefundPolicy(b, s));
        m.put("qr_payload", "BSMS|PNR:" + b.pnr + "|BUS:" + bus.busNumber + "|DATE:" + s.travelDate + "|SEATS:" + String.join(",", b.seats));

        List<Map<String, Object>> notesList = new ArrayList<>();
        if (includeNotes) {
            for (int i = notifications.size() - 1; i >= 0; i--) {
                Models.Notification n = notifications.get(i);
                if (n.pnr.equalsIgnoreCase(b.pnr)) {
                    Map<String, Object> nm = new LinkedHashMap<>();
                    nm.put("channel", n.channel);
                    nm.put("recipient", n.recipient);
                    nm.put("message", n.message);
                    nm.put("sent_at", n.sentAt);
                    notesList.add(nm);
                }
            }
        }
        m.put("notifications", notesList);
        return m;
    }

    // -----------------------------------------------------------------------
    // 3.2.4 Track Models.Bus Live
    // -----------------------------------------------------------------------

    public synchronized Map<String, Object> listTrackableBuses() {
        String today = LocalDate.now().toString();
        List<Map<String, Object>> out = schedules.stream()
                .filter(s -> s.travelDate.compareTo(today) >= 0 && !"CANCELLED".equals(s.status))
                .sorted(Comparator.comparingInt((Models.Schedule s) -> "IN_TRANSIT".equals(s.status) ? 0 : "DELAYED".equals(s.status) ? 1 : 2)
                        .thenComparing(s -> s.travelDate)
                        .thenComparing(s -> s.departureTime))
                .map(this::buildTrackingPayload)
                .toList();
        return Map.of("buses", out);
    }

    public synchronized Map<String, Object> trackBus(String query) {
        String q = query == null ? "" : query.trim();
        if (q.isEmpty()) throw new Models.ServiceException("Please enter a Bus Number, Route Code, Schedule ID, or PNR.", 400);

        Models.Schedule match = null;
        if (q.toUpperCase().startsWith("BSMS-")) {
            Models.Booking bk = bookings.stream().filter(b -> b.pnr.equalsIgnoreCase(q)).findFirst().orElse(null);
            if (bk == null) throw new Models.ServiceException("No booking found for PNR '" + q + "'.", 404);
            match = findSchedule(bk.scheduleId);
        } else if (q.chars().allMatch(Character::isDigit)) {
            match = findSchedule(Integer.parseInt(q));
        } else {
            for (Models.Schedule s : schedules) {
                Models.Bus b = findBus(s.busId);
                Models.Route r = findRoute(s.routeId);
                if ((b != null && b.busNumber.equalsIgnoreCase(q)) || (r != null && r.routeCode.equalsIgnoreCase(q))) {
                    match = s;
                    if ("IN_TRANSIT".equals(s.status)) break;
                }
            }
        }
        if (match == null) throw new Models.ServiceException("No active bus found matching '" + q + "'.", 404);
        return buildTrackingPayload(match);
    }

    public synchronized Map<String, Object> simulateGps(int scheduleId, double advancePct, boolean toggleGps, int addDelay) {
        Models.Schedule s = findSchedule(scheduleId);
        Models.Telemetry t = telemetry.get(scheduleId);
        if (s == null || t == null) throw new Models.ServiceException("Schedule telemetry not found.", 404);

        if (toggleGps) {
            t.gpsStatus = "ONLINE".equals(t.gpsStatus) ? "SIGNAL_LOST" : "ONLINE";
        }
        s.delayMinutes = Math.max(0, s.delayMinutes + addDelay);
        if (addDelay > 0) s.status = "DELAYED";

        if (!toggleGps && "ONLINE".equals(t.gpsStatus)) {
            double nextProg = t.progressPct + advancePct;
            if (nextProg >= 100.0) {
                nextProg = t.progressPct >= 100.0 ? 0.0 : 100.0;
            }
            t.progressPct = Math.round(nextProg * 10.0) / 10.0;
            if (t.progressPct > 0 && t.progressPct < 100) {
                t.speedKmph = s.delayMinutes > 0 ? 28.0 : 42.5;
                s.status = s.delayMinutes > 0 ? "DELAYED" : "IN_TRANSIT";
            } else if (t.progressPct >= 100) {
                t.speedKmph = 0.0;
                s.status = "COMPLETED";
            }
        }

        Models.Route r = findRoute(s.routeId);
        double[] pos = interpolate(r.stops, t.progressPct);
        t.currentLat = pos[0];
        t.currentLng = pos[1];
        t.currentStopIndex = (int) pos[2];
        t.lastUpdated = nowIso();
        return buildTrackingPayload(s);
    }

    private Map<String, Object> buildTrackingPayload(Models.Schedule s) {
        Models.Telemetry t = telemetry.get(s.id);
        Models.Bus b = findBus(s.busId);
        Models.Route r = findRoute(s.routeId);
        LocalTime depTime = LocalTime.parse(s.departureTime);

        List<Map<String, Object>> stopsOut = new ArrayList<>();
        for (int i = 0; i < r.stops.size(); i++) {
            Models.Stop st = r.stops.get(i);
            double stopPct = (i / (double) Math.max(1, r.stops.size() - 1)) * 100.0;
            int nextIdx = Math.min(r.stops.size() - 1, t.currentStopIndex + (t.progressPct > 0 ? 1 : 0));
            String state = t.progressPct > stopPct + 2 ? "PASSED" : (i == nextIdx ? "NEXT" : "UPCOMING");
            Map<String, Object> sm = new LinkedHashMap<>();
            sm.put("name", st.name);
            sm.put("offset_min", st.offsetMin);
            sm.put("lat", st.lat);
            sm.put("lng", st.lng);
            sm.put("km", st.km);
            sm.put("eta", depTime.plusMinutes(st.offsetMin + s.delayMinutes).format(DateTimeFormatter.ofPattern("HH:mm")));
            sm.put("state", state);
            stopsOut.add(sm);
        }

        int nextStopIdx = Math.min(r.stops.size() - 1, t.currentStopIndex + (t.progressPct > 0 && t.progressPct < 100 ? 1 : 0));
        Map<String, Object> nextStop = stopsOut.get(nextStopIdx);
        boolean gpsOk = "ONLINE".equals(t.gpsStatus);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("schedule_id", s.id);
        out.put("bus_number", b.busNumber);
        out.put("operator_name", b.operatorName);
        out.put("bus_type", b.busType);
        out.put("route_code", r.routeCode);
        out.put("source", r.source);
        out.put("destination", r.destination);
        out.put("travel_date", s.travelDate);
        out.put("departure_time", s.departureTime);
        out.put("arrival_time", s.arrivalTime);
        out.put("schedule_status", s.status);
        out.put("delay_minutes", s.delayMinutes);
        out.put("gps_available", gpsOk);
        out.put("gps_status", t.gpsStatus);
        out.put("gps_warning", gpsOk ? null : "GPS signal temporarily unavailable for this bus. Showing last known stop.");
        out.put("current_lat", t.currentLat);
        out.put("current_lng", t.currentLng);
        out.put("progress_pct", t.progressPct);
        out.put("speed_kmph", gpsOk ? t.speedKmph : 0.0);
        out.put("current_stop_index", t.currentStopIndex);
        out.put("next_stop", nextStop.get("name"));
        out.put("next_stop_eta", nextStop.get("eta"));
        out.put("last_updated", t.lastUpdated);
        out.put("stops", stopsOut);
        return out;
    }

    // -----------------------------------------------------------------------
    // 3.2.5 Admin Fleet, Routes & Schedules
    // -----------------------------------------------------------------------

    public synchronized Map<String, Object> getAdminOverview() {
        List<Map<String, Object>> busesOut = new ArrayList<>();
        for (int i = buses.size() - 1; i >= 0; i--) busesOut.add(busToMap(buses.get(i)));

        List<Map<String, Object>> routesOut = new ArrayList<>();
        for (int i = routes.size() - 1; i >= 0; i--) routesOut.add(routeToMap(routes.get(i)));

        List<Map<String, Object>> staffOut = staff.stream().map(st -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", st.id);
            m.put("staff_code", st.staffCode);
            m.put("name", st.name);
            m.put("role", st.role);
            m.put("phone", st.phone);
            m.put("license_or_badge", st.licenseOrBadge);
            m.put("status", st.status);
            return m;
        }).toList();

        List<Map<String, Object>> schedsOut = schedules.stream()
                .sorted(Comparator.comparing((Models.Schedule s) -> s.travelDate).reversed().thenComparing(s -> s.departureTime))
                .map(s -> {
                    Models.Bus b = findBus(s.busId);
                    Models.Route r = findRoute(s.routeId);
                    Models.Staff d = findStaff(s.driverId);
                    Models.Staff c = findStaff(s.conductorId);
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", s.id);
                    m.put("bus_id", s.busId);
                    m.put("route_id", s.routeId);
                    m.put("driver_id", s.driverId);
                    m.put("conductor_id", s.conductorId);
                    m.put("travel_date", s.travelDate);
                    m.put("departure_time", s.departureTime);
                    m.put("arrival_time", s.arrivalTime);
                    m.put("fare", s.fare);
                    m.put("status", s.status);
                    m.put("delay_minutes", s.delayMinutes);
                    m.put("bus_number", b.busNumber);
                    m.put("operator_name", b.operatorName);
                    m.put("bus_type", b.busType);
                    m.put("total_seats", b.totalSeats);
                    m.put("route_code", r.routeCode);
                    m.put("source", r.source);
                    m.put("destination", r.destination);
                    m.put("driver_name", d != null ? d.name : "Unassigned");
                    m.put("conductor_name", c != null ? c.name : "Unassigned");
                    m.put("booked_count", bookedSeatsForSchedule(s.id).size());
                    return m;
                }).toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("buses", busesOut);
        out.put("routes", routesOut);
        out.put("staff", staffOut);
        out.put("schedules", schedsOut);
        return out;
    }

    public synchronized Map<String, Object> createBus(Map<String, Object> payload) {
        String busNum = asStr(payload.get("bus_number")).trim().toUpperCase();
        String op = asStr(payload.get("operator_name")).trim();
        String type = asStr(payload.get("bus_type")).trim();
        int seats = asInt(payload.get("total_seats"), 32);
        if (busNum.isEmpty() || op.isEmpty() || type.isEmpty()) {
            throw new Models.ServiceException("bus_number, operator_name, and bus_type are required.", 400);
        }
        if (seats < 12 || seats > 60) throw new Models.ServiceException("total_seats must be between 12 and 60.", 400);
        if (buses.stream().anyMatch(b -> b.busNumber.equalsIgnoreCase(busNum))) {
            throw new Models.ServiceException("Bus '" + busNum + "' already exists.", 409);
        }
        Models.Bus nb = new Models.Bus(nextBusId++, busNum, op, type, seats, List.of("AC", "GPS"), "ACTIVE");
        buses.add(nb);
        return busToMap(nb);
    }

    public synchronized Map<String, Object> updateBus(int busId, Map<String, Object> payload) {
        Models.Bus b = findBus(busId);
        if (b == null) throw new Models.ServiceException("Bus not found.", 404);
        if (payload.containsKey("operator_name")) b.operatorName = asStr(payload.get("operator_name")).trim();
        if (payload.containsKey("bus_type")) b.busType = asStr(payload.get("bus_type")).trim();
        if (payload.containsKey("status")) {
            String st = asStr(payload.get("status")).trim().toUpperCase();
            if (!List.of("ACTIVE", "MAINTENANCE", "INACTIVE").contains(st)) throw new Models.ServiceException("Invalid bus status.", 400);
            b.status = st;
        }
        return busToMap(b);
    }

    public synchronized Map<String, Object> deleteBus(int busId) {
        boolean hasBooked = bookings.stream().anyMatch(bk -> {
            Models.Schedule s = findSchedule(bk.scheduleId);
            return s != null && s.busId == busId && "CONFIRMED".equals(bk.bookingStatus);
        });
        if (hasBooked) throw new Models.ServiceException("Cannot delete a bus that has confirmed passenger bookings.", 409);
        if (!buses.removeIf(b -> b.id == busId)) throw new Models.ServiceException("Bus not found.", 404);
        return Map.of("deleted", "true");
    }

    public synchronized Map<String, Object> createRoute(Map<String, Object> payload) {
        String code = asStr(payload.get("route_code")).trim().toUpperCase();
        String src = asStr(payload.get("source")).trim();
        String dst = asStr(payload.get("destination")).trim();
        double dist = asDouble(payload.get("distance_km"), 0);
        double fare = asDouble(payload.get("base_fare"), 0);
        if (code.isEmpty() || src.isEmpty() || dst.isEmpty()) throw new Models.ServiceException("route_code, source, and destination are required.", 400);
        if (src.equalsIgnoreCase(dst)) throw new Models.ServiceException("Source and destination must be different.", 400);
        if (dist <= 0 || fare <= 0) throw new Models.ServiceException("distance_km and base_fare must be greater than 0.", 400);
        if (routes.stream().anyMatch(r -> r.routeCode.equalsIgnoreCase(code))) throw new Models.ServiceException("Route '" + code + "' already exists.", 409);

        List<String> names = new ArrayList<>();
        for (String part : asStr(payload.get("stops_text")).split(",")) {
            if (!part.trim().isEmpty()) names.add(part.trim());
        }
        if (names.isEmpty()) { names.add(src); names.add(dst); }
        if (!names.get(0).equalsIgnoreCase(src)) names.add(0, src);
        if (!names.get(names.size() - 1).equalsIgnoreCase(dst)) names.add(dst);

        int totalN = Math.max(1, names.size() - 1);
        List<Models.Stop> stops = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            double frac = i / (double) totalN;
            stops.add(new Models.Stop(
                    names.get(i),
                    (int) Math.round(frac * Math.max(30.0, dist * 1.4)),
                    Math.round((22.57 + frac * 0.45) * 10000.0) / 10000.0,
                    Math.round((88.36 - frac * 0.35) * 10000.0) / 10000.0,
                    Math.round(frac * dist * 10.0) / 10.0
            ));
        }
        Models.Route nr = new Models.Route(nextRouteId++, code, src, dst, stops, dist, fare);
        routes.add(nr);
        return routeToMap(nr);
    }

    public synchronized Map<String, Object> createSchedule(Map<String, Object> payload) {
        int busId = asInt(payload.get("bus_id"), 0);
        int routeId = asInt(payload.get("route_id"), 0);
        Integer drvId = payload.get("driver_id") != null ? asInt(payload.get("driver_id"), 0) : null;
        Integer cndId = payload.get("conductor_id") != null ? asInt(payload.get("conductor_id"), 0) : null;
        String date = asStr(payload.get("travel_date")).trim();
        String dep = asStr(payload.get("departure_time")).trim();
        String arr = asStr(payload.get("arrival_time")).trim();
        double fare = asDouble(payload.get("fare"), 0);

        Models.Bus bus = findBus(busId);
        Models.Route route = findRoute(routeId);
        if (bus == null || route == null) throw new Models.ServiceException("Selected bus or route does not exist.", 404);
        if (!"ACTIVE".equals(bus.status)) throw new Models.ServiceException("Cannot schedule a bus that is not ACTIVE.", 400);
        if (fare <= 0) throw new Models.ServiceException("Fare must be positive.", 400);

        int depMin = parseMin(dep);
        int arrMin = parseMin(arr);
        int endMin = arrMin > depMin ? arrMin : arrMin + 1440;

        for (Models.Schedule ex : schedules) {
            if (!ex.travelDate.equals(date) || "CANCELLED".equals(ex.status)) continue;
            int exS = parseMin(ex.departureTime);
            int exARaw = parseMin(ex.arrivalTime);
            int exE = exARaw > exS ? exARaw : exARaw + 1440;
            if (endMin <= exS || depMin >= exE) continue;
            if (ex.busId == busId) throw new Models.ServiceException("Schedule conflict: this bus already has an overlapping trip on that date.", 409);
            if (drvId != null && drvId.equals(ex.driverId)) throw new Models.ServiceException("Staff conflict: selected driver is already assigned to an overlapping schedule.", 409);
            if (cndId != null && cndId.equals(ex.conductorId)) throw new Models.ServiceException("Staff conflict: selected conductor is already assigned to an overlapping schedule.", 409);
        }

        int sid = nextScheduleId++;
        schedules.add(new Models.Schedule(sid, busId, routeId, drvId, cndId, date, dep, arr, fare, "ON_TIME", 0));
        Models.Stop s0 = route.stops.get(0);
        telemetry.put(sid, new Models.Telemetry(sid, s0.lat, s0.lng, 0.0, 0.0, 0, "ONLINE", nowIso()));
        return getScheduleDetails(sid);
    }

    public synchronized Map<String, Object> updateSchedule(int scheduleId, Map<String, Object> payload) {
        Models.Schedule s = findSchedule(scheduleId);
        if (s == null) throw new Models.ServiceException("Schedule not found.", 404);
        if (payload.containsKey("status")) {
            String st = asStr(payload.get("status")).trim().toUpperCase();
            if (!List.of("ON_TIME", "DELAYED", "IN_TRANSIT", "COMPLETED", "CANCELLED").contains(st)) {
                throw new Models.ServiceException("Invalid schedule status.", 400);
            }
            s.status = st;
        }
        if (payload.containsKey("delay_minutes")) s.delayMinutes = Math.max(0, asInt(payload.get("delay_minutes"), 0));
        if (payload.containsKey("fare")) s.fare = asDouble(payload.get("fare"), s.fare);
        return getScheduleDetails(scheduleId);
    }

    public synchronized Map<String, Object> deleteSchedule(int scheduleId) {
        boolean hasBooked = bookings.stream().anyMatch(bk -> bk.scheduleId == scheduleId && "CONFIRMED".equals(bk.bookingStatus));
        if (hasBooked) throw new Models.ServiceException("Cannot delete schedule with active confirmed bookings.", 409);
        if (!schedules.removeIf(s -> s.id == scheduleId)) throw new Models.ServiceException("Schedule not found.", 404);
        telemetry.remove(scheduleId);
        return Map.of("deleted", "true");
    }

    // -----------------------------------------------------------------------
    // 3.2.6 Generate Reports & CSV Export
    // -----------------------------------------------------------------------

    public synchronized Map<String, Object> generateReport(String reportType, String startDate, String endDate) {
        LocalDate ds, de;
        try {
            ds = LocalDate.parse(startDate == null ? "" : startDate.trim());
            de = LocalDate.parse(endDate == null ? "" : endDate.trim());
        } catch (Exception e) {
            throw new Models.ServiceException("Invalid date format. Expected YYYY-MM-DD.", 400);
        }
        if (ds.isAfter(de)) throw new Models.ServiceException("Invalid date range: start date cannot be after end date.", 400);

        String rType = (reportType == null || reportType.isBlank()) ? "bookings" : reportType.trim().toLowerCase();
        String sIso = ds.toString();
        String eIso = de.toString();

        List<Models.Schedule> schedRange = schedules.stream()
                .filter(s -> s.travelDate.compareTo(sIso) >= 0 && s.travelDate.compareTo(eIso) <= 0)
                .sorted(Comparator.comparing((Models.Schedule s) -> s.travelDate).thenComparing(s -> s.departureTime))
                .toList();

        List<Models.Booking> bkRange = new ArrayList<>();
        for (int i = bookings.size() - 1; i >= 0; i--) {
            Models.Booking b = bookings.get(i);
            Models.Schedule s = findSchedule(b.scheduleId);
            if (s != null && s.travelDate.compareTo(sIso) >= 0 && s.travelDate.compareTo(eIso) <= 0) {
                bkRange.add(b);
            }
        }

        int totalCap = 0, totalBooked = 0, delayedTrips = 0, delaySum = 0;
        for (Models.Schedule s : schedRange) {
            Models.Bus bus = findBus(s.busId);
            totalCap += bus.totalSeats;
            totalBooked += bookedSeatsForSchedule(s.id).size();
            if (s.delayMinutes > 0 || "DELAYED".equals(s.status)) delayedTrips++;
            delaySum += s.delayMinutes;
        }
        int confirmed = (int) bkRange.stream().filter(b -> "CONFIRMED".equals(b.bookingStatus)).count();
        int cancelled = (int) bkRange.stream().filter(b -> "CANCELLED".equals(b.bookingStatus)).count();
        double grossRev = bkRange.stream().filter(b -> "PAID".equals(b.paymentStatus) || "REFUNDED".equals(b.paymentStatus))
                .mapToDouble(b -> b.totalFare).sum();
        double totalRef = bkRange.stream().mapToDouble(b -> b.refundAmount).sum();
        double netRev = Math.round((grossRev - totalRef) * 100.0) / 100.0;

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("report_type", rType);
        summary.put("start_date", sIso);
        summary.put("end_date", eIso);
        summary.put("total_schedules", schedRange.size());
        summary.put("confirmed_bookings", confirmed);
        summary.put("cancelled_bookings", cancelled);
        summary.put("gross_revenue", Math.round(grossRev * 100.0) / 100.0);
        summary.put("total_refunds", Math.round(totalRef * 100.0) / 100.0);
        summary.put("net_revenue", netRev);
        summary.put("avg_occupancy_pct", totalCap > 0 ? Math.round((totalBooked / (double) totalCap) * 1000.0) / 10.0 : 0.0);
        summary.put("delayed_trips", delayedTrips);
        summary.put("avg_delay_minutes", schedRange.isEmpty() ? 0.0 : Math.round((delaySum / (double) schedRange.size()) * 10.0) / 10.0);

        List<String> columns = new ArrayList<>();
        List<Map<String, Object>> rowsOut = new ArrayList<>();
        List<Map<String, Object>> bars = new ArrayList<>();

        switch (rType) {
            case "bookings" -> {
                columns = List.of("PNR", "Passenger", "Bus", "Route", "Travel Date", "Seats", "Fare (INR)", "Payment", "Status");
                Map<String, Integer> byMethod = new LinkedHashMap<>();
                for (Models.Booking b : bkRange) {
                    Models.Schedule s = findSchedule(b.scheduleId);
                    Models.Bus bus = findBus(s.busId);
                    Models.Route r = findRoute(s.routeId);
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("PNR", b.pnr);
                    row.put("Passenger", b.passengerName);
                    row.put("Bus", bus.busNumber);
                    row.put("Route", r.source + " -> " + r.destination);
                    row.put("Travel Date", s.travelDate + " " + s.departureTime);
                    row.put("Seats", String.join(", ", b.seats));
                    row.put("Fare (INR)", Math.round(b.totalFare * 100.0) / 100.0);
                    row.put("Payment", b.paymentMethod + " (" + b.paymentStatus + ")");
                    row.put("Status", b.bookingStatus);
                    rowsOut.add(row);
                    byMethod.merge(b.paymentMethod, 1, Integer::sum);
                }
                byMethod.forEach((k, v) -> bars.add(Map.of("label", k, "value", v)));
            }
            case "revenue" -> {
                columns = List.of("Date", "Bus", "Route", "Confirmed", "Cancelled", "Collected (INR)", "Refunds (INR)", "Net Revenue (INR)");
                for (Models.Schedule s : schedRange) {
                    Models.Bus bus = findBus(s.busId);
                    Models.Route r = findRoute(s.routeId);
                    List<Models.Booking> sb = bkRange.stream().filter(b -> b.scheduleId == s.id).toList();
                    long conf = sb.stream().filter(b -> "CONFIRMED".equals(b.bookingStatus)).count();
                    long canc = sb.stream().filter(b -> "CANCELLED".equals(b.bookingStatus)).count();
                    double col = sb.stream().filter(b -> "PAID".equals(b.paymentStatus) || "REFUNDED".equals(b.paymentStatus)).mapToDouble(b -> b.totalFare).sum();
                    double ref = sb.stream().mapToDouble(b -> b.refundAmount).sum();
                    double net = Math.round((col - ref) * 100.0) / 100.0;
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("Date", s.travelDate + " " + s.departureTime);
                    row.put("Bus", bus.busNumber);
                    row.put("Route", r.source + " -> " + r.destination);
                    row.put("Confirmed", conf);
                    row.put("Cancelled", canc);
                    row.put("Collected (INR)", Math.round(col * 100.0) / 100.0);
                    row.put("Refunds (INR)", Math.round(ref * 100.0) / 100.0);
                    row.put("Net Revenue (INR)", net);
                    rowsOut.add(row);
                    bars.add(Map.of("label", r.routeCode + " (" + s.travelDate.substring(5) + ")", "value", net));
                }
            }
            case "occupancy" -> {
                columns = List.of("Date", "Bus", "Bus Type", "Route", "Booked Seats", "Capacity", "Occupancy %");
                for (Models.Schedule s : schedRange) {
                    Models.Bus bus = findBus(s.busId);
                    Models.Route r = findRoute(s.routeId);
                    int bkd = bookedSeatsForSchedule(s.id).size();
                    double occ = bus.totalSeats > 0 ? Math.round((bkd / (double) bus.totalSeats) * 1000.0) / 10.0 : 0.0;
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("Date", s.travelDate + " " + s.departureTime);
                    row.put("Bus", bus.busNumber);
                    row.put("Bus Type", bus.busType);
                    row.put("Route", r.source + " -> " + r.destination);
                    row.put("Booked Seats", bkd);
                    row.put("Capacity", bus.totalSeats);
                    row.put("Occupancy %", occ);
                    rowsOut.add(row);
                    bars.add(Map.of("label", bus.busNumber + " (" + s.travelDate.substring(5) + ")", "value", occ));
                }
            }
            case "delays" -> {
                columns = List.of("Date", "Bus", "Route", "Scheduled Dep", "Status", "Delay (min)");
                for (Models.Schedule s : schedRange) {
                    Models.Bus bus = findBus(s.busId);
                    Models.Route r = findRoute(s.routeId);
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("Date", s.travelDate);
                    row.put("Bus", bus.busNumber);
                    row.put("Route", r.source + " -> " + r.destination);
                    row.put("Scheduled Dep", s.departureTime);
                    row.put("Status", s.status);
                    row.put("Delay (min)", s.delayMinutes);
                    rowsOut.add(row);
                    bars.add(Map.of("label", bus.busNumber + " (" + s.travelDate.substring(5) + ")", "value", s.delayMinutes));
                }
            }
            case "bus_performance" -> {
                columns = List.of("Bus Number", "Operator", "Bus Type", "Trips", "Seats Booked", "Net Revenue (INR)", "Avg Delay (min)");
                Map<String, Map<String, Object>> byBus = new LinkedHashMap<>();
                Map<String, Integer> delayTotals = new LinkedHashMap<>();
                for (Models.Schedule s : schedRange) {
                    Models.Bus bus = findBus(s.busId);
                    Map<String, Object> agg = byBus.computeIfAbsent(bus.busNumber, k -> {
                        Map<String, Object> m = new LinkedHashMap<>();
                        m.put("Bus Number", bus.busNumber);
                        m.put("Operator", bus.operatorName);
                        m.put("Bus Type", bus.busType);
                        m.put("Trips", 0);
                        m.put("Seats Booked", 0);
                        m.put("Net Revenue (INR)", 0.0);
                        return m;
                    });
                    agg.put("Trips", ((Integer) agg.get("Trips")) + 1);
                    agg.put("Seats Booked", ((Integer) agg.get("Seats Booked")) + bookedSeatsForSchedule(s.id).size());
                    double rev = bkRange.stream().filter(b -> b.scheduleId == s.id && "CONFIRMED".equals(b.bookingStatus) && "PAID".equals(b.paymentStatus))
                            .mapToDouble(b -> b.totalFare).sum();
                    agg.put("Net Revenue (INR)", Math.round((((Double) agg.get("Net Revenue (INR)")) + rev) * 100.0) / 100.0);
                    delayTotals.merge(bus.busNumber, s.delayMinutes, Integer::sum);
                }
                for (Map<String, Object> item : byBus.values()) {
                    int trips = Math.max(1, (Integer) item.get("Trips"));
                    item.put("Avg Delay (min)", Math.round((delayTotals.get(item.get("Bus Number")) / (double) trips) * 10.0) / 10.0);
                    rowsOut.add(item);
                    bars.add(Map.of("label", item.get("Bus Number"), "value", item.get("Net Revenue (INR)")));
                }
            }
            default -> throw new Models.ServiceException("Invalid report type.", 400);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("summary", summary);
        out.put("columns", columns);
        out.put("rows", rowsOut);
        out.put("chart_bars", bars);
        return out;
    }

    @SuppressWarnings("unchecked")
    public synchronized String exportReportCsv(String reportType, String startDate, String endDate) {
        Map<String, Object> rep = generateReport(reportType, startDate, endDate);
        List<String> cols = (List<String>) rep.get("columns");
        List<Map<String, Object>> rows = (List<Map<String, Object>>) rep.get("rows");
        StringBuilder sb = new StringBuilder();
        sb.append(String.join(",", cols.stream().map(BsmsStore::csvEsc).toList())).append("\n");
        for (Map<String, Object> r : rows) {
            sb.append(String.join(",", cols.stream().map(c -> csvEsc(String.valueOf(r.getOrDefault(c, "")))).toList())).append("\n");
        }
        return sb.toString();
    }

    private static String csvEsc(String val) {
        if (val.contains(",") || val.contains("\"") || val.contains("\n")) {
            return "\"" + val.replace("\"", "\"\"") + "\"";
        }
        return val;
    }

    private static List<Map<String, Object>> stopsToMaps(List<Models.Stop> stops) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Models.Stop st : stops) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", st.name);
            m.put("offset_min", st.offsetMin);
            m.put("lat", st.lat);
            m.put("lng", st.lng);
            m.put("km", st.km);
            out.add(m);
        }
        return out;
    }

    private static Map<String, Object> busToMap(Models.Bus b) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", b.id);
        m.put("bus_number", b.busNumber);
        m.put("operator_name", b.operatorName);
        m.put("bus_type", b.busType);
        m.put("total_seats", b.totalSeats);
        m.put("amenities", b.amenities);
        m.put("status", b.status);
        return m;
    }

    private static Map<String, Object> routeToMap(Models.Route r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.id);
        m.put("route_code", r.routeCode);
        m.put("source", r.source);
        m.put("destination", r.destination);
        m.put("stops", stopsToMaps(r.stops));
        m.put("distance_km", r.distanceKm);
        m.put("base_fare", r.baseFare);
        return m;
    }

    // -----------------------------------------------------------------------
    // 1.10 Models.Feedback and Complaint Management
    // -----------------------------------------------------------------------

    public synchronized Map<String, Object> listFeedback() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = feedbacks.size() - 1; i >= 0; i--) {
            out.add(feedbackToMap(feedbacks.get(i)));
        }
        return Map.of("feedbacks", out);
    }

    public synchronized Map<String, Object> submitFeedback(Map<String, Object> payload) {
        String pnr = asStr(payload.get("pnr")).trim().toUpperCase();
        String category = asStr(payload.getOrDefault("category", "FEEDBACK")).trim().toUpperCase();
        int rating = asInt(payload.get("rating"), 0);
        String comments = asStr(payload.get("comments")).trim();

        if (pnr.isEmpty()) throw new Models.ServiceException("Booking ID / PNR is required.", 400);
        Models.Booking bk = bookings.stream().filter(b -> b.pnr.equalsIgnoreCase(pnr)).findFirst().orElse(null);
        if (bk == null) throw new Models.ServiceException("Invalid Booking ID / PNR '" + pnr + "'.", 404);
        if (!List.of("FEEDBACK", "COMPLAINT").contains(category)) {
            throw new Models.ServiceException("Category must be FEEDBACK or COMPLAINT.", 400);
        }
        if (rating < 1 || rating > 5) throw new Models.ServiceException("Rating must be between 1 and 5.", 400);
        if (comments.length() < 4) throw new Models.ServiceException("Please enter detailed feedback or complaint comments.", 400);

        String status = "COMPLAINT".equals(category) ? "OPEN" : "REVIEWED";
        Models.Feedback fb = new Models.Feedback(nextFeedbackId++, bk.pnr, bk.passengerName, category, rating, comments, status, nowIso());
        feedbacks.add(fb);
        return feedbackToMap(fb);
    }

    public synchronized Map<String, Object> updateFeedbackStatus(int id, Map<String, Object> payload) {
        Models.Feedback fb = feedbacks.stream().filter(f -> f.id == id).findFirst().orElse(null);
        if (fb == null) throw new Models.ServiceException("Feedback / complaint record not found.", 404);
        String status = asStr(payload.get("status")).trim().toUpperCase();
        if (!List.of("OPEN", "IN_REVIEW", "RESOLVED", "REVIEWED").contains(status)) {
            throw new Models.ServiceException("Invalid feedback status.", 400);
        }
        fb.status = status;
        return feedbackToMap(fb);
    }

    private static Map<String, Object> feedbackToMap(Models.Feedback f) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", f.id);
        m.put("pnr", f.pnr);
        m.put("passenger_name", f.passengerName);
        m.put("category", f.category);
        m.put("rating", f.rating);
        m.put("comments", f.comments);
        m.put("status", f.status);
        m.put("created_at", f.createdAt);
        return m;
    }

    private static String asStr(Object o) { return o == null ? "" : String.valueOf(o); }

    private static int asInt(Object o, int def) {
        if (o instanceof Number n) return n.intValue();
        try { return o == null ? def : Integer.parseInt(String.valueOf(o).trim()); } catch (Exception e) { return def; }
    }

    private static double asDouble(Object o, double def) {
        if (o instanceof Number n) return n.doubleValue();
        try { return o == null ? def : Double.parseDouble(String.valueOf(o).trim()); } catch (Exception e) { return def; }
    }

    private static int parseMin(String hhmm) {
        try {
            String[] p = hhmm.split(":");
            int h = Integer.parseInt(p[0]), m = Integer.parseInt(p[1]);
            if (p.length != 2 || h < 0 || h > 23 || m < 0 || m > 59) throw new IllegalArgumentException();
            return h * 60 + m;
        } catch (Exception e) {
            throw new Models.ServiceException("Invalid time format. Expected HH:MM (24-hour).", 400);
        }
    }
}
