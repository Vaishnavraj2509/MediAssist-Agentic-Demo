import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getDoctorCurrentPatient, getDoctorTodayQueue } from "../api/doctorApi.js";
import DoctorConsultationPage from "./DoctorConsultationPage.jsx";

const ACTIVE_PATIENT_STATUSES = new Set(["ASSIGNED", "IN_PROGRESS", "CONSULTING"]);
const WAITING_PATIENT_STATUSES = new Set(["JOINED", "WAITING"]);
const TERMINAL_PATIENT_STATUSES = new Set(["COMPLETED", "CANCELLED", "NO_SHOW"]);

function normalizeStatus(status) {
  return String(status || "").trim().toUpperCase();
}

function mapCurrentPatient(patient) {
  if (!patient) {
    return null;
  }
  const name = `${patient.patientFirstName || ""} ${patient.patientLastName || ""}`.trim() || "Patient";
  return {
    id: patient.patientId,
    queueId: patient.queueId,
    queueNumber: patient.queueNumber,
    name,
    firstName: patient.patientFirstName || "",
    lastName: patient.patientLastName || "",
    age: patient.age,
    gender: patient.gender || "-",
    complaint: patient.chiefComplaint || "Medical cause not recorded yet.",
    blood: patient.bloodGroup || "-",
    status: patient.status || "-",
    appointmentId: patient.appointmentId || null,
  };
}

function findDashboardPatient(queue) {
  if (!Array.isArray(queue)) {
    return null;
  }

  const activeQueue = queue
    .filter((patient) => !TERMINAL_PATIENT_STATUSES.has(normalizeStatus(patient?.status)))
    .sort((left, right) => (Number(left?.queueNumber) || 0) - (Number(right?.queueNumber) || 0));

  return activeQueue.find((patient) => ACTIVE_PATIENT_STATUSES.has(normalizeStatus(patient?.status)))
    || activeQueue.find((patient) => WAITING_PATIENT_STATUSES.has(normalizeStatus(patient?.status)))
    || null;
}

export default function DoctorAgentPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const routePatient = location.state?.patient || null;

  useEffect(() => {
    let cancelled = false;

    if (routePatient?.id) {
      navigate(`/doctor/patients/${routePatient.id}/consultation`, {
        replace: true,
        state: { patient: routePatient, launchMode: "agent" },
      });
      return undefined;
    }

    async function resolvePatientContext() {
      try {
        const [currentPatient, todayQueue] = await Promise.all([
          getDoctorCurrentPatient().catch(() => null),
          getDoctorTodayQueue().catch(() => []),
        ]);
        if (cancelled) {
          return;
        }
        const mappedPatient = mapCurrentPatient(currentPatient) || mapCurrentPatient(findDashboardPatient(todayQueue));
        if (mappedPatient?.id) {
          navigate(`/doctor/patients/${mappedPatient.id}/consultation`, {
            replace: true,
            state: { patient: mappedPatient, launchMode: "agent" },
          });
          return;
        }
      } catch {
        // Fall back to general assistant mode when no current patient context is available.
      }
    }

    resolvePatientContext();
    return () => {
      cancelled = true;
    };
  }, [navigate, routePatient]);

  return <DoctorConsultationPage modeOverride="agent" />;
}
