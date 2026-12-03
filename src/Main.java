
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pure Java 17 zero-dependency, database-free HTTP server for BSMS.
 * Serves static frontend assets and all /api/* REST endpoints.
 */
public class Main {
    private static final Pattern P_SCHED_ID = Pattern.compile("^/api/schedules/(\\d+)$");
    private static final Pattern P_BOOKING_CANCEL = Pattern.compile("^/api/bookings/([^/]+)/cancel$");
    private static final Pattern P_BOOKING_PNR = Pattern.compile("^/api/bookings/([^/]+)$");
    private static final Pattern P_ADMIN_BUS_ID = Pattern.compile("^/api/admin/buses/(\\d+)$");
    private static final Pattern P_ADMIN_SCHED_ID = Pattern.compile("^/api/admin/schedules/(\\d+)$");
    private static final Pattern P_FEEDBACK_ID = Pattern.compile("^/api/feedback/(\\d+)$");

    public static void main(String[] args) throws IOException {
        int port = resolvePort(args);
        Path frontendDir = resolveFrontendDir();
        BsmsStore store = new BsmsStore();

        HttpServer server = HttpServer.create(new InetSocketAddress("0.0.0.0", port), 0);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.createContext("/", ex -> handleExchange(ex, store, frontendDir));
        server.start();
        System.out.println("BSMS Java Server running at http://127.0.0.1:" + port + " (frontend: " + frontendDir + ")");
        if (System.getenv("PORT") == null) {
            try {
                new ProcessBuilder("xdg-open", "http://127.0.0.1:" + port).start();
            } catch (Exception ignored) {}
        }
    
    }

    private static int resolvePort(String[] args) {
        for (int i = 0; i < args.length - 1; i++) {
            if ("--port".equals(args[i])) return Integer.parseInt(args[i + 1]);
        }
        String envPort = System.getenv("PORT");
        return (envPort != null && !envPort.isBlank()) ? Integer.parseInt(envPort.trim()) : 8080;
    }

    private static Path resolveFrontendDir() {
        Path p1 = Path.of("frontend").toAbsolutePath().normalize();
        if (Files.isDirectory(p1)) return p1;
        Path p2 = Path.of("../frontend").toAbsolutePath().normalize();
        if (Files.isDirectory(p2)) return p2;
        return p1;
    }

    private static void handleExchange(HttpExchange ex, BsmsStore store, Path frontendDir) throws IOException {
        String method = ex.getRequestMethod().toUpperCase();
        String path = ex.getRequestURI().getPath();
        Map<String, String> qs = parseQuery(ex.getRequestURI().getRawQuery());

        try {
            if (!path.startsWith("/api/")) {
                serveStatic(ex, frontendDir, path);
                return;
            }

            if ("GET".equals(method)) {
                if ("/api/health".equals(path)) {
                    sendJson(ex, 200, Map.of("status", "ok", "runtime", "java-17"));
                    return;
                }
                if ("/api/meta".equals(path)) {
                    sendJson(ex, 200, store.getMeta());
                    return;
                }
                if ("/api/schedules/search".equals(path)) {
                    sendJson(ex, 200, store.searchSchedules(qs.get("source"), qs.get("destination"), qs.get("date"), qs.get("bus_type")));
                    return;
                }
                Matcher mSched = P_SCHED_ID.matcher(path);
                if (mSched.matches()) {
                    sendJson(ex, 200, store.getScheduleDetails(Integer.parseInt(mSched.group(1))));
                    return;
                }
                if ("/api/bookings".equals(path)) {
                    sendJson(ex, 200, store.listBookings(qs.get("pnr"), qs.get("phone")));
                    return;
                }
                Matcher mBk = P_BOOKING_PNR.matcher(path);
                if (mBk.matches()) {
                    sendJson(ex, 200, store.getBookingByPnr(urlDecode(mBk.group(1))));
                    return;
                }
                if ("/api/tracking/list".equals(path)) {
                    sendJson(ex, 200, store.listTrackableBuses());
                    return;
                }
                if ("/api/tracking".equals(path)) {
                    sendJson(ex, 200, store.trackBus(qs.get("query")));
                    return;
                }
                if ("/api/admin/overview".equals(path)) {
                    sendJson(ex, 200, store.getAdminOverview());
                    return;
                }
                if ("/api/feedback".equals(path)) {
                    sendJson(ex, 200, store.listFeedback());
                    return;
                }
                if ("/api/reports".equals(path)) {
                    sendJson(ex, 200, store.generateReport(qs.get("type"), qs.get("start_date"), qs.get("end_date")));
                    return;
                }
                if ("/api/reports/export".equals(path)) {
                    String type = qs.getOrDefault("type", "bookings");
                    String start = qs.getOrDefault("start_date", "");
                    String end = qs.getOrDefault("end_date", "");
                    String csv = store.exportReportCsv(type, start, end);
                    String filename = "bsms_" + type + "_" + start + "_to_" + end + ".csv";
                    ex.getResponseHeaders().set("Content-Disposition", "attachment; filename=\"" + filename + "\"");
                    sendBytes(ex, 200, "text/csv; charset=utf-8", csv.getBytes(StandardCharsets.UTF_8));
                    return;
                }
            } else if ("POST".equals(method)) {
                Map<String, Object> body = readBody(ex);
                if ("/api/bookings".equals(path)) {
                    sendJson(ex, 201, store.createBooking(body));
                    return;
                }
                Matcher mCancel = P_BOOKING_CANCEL.matcher(path);
                if (mCancel.matches()) {
                    sendJson(ex, 200, store.cancelBooking(urlDecode(mCancel.group(1)), String.valueOf(body.getOrDefault("reason", ""))));
                    return;
                }
                if ("/api/tracking/simulate".equals(path)) {
                    int sid = ((Number) body.getOrDefault("schedule_id", 0)).intValue();
                    double adv = ((Number) body.getOrDefault("advance_pct", 10.0)).doubleValue();
                    boolean tog = Boolean.TRUE.equals(body.get("toggle_gps"));
                    int delay = ((Number) body.getOrDefault("add_delay_minutes", 0)).intValue();
                    sendJson(ex, 200, store.simulateGps(sid, adv, tog, delay));
                    return;
                }
                if ("/api/admin/buses".equals(path)) {
                    sendJson(ex, 201, store.createBus(body));
                    return;
                }
                if ("/api/admin/routes".equals(path)) {
                    sendJson(ex, 201, store.createRoute(body));
                    return;
                }
                if ("/api/admin/schedules".equals(path)) {
                    sendJson(ex, 201, store.createSchedule(body));
                    return;
                }
                if ("/api/feedback".equals(path)) {
                    sendJson(ex, 201, store.submitFeedback(body));
                    return;
                }
                if ("/api/admin/reset-demo".equals(path)) {
                    store.resetDemo();
                    sendJson(ex, 200, Map.of("status", "reset", "message", "Demo data restored."));
                    return;
                }
            } else if ("PUT".equals(method)) {
                Map<String, Object> body = readBody(ex);
                Matcher mBus = P_ADMIN_BUS_ID.matcher(path);
                if (mBus.matches()) {
                    sendJson(ex, 200, store.updateBus(Integer.parseInt(mBus.group(1)), body));
                    return;
                }
                Matcher mSched = P_ADMIN_SCHED_ID.matcher(path);
                if (mSched.matches()) {
                    sendJson(ex, 200, store.updateSchedule(Integer.parseInt(mSched.group(1)), body));
                    return;
                }
                Matcher mFb = P_FEEDBACK_ID.matcher(path);
                if (mFb.matches()) {
                    sendJson(ex, 200, store.updateFeedbackStatus(Integer.parseInt(mFb.group(1)), body));
                    return;
                }
            } else if ("DELETE".equals(method)) {
                Matcher mBus = P_ADMIN_BUS_ID.matcher(path);
                if (mBus.matches()) {
                    sendJson(ex, 200, store.deleteBus(Integer.parseInt(mBus.group(1))));
                    return;
                }
                Matcher mSched = P_ADMIN_SCHED_ID.matcher(path);
                if (mSched.matches()) {
                    sendJson(ex, 200, store.deleteSchedule(Integer.parseInt(mSched.group(1))));
                    return;
                }
            }

            sendJson(ex, 404, Map.of("error", "API endpoint not found."));
        } catch (Models.ServiceException se) {
            sendJson(ex, se.statusCode, Map.of("error", se.getMessage()));
        } catch (IllegalArgumentException iae) {
            sendJson(ex, 400, Map.of("error", iae.getMessage()));
        } catch (Exception e) {
            sendJson(ex, 500, Map.of("error", "Internal server error: " + e.getMessage()));
        }
    }

    private static void serveStatic(HttpExchange ex, Path frontendDir, String rawPath) throws IOException {
        String rel = ("/".equals(rawPath) || rawPath.isEmpty()) ? "index.html" : rawPath.substring(1);
        Path target = frontendDir.resolve(rel).normalize();
        if (!target.startsWith(frontendDir) || !Files.isRegularFile(target)) {
            sendJson(ex, 404, Map.of("error", "Not found"));
            return;
        }
        String mime = "application/octet-stream";
        String name = target.getFileName().toString();
        if (name.endsWith(".html")) mime = "text/html; charset=utf-8";
        else if (name.endsWith(".css")) mime = "text/css; charset=utf-8";
        else if (name.endsWith(".js")) mime = "application/javascript; charset=utf-8";
        else if (name.endsWith(".svg")) mime = "image/svg+xml";
        sendBytes(ex, 200, mime, Files.readAllBytes(target));
    }

    private static Map<String, Object> readBody(HttpExchange ex) throws IOException {
        byte[] raw = ex.getRequestBody().readAllBytes();
        String s = new String(raw, StandardCharsets.UTF_8);
        return JsonUtil.parseObject(s);
    }

    private static void sendJson(HttpExchange ex, int status, Object payload) throws IOException {
        byte[] bytes = JsonUtil.stringify(payload).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        sendBytes(ex, status, "application/json; charset=utf-8", bytes);
    }

    private static void sendBytes(HttpExchange ex, int status, String contentType, byte[] bytes) throws IOException {
        ex.getResponseHeaders().set("Content-Type", contentType);
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static Map<String, String> parseQuery(String rawQuery) {
        Map<String, String> out = new LinkedHashMap<>();
        if (rawQuery == null || rawQuery.isEmpty()) return out;
        for (String pair : rawQuery.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0) {
                out.put(urlDecode(pair.substring(0, eq)), urlDecode(pair.substring(eq + 1)));
            }
        }
        return out;
    }

    private static String urlDecode(String s) {
        return URLDecoder.decode(s, StandardCharsets.UTF_8);
    }
}
