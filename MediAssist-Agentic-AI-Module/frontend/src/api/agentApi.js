import { getPortalAuthToken, logoutUser } from "../utils/session.js";

const API_BASE_URL = "http://localhost:8080/api";

function buildHeaders(portal, extraHeaders = {}) {
  const token = getPortalAuthToken(portal);
  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseResponse(response, portal) {
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    logoutUser(portal);
    throw new Error("Session expired. Please sign in again.");
  }
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

export async function runDoctorAgent(patientId, payload) {
  // Validation: Check if patient ID is provided and valid
  if (!patientId || patientId === 'undefined' || patientId === null) {
    console.warn('⚠️ No patient selected. Returning default response.');
    return {
      status: 'no_patient',
      message: 'No patient selected. Please select a patient from the queue.',
      context: 'Please select a patient from the queue to start the consultation.',
      patientInfo: null
    };
  }

  try {
    const response = await fetch(`${API_BASE_URL}/agents/doctor/patients/${patientId}`, {
      method: "POST",
      headers: buildHeaders("doctor", { "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, "doctor");
  } catch (error) {
    console.error('Error in runDoctorAgent:', error);
    throw error;
  }
}

export async function runGeneralAgent(payload) {
  // General agent endpoint that works without patient context
  // Useful for answering general medical/non-medical questions
  try {
    const response = await fetch(`${API_BASE_URL}/agents/general`, {
      method: "POST",
      headers: buildHeaders("doctor", { "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    return parseResponse(response, "doctor");
  } catch (error) {
    console.error('Error in runGeneralAgent:', error);
    throw error;
  }
}

export async function runPatientAgent(payload) {
  const response = await fetch(`${API_BASE_URL}/agents/patient/assistant`, {
    method: "POST",
    headers: buildHeaders("patient", { "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseResponse(response, "patient");
}
