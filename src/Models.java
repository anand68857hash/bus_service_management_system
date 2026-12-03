
import java.util.List;

/** Domain models and exception type for BSMS Java backend. */
public final class Models {
    private Models() {}

    public static class ServiceException extends RuntimeException {
        public final int statusCode;

        public ServiceException(String message, int statusCode) {
            super(message);
            this.statusCode = statusCode;
        }
    }

    public static class Bus {
        public int id;
        public String busNumber;
        public String operatorName;
        public String busType;
        public int totalSeats;
        public List<String> amenities;
        public String status;

        public Bus(int id, String busNumber, String operatorName, String busType, int totalSeats, List<String> amenities, String status) {
            this.id = id;
            this.busNumber = busNumber;
            this.operatorName = operatorName;
            this.busType = busType;
            this.totalSeats = totalSeats;
            this.amenities = amenities;
            this.status = status;
        }
    }

    public static class Stop {
        public String name;
        public int offsetMin;
        public double lat;
        public double lng;
        public double km;

        public Stop(String name, int offsetMin, double lat, double lng, double km) {
            this.name = name;
            this.offsetMin = offsetMin;
            this.lat = lat;
            this.lng = lng;
            this.km = km;
        }
    }

    public static class Route {
        public int id;
        public String routeCode;
        public String source;
        public String destination;
        public List<Stop> stops;
        public double distanceKm;
        public double baseFare;

        public Route(int id, String routeCode, String source, String destination, List<Stop> stops, double distanceKm, double baseFare) {
            this.id = id;
            this.routeCode = routeCode;
            this.source = source;
            this.destination = destination;
            this.stops = stops;
            this.distanceKm = distanceKm;
            this.baseFare = baseFare;
        }
    }

    public static class Staff {
        public int id;
        public String staffCode;
        public String name;
        public String role;
        public String phone;
        public String licenseOrBadge;
        public String status;

        public Staff(int id, String staffCode, String name, String role, String phone, String licenseOrBadge, String status) {
            this.id = id;
            this.staffCode = staffCode;
            this.name = name;
            this.role = role;
            this.phone = phone;
            this.licenseOrBadge = licenseOrBadge;
            this.status = status;
        }
    }

    public static class Schedule {
        public int id;
        public int busId;
        public int routeId;
        public Integer driverId;
        public Integer conductorId;
        public String travelDate;
        public String departureTime;
        public String arrivalTime;
        public double fare;
        public String status;
        public int delayMinutes;

        public Schedule(int id, int busId, int routeId, Integer driverId, Integer conductorId,
                        String travelDate, String departureTime, String arrivalTime,
                        double fare, String status, int delayMinutes) {
            this.id = id;
            this.busId = busId;
            this.routeId = routeId;
            this.driverId = driverId;
            this.conductorId = conductorId;
            this.travelDate = travelDate;
            this.departureTime = departureTime;
            this.arrivalTime = arrivalTime;
            this.fare = fare;
            this.status = status;
            this.delayMinutes = delayMinutes;
        }
    }

    public static class Telemetry {
        public int scheduleId;
        public double currentLat;
        public double currentLng;
        public double progressPct;
        public double speedKmph;
        public int currentStopIndex;
        public String gpsStatus;
        public String lastUpdated;

        public Telemetry(int scheduleId, double currentLat, double currentLng, double progressPct,
                         double speedKmph, int currentStopIndex, String gpsStatus, String lastUpdated) {
            this.scheduleId = scheduleId;
            this.currentLat = currentLat;
            this.currentLng = currentLng;
            this.progressPct = progressPct;
            this.speedKmph = speedKmph;
            this.currentStopIndex = currentStopIndex;
            this.gpsStatus = gpsStatus;
            this.lastUpdated = lastUpdated;
        }
    }

    public static class Booking {
        public int id;
        public String pnr;
        public int scheduleId;
        public String passengerName;
        public int passengerAge;
        public String passengerGender;
        public String passengerPhone;
        public String passengerEmail;
        public List<String> seats;
        public double totalFare;
        public String paymentMethod;
        public String paymentStatus;
        public String transactionId;
        public String bookingStatus;
        public double refundAmount;
        public String refundStatus;
        public String cancellationReason;
        public String createdAt;
        public String cancelledAt;
    }

    public static class Notification {
        public String pnr;
        public String channel;
        public String recipient;
        public String message;
        public String sentAt;

        public Notification(String pnr, String channel, String recipient, String message, String sentAt) {
            this.pnr = pnr;
            this.channel = channel;
            this.recipient = recipient;
            this.message = message;
            this.sentAt = sentAt;
        }
    }

    public static class Feedback {
        public int id;
        public String pnr;
        public String passengerName;
        public String category;
        public int rating;
        public String comments;
        public String status;
        public String createdAt;

        public Feedback(int id, String pnr, String passengerName, String category, int rating, String comments, String status, String createdAt) {
            this.id = id;
            this.pnr = pnr;
            this.passengerName = passengerName;
            this.category = category;
            this.rating = rating;
            this.comments = comments;
            this.status = status;
            this.createdAt = createdAt;
        }
    }
}
