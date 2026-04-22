import { useEffect, useState } from "react";
import Navbar from "./Navbar.jsx";
import DoctorSidebar from "./DoctorSidebar.jsx";
import { getStoredDoctorName, getStoredDoctorOnBreak, getStoredDoctorSpecialization, setStoredDoctorOnBreak } from "../../utils/doctorSession.js";

const DOCTOR_SIDEBAR_COLLAPSED_KEY = "doctor-sidebar-collapsed";
const DOCTOR_SIDEBAR_MOBILE_QUERY = "(max-width: 900px)";

export default function DoctorLayout({
  children,
  activeItem = "Appointments",
  waitingCount = null,
  onBreak,
  doctorName,
  doctorSpecialization,
  theme,
  onToggleTheme,
  showNavbar = false,
  className = "",
}) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(
    () => localStorage.getItem(DOCTOR_SIDEBAR_COLLAPSED_KEY) === "true"
  );
  const [isHorizontalSidebar, setIsHorizontalSidebar] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return window.matchMedia(DOCTOR_SIDEBAR_MOBILE_QUERY).matches;
  });

  useEffect(() => {
    localStorage.setItem(DOCTOR_SIDEBAR_COLLAPSED_KEY, String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const mediaQuery = window.matchMedia(DOCTOR_SIDEBAR_MOBILE_QUERY);
    const updateLayoutMode = (event) => setIsHorizontalSidebar(event.matches);

    setIsHorizontalSidebar(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updateLayoutMode);
      return () => mediaQuery.removeEventListener("change", updateLayoutMode);
    }

    mediaQuery.addListener(updateLayoutMode);
    return () => mediaQuery.removeListener(updateLayoutMode);
  }, []);

  useEffect(() => {
    if (typeof onBreak === "boolean") {
      setStoredDoctorOnBreak(onBreak);
    }
  }, [onBreak]);

  const resolvedDoctorName = doctorName || getStoredDoctorName();
  const resolvedDoctorSpecialization = doctorSpecialization || getStoredDoctorSpecialization();
  const resolvedOnBreak = typeof onBreak === "boolean" ? onBreak : getStoredDoctorOnBreak();
  const shouldCollapseSidebar = !isHorizontalSidebar && isSidebarCollapsed;
  const sectionClassName = `dashboard-page doctor-dashboard${className ? ` ${className}` : ""}${shouldCollapseSidebar ? " sidebar-collapsed" : ""}${isHorizontalSidebar ? " sidebar-horizontal" : ""}`;

  return (
    <>
      {showNavbar ? (
        <Navbar
          icon="home"
          showBrand={false}
          theme={theme}
          onToggleTheme={onToggleTheme}
          className="navbar-doctor"
        />
      ) : null}
      <section className={sectionClassName}>
        <DoctorSidebar
          activeItem={activeItem}
          waitingCount={waitingCount}
          onBreak={resolvedOnBreak}
          doctorName={resolvedDoctorName}
          doctorSpecialization={resolvedDoctorSpecialization}
          isSidebarCollapsed={shouldCollapseSidebar}
          onToggleCollapsed={() => setIsSidebarCollapsed((prev) => !prev)}
          isHorizontal={isHorizontalSidebar}
          onProfileClickPath="/doctor/profile"
        />
        {children}
      </section>
    </>
  );
}
