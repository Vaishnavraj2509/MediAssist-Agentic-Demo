import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DoctorLayout from "../components/layout/DoctorLayout.jsx";
import "../styles/doctor-dashboard.css";
import { formatDoctorAge, formatDoctorAppointmentTime, formatDoctorPersonName } from "../utils/doctorFormat.js";
import { getStoredDoctorName, getStoredDoctorSpecialization, setStoredDoctorIdentity, setStoredDoctorOnBreak } from "../utils/doctorSession.js";
import {
  getDoctorCurrentPatient,
  getDoctorDashboardSummary,
  getDoctorProfile,
  getDoctorTodayQueue,
  getDoctorUpcomingPatients,
  updateDoctorAvailability,
  updateDoctorProfile,
} from "../api/doctorApi.js";

const DOCTOR_NAV_ITEMS = ["Appointments", "Patient Queue", "All Patients"];

const formatTime = (date) =>
  date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

const getGreetingByHour = (date = new Date()) => {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good Morning";
  if (hour >= 12 && hour < 17) return "Good Afternoon";
  if (hour >= 17 && hour < 22) return "Good Evening";
  return "Good Evening";
};

const emptyProfileForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  specialization: "",
  licenseNumber: "",
  hospitalId: "",
  availabilitySchedule: "",
  highestQualification: "",
  educationDetails: "",
  certificationDetails: "",
  registrationCouncil: "",
  yearsOfExperience: "",
  hospitalName: "",
  hospitalAddress: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
};

function mapDoctorProfileForm(profile) {
  return {
    firstName: profile?.firstName || "",
    lastName: profile?.lastName || "",
    email: profile?.email || "",
    phone: profile?.phone || "",
    specialization: profile?.specialization || "",
    licenseNumber: profile?.licenseNumber || "",
    hospitalId: profile?.hospitalId || "",
    availabilitySchedule: profile?.availabilitySchedule || "",
    highestQualification: profile?.highestQualification || "",
    educationDetails: profile?.educationDetails || "",
    certificationDetails: profile?.certificationDetails || "",
    registrationCouncil: profile?.registrationCouncil || "",
    yearsOfExperience: profile?.yearsOfExperience != null ? String(profile.yearsOfExperience) : "",
    hospitalName: profile?.hospitalName || "",
    hospitalAddress: profile?.hospitalAddress || "",
    addressLine1: profile?.addressLine1 || "",
    addressLine2: profile?.addressLine2 || "",
    city: profile?.city || "",
    state: profile?.state || "",
    postalCode: profile?.postalCode || "",
    country: profile?.country || "",
  };
}

function mapQueuePatient(item) {
  if (!item) return null;
  return {
    id: item.patientId,
    queueId: item.queueId,
    queueNumber: item.queueNumber,
    name: formatDoctorPersonName(item.patientFirstName, item.patientLastName),
    firstName: item.patientFirstName,
    lastName: item.patientLastName,
    age: item.age,
    gender: item.gender || "-",
    complaint: item.chiefComplaint || "Medical cause not recorded yet.",
    time: formatDoctorAppointmentTime(item.scheduledTime),
    blood: item.bloodGroup || "-",
    status: item.status || "-",
  };
}

function isActiveStatus(status) {
  if (!status) return false;
  const normalized = String(status).toUpperCase();
  return normalized === "ASSIGNED" || normalized === "IN_PROGRESS" || normalized === "CONSULTING";
}

function isWaitingStatus(status) {
  if (!status) return false;
  const normalized = String(status).toUpperCase();
  return normalized === "JOINED" || normalized === "WAITING";
}

function isTerminalStatus(status) {
  if (!status) return false;
  const normalized = String(status).toUpperCase();
  return normalized === "COMPLETED" || normalized === "CANCELLED" || normalized === "NO_SHOW";
}

export default function DoctorDashboardPage({ theme: propTheme, onToggleTheme: propToggle }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [onBreak, setOnBreak] = useState(false);
  const [liveTime, setLiveTime] = useState(() => formatTime(new Date()));
  const [loading, setLoading] = useState(true);
  const [isBreakSaving, setIsBreakSaving] = useState(false);
  const [isProfileSaving, setIsProfileSaving] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState(null);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [profileForm, setProfileForm] = useState(emptyProfileForm);
  const [currentQueueItem, setCurrentQueueItem] = useState(null);
  const [upcomingItems, setUpcomingItems] = useState([]);
  const [todayQueue, setTodayQueue] = useState([]);
  const hasLoadedDashboardRef = useRef(false);
  const lastDashboardPayloadRef = useRef("");
  const [doctorName, setDoctorName] = useState(() => getStoredDoctorName());
  const [doctorSpecialization, setDoctorSpecialization] = useState(
    () => getStoredDoctorSpecialization("Specialization pending")
  );

  const greeting = useMemo(() => getGreetingByHour(new Date()), [liveTime]);

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveTime(formatTime(new Date()));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("voice-assistant-force-on"));
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard({ silent = false } = {}) {
      if (!silent) {
        setLoading(true);
      }
      try {
        const [summaryData, profileData, currentData, upcomingData, queueData] = await Promise.all([
          getDoctorDashboardSummary(),
          getDoctorProfile(),
          getDoctorCurrentPatient(),
          getDoctorUpcomingPatients(),
          getDoctorTodayQueue(),
        ]);

        if (cancelled) return;

        const nextPayload = JSON.stringify({
          summaryData,
          profileData,
          currentData,
          upcomingData: Array.isArray(upcomingData) ? upcomingData : [],
          queueData: Array.isArray(queueData) ? queueData : [],
        });

        if (silent && lastDashboardPayloadRef.current === nextPayload) {
          return;
        }

        lastDashboardPayloadRef.current = nextPayload;

        setSummary(summaryData);
        setDoctorProfile(profileData);
        setProfileForm(mapDoctorProfileForm(profileData));
        setOnBreak(profileData?.active === false);
        setStoredDoctorOnBreak(profileData?.active === false);
        setCurrentQueueItem(currentData);
        setUpcomingItems(Array.isArray(upcomingData) ? upcomingData : []);
        setTodayQueue(Array.isArray(queueData) ? queueData : []);
        if (profileData?.profileCompleted === false) {
          setIsProfileModalOpen(true);
        }

        if (summaryData?.doctorName) {
          setStoredDoctorIdentity({ doctorName: summaryData.doctorName });
          setDoctorName(summaryData.doctorName);
        }
        if (summaryData?.specialization) {
          setStoredDoctorIdentity({ doctorSpecialization: summaryData.specialization });
          setDoctorSpecialization(summaryData.specialization);
        }
        hasLoadedDashboardRef.current = true;
        setError("");
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Unable to load doctor dashboard");
        }
      } finally {
        if (!cancelled && !silent) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    const timer = window.setInterval(() => {
      loadDashboard({ silent: hasLoadedDashboardRef.current });
    }, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const handleBreakToggleChange = async (checked) => {
    const previousOnBreak = onBreak;
    setOnBreak(checked);
    setIsBreakSaving(true);
    try {
      const profile = await updateDoctorAvailability(!checked);
      setOnBreak(profile?.active === false);
      setStoredDoctorOnBreak(profile?.active === false);
      setError("");
    } catch (saveError) {
      setOnBreak(previousOnBreak);
      setError(saveError.message || "Unable to update break status");
    } finally {
      setIsBreakSaving(false);
    }
  };

  useEffect(() => {
    const handleVoiceNav = (event) => {
      const target = event?.detail?.item;
      if (target === "Appointments") navigate("/doctor/appointments");
      if (target === "Doctor Agent") navigate("/doctor/agent");
      if (target === "Patient Queue") navigate("/doctor/queue");
      if (target === "All Patients") navigate("/doctor/patients");
    };
    const handleBreakToggle = (event) => {
      const nextOnBreak = event?.detail?.onBreak;
      if (typeof nextOnBreak === "boolean" && nextOnBreak !== onBreak) {
        handleBreakToggleChange(nextOnBreak);
      }
    };
    window.addEventListener("doctor-dashboard-nav", handleVoiceNav);
    window.addEventListener("doctor-break-toggle", handleBreakToggle);
    return () => {
      window.removeEventListener("doctor-dashboard-nav", handleVoiceNav);
      window.removeEventListener("doctor-break-toggle", handleBreakToggle);
    };
  }, [navigate, onBreak]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const section = params.get("section");
    const breakMode = params.get("break");
    if (section) {
      const allowedSections = new Set([...DOCTOR_NAV_ITEMS, "Dashboard", "Doctor Agent"]);
      if (allowedSections.has(section)) {
        if (section === "Appointments" || section === "Dashboard") navigate("/doctor/appointments");
        if (section === "Doctor Agent") navigate("/doctor/agent");
        if (section === "Patient Queue") navigate("/doctor/queue");
        if (section === "All Patients") navigate("/doctor/patients");
      }
    }
    if (breakMode === "on" && !onBreak) {
      handleBreakToggleChange(true);
    } else if (breakMode === "off" && onBreak) {
      handleBreakToggleChange(false);
    }
  }, [location.search, navigate, onBreak]);

  const mappedQueue = todayQueue.map(mapQueuePatient).filter(Boolean);
  const activeQueue = mappedQueue.filter((patient) => !isTerminalStatus(patient.status));
  const mappedCurrent = mapQueuePatient(currentQueueItem);
  const activeConsultationPatient =
    mappedCurrent || activeQueue.find((patient) => isActiveStatus(patient.status)) || null;

  const waitingPatients = activeQueue.filter((patient) => !isActiveStatus(patient.status));
  const hasPatients = activeQueue.length > 0;
  const queueCompleted = hasPatients && !waitingPatients.some((patient) => isWaitingStatus(patient.status));
  const queueSummary = loading
    ? "Syncing live appointments"
    : hasPatients
      ? `${waitingPatients.length} waiting, ${summary?.completedTodayCount ?? 0} completed today`
      : "No patients scheduled yet";

  const queueRows = activeConsultationPatient
    ? [
        activeConsultationPatient,
        ...activeQueue.filter((patient) => patient.queueId !== activeConsultationPatient.queueId),
      ]
    : activeQueue;
  const dashboardQueueRows = queueRows.slice(0, 5);

  const getDisplayQueueNumber = (patient) => {
    if (!patient) return "-";
    const index = queueRows.findIndex((item) => item.queueId === patient.queueId);
    if (index >= 0) return index + 1;
    return patient.queueNumber ?? "-";
  };

  const fallbackUpcoming = mapQueuePatient(
    upcomingItems.find((item) => item.queueId !== activeConsultationPatient?.queueId)
  );

  const openPatientProfile = (patient) => {
    if (!patient?.id) return;
    navigate(`/doctor/patients/${patient.id}`, { state: { patient, origin: "queue" } });
  };

  const updateProfileField = (field) => (event) => {
    setProfileForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const validateProfileForm = () => {
    if (!profileForm.firstName.trim()) return "Please enter first name";
    if (!profileForm.lastName.trim()) return "Please enter last name";
    if (!profileForm.availabilitySchedule.trim()) return "Please enter availability schedule";
    if (!profileForm.highestQualification.trim()) return "Please enter highest qualification";
    if (!profileForm.educationDetails.trim()) return "Please enter education details";
    if (!profileForm.certificationDetails.trim()) return "Please enter certification details";
    if (!profileForm.yearsOfExperience.trim()) return "Please enter years of experience";
    if (!profileForm.hospitalName.trim()) return "Please enter hospital name";
    if (!profileForm.hospitalAddress.trim()) return "Please enter hospital address";
    if (!profileForm.addressLine1.trim()) return "Please enter address";
    if (!profileForm.city.trim()) return "Please enter city";
    if (!profileForm.state.trim()) return "Please enter state";
    if (!profileForm.postalCode.trim()) return "Please enter postal code";
    if (!profileForm.country.trim()) return "Please enter country";
    return "";
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    const validationError = validateProfileForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsProfileSaving(true);
    try {
      const savedProfile = await updateDoctorProfile({
        firstName: profileForm.firstName.trim(),
        lastName: profileForm.lastName.trim(),
        availabilitySchedule: profileForm.availabilitySchedule.trim(),
        highestQualification: profileForm.highestQualification.trim(),
        educationDetails: profileForm.educationDetails.trim(),
        certificationDetails: profileForm.certificationDetails.trim(),
        registrationCouncil: profileForm.registrationCouncil.trim(),
        yearsOfExperience: Number(profileForm.yearsOfExperience),
        hospitalName: profileForm.hospitalName.trim(),
        hospitalAddress: profileForm.hospitalAddress.trim(),
        addressLine1: profileForm.addressLine1.trim(),
        addressLine2: profileForm.addressLine2.trim(),
        city: profileForm.city.trim(),
        state: profileForm.state.trim(),
        postalCode: profileForm.postalCode.trim(),
        country: profileForm.country.trim(),
      });

      const fullName = `${savedProfile.firstName || ""} ${savedProfile.lastName || ""}`.trim() || "Doctor";
      setDoctorProfile(savedProfile);
      setProfileForm(mapDoctorProfileForm(savedProfile));
      setDoctorName(fullName);
      setDoctorSpecialization(savedProfile.specialization || "Specialization pending");
      setStoredDoctorIdentity({
        doctorName: fullName,
        doctorSpecialization: savedProfile.specialization || "",
      });
      setIsProfileModalOpen(false);
      setError("");
    } catch (saveError) {
      setError(saveError.message || "Unable to save doctor profile");
    } finally {
      setIsProfileSaving(false);
    }
  };

  return (
    <DoctorLayout
      showNavbar
      theme={propTheme}
      onToggleTheme={propToggle}
      activeItem="Appointments"
      waitingCount={summary?.waitingNowCount ?? waitingPatients.length}
      onBreak={onBreak}
      doctorName={doctorName}
      doctorSpecialization={doctorSpecialization}
    >
      <main className="dash-main">
          <div className="dash-topbar">
            <div>
              <div className="session-pill"><span className="dot dot-green" />Active Session</div>
              <div className="dash-greeting">{greeting}, {doctorName}</div>
              <div className="dash-subline">
                <div className={`dash-sub ${onBreak ? "is-hidden" : ""}`}>{doctorSpecialization}</div>
                <div className={`dash-break-inline-status ${onBreak ? "is-visible" : ""}`}>
                  <span className="dash-break-dot" />
                  <span className="dash-break-label">On Break</span>
                  <span className="dash-break-sep"> | </span>
                  <span className="dash-break-meta">Queue paused | Patients notified</span>
                </div>
              </div>
            </div>
            <div className="dash-top-actions">
              <div className="time-chip">
                <svg className="icon-sm" viewBox="0 0 24 24" fill="none" stroke="var(--blue-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>{liveTime}</span>
              </div>
              <div className="break-toggle break-toggle-inline">
                <span>{isBreakSaving ? "Saving..." : onBreak ? "On Break" : "Take Break"}</span>
                <label className="toggle-switch">
                  <input type="checkbox" checked={onBreak} disabled={isBreakSaving} onChange={(e) => handleBreakToggleChange(e.target.checked)} />
                  <span className="toggle-slider" />
                </label>
              </div>
              {propToggle ? (
                <button
                  type="button"
                  className="dash-icon-btn"
                  onClick={propToggle}
                  aria-label="Toggle theme"
                >
                  {propTheme === "light" ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="theme-sun-icon">
                      <path
                        d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                      <circle
                        cx="12"
                        cy="12"
                        r="4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                </button>
              ) : null}
            </div>
          </div>

          {error ? <div className="form-error">{error}</div> : null}

          <div className="stat-strip stat-strip-compact">
            <div className="stat-tile">
              <div className="stat-kicker">Queue</div>
              <div className="stat-value">{loading ? "..." : summary?.todayQueueCount ?? queueRows.length}</div>
              <div className="stat-label">Today's Queue</div>
            </div>
            <div className="stat-tile">
              <div className="stat-kicker">Live</div>
              <div className="stat-value stat-green">{loading ? "..." : summary?.waitingNowCount ?? waitingPatients.length}</div>
              <div className="stat-label">Waiting Now</div>
            </div>
            <div className="stat-tile">
              <div className="stat-kicker">Today</div>
              <div className="stat-value stat-purple">{loading ? "..." : summary?.completedTodayCount ?? 0}</div>
              <div className="stat-label">Total Completed</div>
            </div>
          </div>

          <div className="doctor-main-split">
            <section className="card doctor-queue-card">
              <div className="doctor-queue-head">
                <div>
                  <h2 className="queue-title">Today&apos;s Patient Queue</h2>
                  <div className="doctor-queue-subtitle">{queueSummary}</div>
                </div>
                <div className="doctor-live-pill"><span className="dot dot-green" />Live Queue</div>
              </div>

              <div className="doctor-queue-list">
                {!hasPatients && !loading ? (
                  <div className="doctor-queue-empty">
                    <div className="doctor-queue-empty-visual" aria-hidden="true">
                      <div className="doctor-queue-empty-orb" />
                      <svg viewBox="0 0 320 220" className="doctor-empty-illustration">
                        <rect x="78" y="36" width="164" height="136" rx="20" fill="rgba(255,255,255,0.94)" stroke="rgba(37,99,235,0.14)" />
                        <rect x="96" y="60" width="128" height="12" rx="6" fill="#c7d7fe" />
                        <rect x="96" y="84" width="92" height="10" rx="5" fill="#dbe6ff" />
                        <rect x="96" y="104" width="118" height="10" rx="5" fill="#e7efff" />
                        <rect x="96" y="132" width="74" height="22" rx="11" fill="#1d4ed8" opacity="0.94" />
                        <circle cx="227" cy="152" r="24" fill="#dce9ff" />
                        <path d="M212 154l9 8 18-21" fill="none" stroke="#2563eb" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                        <circle cx="88" cy="148" r="30" fill="#eef4ff" />
                        <path d="M73 148h30M88 133v30" stroke="#93b4ff" strokeWidth="6" strokeLinecap="round" />
                      </svg>
                    </div>
                    <div className="doctor-queue-empty-copy">
                      <div className="doctor-queue-empty-eyebrow">Reception-ready</div>
                      <h3>No patients in queue</h3>
                      <p>Your appointment board is clear for now. New arrivals will appear here instantly with the same live ordering.</p>
                    </div>
                  </div>
                ) : queueCompleted && !loading ? (
                  <div className="doctor-queue-empty doctor-queue-empty-compact">
                    <div className="doctor-queue-empty-copy">
                      <div className="doctor-queue-empty-eyebrow">All set</div>
                      <h3>Queue completed</h3>
                      <p>No waiting patients right now. The next arrival will surface here automatically.</p>
                    </div>
                  </div>
                ) : (
                  dashboardQueueRows.map((patient, index) => {
                    const isActive = !!activeConsultationPatient && patient.queueId === activeConsultationPatient.queueId;
                    return (
                      <div key={patient.queueId || patient.id} className={`doctor-queue-row ${isActive ? "active" : ""}`}>
                        <div className="doctor-queue-row-leading">
                          <div className={`q-num ${isActive ? "q-active" : ""}`}>{index + 1}</div>
                          <div className={`doctor-row-status-mark ${isActive ? "is-active" : isWaitingStatus(patient.status) ? "is-waiting" : "is-passive"}`} />
                        </div>
                        <div className="q-info">
                          <div className="q-name">{patient.name}</div>
                          <div className="q-meta-row">
                            <span>{formatDoctorAge(patient.age)}</span>
                            <span>{patient.gender}</span>
                            <span>{patient.time}</span>
                            <span>{patient.blood}</span>
                          </div>
                          <div className="q-detail">{patient.complaint}</div>
                        </div>
                        <div className="q-actions">
                          {isActive ? (
                            <>
                              <span className="badge badge-blue">In Progress</span>
                              <button className="q-btn q-btn-primary" onClick={() => navigate(`/doctor/patients/${patient.id}/consultation`, { state: { patient } })}>Open Mode</button>
                            </>
                          ) : (
                            <>
                              <span className="badge badge-amber">{isWaitingStatus(patient.status) ? "Waiting" : patient.status}</span>
                              <button className="q-btn q-btn-ghost" onClick={() => openPatientProfile(patient)}>View</button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                {loading ? <div className="doctor-queue-more">Loading queue...</div> : null}
              </div>
            </section>

            {activeConsultationPatient ? (
              <section className="current-patient-card doctor-now-card">
                <div className="cp-panel-head">
                  <div className="cp-label">Now Consulting</div>
                  <div className="cp-panel-badge">Queue #{getDisplayQueueNumber(activeConsultationPatient)}</div>
                </div>
                <div className="cp-name">{activeConsultationPatient.name}</div>
                <div className="cp-meta-grid">
                  <div className="cp-meta-chip"><span>Age</span><strong>{formatDoctorAge(activeConsultationPatient.age)}</strong></div>
                  <div className="cp-meta-chip"><span>Gender</span><strong>{activeConsultationPatient.gender}</strong></div>
                  <div className="cp-meta-chip"><span>Time</span><strong>{activeConsultationPatient.time}</strong></div>
                  <div className="cp-meta-chip"><span>Blood</span><strong>{activeConsultationPatient.blood}</strong></div>
                </div>
                <div className="cp-complaint">
                  <strong>Medical Cause:</strong>
                  <br />
                  {activeConsultationPatient.complaint}
                </div>
                <div className="cp-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => openPatientProfile(activeConsultationPatient)}>View Profile</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/doctor/patients/${activeConsultationPatient.id}/consultation`, { state: { patient: activeConsultationPatient } })}>Open Mode</button>
                </div>
              </section>
            ) : fallbackUpcoming ? (
              <section className="current-patient-card doctor-now-card">
                <div className="cp-panel-head">
                  <div className="cp-label">Next Patient</div>
                  <div className="cp-panel-badge">Queue #{getDisplayQueueNumber(fallbackUpcoming)}</div>
                </div>
                <div className="cp-name">{fallbackUpcoming.name}</div>
                <div className="cp-meta-grid">
                  <div className="cp-meta-chip"><span>Age</span><strong>{formatDoctorAge(fallbackUpcoming.age)}</strong></div>
                  <div className="cp-meta-chip"><span>Gender</span><strong>{fallbackUpcoming.gender}</strong></div>
                  <div className="cp-meta-chip"><span>Time</span><strong>{fallbackUpcoming.time}</strong></div>
                  <div className="cp-meta-chip"><span>Blood</span><strong>{fallbackUpcoming.blood}</strong></div>
                </div>
                <div className="cp-complaint">
                  <strong>Medical Cause:</strong>
                  <br />
                  {fallbackUpcoming.complaint}
                </div>
                <div className="cp-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => openPatientProfile(fallbackUpcoming)}>View Profile</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/doctor/patients/${fallbackUpcoming.id}/consultation`, { state: { patient: fallbackUpcoming } })}>Open Mode</button>
                </div>
              </section>
            ) : (
              <section className="card doctor-now-card doctor-now-card-empty">
                <div className="doctor-now-empty">
                  <div className="doctor-now-empty-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="4" y="5" width="16" height="14" rx="4" />
                      <path d="M8 10h8M8 14h5" />
                    </svg>
                  </div>
                  <div className="cp-label">Consultation Panel</div>
                  <div className="cp-name">No active consultation</div>
                  <div className="cp-empty-copy">Select a patient from today&apos;s queue to begin consulting. This panel will switch to the live patient context instantly.</div>
                </div>
              </section>
            )}
          </div>
      </main>
    </DoctorLayout>
  );
}
