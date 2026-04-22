import { getPortalAuthToken, logoutUser } from "../utils/session.js";

const API_BASE_URL = "http://localhost:8080/api";

function buildHeaders(extraHeaders = {}) {
  const token = getPortalAuthToken("patient");
  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    logoutUser("patient");
    throw new Error("Session expired. Please sign in again.");
  }
  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

export async function previewQueue(payload) {
  const response = await fetch(`${API_BASE_URL}/auth/queue/preview`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function confirmQueue(payload) {
  const response = await fetch(`${API_BASE_URL}/auth/queue/join`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function getPatientAppointments(hospitalId) {
  const params = new URLSearchParams();
  if (hospitalId) {
    params.set("hospitalId", hospitalId);
  }
  const response = await fetch(
    `${API_BASE_URL}/auth/patient/appointments${params.toString() ? `?${params.toString()}` : ""}`,
    { headers: buildHeaders() }
  );
  return parseResponse(response);
}

export async function getPatientLabReports() {
  const response = await fetch(`${API_BASE_URL}/auth/patient/lab-reports`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function getQueueStatus(patientId, hospitalId) {
  const params = new URLSearchParams({ patientId });
  if (hospitalId) {
    params.set("hospitalId", hospitalId);
  }
  const response = await fetch(`${API_BASE_URL}/auth/queue/status?${params.toString()}`, {
    headers: buildHeaders(),
  });
  return parseResponse(response);
}

export async function cancelQueue(queueId, hospitalId) {
  const params = new URLSearchParams();
  if (hospitalId) {
    params.set("hospitalId", hospitalId);
  }
  const query = params.toString();
  const response = await fetch(
    `${API_BASE_URL}/auth/queue/${queueId}/cancel${query ? `?${query}` : ""}`,
    { method: "DELETE", headers: buildHeaders() }
  );
  return parseResponse(response);
}
