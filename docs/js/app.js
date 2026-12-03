/** Application entry point: tab navigation and demo reset. */

import { apiFetch, showToast } from "./api.js";
import { generateAdminReport, initAdmin, loadAdminData } from "./admin.js";
import { executeSearch, initPassenger, loadBookingsList, loadFeedbackList, loadTrackingList, refreshSearchMeta } from "./passenger.js";

function switchMainTab(tabName) {
  document.querySelectorAll(".nav-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `tab-${tabName}`);
  });

  const badge = document.getElementById("role-badge");
  badge.textContent = tabName === "admin" ? "Administrator View" : "Passenger View";

  if (tabName === "bookings") {
    loadBookingsList();
  } else if (tabName === "tracking") {
    loadTrackingList();
  } else if (tabName === "feedback") {
    loadFeedbackList();
  } else if (tabName === "admin") {
    loadAdminData();
    generateAdminReport();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchMainTab(btn.dataset.tab));
  });

  document.getElementById("btn-reset-demo").addEventListener("click", async () => {
    try {
      await apiFetch("/api/admin/reset-demo", { method: "POST", body: JSON.stringify({}) });
      showToast("Demo data reset to initial state.", "ok");
      await refreshSearchMeta();
      await executeSearch();
      await loadBookingsList();
      await loadTrackingList();
      await loadFeedbackList();
      await loadAdminData();
    } catch (err) {
      showToast(err.message, "err");
    }
  });

  initPassenger();
  initAdmin();
});
