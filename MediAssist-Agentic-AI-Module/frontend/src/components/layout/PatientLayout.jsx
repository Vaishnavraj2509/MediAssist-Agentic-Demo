import { useEffect, useState } from "react";
import Sidebar from "./Sidebar.jsx";

const PATIENT_SIDEBAR_COLLAPSED_KEY = "patient-sidebar-collapsed";
const PATIENT_SIDEBAR_MOBILE_QUERY = "(max-width: 900px)";

export default function PatientLayout({
  children,
  patientName,
  patientIdLabel,
  navItems,
  activeItem,
  onNavClick,
  onCancelAppointment,
  onSignOut,
  icons,
  mainLabel = "Main",
  notificationLabel = "Notifications",
  cancelAppointmentLabel = "Cancel Appointment",
  canCancelAppointment = false,
  cancellingAppointment = false,
  signOutLabel = "Sign Out",
  className = "",
}) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(
    () => localStorage.getItem(PATIENT_SIDEBAR_COLLAPSED_KEY) === "true"
  );
  const [isHorizontalSidebar, setIsHorizontalSidebar] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return window.matchMedia(PATIENT_SIDEBAR_MOBILE_QUERY).matches;
  });

  useEffect(() => {
    localStorage.setItem(PATIENT_SIDEBAR_COLLAPSED_KEY, String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const mediaQuery = window.matchMedia(PATIENT_SIDEBAR_MOBILE_QUERY);
    const updateLayoutMode = (event) => setIsHorizontalSidebar(event.matches);

    setIsHorizontalSidebar(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updateLayoutMode);
      return () => mediaQuery.removeEventListener("change", updateLayoutMode);
    }

    mediaQuery.addListener(updateLayoutMode);
    return () => mediaQuery.removeListener(updateLayoutMode);
  }, []);

  const shouldCollapseSidebar = !isHorizontalSidebar && isSidebarCollapsed;
  const sectionClassName = `dashboard-page patient-dashboard${className ? ` ${className}` : ""}${shouldCollapseSidebar ? " sidebar-collapsed" : ""}${isHorizontalSidebar ? " sidebar-horizontal" : ""}`;

  return (
    <section className={sectionClassName}>
      <Sidebar
        patientName={patientName}
        patientIdLabel={patientIdLabel}
        navItems={navItems}
        activeItem={activeItem}
        onNavClick={onNavClick}
        onCancelAppointment={onCancelAppointment}
        onSignOut={onSignOut}
        icons={icons}
        mainLabel={mainLabel}
        notificationLabel={notificationLabel}
        cancelAppointmentLabel={cancelAppointmentLabel}
        canCancelAppointment={canCancelAppointment}
        cancellingAppointment={cancellingAppointment}
        signOutLabel={signOutLabel}
        isSidebarCollapsed={shouldCollapseSidebar}
        onToggleCollapsed={() => setIsSidebarCollapsed((prev) => !prev)}
        isHorizontal={isHorizontalSidebar}
      />
      {children}
    </section>
  );
}
