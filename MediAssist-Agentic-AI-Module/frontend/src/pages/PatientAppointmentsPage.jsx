import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientLayout from "../components/layout/PatientLayout.jsx";
import { cancelQueue, getPatientAppointments } from "../api/queueApi.js";
import { formatDate, formatTime, formatTimeRange } from "../utils/queueFormat.js";
import { logoutUser } from "../utils/session.js";
import { getLabel, getLanguageFromStorage, normalizeLanguage } from "../utils/patientI18n.js";
import { getPatientNavItems, PATIENT_NAV_ROUTES, PATIENT_SIDEBAR_ICONS } from "../utils/patientSidebar.jsx";
import "../styles/dashboard.css";
import "../styles/patient-appointments.css";

function syncPrimaryQueueData(appointments) {
  const primary = appointments.find((item) => item.active) || null;
  if (primary) {
    localStorage.setItem("queueData", JSON.stringify(primary));
  } else {
    localStorage.removeItem("queueData");
  }
}

export default function PatientAppointmentsPage({ language }) {
  const navigate = useNavigate();
  const currentLanguage = normalizeLanguage(language || getLanguageFromStorage());
  const patientName = localStorage.getItem("patientName") || getLabel(currentLanguage, "common", "patientFallback");
  const hospitalId = localStorage.getItem("hospitalId") || "org-001";
  const [activeItem, setActiveItem] = useState("All Appointments");
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [appointmentToCancel, setAppointmentToCancel] = useState(null);
  const [cancellingAppointmentId, setCancellingAppointmentId] = useState("");

  const tn = (key) => getLabel(currentLanguage, "nav", key);
  const tc = (key) => getLabel(currentLanguage, "common", key);
  const patientId = localStorage.getItem("patientId") || "";
  const patientIdLabel = patientId ? `Patient #${patientId}` : tc("patientIdUnavailable");

  const navItems = getPatientNavItems(currentLanguage);
  const icons = PATIENT_SIDEBAR_ICONS;

  const loadPageData = async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    try {
      const appointmentData = await getPatientAppointments(hospitalId);
      setAppointments(appointmentData.appointments || []);
      syncPrimaryQueueData(appointmentData.appointments || []);
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Unable to load appointments");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadPageData();
  }, []);

  const handleNavClick = (item) => {
    setActiveItem(item.label);
    const route = PATIENT_NAV_ROUTES[item.label];
    if (route) {
      navigate(route);
    }
  };

  const handleCancel = async (appointment) => {
    if (!appointment?.queueId || !appointment?.canCancel) {
      return;
    }

    try {
      setCancellingAppointmentId(appointment.queueId);
      await cancelQueue(appointment.queueId, hospitalId);
      setSuccess(`Cancelled appointment with ${appointment.doctorName}.`);
      setError("");
      setAppointmentToCancel(null);
      await loadPageData({ silent: true });
    } catch (cancelError) {
      setError(cancelError.message || "Unable to cancel appointment");
      setSuccess("");
    } finally {
      setCancellingAppointmentId("");
    }
  };

  const handleViewPrescription = (appointment) => {
    const prescriptionLines = Array.isArray(appointment.prescriptions)
      ? appointment.prescriptions
        .map((item) => [item?.name, item?.dosage, item?.frequency, item?.duration].filter(Boolean).join(" - "))
        .filter(Boolean)
      : [];

    setSelectedPrescription({
      appointment,
      diagnosis: appointment.diagnosis || "Not available",
      prescription: prescriptionLines.length
        ? prescriptionLines.join("\n")
        : "Prescription details are not available for this completed appointment yet.",
      followUpInstructions: appointment.followUpInstructions || "",
    });
  };

  return (
    <PatientLayout
      patientName={patientName}
      patientIdLabel={patientIdLabel}
      navItems={navItems}
      activeItem={activeItem}
      onNavClick={handleNavClick}
      onSignOut={() => logoutUser("patient")}
      icons={icons}
      mainLabel={tc("main")}
      notificationLabel={tc("notifications")}
      signOutLabel={tc("signOut")}
      className="patient-appointments-page"
    >
      <main className="patient-appointments-shell">
        <section className="patient-appointments-hero card">
          <div>
            <div className="patient-appointments-kicker">Appointments</div>
            <h1>All booked appointments</h1>
            <p>Review every appointment you have booked in one place.</p>
          </div>
          <div className="patient-appointments-actions">
            <button type="button" className="btn btn-primary btn-sm patient-appointments-action-btn" onClick={() => navigate("/scan")}>
              Book New Appointment
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm patient-appointments-icon-btn patient-appointments-refresh"
              onClick={() => loadPageData({ silent: true })}
              disabled={refreshing}
              aria-label={refreshing ? "Refreshing appointments" : "Refresh appointments"}
              title={refreshing ? "Refreshing..." : "Refresh"}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <polyline points="21 3 21 9 15 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </section>

        {error ? <div className="patient-appointments-banner error">{error}</div> : null}
        {success ? <div className="patient-appointments-banner success">{success}</div> : null}

        <section className="card patient-history-card">
          <div className="patient-section-head">
            <div>
              <span className="patient-section-kicker">List</span>
              <h2>All Booked Appointments</h2>
            </div>
            <span className="badge badge-blue">{appointments.length} total</span>
          </div>

          {loading ? (
            <div className="patient-empty-state">Loading appointments...</div>
          ) : appointments.length === 0 ? (
            <div className="patient-empty-state">No booked appointments found.</div>
          ) : (
            <div className="patient-history-table-wrap">
              <table className="patient-history-table">
                <thead>
                  <tr>
                    <th>Doctor</th>
                    <th>Department</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th>Reference</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((appointment) => (
                    <tr key={appointment.appointmentId}>
                      <td data-label="Doctor">{appointment.doctorName}</td>
                      <td data-label="Department">{appointment.department || "General Medicine"}</td>
                      <td data-label="Date">{formatDate(appointment.estimatedStartTime || appointment.scheduledTime)}</td>
                      <td data-label="Time">{appointment.estimatedStartTime || appointment.scheduledTime ? formatTimeRange(appointment.estimatedStartTime || appointment.scheduledTime, appointment.estimatedEndTime || appointment.scheduledTime) : "--:--"}</td>
                      <td data-label="Status">{appointment.status || appointment.queueStatus || "Recorded"}</td>
                      <td data-label="Reference">{appointment.appointmentNumber || appointment.appointmentId}</td>
                      <td data-label="Action">
                        {String(appointment.status || appointment.queueStatus || "").toUpperCase() === "COMPLETED" ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm patient-appointments-icon-btn"
                            onClick={() => handleViewPrescription(appointment)}
                            aria-label={`View prescription for ${appointment.doctorName}`}
                            title="View prescription"
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
                              <path d="M12 10v6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                              <circle cx="12" cy="7.25" r="1" fill="currentColor" />
                            </svg>
                          </button>
                        ) : appointment.canCancel ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm patient-appointments-icon-btn patient-cancel-btn"
                            onClick={() => {
                              setSuccess("");
                              setError("");
                              setAppointmentToCancel(appointment);
                            }}
                            aria-label={`Cancel appointment with ${appointment.doctorName}`}
                            title="Cancel appointment"
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M3 6h18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                              <path d="M8 6V4h8v2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M19 6l-1 14H6L5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              <path d="M10 11v6M14 11v6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {selectedPrescription ? (
          <div className="patient-prescription-modal-backdrop" onClick={() => setSelectedPrescription(null)}>
            <div className="card patient-prescription-modal" onClick={(event) => event.stopPropagation()}>
              <div className="patient-section-head">
                <div>
                  <span className="patient-section-kicker">Prescription</span>
                  <h2>{selectedPrescription.appointment.doctorName}</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm patient-appointments-icon-btn"
                  onClick={() => setSelectedPrescription(null)}
                  aria-label="Close prescription"
                  title="Close"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              <div className="patient-prescription-meta">
                <div><span>Department</span><strong>{selectedPrescription.appointment.department || "General Medicine"}</strong></div>
                <div><span>Date</span><strong>{formatDate(selectedPrescription.appointment.estimatedStartTime || selectedPrescription.appointment.scheduledTime)}</strong></div>
                <div><span>Time</span><strong>{formatTimeRange(selectedPrescription.appointment.estimatedStartTime || selectedPrescription.appointment.scheduledTime, selectedPrescription.appointment.estimatedEndTime || selectedPrescription.appointment.scheduledTime)}</strong></div>
                <div><span>Reference</span><strong>{selectedPrescription.appointment.appointmentNumber || selectedPrescription.appointment.appointmentId}</strong></div>
              </div>

              <div className="patient-prescription-block">
                <span>Diagnosis</span>
                <p>{selectedPrescription.diagnosis}</p>
              </div>

              <div className="patient-prescription-block">
                <span>Prescription</span>
                <p>{selectedPrescription.prescription}</p>
              </div>

              {selectedPrescription.followUpInstructions ? (
                <div className="patient-prescription-block">
                  <span>Follow-up</span>
                  <p>{selectedPrescription.followUpInstructions}</p>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {appointmentToCancel ? (
          <div className="patient-prescription-modal-backdrop" onClick={() => setAppointmentToCancel(null)}>
            <div className="card patient-cancel-confirm-modal" onClick={(event) => event.stopPropagation()}>
              <div className="patient-cancel-confirm-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M12 9v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <circle cx="12" cy="16.5" r="0.8" fill="currentColor" />
                </svg>
              </div>

              <div className="patient-cancel-confirm-copy">
                <span className="patient-section-kicker">Cancel Appointment</span>
                <h2>Do you want to cancel this appointment?</h2>
                <p>This will remove the booking from your appointments list and may require a new slot if you book again.</p>
              </div>

              <div className="patient-cancel-confirm-details">
                <div><span>Doctor</span><strong>{appointmentToCancel.doctorName || "Not assigned"}</strong></div>
                <div><span>Department</span><strong>{appointmentToCancel.department || "General Medicine"}</strong></div>
                <div><span>Date</span><strong>{formatDate(appointmentToCancel.estimatedStartTime || appointmentToCancel.scheduledTime)}</strong></div>
                <div><span>Time</span><strong>{formatTimeRange(appointmentToCancel.estimatedStartTime || appointmentToCancel.scheduledTime, appointmentToCancel.estimatedEndTime || appointmentToCancel.scheduledTime)}</strong></div>
              </div>

              <div className="patient-cancel-confirm-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setAppointmentToCancel(null)}
                  disabled={cancellingAppointmentId === appointmentToCancel.queueId}
                >
                  Keep Appointment
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm patient-cancel-confirm-danger"
                  onClick={() => handleCancel(appointmentToCancel)}
                  disabled={cancellingAppointmentId === appointmentToCancel.queueId}
                >
                  {cancellingAppointmentId === appointmentToCancel.queueId ? "Cancelling..." : "Yes, Cancel It"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </PatientLayout>
  );
}
