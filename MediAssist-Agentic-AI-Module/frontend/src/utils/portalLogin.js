import { loginUser } from "../api/authApi.js";
import { persistSession } from "./session.js";

function validateCredentials(email, password) {
  if (!email || !password) {
    throw new Error("Please fill in all fields");
  }
  if (!email.includes("@")) {
    throw new Error("Please enter a valid email address");
  }
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters");
  }
}

export async function submitPortalLogin({ email, password, portal }) {
  validateCredentials(email, password);
  const data = await loginUser({ email, password, portal });
  persistSession(data, portal);
  return data;
}
