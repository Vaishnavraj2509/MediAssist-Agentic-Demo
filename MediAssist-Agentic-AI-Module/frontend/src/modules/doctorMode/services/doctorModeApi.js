import { getPortalAuthToken, logoutUser } from "../../../utils/session.js";

const API_BASE_URL = "http://localhost:8080/api/doctor-mode";

function buildHeaders(extraHeaders = {}) {
  const token = getPortalAuthToken("doctor");
  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) {
    logoutUser("doctor");
    throw new Error("Session expired. Please sign in again.");
  }
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || "Doctor Mode request failed");
  }
  return payload.data;
}

function toQuery(params) {
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  });
  const text = query.toString();
  return text ? `?${text}` : "";
}

export async function startDoctorModeSession(payload) {
  const response = await fetch(`${API_BASE_URL}/session/start`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  return parseResponse(response);
}

export async function getDoctorModeQueue() {
  const response = await fetch(`${API_BASE_URL}/queue`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getDoctorModePatient(patientId) {
  const response = await fetch(`${API_BASE_URL}/patients/${patientId}`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getDoctorModeHistory(patientId) {
  const response = await fetch(`${API_BASE_URL}/patients/${patientId}/history`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function createDoctorModeConsultation(payload) {
  const response = await fetch(`${API_BASE_URL}/consultation`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  return parseResponse(response);
}

export async function updateDoctorModeConsultation(consultationId, payload) {
  const response = await fetch(`${API_BASE_URL}/consultation/${consultationId}`, {
    method: "PUT",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  return parseResponse(response);
}

export async function createDoctorModePrescription(payload) {
  const response = await fetch(`${API_BASE_URL}/prescription`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  return parseResponse(response);
}

export async function updateDoctorModePrescription(prescriptionId, payload) {
  const response = await fetch(`${API_BASE_URL}/prescription/${prescriptionId}`, {
    method: "PUT",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  return parseResponse(response);
}

export async function confirmDoctorModePrescription(prescriptionId) {
  const response = await fetch(`${API_BASE_URL}/prescription/${prescriptionId}/confirm`, {
    method: "POST",
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function completeDoctorModeConsultation(consultationId) {
  const response = await fetch(`${API_BASE_URL}/consultation/${consultationId}/complete`, {
    method: "POST",
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function analyzeDoctorModeAi(params) {
  const response = await fetch(`${API_BASE_URL}/ai/analyze${toQuery(params)}`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function askDoctorModeAssistant(payload) {
  const response = await fetch(`${API_BASE_URL}/ai/assistant`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  return parseResponse(response);
}
