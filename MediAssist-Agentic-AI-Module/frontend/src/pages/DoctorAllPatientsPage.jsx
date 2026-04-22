import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import DoctorLayout from "../components/layout/DoctorLayout.jsx";
import "../styles/doctor-dashboard.css";
import "../styles/doctor-all-patients.css";
import { getDoctorMedicalHistory, getDoctorPatientProfile, getDoctorPatients } from "../api/doctorApi.js";

const PAGE_SIZE = 8;
const SKELETON_ROWS = 6;
const DEBOUNCE_MS = 300;
const REFRESH_SPIN_MIN_MS = 700;

function fallback(value, defaultValue = "N/A") {
  if (value === null || value === undefined) return defaultValue;
  const text = String(value).trim();
  return text ? text : defaultValue;
}

function formatDate(value) {
  if (!value) return "N/A";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "N/A" : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function toSortableTimestamp(value) {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (!parts.length) return "NA";
  return parts.map((part) => part[0]?.toUpperCase() || "").join("");
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M2.8 12s3.3-5.6 9.2-5.6 9.2 5.6 9.2 5.6-3.3 5.6-9.2 5.6S2.8 12 2.8 12Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M8 3.8h5.7l4.5 4.5v11.9a1.8 1.8 0 0 1-1.8 1.8H8a1.8 1.8 0 0 1-1.8-1.8V5.6A1.8 1.8 0 0 1 8 3.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M13.7 3.8v4.6h4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9.5 12.2h5M9.5 15.8h5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M20 20l-3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function formatDateTime(value) {
  if (!value) return "N/A";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "N/A" : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function normalizePatient(row) {
  const firstName = row?.firstName || row?.patientFirstName || "";
  const lastName = row?.lastName || row?.patientLastName || "";
  const fullName = `${firstName} ${lastName}`.trim() || row?.name || "N/A";
  return {
    id: row?.patientId ?? row?.id ?? null,
    name: fullName,
    age: row?.age ?? "--",
    gender: row?.gender ?? "--",
    phone: row?.phone ?? "--",
    lastVisit: row?.lastVisit ?? row?.scheduledTime ?? row?.joinedAt ?? null,
  };
}

function parsePatientsResponse(data) {
  if (Array.isArray(data)) {
    return {
      items: data.map(normalizePatient),
      totalPages: 1,
      totalElements: data.length,
      page: 0,
      size: data.length,
    };
  }

  const content = Array.isArray(data?.content)
    ? data.content
    : Array.isArray(data?.items)
      ? data.items
      : [];

  return {
    items: content.map(normalizePatient),
    totalPages: Number(data?.totalPages ?? 1),
    totalElements: Number(data?.totalElements ?? content.length),
    page: Number(data?.number ?? data?.page ?? 0),
    size: Number(data?.size ?? content.length),
  };
}

export default function DoctorAllPatientsPage({ theme: propTheme, onToggleTheme: propToggle }) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState({ items: [], totalPages: 1, totalElements: 0, page: 0, size: PAGE_SIZE });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [activeProfileId, setActiveProfileId] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileData, setProfileData] = useState(null);
  const [openingProfileId, setOpeningProfileId] = useState(null);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setPage(0);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [searchTerm]);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDoctorPatients({ search: debouncedSearch, page, size: PAGE_SIZE });
      setResult(parsePatientsResponse(data));
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Unable to load patients");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    const startedAt = Date.now();
    try {
      await fetchPatients();
    } finally {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, REFRESH_SPIN_MIN_MS - elapsed);
      window.setTimeout(() => setRefreshing(false), remaining);
    }
  }, [fetchPatients, refreshing]);

  const openProfileModal = useCallback(async (patientId) => {
    if (!patientId || profileLoading || openingProfileId === patientId) return;
    setOpeningProfileId(patientId);
    setProfileModalOpen(true);
    setActiveProfileId(patientId);
    setProfileLoading(true);
    setProfileData(null);
    setProfileError("");
    try {
      const [profile, history] = await Promise.all([
        getDoctorPatientProfile(patientId),
        getDoctorMedicalHistory(patientId).catch(() => ({ labReports: [] })),
      ]);
      setProfileData({ ...profile, labReports: history?.labReports || [] });
    } catch (loadError) {
      setProfileError(loadError.message || "Unable to load profile");
    } finally {
      setProfileLoading(false);
      setOpeningProfileId(null);
    }
  }, [openingProfileId, profileLoading]);

  useEffect(() => {
    if (!profileModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setProfileModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    closeButtonRef.current?.focus();
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [profileModalOpen]);

  const rows = result.items;
  const sortedRows = useMemo(() => {
    const copy = [...rows];
    if (sortBy === "az") {
      copy.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" }));
      return copy;
    }
    if (sortBy === "za") {
      copy.sort((a, b) => String(b.name || "").localeCompare(String(a.name || ""), undefined, { sensitivity: "base" }));
      return copy;
    }
    copy.sort((a, b) => toSortableTimestamp(b.lastVisit) - toSortableTimestamp(a.lastVisit));
    return copy;
  }, [rows, sortBy]);
  const visibleRows = useMemo(() => sortedRows.slice(0, PAGE_SIZE), [sortedRows]);

  const hasNoPatients = !loading && !error && !debouncedSearch && rows.length === 0;
  const hasNoResults = !loading && !error && !!debouncedSearch && rows.length === 0;
  const showCards = !error && !hasNoPatients && !hasNoResults;
  const showPagination = showCards && !loading && rows.length > 0;
  const totalPages = Number.isFinite(result.totalPages) && result.totalPages > 0 ? result.totalPages : 1;
  const currentPage = Number.isFinite(result.page) && result.page >= 0 ? result.page : 0;
  const canPrev = currentPage > 0 && !loading;
  const canNext = currentPage + 1 < totalPages && !loading;

  return (
    <>
      <DoctorLayout
        showNavbar
        theme={propTheme}
        onToggleTheme={propToggle}
        activeItem="All Patients"
      >
        <main className="dash-main">
          <section className="card all-patients-card">
            <div className="all-patients-header">
              <div className="all-patients-heading">
                <div className="doctor-live-pill all-patients-live-pill"><span className="dot dot-green" />Patient Directory</div>
                <div className="all-patients-title-row">
                  <h1 className="all-patients-title">All Patients</h1>
                  <div className="all-patients-actions">
                    <label className="all-patients-search-wrap">
                      <span className="all-patients-input-icon"><SearchIcon /></span>
                      <input
                        className="all-patients-search"
                        placeholder="Search by patient name"
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                        aria-label="Search patients by name"
                      />
                    </label>
                    <select
                      className="all-patients-sort"
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}
                      aria-label="Sort patients"
                    >
                      <option value="recent">Recent</option>
                      <option value="az">A-Z</option>
                      <option value="za">Z-A</option>
                    </select>
                    <button
                      type="button"
                      className={`btn btn-ghost btn-sm all-patients-refresh-btn ${refreshing ? "is-loading" : ""}`}
                      onClick={handleRefresh}
                      aria-disabled={refreshing ? "true" : "false"}
                      aria-label={refreshing ? "Refreshing patients" : "Refresh patients"}
                      title={refreshing ? "Refreshing patients" : "Refresh patients"}
                    >
                      <RefreshCw className={`all-patients-refresh-glyph ${refreshing ? "is-spinning" : ""}`} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p className="all-patients-subtitle">Patients who consulted with you</p>
              </div>
            </div>

            {error ? (
              <div className="all-patients-error">
                <p>Failed to load patients. Please try again.</p>
                <button type="button" className="btn btn-ghost btn-sm" onClick={fetchPatients}>Retry</button>
              </div>
            ) : null}

            {showCards ? (
              <div className="all-patients-grid" aria-busy={loading ? "true" : "false"}>
                {loading
                  ? Array.from({ length: SKELETON_ROWS }).map((_, index) => (
                      <article key={`skeleton-${index}`} className="doctor-queue-row all-patients-row-skeleton">
                        <div className="q-num all-patients-skeleton-pulse" />
                        <div className="q-info" style={{ flex: 1 }}>
                          <div className="all-patients-line lg all-patients-skeleton-pulse" />
                          <div className="all-patients-line md all-patients-skeleton-pulse" />
                        </div>
                        <div className="all-patients-line btn all-patients-skeleton-pulse" />
                      </article>
                    ))
                  : visibleRows.map((row) => (
                      <article key={row.id || row.name} className="doctor-queue-row all-patients-row">
                        <div className="doctor-queue-row-leading">
                          <div className="q-num all-patients-q-num">{getInitials(row.name)}</div>
                          <div className="doctor-row-status-mark is-passive" />
                        </div>
                        <div className="q-info all-patients-info">
                          <div className="all-patients-topline">
                            <div className="q-name">{fallback(row.name)}</div>
                          </div>
                          <div className="all-patients-detail-grid">
                            <div className="all-patients-detail-item">
                              <span>Gender</span>
                              <strong>{fallback(row.gender, "--")}</strong>
                            </div>
                            <div className="all-patients-detail-item">
                              <span>Age</span>
                              <strong>{fallback(row.age, "--")}</strong>
                            </div>
                            <div className="all-patients-detail-item">
                              <span>Phone</span>
                              <strong>{fallback(row.phone, "--")}</strong>
                            </div>
                            <div className="all-patients-detail-item">
                              <span>Last Visit</span>
                              <strong>{formatDate(row.lastVisit)}</strong>
                            </div>
                          </div>
                        </div>
                        <div className="all-patients-actions-rail">
                          <button
                            type="button"
                            className="all-patients-action-btn secondary"
                            onClick={() => openProfileModal(row.id)}
                            disabled={!row.id}
                          >
                            <EyeIcon />
                            <span>Preview</span>
                          </button>
                          <button
                            type="button"
                            className="all-patients-action-btn primary"
                            onClick={() => navigate(`/doctor/patients/${row.id}`, { state: { patient: row, origin: "patients" } })}
                            disabled={!row.id}
                          >
                            <FileIcon />
                            <span>View Profile</span>
                          </button>
                        </div>
                      </article>
                    ))}
              </div>
            ) : null}

            {hasNoPatients ? (
              <div className="all-patients-empty">
                <h3>No patients yet</h3>
                <p>Patients will appear after your first consultation</p>
              </div>
            ) : null}

            {hasNoResults ? (
              <div className="all-patients-empty">
                <h3>No matching patients found</h3>
              </div>
            ) : null}

            {showPagination ? (
              <div className="all-patients-pagination">
                <span>Page {currentPage + 1} of {totalPages}</span>
                <div className="all-patients-pagination-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm all-patients-page-btn"
                    disabled={!canPrev}
                    onClick={() => setPage(Math.max(0, currentPage - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm all-patients-page-btn"
                    disabled={!canNext}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </main>
      </DoctorLayout>

      {profileModalOpen ? (
        <div className="all-patients-modal-backdrop" onClick={() => setProfileModalOpen(false)}>
          <div
            className="all-patients-modal card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-profile-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="all-patients-modal-head">
              <h2 id="patient-profile-title">Patient Profile</h2>
              <button ref={closeButtonRef} type="button" className="btn btn-ghost btn-sm" onClick={() => setProfileModalOpen(false)}>
                Close
              </button>
            </div>

            {profileLoading ? <div className="all-patients-skeleton modal" /> : null}
            {!profileLoading && profileError ? (
              <div className="all-patients-state">
                <p>{profileError}</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openProfileModal(activeProfileId)}>Retry</button>
              </div>
            ) : null}

            {!profileLoading && !profileError && profileData ? (
              <div className="all-patients-profile-grid">
                <div><span>Name</span><strong>{fallback(`${profileData.firstName || ""} ${profileData.lastName || ""}`.trim())}</strong></div>
                <div><span>Age</span><strong>{fallback(profileData.age, "--")}</strong></div>
                <div><span>Gender</span><strong>{fallback(profileData.gender, "--")}</strong></div>
                <div><span>Phone</span><strong>{fallback(profileData.phone)}</strong></div>
                <div><span>Email</span><strong>{fallback(profileData.email)}</strong></div>
                <div><span>Blood Group</span><strong>{fallback(profileData.bloodGroup, "--")}</strong></div>
                <div><span>Queue Status</span><strong>{fallback(profileData.queueStatus, "--")}</strong></div>
                <div><span>Last Visit</span><strong>{formatDate(profileData.scheduledTime)}</strong></div>
                <div className="full"><span>Medical Cause</span><strong>{fallback(profileData.chiefComplaint, "--")}</strong></div>
                <div className="full"><span>Address</span><strong>{fallback(profileData.address)}</strong></div>
                <div className="full"><span>Allergies</span><strong>{fallback(profileData.allergies, "--")}</strong></div>
              </div>
            ) : null}

            {!profileLoading && !profileError && profileData ? (
              <div className="all-patients-labs-section">
                <div className="all-patients-labs-head">
                  <h3>Lab Reports</h3>
                  <span>{Array.isArray(profileData.labReports) ? profileData.labReports.length : 0} tests</span>
                </div>
                {!profileData.labReports?.length ? (
                  <div className="all-patients-state">
                    <p>No lab orders recorded yet.</p>
                  </div>
                ) : (
                  <div className="all-patients-table-shell">
                    <table className="all-patients-table">
                      <thead>
                        <tr>
                          <th>Test</th>
                          <th>Status</th>
                          <th>Ordered By</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {profileData.labReports.map((report) => (
                          <tr key={report.labOrderId || `${report.testName}-${report.orderedAt || ""}`} className="all-patients-table-row">
                            <td>{fallback(report.testName, "--")}</td>
                            <td>{fallback(report.status, "ORDERED")}</td>
                            <td>{fallback(report.requestedBy, "--")}</td>
                            <td>{formatDateTime(report.orderedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
