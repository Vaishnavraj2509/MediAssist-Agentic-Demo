export function getStoredDoctorName(fallback = "Doctor") {
  return localStorage.getItem("doctorName") || fallback;
}

export function getStoredDoctorSpecialization(fallback = "General Medicine") {
  return localStorage.getItem("doctorSpecialization") || fallback;
}

export function getStoredDoctorOnBreak() {
  return localStorage.getItem("doctorOnBreak") === "true";
}

export function setStoredDoctorIdentity({ doctorName, doctorSpecialization }) {
  if (doctorName != null) {
    localStorage.setItem("doctorName", doctorName);
  }
  if (doctorSpecialization != null) {
    localStorage.setItem("doctorSpecialization", doctorSpecialization);
  }
}

export function setStoredDoctorOnBreak(onBreak) {
  localStorage.setItem("doctorOnBreak", String(Boolean(onBreak)));
}
