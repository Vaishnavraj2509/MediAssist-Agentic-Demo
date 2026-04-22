import { getPortalAuthToken, logoutUser } from "../utils/session.js";

const API_BASE_URL = "http://localhost:8080/api";

function buildHeaders(extraHeaders = {}) {
  const token = getPortalAuthToken("doctor");
  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    logoutUser("doctor");
    throw new Error("Session expired. Please sign in again.");
  }
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

export async function getDoctorDashboardSummary() {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/appointments/summary`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getDoctorProfile() {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/profile/me`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function updateDoctorAvailability(active) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/availability`, {
    method: "PUT",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ active }),
  });
  return parseResponse(response);
}

export async function updateDoctorProfile(payload) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/profile/setup`, {
    method: "PUT",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function getDoctorCurrentPatient() {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/queue/current`, {
    headers: buildHeaders(),
  });
  if (response.status === 204) {
    return null;
  }
  return parseResponse(response);
}

export async function getDoctorPatients({ search = "", page = 0, size = 10 } = {}) {
  const params = new URLSearchParams();
  if (search) {
    params.set("search", search);
  }
  params.set("page", String(page));
  params.set("size", String(size));

  const response = await fetch(`${API_BASE_URL}/auth/doctors/patients?${params.toString()}`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getDoctorUpcomingPatients() {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/queue/upcoming`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getDoctorTodayQueue() {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/queue/today`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getDoctorQueueByDate(date) {
  const params = new URLSearchParams();
  if (date) {
    params.set("date", date);
  }
  const response = await fetch(`${API_BASE_URL}/auth/doctors/queue?${params.toString()}`, {
    headers: buildHeaders(),
  });
  if (response.status === 204) {
    return [];
  }
  if (response.status === 400) {
    throw new Error("Invalid date selected. Please choose a valid date.");
  }
  if (response.status === 404) {
    throw new Error("Date-based queue is not available yet. Please use Today.");
  }
  if (response.status === 503) {
    throw new Error("Queue service is temporarily unavailable. Please try again shortly.");
  }
  return parseResponse(response);
}

export async function getDoctorPatientProfile(patientId) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/patients/${patientId}`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getDoctorMedicalHistory(patientId) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/patients/${patientId}/history`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getDoctorConsultation(patientId) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/patients/${patientId}/consultation`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function saveDoctorConsultationVitals(patientId, payload) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/patients/${patientId}/consultation/vitals`, {
    method: "PUT",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function updateDoctorConsultationDraft(patientId, payload) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/patients/${patientId}/consultation`, {
    method: "PUT",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function completeDoctorConsultation(patientId, payload) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/patients/${patientId}/consultation/complete`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function runDoctorAgent(patientId, payload) {
  const response = await fetch(`${API_BASE_URL}/agents/doctor/patients/${patientId}`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}
