import { useEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import FaceScanPage from "./pages/FaceScanPage.jsx";
import ProcessingPage from "./pages/ProcessingPage.jsx";
import AppointmentPage from "./pages/AppointmentPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import PatientAppointmentsPage from "./pages/PatientAppointmentsPage.jsx";
import QueueStatusPage from "./pages/QueueStatusPage.jsx";
import MyProfilePage from "./pages/MyProfilePage.jsx";
import MediInfoPage from "./pages/MediInfoPage.jsx";
import VisitHistoryPage from "./pages/VisitHistoryPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import DoctorRegisterPage from "./pages/DoctorRegisterPage.jsx";
import DoctorDashboardPage from "./pages/DoctorDashboardPage.jsx";
import DoctorProfilePage from "./pages/DoctorProfilePage.jsx";
import DoctorAllPatientsPage from "./pages/DoctorAllPatientsPage.jsx";
import DoctorPatientQueuePage from "./pages/DoctorPatientQueuePage.jsx";
import DoctorPatientProfilePage from "./pages/DoctorPatientProfilePage.jsx";
import DoctorMedicalHistoryPage from "./pages/DoctorMedicalHistoryPage.jsx";
import DoctorConsultationPage from "./pages/DoctorConsultationPage.jsx";
import DoctorAgentPage from "./pages/DoctorAgentPage.jsx";
import PatientAssistantPage from "./pages/PatientAssistantPage.jsx";
import { initializeVoiceEngine } from "./utils/voiceEngine.js";
import VoiceAssistantOverlay from "./components/voice/VoiceAssistantOverlay.jsx";
import { getLanguageFromStorage, normalizeLanguage } from "./utils/patientI18n.js";
import "./styles/app.css";
import "./styles/agent-ui.css";

function NotFoundRedirect() {
  const location = useLocation();
  const redirectPath = location.pathname.startsWith("/doctor") ? "/doctor/login" : "/login";
  return <Navigate to={redirectPath} replace />;
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("theme");
    return saved === "dark" ? "dark" : "light";
  });
  const [language, setLanguage] = useState(() => getLanguageFromStorage());
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    const normalized = normalizeLanguage(language);
    localStorage.setItem("appLanguage", normalized);
    document.documentElement.setAttribute("lang", normalized);
    try {
      const settings = JSON.parse(localStorage.getItem("patientSettings") || "{}");
      localStorage.setItem("patientSettings", JSON.stringify({ ...settings, language: normalized }));
    } catch {
      localStorage.setItem("patientSettings", JSON.stringify({ language: normalized }));
    }
  }, [language]);

  useEffect(() => {
    initializeVoiceEngine();
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const handleLanguageChange = (value) => {
    setLanguage(normalizeLanguage(value));
  };

  return (
    <div className="app-wrapper" style={{position: 'relative', minHeight: '100vh'}}>
      {isTransitioning && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'var(--light-bg)',
          zIndex: 999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.8
        }}>
          <div className="loading-spinner" style={{width: '48px', height: '48px', borderWidth: '4px'}} />
        </div>
      )}
      <VoiceAssistantOverlay />
      <Routes>
        <Route path="/" element={<LandingPage theme={theme} onToggleTheme={toggleTheme} language={language} onLanguageChange={handleLanguageChange} />} />
        <Route path="/login" element={<LoginPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/patient/login" element={<Navigate to="/login" replace />} />
        <Route path="/register" element={<RegisterPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/scan" element={<FaceScanPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/medi-info" element={<MediInfoPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/processing" element={<ProcessingPage />} />
        <Route path="/appointment" element={<AppointmentPage theme={theme} onToggleTheme={toggleTheme} language={language} />} />
        <Route path="/patient/appointments" element={<DashboardPage theme={theme} onToggleTheme={toggleTheme} language={language} />} />
        <Route path="/patient/manage-appointments" element={<PatientAppointmentsPage theme={theme} onToggleTheme={toggleTheme} language={language} />} />
        <Route path="/appointments" element={<Navigate to="/patient/appointments" replace />} />
        <Route path="/dashboard" element={<Navigate to="/patient/appointments" replace />} />
        <Route path="/patient/dashboard" element={<Navigate to="/patient/appointments" replace />} />
        <Route path="/queue-status" element={<QueueStatusPage theme={theme} onToggleTheme={toggleTheme} language={language} />} />
        <Route path="/my-profile" element={<MyProfilePage theme={theme} onToggleTheme={toggleTheme} language={language} />} />
        <Route path="/visit-history" element={<VisitHistoryPage theme={theme} onToggleTheme={toggleTheme} language={language} />} />
        <Route path="/patient/assistant" element={<PatientAssistantPage theme={theme} onToggleTheme={toggleTheme} language={language} />} />
        <Route path="/settings" element={<SettingsPage theme={theme} onToggleTheme={toggleTheme} language={language} onLanguageChange={handleLanguageChange} />} />
        <Route path="/doctor/login" element={<Navigate to="/?portal=doctor" replace />} />
        <Route path="/doctor/register" element={<DoctorRegisterPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/doctor/appointments" element={<DoctorDashboardPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/doctor/dashboard" element={<Navigate to="/doctor/appointments" replace />} />
        <Route path="/doctor/queue" element={<DoctorPatientQueuePage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/doctor/profile" element={<DoctorProfilePage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/doctor/patients" element={<DoctorAllPatientsPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/doctor/patients/:patientId" element={<DoctorPatientProfilePage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/doctor/patients/:patientId/history" element={<DoctorMedicalHistoryPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/doctor/patients/:patientId/consultation" element={<DoctorConsultationPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="/doctor/agent" element={<DoctorAgentPage theme={theme} onToggleTheme={toggleTheme} />} />
        <Route path="*" element={<NotFoundRedirect />} />
      </Routes>
    </div>
  );
}
