import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar.jsx";
import { registerDoctor } from "../api/authApi.js";
import "../styles/register.css";

const initialState = {
  firstName: "",
  lastName: "",
  licenseNumber: "",
  specialization: "",
  phone: "",
  email: "",
  password: "",
  confirmPassword: "",
};

export default function DoctorRegisterPage({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const [formState, setFormState] = useState(initialState);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const updateField = (field) => (event) => {
    setFormState((prev) => ({ ...prev, [field]: event.target.value }));
    if (error) {
      setError("");
    }
  };

  const validateForm = () => {
    if (!formState.firstName.trim()) return "Please enter first name";
    if (!formState.lastName.trim()) return "Please enter last name";
    if (!formState.licenseNumber.trim()) return "Please enter license number";
    if (!formState.specialization.trim()) return "Please enter specialization";
    if (!formState.phone || !/^\+?\d{10,}$/.test(formState.phone.replace(/\D/g, ""))) return "Please enter a valid phone number";
    if (!formState.email || !formState.email.includes("@")) return "Please enter a valid email";
    if (formState.password.length < 8) return "Password must be at least 8 characters";
    if (formState.password !== formState.confirmPassword) return "Passwords do not match";
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError("");

    try {
      await registerDoctor({
        firstName: formState.firstName.trim(),
        lastName: formState.lastName.trim(),
        licenseNumber: formState.licenseNumber,
        specialization: formState.specialization,
        phone: formState.phone,
        email: formState.email,
        password: formState.password,
      });
      navigate("/?portal=doctor");
    } catch (err) {
      console.error("Doctor registration error:", err);
      setError(err.message || "Unable to register doctor");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page auth doctor-register-page register-theme-page">
      <div className="register-theme-bg" aria-hidden="true" />
      <div className="register-theme-mesh" aria-hidden="true" />
      <div className="register-theme-orb register-theme-orb-top doctor" aria-hidden="true" />
      <div className="register-theme-orb register-theme-orb-bottom doctor" aria-hidden="true" />
      <Navbar icon="home" theme={theme} onToggleTheme={onToggleTheme} />
      <div className="register-theme-shell">
        <div className="card auth-card register-card doctor-register-card register-theme-card register-theme-card--doctor">
          <div className="register-theme-surface" aria-hidden="true" />
          <div className="register-theme-head">
            <div className="register-theme-badge doctor" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M12 6v12M6 12h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </div>
            <span className="register-theme-kicker">Doctor Registration</span>
            <h1>Create Doctor Account</h1>
            <p>Register medical staff details so doctor access is saved in the system.</p>
          </div>
          {error ? <div className="form-error">{error}</div> : null}
          <form className="doctor-register-form register-theme-form" onSubmit={handleSubmit}>
          <div className="dr-col">
            <div className="dr-field">
              <label htmlFor="doctor-first-name"><span className="label-text">FIRST NAME <span className="required-star">*</span></span></label>
              <input id="doctor-first-name" type="text" value={formState.firstName} onChange={updateField("firstName")} disabled={loading} />
            </div>

            <div className="dr-field">
              <label htmlFor="doctor-license"><span className="label-text">LICENSE NUMBER <span className="required-star">*</span></span></label>
              <input id="doctor-license" type="text" value={formState.licenseNumber} onChange={updateField("licenseNumber")} disabled={loading} />
            </div>

            <div className="dr-field">
              <label htmlFor="doctor-phone"><span className="label-text">PHONE NUMBER <span className="required-star">*</span></span></label>
              <input id="doctor-phone" type="tel" value={formState.phone} onChange={updateField("phone")} disabled={loading} />
            </div>

            <div className="dr-field">
              <label htmlFor="doctor-password-register"><span className="label-text">PASSWORD <span className="required-star">*</span></span></label>
              <input id="doctor-password-register" type="password" value={formState.password} onChange={updateField("password")} disabled={loading} />
            </div>
          </div>

          <div className="dr-col">
            <div className="dr-field">
              <label htmlFor="doctor-last-name"><span className="label-text">LAST NAME <span className="required-star">*</span></span></label>
              <input id="doctor-last-name" type="text" value={formState.lastName} onChange={updateField("lastName")} disabled={loading} />
            </div>

            <div className="dr-field">
              <label htmlFor="doctor-specialization"><span className="label-text">SPECIALIZATION <span className="required-star">*</span></span></label>
              <input id="doctor-specialization" type="text" value={formState.specialization} onChange={updateField("specialization")} disabled={loading} />
            </div>

            <div className="dr-field">
              <label htmlFor="doctor-email-register"><span className="label-text">EMAIL ADDRESS <span className="required-star">*</span></span></label>
              <input id="doctor-email-register" type="email" value={formState.email} onChange={updateField("email")} disabled={loading} />
            </div>

            <div className="dr-field">
              <label htmlFor="doctor-confirm-password"><span className="label-text">CONFIRM PASSWORD <span className="required-star">*</span></span></label>
              <input id="doctor-confirm-password" type="password" value={formState.confirmPassword} onChange={updateField("confirmPassword")} disabled={loading} />
            </div>
          </div>

            <button className="btn primary dr-submit" type="submit" disabled={loading}>
              {!loading ? <span className="register-theme-btn-shine" aria-hidden="true" /> : null}
              {loading ? "Creating Doctor Account..." : "Create Doctor Account"}
            </button>
          </form>
          <div className="form-row center">
            <span>Already registered?</span>
            <Link to="/?portal=doctor">Doctor Sign In</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
