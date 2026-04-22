import { useEffect, useRef, useState } from "react";
import { getQueueStatus } from "../api/queueApi.js";

const QUEUE_STORAGE_KEY = "queueData";

function readStoredQueueData() {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function useQueueStatus({ pollInterval = 15000 } = {}) {
  const [queueData, setQueueData] = useState(() => readStoredQueueData());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const hasLoadedRef = useRef(false);
  const lastQueuePayloadRef = useRef("");

  useEffect(() => {
    const patientId = localStorage.getItem("patientId");
    const hospitalId = localStorage.getItem("hospitalId") || "org-001";
    if (!patientId) {
      return undefined;
    }

    let cancelled = false;

    const fetchStatus = async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
      }
      try {
        const latest = await getQueueStatus(patientId, hospitalId);
        if (cancelled) {
          return;
        }
        const nextPayload = JSON.stringify(latest);
        if (silent && lastQueuePayloadRef.current === nextPayload) {
          return;
        }
        lastQueuePayloadRef.current = nextPayload;
        localStorage.setItem(QUEUE_STORAGE_KEY, nextPayload);
        setQueueData(latest);
        hasLoadedRef.current = true;
        setError("");
      } catch (fetchError) {
        if (!cancelled) {
          const message = fetchError.message || "Unable to fetch queue status";
          if (message.toLowerCase().includes("no active queue entry found")) {
            localStorage.removeItem(QUEUE_STORAGE_KEY);
            setQueueData(null);
            setError("");
            hasLoadedRef.current = true;
            lastQueuePayloadRef.current = "";
          } else {
            setError(message);
          }
        }
      } finally {
        if (!cancelled && !silent) {
          setLoading(false);
        }
      }
    };

    fetchStatus();
    const timer = window.setInterval(() => {
      fetchStatus({ silent: hasLoadedRef.current });
    }, pollInterval);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pollInterval]);

  return {
    queueData,
    loading,
    error,
    setQueueData,
  };
}
