import { useEffect, useMemo, useRef, useState } from "react";
import { getStoredDoctorName } from "../../../utils/doctorSession.js";
import {
  analyzeDoctorModeAi,
  askDoctorModeAssistant,
  completeDoctorModeConsultation,
  confirmDoctorModePrescription,
  createDoctorModeConsultation,
  createDoctorModePrescription,
  updateDoctorModePrescription,
} from "../services/doctorModeApi.js";

function formatTime(value = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

function buildIntroMessage(patient) {
  const doctorName = getStoredDoctorName("Doctor").replace(/^Dr\.?\s*/i, "Dr. ");
  const chiefComplaint = patient?.chiefComplaint || "symptoms pending review";
  const patientName = patient?.name || "Patient";
  const age = patient?.age != null ? patient.age : "--";
  const gender = patient?.gender || "";
  const descriptor = [age, gender].filter(Boolean).join(" ");
  return {
    id: `intro-${patient?.id || "patient"}`,
    role: "ai",
    text: `Good morning, ${doctorName}. ${patientName}${descriptor ? ` (${descriptor})` : ""} is ready for consultation. Chief complaint: ${chiefComplaint}. Ask Doctor AI Assistant anything, or tell me to run a full analysis.`,
    time: formatTime(),
  };
}

function buildGeneralIntroMessage() {
  const doctorName = getStoredDoctorName("Doctor").replace(/^Dr\.?\s*/i, "Dr. ");
  return {
    id: "intro-general",
    role: "ai",
    text: `Hello, ${doctorName}. Patient context is cleared. You can continue chatting in doctor assistant mode for general clinical workflow and documentation help.`,
    time: formatTime(),
  };
}

function normalizePrescriptionItem(item) {
  return {
    name: item?.name || "",
    dosage: item?.dosage || item?.dose || "",
    frequency: item?.frequency || "",
    duration: item?.duration || "",
    timing: item?.timing || "",
    instructions: item?.instructions || "",
  };
}

function buildAnalysisCard(response, fallbackComplaint) {
  return {
    consultationId: response?.consultationId || null,
    prescriptionId: response?.prescriptionId || null,
    diagnosis: response?.diagnosis || "Further evaluation recommended",
    confidence: response?.confidence || 0,
    symptomsDetected: Array.isArray(response?.symptomsDetected) && response.symptomsDetected.length
      ? response.symptomsDetected
      : [fallbackComplaint].filter(Boolean),
    prescription: (response?.prescription || []).map(normalizePrescriptionItem),
    notes: response?.notes || "Rest, adequate hydration, and close monitoring advised.",
    status: response?.prescriptionStatus || "draft",
  };
}

function withUpdatedMessage(messages, messageId, updater) {
  return messages.map((message) => (message.id === messageId ? updater(message) : message));
}

function buildConversationHistory(messages, nextDoctorMessage) {
  const history = [...messages, nextDoctorMessage]
    .filter((message) => !message.analysis)
    .slice(-8)
    .map((message) => `${message.role === "doctor" ? "Doctor" : "Assistant"}: ${message.text}`);
  return history;
}

function shouldRunAnalysis(text) {
  const normalized = text.toLowerCase();
  return [
    "analysis",
    "analyze",
    "diagnosis",
    "diagnose",
    "prescription",
    "rx",
    "medicine",
    "medication",
    "treatment",
    "symptom",
    "regenerate",
  ].some((token) => normalized.includes(token));
}

function isMoveForwardReply(text) {
  const normalized = text.toLowerCase();
  return /\b(yes|yeah|yep|yup|sure|ok|okay|open|next|move|forward|proceed|continue)\b/.test(normalized)
    || /(हाँ|हां|हो|होय|అవును|అవును ముందుకు|पुढे|आगे|अगला|పुढचा)/.test(text);
}

export default function useDoctorChat({
  activePatient,
  setActivePatientId,
  setActivePatient,
  refreshQueue,
  onToast,
  onAssistantReply,
  onExitPatientContext,
} = {}) {
  const [messages, setMessages] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const pendingSwitchRef = useRef("");
  const pendingDecisionRef = useRef(null);
  const messagesRef = useRef([]);
  const requestChainRef = useRef(Promise.resolve());
  const pendingRequestCountRef = useRef(0);

  function syncMessages(updater) {
    setMessages((current) => {
      const nextMessages = typeof updater === "function" ? updater(current) : updater;
      messagesRef.current = nextMessages;
      return nextMessages;
    });
  }

  function appendMessage(message) {
    syncMessages((current) => [...current, message]);
  }

  function updateMessage(messageId, updater) {
    syncMessages((current) => withUpdatedMessage(current, messageId, updater));
  }

  function runQueued(task) {
    pendingRequestCountRef.current += 1;
    setIsAnalyzing(true);

    const queuedTask = requestChainRef.current
      .catch(() => undefined)
      .then(task);

    requestChainRef.current = queuedTask.finally(() => {
      pendingRequestCountRef.current = Math.max(0, pendingRequestCountRef.current - 1);
      if (!pendingRequestCountRef.current) {
        setIsAnalyzing(false);
      }
    });

    return queuedTask;
  }

  function resetConversation(nextMessages) {
    messagesRef.current = nextMessages;
    setMessages(nextMessages);
  }

  useEffect(() => {
    if (!activePatient?.id) {
      resetConversation([buildGeneralIntroMessage()]);
      return;
    }
    const nextMessages = [];
    if (activePatient?.id && pendingSwitchRef.current) {
      nextMessages.push({
        id: `switch-${activePatient.id}`,
        role: "ai",
        text: `Switching to ${pendingSwitchRef.current}... patient context is ready.`,
        time: formatTime(),
      });
      pendingSwitchRef.current = "";
    }
    nextMessages.push(buildIntroMessage(activePatient));
    resetConversation(nextMessages);
  }, [activePatient]);

  function classifyChatDecision(text, mode) {
    if (mode === "post-confirm") {
      return isMoveForwardReply(text) ? "next" : "stay";
    }
    return "next";
  }

  function appendAssistantMessage(text) {
    appendMessage({
      id: `assistant-${Date.now()}`,
      role: "ai",
      text,
      time: formatTime(),
    });
    onAssistantReply?.(text);
  }

  async function endPatientSession() {
    pendingDecisionRef.current = null;
    pendingSwitchRef.current = "";
    setActivePatientId?.(null);
    setActivePatient?.(null);
    await refreshQueue?.().catch(() => undefined);
    resetConversation([buildGeneralIntroMessage()]);
    onExitPatientContext?.();
    onToast?.("Patient session ended");
  }

  async function runAnalysis(seedText, mode = "fresh", targetMessageId = null) {
    if (!activePatient?.id) {
      return;
    }

    try {
      const consultation = await createDoctorModeConsultation({
        patientId: activePatient.id,
        appointmentId: activePatient.appointmentId || null,
        symptomsText: seedText || activePatient.chiefComplaint || "",
        notes: "",
        status: "in_progress",
      });

      const analysis = await analyzeDoctorModeAi({
        patientId: activePatient.id,
        symptomsText: seedText || activePatient.chiefComplaint || "",
      });

      const card = buildAnalysisCard(
        {
          ...analysis,
          consultationId: analysis?.consultationId || consultation?.consultationId || consultation?.id,
          prescriptionId: analysis?.prescriptionId || consultation?.prescriptionId || null,
          prescriptionStatus: analysis?.prescriptionStatus || "draft",
        },
        activePatient?.chiefComplaint
      );

      const nextMessage = {
        id: targetMessageId || `ai-analysis-${Date.now()}`,
        role: "ai",
        text: mode === "regen"
          ? "Regenerated analysis complete. Here is the refreshed assessment:"
          : "Analysis complete. Here is the current clinical assessment and prescription draft:",
        time: formatTime(),
        analysis: card,
      };

      syncMessages((current) => {
        if (mode === "regen" && targetMessageId) {
          return withUpdatedMessage(current, targetMessageId, () => nextMessage);
        }
        return [...current, nextMessage];
      });
      onAssistantReply?.(nextMessage.text);
    } catch (error) {
      const errorText = error.message || "I couldn't complete the analysis just now.";
      appendMessage({
        id: `error-${Date.now()}`,
        role: "ai",
        text: errorText,
        time: formatTime(),
      });
      onAssistantReply?.(errorText);
    }
  }

  async function sendMessage(text) {
    const cleanText = text?.trim();
    if (!cleanText) {
      return;
    }

    const nextDoctorMessage = {
      id: `doc-${Date.now()}`,
      role: "doctor",
      text: cleanText,
      time: formatTime(),
    };

    appendMessage(nextDoctorMessage);

    await runQueued(async () => {
      if (pendingDecisionRef.current) {
        const decisionMode = pendingDecisionRef.current.mode;
        const decision = classifyChatDecision(cleanText, decisionMode);
        const nextPatient = pendingDecisionRef.current.nextPatient;
        pendingDecisionRef.current = null;

        if (decision === "next" && nextPatient?.patientId) {
          pendingSwitchRef.current =
            `${nextPatient.patientFirstName || ""} ${nextPatient.patientLastName || ""}`.trim() || "the next patient";
          await refreshQueue?.().catch(() => undefined);
          onToast?.(`Moving to ${pendingSwitchRef.current}`);
          onAssistantReply?.(`Moving to ${pendingSwitchRef.current}.`);
          setActivePatientId?.(nextPatient.patientId);
          return;
        }

        if (decision === "end") {
          await endPatientSession();
          return;
        }

        if (decision === "stay") {
          appendAssistantMessage("Okay. Staying on chat.");
          return;
        }

        await endPatientSession();
        appendAssistantMessage("No next patient found. Continuing in doctor assistant mode without patient context.");
        return;
      }

      if (/confirm/i.test(cleanText)) {
        const latest = [...messagesRef.current].reverse().find((message) => message.analysis);
        if (latest) {
          await confirmPrescription(latest.id, latest.analysis);
          return;
        }
      }

      if (shouldRunAnalysis(cleanText)) {
        await runAnalysis(cleanText);
        return;
      }

      try {
        const response = await askDoctorModeAssistant({
          patientId: activePatient?.id || null,
          message: cleanText,
          conversationHistory: buildConversationHistory(messagesRef.current.slice(0, -1), nextDoctorMessage),
        });
        const reply = response?.reply || "Doctor AI Assistant is ready. Please ask another clinical question.";
        appendMessage({
          id: `assistant-${Date.now()}`,
          role: "ai",
          text: reply,
          time: formatTime(),
        });
        onAssistantReply?.(reply);
      } catch (error) {
        const errorText = error.message || "Doctor AI Assistant could not reply right now.";
        appendMessage({
          id: `assistant-error-${Date.now()}`,
          role: "ai",
          text: errorText,
          time: formatTime(),
        });
        onAssistantReply?.(errorText);
      }
    });
  }

  async function savePrescription(messageId, analysisDraft) {
    const medicines = (analysisDraft?.prescription || []).map(normalizePrescriptionItem).filter((item) => item.name);
    const payload = {
      consultationId: analysisDraft?.consultationId,
      patientId: activePatient?.id,
      medicines,
      status: analysisDraft?.status || "draft",
    };

    let result;
    if (analysisDraft?.prescriptionId) {
      result = await updateDoctorModePrescription(analysisDraft.prescriptionId, payload);
    } else {
      result = await createDoctorModePrescription(payload);
    }

    const nextAnalysis = {
      ...analysisDraft,
      prescriptionId: result?.id || analysisDraft?.prescriptionId,
      prescription: medicines,
      status: result?.status || "draft",
    };

    updateMessage(messageId, (message) => ({
      ...message,
      analysis: nextAnalysis,
    }));
    onToast?.("Prescription draft updated");
    return nextAnalysis;
  }

  async function confirmPrescription(messageId, analysisDraft) {
    let nextAnalysis = analysisDraft;
    if (!analysisDraft?.prescriptionId) {
      nextAnalysis = await savePrescription(messageId, analysisDraft);
    }
    const result = await confirmDoctorModePrescription(nextAnalysis.prescriptionId);
    let completion = null;
    if (nextAnalysis?.consultationId) {
      completion = await completeDoctorModeConsultation(nextAnalysis.consultationId);
    }
    await refreshQueue?.().catch(() => undefined);
    updateMessage(messageId, (message) => ({
      ...message,
      analysis: {
        ...message.analysis,
        prescriptionId: result?.id || message.analysis?.prescriptionId,
        status: result?.status || "sent",
      },
    }));
    onToast?.("Prescription confirmed and sent");
    const nextPatient = completion?.nextPatient || null;
    const nextPatientName = nextPatient?.patientId
      ? `${nextPatient.patientFirstName || ""} ${nextPatient.patientLastName || ""}`.trim() || "the next patient"
      : null;
    pendingDecisionRef.current = { mode: "post-confirm", nextPatient };
    appendAssistantMessage(
      nextPatientName
        ? `Prescription confirmed and sent. Do you want to move forward to ${nextPatientName} or stay on chat?`
        : "Prescription confirmed and sent. Do you want to move forward or stay on chat?"
    );
  }

  async function regenerateAnalysis(messageId, analysisDraft) {
    await runAnalysis(activePatient?.chiefComplaint || analysisDraft?.diagnosis || "", "regen", messageId);
  }

  function queuePatientSwitch(patientName) {
    pendingSwitchRef.current = patientName || "the selected patient";
    onToast?.(`Switched to ${patientName}`);
  }

  const latestAnalysisMessage = useMemo(
    () => [...messages].reverse().find((message) => message.analysis) || null,
    [messages]
  );

  return {
    messages,
    isAnalyzing,
    sendMessage,
    savePrescription,
    confirmPrescription,
    regenerateAnalysis,
    queuePatientSwitch,
    latestAnalysisMessage,
    endPatientSession,
  };
}
