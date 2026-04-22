import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DoctorLayout from "../components/layout/DoctorLayout.jsx";
import "../styles/doctor-dashboard.css";
import { getDoctorProfile, updateDoctorProfile } from "../api/doctorApi.js";
import { getStoredDoctorSpecialization, setStoredDoctorIdentity, setStoredDoctorOnBreak } from "../utils/doctorSession.js";

const emptyProfileForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  specialization: "",
  licenseNumber: "",
  hospitalId: "",
  availabilitySchedule: "",
  highestQualification: "",
  bachelorsDegree: "",
  mastersDegree: "",
  doctorateDegree: "",
  otherEducation: "",
  certificationDetails: "",
  certificationLink: "",
  registrationCouncil: "",
  yearsOfExperience: "",
  hospitalName: "",
  hospitalAddress: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
};

function mapDoctorProfileForm(profile) {
  return {
    firstName: profile?.firstName || "",
    lastName: profile?.lastName || "",
    email: profile?.email || "",
    phone: profile?.phone || "",
    specialization: profile?.specialization || "",
    licenseNumber: profile?.licenseNumber || "",
    hospitalId: profile?.hospitalId || "",
    availabilitySchedule: profile?.availabilitySchedule || "",
    highestQualification: profile?.highestQualification || "",
    bachelorsDegree: profile?.bachelorsDegree || "",
    mastersDegree: profile?.mastersDegree || "",
    doctorateDegree: profile?.doctorateDegree || "",
    otherEducation: profile?.otherEducation || "",
    certificationDetails: profile?.certificationDetails || "",
    certificationLink: profile?.certificationLink || "",
    registrationCouncil: profile?.registrationCouncil || "",
    yearsOfExperience: profile?.yearsOfExperience != null ? String(profile.yearsOfExperience) : "",
    hospitalName: profile?.hospitalName || "",
    hospitalAddress: profile?.hospitalAddress || "",
    addressLine1: profile?.addressLine1 || "",
    addressLine2: profile?.addressLine2 || "",
    city: profile?.city || "",
    state: profile?.state || "",
    postalCode: profile?.postalCode || "",
    country: profile?.country || "",
  };
}

export default function DoctorProfilePage({ theme: propTheme, onToggleTheme: propToggle }) {
  const navigate = useNavigate();
  const [profileForm, setProfileForm] = useState(emptyProfileForm);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      setLoading(true);
      try {
        const profile = await getDoctorProfile();
        if (cancelled) return;
        setDoctorProfile(profile);
        setProfileForm(mapDoctorProfileForm(profile));
        setStoredDoctorOnBreak(profile?.active === false);
        setError("");
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Unable to load doctor profile");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateProfileField = (field) => (event) => {
    if (successMessage) {
      setSuccessMessage("");
    }
    setProfileForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const validateProfileForm = () => {
    if (!profileForm.firstName.trim()) return "Please enter first name";
    if (!profileForm.lastName.trim()) return "Please enter last name";
    if (!profileForm.availabilitySchedule.trim()) return "Please enter availability schedule";
    return "";
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const validationError = validateProfileForm();
    if (validationError) {
      setSuccessMessage("");
      setError(validationError);
      return;
    }
    setSaving(true);
    try {
      const savedProfile = await updateDoctorProfile({
        firstName: profileForm.firstName.trim(),
        lastName: profileForm.lastName.trim(),
        availabilitySchedule: profileForm.availabilitySchedule.trim(),
        highestQualification: profileForm.highestQualification.trim(),
        bachelorsDegree: profileForm.bachelorsDegree.trim(),
        mastersDegree: profileForm.mastersDegree.trim(),
        doctorateDegree: profileForm.doctorateDegree.trim(),
        otherEducation: profileForm.otherEducation.trim(),
        certificationDetails: profileForm.certificationDetails.trim(),
        certificationLink: profileForm.certificationLink.trim(),
        registrationCouncil: profileForm.registrationCouncil.trim(),
        yearsOfExperience: Number(profileForm.yearsOfExperience),
        hospitalName: profileForm.hospitalName.trim(),
        hospitalAddress: profileForm.hospitalAddress.trim(),
        addressLine1: profileForm.addressLine1.trim(),
        addressLine2: profileForm.addressLine2.trim(),
        city: profileForm.city.trim(),
        state: profileForm.state.trim(),
        postalCode: profileForm.postalCode.trim(),
        country: profileForm.country.trim(),
      });
      const fullName = `${savedProfile.firstName || ""} ${savedProfile.lastName || ""}`.trim() || "Doctor";
      setDoctorProfile(savedProfile);
      setProfileForm(mapDoctorProfileForm(savedProfile));
      setStoredDoctorIdentity({
        doctorName: fullName,
        doctorSpecialization: savedProfile.specialization || "",
      });
      setError("");
      setSuccessMessage("Profile saved successfully.");
    } catch (saveError) {
      setSuccessMessage("");
      setError(saveError.message || "Unable to save doctor profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DoctorLayout
      showNavbar
      theme={propTheme}
      onToggleTheme={propToggle}
      activeItem="Appointments"
      doctorSpecialization={getStoredDoctorSpecialization("Specialization pending")}
    >
      <main className="dash-main">
          <div className="dash-topbar">
            <div>
              <div className="session-pill"><span className="dot dot-green" />Doctor Profile</div>
              <div className="dash-greeting">Professional Profile</div>
              <div className="dash-sub">Complete and manage your verification and work details.</div>
            </div>
          </div>

          {error ? <div className="form-error">{error}</div> : null}
          {successMessage ? <div className="form-success">{successMessage}</div> : null}

          <section className="card doctor-profile-page-card">
            <div className="doctor-profile-head">
              <div>
                <h2 className="queue-title">Profile Details</h2>
                <div className="dash-sub">
                  {loading ? "Loading profile..." : doctorProfile?.profileCompleted ? "Your profile is saved and editable." : "Your main profile is saved. You can add extended professional details anytime."}
                </div>
              </div>
              <button type="button" className="btn btn-success doctor-profile-btn" onClick={() => navigate("/doctor/appointments")}>Back to Appointments</button>
            </div>

            <form className="doctor-profile-form" onSubmit={handleSave}>
              <div className="doctor-profile-section">
                <div className="doctor-profile-section-title">Account Details</div>
                <div className="doctor-profile-grid doctor-profile-grid-two">
                  <label className="doctor-profile-field"><span>First Name</span><input type="text" value={profileForm.firstName} onChange={updateProfileField("firstName")} /></label>
                  <label className="doctor-profile-field"><span>Last Name</span><input type="text" value={profileForm.lastName} onChange={updateProfileField("lastName")} /></label>
                  <label className="doctor-profile-field"><span>Email Address</span><input type="text" value={profileForm.email} readOnly disabled /></label>
                  <label className="doctor-profile-field"><span>Phone Number</span><input type="text" value={profileForm.phone} readOnly disabled /></label>
                  <label className="doctor-profile-field">
                    <span>Medical Specialization</span>
                    <input type="text" value={profileForm.specialization} readOnly disabled />
                    <small>This means your treatment field, for example BHMS, Cardiology, Pediatrics or Orthopedics.</small>
                  </label>
                  <label className="doctor-profile-field"><span>License Number</span><input type="text" value={profileForm.licenseNumber} readOnly disabled /></label>
                  <label className="doctor-profile-field"><span>Hospital ID</span><input type="text" value={profileForm.hospitalId} readOnly disabled /></label>
                  <label className="doctor-profile-field"><span>Availability Schedule</span><input type="text" value={profileForm.availabilitySchedule} onChange={updateProfileField("availabilitySchedule")} placeholder="Mon-Sat | 10:00 AM - 6:00 PM" /></label>
                </div>
              </div>

              <div className="doctor-profile-section">
                <div className="doctor-profile-section-title">Professional Verification</div>
                <div className="doctor-profile-grid doctor-profile-grid-two">
                  <label className="doctor-profile-field"><span>Highest Qualification</span><input type="text" value={profileForm.highestQualification} onChange={updateProfileField("highestQualification")} /></label>
                  <label className="doctor-profile-field"><span>Years of Experience</span><input type="number" min="0" value={profileForm.yearsOfExperience} onChange={updateProfileField("yearsOfExperience")} /></label>
                  <label className="doctor-profile-field"><span>Registration Council</span><input type="text" value={profileForm.registrationCouncil} onChange={updateProfileField("registrationCouncil")} /></label>
                  <label className="doctor-profile-field"><span>Hospital Name</span><input type="text" value={profileForm.hospitalName} onChange={updateProfileField("hospitalName")} /></label>
                </div>
                <div className="doctor-profile-grid doctor-profile-grid-two">
                  <label className="doctor-profile-field"><span>Bachelor&apos;s Degree</span><input type="text" value={profileForm.bachelorsDegree} onChange={updateProfileField("bachelorsDegree")} placeholder="MBBS, BHMS, BAMS" /></label>
                  <label className="doctor-profile-field"><span>Master&apos;s Degree</span><input type="text" value={profileForm.mastersDegree} onChange={updateProfileField("mastersDegree")} placeholder="Optional" /></label>
                  <label className="doctor-profile-field"><span>Doctorate / Super Speciality</span><input type="text" value={profileForm.doctorateDegree} onChange={updateProfileField("doctorateDegree")} placeholder="Optional" /></label>
                  <label className="doctor-profile-field"><span>Other Education</span><input type="text" value={profileForm.otherEducation} onChange={updateProfileField("otherEducation")} placeholder="Fellowships, diploma, additional training" /></label>
                </div>
                <div className="doctor-profile-grid">
                  <label className="doctor-profile-field">
                    <span>Certification Summary</span>
                    <textarea rows="3" value={profileForm.certificationDetails} onChange={updateProfileField("certificationDetails")} placeholder="Registration certificate, fellowship, council number, etc." />
                  </label>
                  <label className="doctor-profile-field">
                    <span>Certification Link</span>
                    <input type="url" value={profileForm.certificationLink} onChange={updateProfileField("certificationLink")} placeholder="Google Drive, hospital portal, DigiLocker, etc." />
                  </label>
                  <label className="doctor-profile-field"><span>Hospital Address</span><textarea rows="2" value={profileForm.hospitalAddress} onChange={updateProfileField("hospitalAddress")} /></label>
                </div>
              </div>

              <div className="doctor-profile-section">
                <div className="doctor-profile-section-title">Residential Address</div>
                <div className="doctor-profile-grid doctor-profile-grid-two">
                  <label className="doctor-profile-field doctor-profile-field-span"><span>Address Line 1</span><input type="text" value={profileForm.addressLine1} onChange={updateProfileField("addressLine1")} /></label>
                  <label className="doctor-profile-field doctor-profile-field-span"><span>Address Line 2</span><input type="text" value={profileForm.addressLine2} onChange={updateProfileField("addressLine2")} /></label>
                  <label className="doctor-profile-field"><span>City</span><input type="text" value={profileForm.city} onChange={updateProfileField("city")} /></label>
                  <label className="doctor-profile-field"><span>State</span><input type="text" value={profileForm.state} onChange={updateProfileField("state")} /></label>
                  <label className="doctor-profile-field"><span>Postal Code</span><input type="text" value={profileForm.postalCode} onChange={updateProfileField("postalCode")} /></label>
                  <label className="doctor-profile-field"><span>Country</span><input type="text" value={profileForm.country} onChange={updateProfileField("country")} /></label>
                </div>
              </div>

              <div className="doctor-profile-actions">
                <button type="submit" className="btn btn-success doctor-profile-btn" disabled={saving || loading}>
                  {saving ? "Saving Profile..." : "Save Profile"}
                </button>
              </div>
            </form>
          </section>
      </main>
    </DoctorLayout>
  );
}
