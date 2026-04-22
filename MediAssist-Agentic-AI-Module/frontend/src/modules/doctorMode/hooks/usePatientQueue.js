import { useEffect, useMemo, useState } from "react";
import { getDoctorModePatient, getDoctorModeQueue } from "../services/doctorModeApi.js";

function buildInitialPatient(initialPatient, initialPatientId) {
  if (!initialPatient && !initialPatientId) {
    return null;
  }
  const source = initialPatient || {};
  const name = source.name || [source.firstName, source.lastName].filter(Boolean).join(" ").trim() || "Patient";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return {
    id: source.id || initialPatientId || source.patientId,
    name,
    age: source.age ?? null,
    gender: source.gender || "",
    bloodGroup: source.bloodGroup || source.blood || "",
    chiefComplaint: source.chiefComplaint || source.complaint || "",
    queueNumber: source.queueNumber ?? null,
    queueStatus: source.queueStatus || source.status || "IN_CONSULTATION",
    initials,
    symptoms: source.symptoms || [],
    vitals: source.vitals || {},
    allergies: source.allergies || "",
    liveTranscript: source.liveTranscript || "",
    medicalSummary: source.medicalSummary || "",
  };
}

function mapQueueItem(item) {
  const name = `${item?.patientFirstName || ""} ${item?.patientLastName || ""}`.trim() || "Patient";
  return {
    ...item,
    id: item?.patientId,
    name,
    initials: name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join(""),
  };
}

function inferSymptoms(patient) {
  const symptoms = [patient?.chiefComplaint, patient?.medicalSummary]
    .filter(Boolean)
    .flatMap((value) => String(value).split(/[,.]/))
    .map((value) => value.trim())
    .filter(Boolean);
  return Array.from(new Set(symptoms)).slice(0, 5);
}

export default function usePatientQueue({ active, initialPatientId, initialPatient } = {}) {
  const [queue, setQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState("");
  const [activePatientId, setActivePatientId] = useState(initialPatientId || initialPatient?.id || null);
  const [activePatient, setActivePatient] = useState(() => buildInitialPatient(initialPatient, initialPatientId));

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    let cancelled = false;
    async function loadQueue() {
      setQueueLoading(true);
      try {
        const response = await getDoctorModeQueue();
        if (cancelled) {
          return;
        }
        const nextQueue = Array.isArray(response?.patients) ? response.patients.map(mapQueueItem) : [];
        setQueue(nextQueue);
        setQueueError("");
        setActivePatientId((current) => current || nextQueue[0]?.patientId || nextQueue[0]?.id || null);
      } catch (error) {
        if (!cancelled) {
          setQueueError(error.message || "Unable to load patient queue.");
        }
      } finally {
        if (!cancelled) {
          setQueueLoading(false);
        }
      }
    }

    loadQueue();
    return () => {
      cancelled = true;
    };
  }, [active]);

  useEffect(() => {
    if (!active || !activePatientId) {
      return undefined;
    }

    let cancelled = false;
    async function loadPatient() {
      try {
        const response = await getDoctorModePatient(activePatientId);
        if (cancelled || !response) {
          return;
        }
        const name = response.name || [response.firstName, response.lastName].filter(Boolean).join(" ").trim() || "Patient";
        setActivePatient({
          ...response,
          id: Number(response.id || activePatientId),
          name,
          initials: name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase())
            .join(""),
          symptoms: Array.isArray(response.symptoms) && response.symptoms.length ? response.symptoms : inferSymptoms(response),
        });
      } catch (error) {
        if (!cancelled) {
          setQueueError((current) => current || error.message || "Unable to load patient context.");
        }
      }
    }

    loadPatient();
    return () => {
      cancelled = true;
    };
  }, [active, activePatientId]);

  const queueMeta = useMemo(() => {
    const total = queue.length;
    const waits = queue
      .map((item) => Number(item?.estimatedWaitMinutes))
      .filter((value) => Number.isFinite(value) && value >= 0);
    const averageWait = waits.length ? Math.round(waits.reduce((sum, value) => sum + value, 0) / waits.length) : 0;
    return { total, averageWait };
  }, [queue]);

  return {
    queue,
    queueLoading,
    queueError,
    activePatient,
    activePatientId,
    setActivePatientId,
    setActivePatient,
    queueMeta,
    refreshQueue: async () => {
      const response = await getDoctorModeQueue();
      const nextQueue = Array.isArray(response?.patients) ? response.patients.map(mapQueueItem) : [];
      setQueue(nextQueue);
      return nextQueue;
    },
  };
}
