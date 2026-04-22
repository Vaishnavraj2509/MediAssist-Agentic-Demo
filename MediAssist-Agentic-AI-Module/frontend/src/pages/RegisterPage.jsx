import { useState } from "react";
import "../styles/register.css";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar.jsx";
import { registerPatient } from "../api/authApi.js";

export default function RegisterPage({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const genderOptions = ["Male", "Female", "Other"];
  const bloodGroupOptions = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const [formState, setFormState] = useState({
    firstName: "",
    lastName: "",
    dateOfBirth: "",
    gender: "",
    age: "",
    address: "",
    emergencyContact: "",
    bloodGroup: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const updateField = (field) => (event) => {
    setFormState((prev) => ({ ...prev, [field]: event.target.value }));
    if (error) setError("");
  };

  const validateForm = () => {
    if (!formState.firstName.trim()) return "Please enter your first name";
    if (!formState.lastName.trim()) return "Please enter your last name";
    if (!formState.dateOfBirth) return "Please enter date of birth";
    if (!formState.gender) return "Please select gender";
    if (!String(formState.age).trim()) return "Please enter age";
    if (!formState.address.trim()) return "Please enter address";
    if (!formState.emergencyContact.trim()) return "Please enter emergency contact";
    if (!formState.bloodGroup.trim()) return "Please enter blood group";
    if (!formState.phone || !/^\+?\d{10,}$/.test(formState.phone.replace(/\D/g, ''))) return "Please enter a valid phone number";
    if (!/^\+?\d{10,}$/.test(formState.emergencyContact.replace(/\D/g, ""))) return "Please enter a valid emergency contact number";
    if (!formState.email || !formState.email.includes('@')) return "Please enter a valid email";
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
      const data = await registerPatient({
        firstName: formState.firstName.trim(),
        lastName: formState.lastName.trim(),
        dateOfBirth: formState.dateOfBirth,
        gender: formState.gender,
        age: Number(formState.age),
        address: formState.address.trim(),
        emergencyContact: formState.emergencyContact.trim(),
        bloodGroup: formState.bloodGroup.trim(),
        email: formState.email,
        phone: formState.phone,
        password: formState.password,
      });

      if (data.success) {
        navigate("/?portal=patient");
        [
          "queueData",
          "selectedDoctorId",
          "selectedDoctorRoom",
          "mediInfoData",
          "patientProfileData",
          "patientProfileDataOwnerId",
        ].forEach((key) => localStorage.removeItem(key));
        navigate("/login");
      }
    } catch (err) {
      console.error("Error:", err);
      setError(err.message || "Network error. Please check if backend is running.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page auth register-theme-page patient-register-page">
      <div className="register-theme-bg" aria-hidden="true" />
      <div className="register-theme-mesh" aria-hidden="true" />
      <div className="register-theme-orb register-theme-orb-top patient" aria-hidden="true" />
      <div className="register-theme-orb register-theme-orb-bottom patient" aria-hidden="true" />
      <Navbar icon="home" theme={theme} onToggleTheme={onToggleTheme} />
      <div className="register-theme-shell">
        <div className="card auth-card register-card register-theme-card register-theme-card--patient">
          <div className="register-theme-surface" aria-hidden="true" />
          <div className="register-theme-head">
            <div className="register-theme-badge patient" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M7 7h10M9 12h6M10 17h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </div>
            <span className="register-theme-kicker">Patient Registration</span>
            <h1>Join MediAssist</h1>
            <p>Create your free account to start your stress-free hospital visits.</p>
          </div>
          {error && <div className="form-error">{error}</div>}
          <form className="register-theme-form patient-register-form" onSubmit={handleSubmit}>
            <div className="patient-field">
              <label htmlFor="first-name" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle
                      cx="12"
                      cy="9"
                      r="3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M5 20c1.8-3 5-4.5 7-4.5S17.2 17 19 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <span className="label-text">FIRST NAME <span className="required-star">*</span></span>
              </label>
              <input
                id="first-name"
                type="text"
                placeholder="e.g., Priya"
                value={formState.firstName}
                onChange={updateField("firstName")}
                disabled={loading}
              />
            </div>

            <div className="patient-field">
              <label htmlFor="last-name" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle
                      cx="12"
                      cy="9"
                      r="3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M5 20c1.8-3 5-4.5 7-4.5S17.2 17 19 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <span className="label-text">LAST NAME <span className="required-star">*</span></span>
              </label>
              <input
                id="last-name"
                type="text"
                placeholder="e.g., Sharma"
                value={formState.lastName}
                onChange={updateField("lastName")}
                disabled={loading}
              />
            </div>

            <div className="patient-field">
              <label htmlFor="dob" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M8 3v4M16 3v4M4 10h16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="label-text">DATE OF BIRTH <span className="required-star">*</span></span>
              </label>
              <input
                id="dob"
                type="date"
                value={formState.dateOfBirth}
                onChange={updateField("dateOfBirth")}
                disabled={loading}
              />
            </div>

            <div className="patient-field">
              <label htmlFor="gender" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M12 11.5V21M8.5 18H15.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="label-text">GENDER <span className="required-star">*</span></span>
              </label>
              <select
                id="gender"
                value={formState.gender}
                onChange={updateField("gender")}
                disabled={loading}
              >
                <option value="">Choose gender</option>
                {genderOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>

            <div className="patient-field">
              <label htmlFor="age" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3v18M7 7h10M7 17h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="label-text">AGE <span className="required-star">*</span></span>
              </label>
              <input
                id="age"
                type="number"
                min="0"
                placeholder="e.g., 29"
                value={formState.age}
                onChange={updateField("age")}
                disabled={loading}
              />
            </div>

            <div className="patient-field">
              <label htmlFor="blood-group" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3s5 6 5 10a5 5 0 1 1-10 0c0-4 5-10 5-10Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                </span>
                <span className="label-text">BLOOD GROUP <span className="required-star">*</span></span>
              </label>
              <select
                id="blood-group"
                value={formState.bloodGroup}
                onChange={updateField("bloodGroup")}
                disabled={loading}
              >
                <option value="">Choose blood group</option>
                {bloodGroupOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>

            <div className="patient-field">
              <label htmlFor="phone" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M6.2 3.5h3l1 4-2.1 1.4a13 13 0 0 0 6 6l1.4-2.1 4 1v3a2 2 0 0 1-2 2c-7 0-12.5-5.5-12.5-12.5a2 2 0 0 1 2-2z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="label-text">PHONE NUMBER <span className="required-star">*</span></span>
              </label>
              <input
                id="phone"
                type="tel"
                placeholder="+91 98765 43210"
                value={formState.phone}
                onChange={updateField("phone")}
                disabled={loading}
              />
            </div>

            <div className="patient-field">
              <label htmlFor="emergency-contact" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.8 19.8 0 0 1 11.2 18.9a19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.18 2 2 0 0 1 4.08 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.8.62 2.65a2 2 0 0 1-.45 2.11L8 9.94a16 16 0 0 0 6 6l1.46-1.25a2 2 0 0 1 2.11-.45c.85.29 1.75.5 2.65.62A2 2 0 0 1 22 16.92z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="label-text">EMERGENCY CONTACT <span className="required-star">*</span></span>
              </label>
              <input
                id="emergency-contact"
                type="tel"
                placeholder="+91 98765 43210"
                value={formState.emergencyContact}
                onChange={updateField("emergencyContact")}
                disabled={loading}
              />
            </div>

            <div className="patient-field">
              <label htmlFor="reg-email" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M4 8l8 5 8-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                  </svg>
                </span>
                <span className="label-text">EMAIL ADDRESS <span className="required-star">*</span></span>
              </label>
              <input
                id="reg-email"
                type="email"
                placeholder="your.email@hospital.com"
                value={formState.email}
                onChange={updateField("email")}
                disabled={loading}
              />
            </div>

            <div className="patient-field patient-field-address patient-field-address-large">
              <label htmlFor="address" className="label-with-icon">
                <span className="label-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 21s-6-4.5-6-10a6 6 0 1 1 12 0c0 5.5-6 10-6 10Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                    <circle cx="12" cy="11" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                </span>
                <span className="label-text">ADDRESS <span className="required-star">*</span></span>
              </label>
              <textarea
                id="address"
                placeholder="Enter full residential address"
                value={formState.address}
                onChange={updateField("address")}
                disabled={loading}
                rows="3"
              />
            </div>

            <div className="patient-field patient-password-stack">
              <div className="patient-field">
                <label htmlFor="reg-password" className="label-with-icon">
                  <span className="label-icon">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect
                        x="5"
                        y="11"
                        width="14"
                        height="9"
                        rx="2"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M8 11V8a4 4 0 1 1 8 0v3"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    </svg>
                  </span>
                  <span className="label-text">PASSWORD <span className="required-star">*</span></span>
                </label>
                <input
                  id="reg-password"
                  type="password"
                  placeholder="Create strong password (min 8 chars)"
                  value={formState.password}
                  onChange={updateField("password")}
                  disabled={loading}
                />
              </div>

              <div className="patient-field">
                <label htmlFor="confirm" className="label-with-icon">
                  <span className="label-icon">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M12 3 5 6v5c0 4 3 6.5 7 8 4-1.5 7-4 7-8V6z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                    </svg>
                  </span>
                  <span className="label-text">CONFIRM PASSWORD <span className="required-star">*</span></span>
                </label>
                <input
                  id="confirm"
                  type="password"
                  placeholder="Re-enter your password"
                  value={formState.confirmPassword}
                  onChange={updateField("confirmPassword")}
                  disabled={loading}
                />
              </div>
            </div>

            <button className="btn primary full patient-register-btn" type="submit" disabled={loading}>
            {loading ? (
              <>
                <span className="loading-spinner" style={{width: '20px', height: '20px', borderWidth: '2px'}} />
                Creating Account...
              </>
            ) : (
              <>
                <span className="register-theme-btn-shine" aria-hidden="true" />
                <span className="btn-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M12 5v14M5 12h14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                Create My Account
              </>
            )}
            </button>
          </form>
          <div className="form-row center">
            <span>Already have an account?</span>
            <Link to="/?portal=patient">Sign In</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
