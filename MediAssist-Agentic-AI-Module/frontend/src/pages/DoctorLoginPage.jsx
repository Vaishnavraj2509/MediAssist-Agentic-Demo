import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../styles/doctor-login.css";
import { submitPortalLogin } from "../utils/portalLogin.js";
import { getPortalHomePath } from "../utils/session.js";

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function DoctorIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 4.7v5.2a4 4 0 0 0 8 0V4.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 5.8H6.5M17.5 5.8H16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 14v1.5a4.3 4.3 0 0 0 8.6 0v-1.3a1.7 1.7 0 1 0-3.4 0v1.3a.9.9 0 1 1-1.8 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.8 7.2h14.4a1.7 1.7 0 0 1 1.7 1.7v6.2a1.7 1.7 0 0 1-1.7 1.7H4.8a1.7 1.7 0 0 1-1.7-1.7V8.9a1.7 1.7 0 0 1 1.7-1.7Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="m4.4 8 7.6 5.5L19.6 8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7.4 10.2V8.6a4.6 4.6 0 0 1 9.2 0v1.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="4.9" y="10.2" width="14.2" height="9" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2.8 12s3.3-5.6 9.2-5.6 9.2 5.6 9.2 5.6-3.3 5.6-9.2 5.6S2.8 12 2.8 12Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3.2 3.2 20.8 20.8M9.8 9.8a3.1 3.1 0 0 0 4.4 4.4M6 6.3C4 7.8 2.8 10 2.8 10s3.3 5.6 9.2 5.6c1.7 0 3.1-.4 4.4-1M18.1 13.9c2-1.5 3.1-3.9 3.1-3.9S17.9 4.4 12 4.4c-1.4 0-2.7.3-3.9.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function DoctorLoginPage({ theme: propTheme, onToggleTheme: propToggle }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await submitPortalLogin({
        email,
        password,
        portal: "doctor",
      });
      navigate(getPortalHomePath("doctor"));
    } catch (err) {
      console.error("Doctor login failed:", err);
      setError(err.message || "Unable to sign in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page auth doctor-login">
      <header className="portal-topbar doctor">
        <Link to="/" className="portal-brand">
          <div className="portal-brand-mark doctor">
            <DoctorIcon />
          </div>
          <div className="portal-brand-text">MediAssist</div>
        </Link>

        {propToggle ? (
          <button type="button" className="portal-theme-toggle" onClick={propToggle} aria-label="Toggle theme">
            {propTheme === "dark" ? "Light" : "Dark"}
          </button>
        ) : null}
      </header>

      <div className="portal-auth-shell">
        <div className="portal-auth-card doctor-portal-card">
          <Link to="/" className="portal-close" aria-label="Close login">
            <CloseIcon />
          </Link>

          <div className="portal-badge doctor">
            <DoctorIcon />
          </div>

          <h1>Doctor Portal</h1>
          <p>Manage your practice efficiently and access your consultation appointments</p>
          {error ? <div className="form-error">{error}</div> : null}

          <form className="portal-form" onSubmit={handleSubmit}>
            <label htmlFor="doctor-email">Email Address</label>
            <div className="portal-input-wrap">
              <span className="portal-input-icon">
                <MailIcon />
              </span>
              <input
                id="doctor-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="your@email.com"
                disabled={loading}
              />
            </div>

            <label htmlFor="doctor-password">Password</label>
            <div className="portal-input-wrap">
              <span className="portal-input-icon">
                <LockIcon />
              </span>
              <input
                id="doctor-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="........"
                disabled={loading}
              />
              <button
                type="button"
                className="portal-visibility"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>

            <div className="portal-form-row">
              <label className="portal-check">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                  disabled={loading}
                />
                <span>Remember me</span>
              </label>
              <Link to="/forgot-password" className="portal-link">
                Forgot password?
              </Link>
            </div>

            <button className="portal-submit doctor" type="submit" disabled={loading}>
              {loading ? "Signing In..." : "Sign In to Appointments"}
            </button>
          </form>

          <div className="portal-footer-text">
            <span>Don't have an account?</span>
            <Link to="/doctor/register">Create one now</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
