const API_BASE_URL = "http://localhost:8080/api";

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

export async function loginUser({ email, password, portal }) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, portal }),
  });

  return parseResponse(response);
}

export async function registerPatient(payload) {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return parseResponse(response);
}

export async function registerDoctor(payload) {
  const response = await fetch(`${API_BASE_URL}/auth/doctors/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return parseResponse(response);
}

export async function getAvailableDoctors(hospitalId) {
  const params = new URLSearchParams();
  if (hospitalId) {
    params.set("hospitalId", hospitalId);
  }

  const response = await fetch(
    `${API_BASE_URL}/auth/doctors/available${params.toString() ? `?${params.toString()}` : ""}`,
    {
      headers: {
        "Content-Type": "application/json",
      },
    }
  );

  return parseResponse(response);
}
