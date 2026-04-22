import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import PatientLayout from "../components/layout/PatientLayout.jsx";
import "../styles/dashboard.css";
import "../styles/settings.css";
import { logoutUser } from "../utils/session.js";
import { getLabel, getLanguageFromStorage, normalizeLanguage } from "../utils/patientI18n.js";
import { getPatientNavItems, PATIENT_NAV_ROUTES, PATIENT_SIDEBAR_ICONS } from "../utils/patientSidebar.jsx";

const DEFAULT_NOTIFICATION_PREFS = { sms: true, email: true, app: true, call: false, tips: true };
const DEFAULT_SETTINGS = {
  language: "en",
  timezone: "Asia/Kolkata",
  remindersMinutes: "30",
  shareLabWithDoctor: true,
  shareVisitHistory: true,
  maskSensitiveData: false,
  compactView: false,
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function SettingsPage({ theme, onToggleTheme, language, onLanguageChange }) {
  const navigate = useNavigate();
  const [activeItem, setActiveItem] = useState("Settings");

  const [patientName] = useState(() => localStorage.getItem("patientName") || getLabel(getLanguageFromStorage(), "common", "patientFallback"));
  const [patientId] = useState(() => localStorage.getItem("patientId") || "");
  const patientIdLabel = patientId ? `Patient #${patientId}` : getLabel(getLanguageFromStorage(), "common", "patientIdUnavailable");

  const [prefs, setPrefs] = useState(() => readJson("patientNotificationPrefs", DEFAULT_NOTIFICATION_PREFS));
  const [settings, setSettings] = useState(() => {
    const fromStorage = readJson("patientSettings", DEFAULT_SETTINGS);
    const langFromSettings = normalizeLanguage(fromStorage.language);
    const langFromAppStorage = getLanguageFromStorage();
    return {
      ...DEFAULT_SETTINGS,
      ...fromStorage,
      language: langFromSettings || langFromAppStorage || "en",
    };
  });
  const [savedAt, setSavedAt] = useState(null);

  useEffect(() => {
    localStorage.setItem("patientNotificationPrefs", JSON.stringify(prefs));
    localStorage.setItem("patientSettings", JSON.stringify(settings));
    localStorage.setItem("appLanguage", normalizeLanguage(settings.language));
    document.documentElement.setAttribute("lang", normalizeLanguage(settings.language));
    if (onLanguageChange) onLanguageChange(settings.language);
    setSavedAt(new Date());
  }, [prefs, settings, onLanguageChange]);

  useEffect(() => {
    if (!language) return;
    const normalizedProp = normalizeLanguage(language);
    if (normalizedProp !== normalizeLanguage(settings.language)) {
      setSettings((s) => ({ ...s, language: normalizedProp }));
    }
  }, [language]);

  const currentLanguage = normalizeLanguage(settings.language);
  const t = (section, key) => getLabel(currentLanguage, section, key);

  const saveLabel = useMemo(() => {
    if (!savedAt) return t("settings", "savedNone");
    return `${t("settings", "savedAt")} ${savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  }, [savedAt, currentLanguage]);

  const navItems = getPatientNavItems(currentLanguage);

  const handleNavClick = (item) => {
    setActiveItem(item.label);
    const route = PATIENT_NAV_ROUTES[item.label];
    if (route) navigate(route);
  };
  const icons = PATIENT_SIDEBAR_ICONS;

  return (
    <PatientLayout
      patientName={patientName}
      patientIdLabel={patientIdLabel}
      navItems={navItems}
      activeItem={activeItem}
      onNavClick={handleNavClick}
      onSignOut={() => logoutUser("patient")}
      icons={icons}
      mainLabel={t("common", "main")}
      notificationLabel={t("common", "notifications")}
      signOutLabel={t("common", "signOut")}
      className="settings-page"
    >
      <main className="dash-main settings-main">
        {onToggleTheme ? (
          <div className="settings-controls">
            <button type="button" className="theme-toggle" onClick={onToggleTheme} aria-label={t("common", "toggleTheme")}>
              {theme === "light" ? (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              )}
            </button>
          </div>
        ) : null}

        <div className="dash-topbar">
          <div>
            <div className="confirmed-pill"><div className="conf-icon"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg></div><span className="conf-text">{t("settings", "pill")}</span></div>
            <h1 className="dash-greeting">{t("settings", "title")}</h1>
            <p className="dash-sub">{t("settings", "subtitle")}</p>
          </div>
          <div className="time-chip"><span>{saveLabel}</span></div>
        </div>

        <div className="settings-grid">
          <section className="card">
            <div className="card-title">{t("settings", "general")}</div>
            <div className="setting-row">
              <label htmlFor="set-language">{t("settings", "language")}</label>
              <select
                id="set-language"
                value={settings.language}
                onChange={(e) => setSettings((s) => ({ ...s, language: e.target.value }))}
              >
                <option value="en">{t("settings", "langEnglish")}</option>
                <option value="hi">{t("settings", "langHindi")}</option>
                <option value="mr">{t("settings", "langMarathi")}</option>
                <option value="te">{t("settings", "langTelugu")}</option>
              </select>
            </div>
            <div className="setting-row">
              <label htmlFor="set-timezone">{t("settings", "timezone")}</label>
              <select
                id="set-timezone"
                value={settings.timezone}
                onChange={(e) => setSettings((s) => ({ ...s, timezone: e.target.value }))}
              >
                <option value="Asia/Kolkata">Asia/Kolkata</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York</option>
              </select>
            </div>
            <div className="setting-row">
              <label htmlFor="set-reminders">{t("settings", "reminder")}</label>
              <select
                id="set-reminders"
                value={settings.remindersMinutes}
                onChange={(e) => setSettings((s) => ({ ...s, remindersMinutes: e.target.value }))}
              >
                <option value="15">{t("settings", "min15")}</option>
                <option value="30">{t("settings", "min30")}</option>
                <option value="60">{t("settings", "hour1")}</option>
              </select>
            </div>
          </section>

          <section className="card">
            <div className="card-title">{t("settings", "channels")}</div>
            {[["sms", t("settings", "sms")], ["email", t("settings", "email")], ["app", t("settings", "app")], ["call", t("settings", "call")], ["tips", t("settings", "tips")]].map(([key, label]) => (
              <div className="toggle-row" key={key}>
                <span>{label}</span>
                <button
                  type="button"
                  className={`toggle ${prefs[key] ? "on" : "off"}`}
                  onClick={() => setPrefs((p) => ({ ...p, [key]: !p[key] }))}
                  aria-label={`Toggle ${label}`}
                />
              </div>
            ))}
          </section>

          <section className="card">
            <div className="card-title">{t("settings", "privacy")}</div>
            <div className="toggle-row">
              <span>{t("settings", "shareLab")}</span>
              <button type="button" className={`toggle ${settings.shareLabWithDoctor ? "on" : "off"}`} onClick={() => setSettings((s) => ({ ...s, shareLabWithDoctor: !s.shareLabWithDoctor }))} />
            </div>
            <div className="toggle-row">
              <span>{t("settings", "shareVisit")}</span>
              <button type="button" className={`toggle ${settings.shareVisitHistory ? "on" : "off"}`} onClick={() => setSettings((s) => ({ ...s, shareVisitHistory: !s.shareVisitHistory }))} />
            </div>
            <div className="toggle-row">
              <span>{t("settings", "mask")}</span>
              <button type="button" className={`toggle ${settings.maskSensitiveData ? "on" : "off"}`} onClick={() => setSettings((s) => ({ ...s, maskSensitiveData: !s.maskSensitiveData }))} />
            </div>
          </section>

          <section className="card">
            <div className="card-title">{t("settings", "display")}</div>
            <div className="toggle-row">
              <span>{t("settings", "compact")}</span>
              <button type="button" className={`toggle ${settings.compactView ? "on" : "off"}`} onClick={() => setSettings((s) => ({ ...s, compactView: !s.compactView }))} />
            </div>
            <p className="settings-note">{t("settings", "note")}</p>
          </section>
        </div>
      </main>
    </PatientLayout>
  );
}
