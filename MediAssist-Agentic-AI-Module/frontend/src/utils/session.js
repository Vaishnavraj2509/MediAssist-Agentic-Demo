const SESSION_KEYS = {
  token: "authToken",
  patientToken: "patientAuthToken",
  doctorToken: "doctorAuthToken",
  tokenType: "authTokenType",
  patientTokenType: "patientAuthTokenType",
  doctorTokenType: "doctorAuthTokenType",
  portal: "activePortal",
  patientId: "patientId",
  doctorId: "doctorId",
  patientName: "patientName",
  doctorName: "doctorName",
  patientFirstName: "patientFirstName",
  patientLastName: "patientLastName",
  doctorFirstName: "doctorFirstName",
  doctorLastName: "doctorLastName",
  patientEmail: "patientEmail",
  doctorEmail: "doctorEmail",
  patientPhone: "patientPhone",
  doctorPhone: "doctorPhone",
  doctorSpecialization: "doctorSpecialization",
  doctorLicenseNumber: "doctorLicenseNumber",
  doctorAvailabilitySchedule: "doctorAvailabilitySchedule",
  doctorDepartment: "doctorDepartment",
  doctorRoom: "doctorRoom",
  doctorHospitalStartTime: "doctorHospitalStartTime",
  doctorSlotMinutes: "doctorSlotMinutes",
  hospitalId: "hospitalId",
};

function buildDisplayName(firstName, lastName, fallback = "") {
  const fullName = `${firstName || ""} ${lastName || ""}`.trim();
  return fullName || fallback;
}

function clearPatientLocalState() {
  [
    "queueData",
    "selectedDoctorId",
    "selectedDoctorRoom",
    "mediInfoData",
    "patientProfileData",
    "patientProfileDataOwnerId",
  ].forEach((key) => localStorage.removeItem(key));
}

export function persistSession(data, portal) {
  const previousPatientId = localStorage.getItem(SESSION_KEYS.patientId) || "";
  clearSession(portal);
  const tokenKey = portal === "doctor" ? SESSION_KEYS.doctorToken : SESSION_KEYS.patientToken;
  const tokenTypeKey = portal === "doctor" ? SESSION_KEYS.doctorTokenType : SESSION_KEYS.patientTokenType;
  localStorage.setItem(SESSION_KEYS.token, data.token || "");
  localStorage.setItem(SESSION_KEYS.tokenType, data.tokenType || "Bearer");
  localStorage.setItem(tokenKey, data.token || "");
  localStorage.setItem(tokenTypeKey, data.tokenType || "Bearer");
  localStorage.setItem(SESSION_KEYS.portal, portal);
  if (portal === "doctor") {
    localStorage.setItem(SESSION_KEYS.doctorId, data.doctorId || "");
    localStorage.setItem(SESSION_KEYS.doctorFirstName, data.firstName || "");
    localStorage.setItem(SESSION_KEYS.doctorLastName, data.lastName || "");
    localStorage.setItem(SESSION_KEYS.doctorName, buildDisplayName(data.firstName, data.lastName, "Doctor"));
    localStorage.setItem(SESSION_KEYS.doctorEmail, data.email || "");
    localStorage.setItem(SESSION_KEYS.doctorPhone, data.phone || "");
    localStorage.setItem(SESSION_KEYS.doctorSpecialization, data.specialization || "");
    localStorage.setItem(SESSION_KEYS.doctorLicenseNumber, data.licenseNumber || "");
    localStorage.setItem(SESSION_KEYS.doctorAvailabilitySchedule, data.availabilitySchedule || "");
    localStorage.setItem(SESSION_KEYS.doctorDepartment, data.department || "");
    localStorage.setItem(SESSION_KEYS.doctorRoom, data.room || "");
    localStorage.setItem(SESSION_KEYS.doctorHospitalStartTime, data.hospitalStartTime || "");
    localStorage.setItem(SESSION_KEYS.doctorSlotMinutes, data.slotMinutes != null ? String(data.slotMinutes) : "");
  } else {
    if (previousPatientId && data.patientId && previousPatientId !== data.patientId) {
      clearPatientLocalState();
    }
    localStorage.setItem(SESSION_KEYS.patientId, data.patientId || "");
    localStorage.setItem(SESSION_KEYS.patientFirstName, data.firstName || "");
    localStorage.setItem(SESSION_KEYS.patientLastName, data.lastName || "");
    localStorage.setItem(SESSION_KEYS.patientName, buildDisplayName(data.firstName, data.lastName, "Patient"));
    localStorage.setItem(SESSION_KEYS.patientEmail, data.email || "");
    localStorage.setItem(SESSION_KEYS.patientPhone, data.phone || "");
  }
  localStorage.setItem(SESSION_KEYS.hospitalId, data.hospitalId || "org-001");
  localStorage.removeItem("organizationId");
}

export function getAuthToken() {
  return localStorage.getItem(SESSION_KEYS.token) || "";
}

export function getPortalAuthToken(portal = getActivePortal()) {
  if (portal === "doctor") {
    return localStorage.getItem(SESSION_KEYS.doctorToken) || "";
  }
  return localStorage.getItem(SESSION_KEYS.patientToken) || "";
}

export function getActivePortal() {
  return localStorage.getItem(SESSION_KEYS.portal) || "patient";
}

export function clearSession(portal) {
  if (!portal) {
    Object.values(SESSION_KEYS).forEach((key) => localStorage.removeItem(key));
    clearPatientLocalState();
    return;
  }

  if (portal === "doctor") {
    [
      SESSION_KEYS.doctorToken,
      SESSION_KEYS.doctorTokenType,
      SESSION_KEYS.doctorId,
      SESSION_KEYS.doctorName,
      SESSION_KEYS.doctorFirstName,
      SESSION_KEYS.doctorLastName,
      SESSION_KEYS.doctorEmail,
      SESSION_KEYS.doctorPhone,
      SESSION_KEYS.doctorSpecialization,
      SESSION_KEYS.doctorLicenseNumber,
      SESSION_KEYS.doctorAvailabilitySchedule,
      SESSION_KEYS.doctorDepartment,
      SESSION_KEYS.doctorRoom,
      SESSION_KEYS.doctorHospitalStartTime,
      SESSION_KEYS.doctorSlotMinutes,
    ].forEach((key) => localStorage.removeItem(key));
  } else {
    [
      SESSION_KEYS.patientToken,
      SESSION_KEYS.patientTokenType,
      SESSION_KEYS.patientId,
      SESSION_KEYS.patientName,
      SESSION_KEYS.patientFirstName,
      SESSION_KEYS.patientLastName,
      SESSION_KEYS.patientEmail,
      SESSION_KEYS.patientPhone,
    ].forEach((key) => localStorage.removeItem(key));
    clearPatientLocalState();
  }

  const activePortal = localStorage.getItem(SESSION_KEYS.portal);
  if (activePortal === portal) {
    localStorage.removeItem(SESSION_KEYS.portal);
    localStorage.removeItem(SESSION_KEYS.token);
    localStorage.removeItem(SESSION_KEYS.tokenType);
  }
}

export function getPortalLoginPath(portal = getActivePortal()) {
  return portal === "doctor" ? "/doctor/login" : "/login";
}

export function getPortalHomePath(portal = getActivePortal()) {
  return portal === "doctor" ? "/doctor/appointments" : "/patient/appointments";
}

export function logoutUser(portal = getActivePortal(), redirectPath) {
  clearSession();
  window.location.assign(redirectPath || getPortalLoginPath(portal));
}
