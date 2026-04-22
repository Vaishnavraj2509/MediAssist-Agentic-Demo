import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  completeDoctorConsultation,
  getDoctorConsultation,
  getDoctorMedicalHistory,
  getDoctorTodayQueue,
  getDoctorUpcomingPatients,
  runDoctorAgent,
  saveDoctorConsultationVitals,
  updateDoctorConsultationDraft,
} from "../api/doctorApi.js";
import { runGeneralAgent } from "../api/agentApi.js";
import { askDoctorModeAssistant } from "../modules/doctorMode/services/doctorModeApi.js";
import useContinuousSpeech from "../hooks/useContinuousSpeech.js";
import { usePiperTtsStream } from "../modules/ttsStreaming/index.js";
import { playPiperAudioViaHttp } from "../modules/ttsStreaming/services/piperHttpTts.js";
import { globalAudioManager } from "../modules/ttsStreaming/services/globalAudioManager.js";
import "../styles/doctor-consultation-mode.css";

const COMPLETION_UNDO_WINDOW_MS = 5000;

function formatClockLabel(value) {
  if (!value) {
    return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

function formatQueueTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function pickBestVoice() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) {
    return null;
  }
  const preferredMatchers = [
    /Hindi|hi-IN/i,
    /Marathi|mr-IN/i,
    /Telugu|te-IN/i,
    /Google UK English Female/i,
    /Microsoft Aria/i,
    /Microsoft Jenny/i,
    /Microsoft Zira/i,
    /Samantha/i,
    /Ava/i,
    /Allison/i,
    /Karen/i,
    /Moira/i,
    /Google US English/i,
    /Microsoft Sonia/i,
    /Daniel/i,
  ];
  for (const matcher of preferredMatchers) {
    const found = voices.find((voice) => matcher.test(voice.name));
    if (found) return found;
  }
  return voices.find((voice) => /en[-_ ](US|GB|IN)/i.test(voice.lang) && /female|woman|aria|jenny|zira|samantha|ava|allison|karen|moira/i.test(voice.name))
    || voices.find((voice) => /en[-_ ](US|GB|IN)/i.test(voice.lang))
    || voices[0];
}

function normalizeConsultLanguage(language) {
  const value = String(language || "").trim().toLowerCase();
  if (value === "hi" || value === "hindi") return "hi";
  if (value === "mr" || value === "marathi") return "mr";
  if (value === "te" || value === "telugu") return "te";
  return "en";
}

function getConsultLanguageLabel(language) {
  return ({
    en: "English",
    hi: "Hindi",
    mr: "Marathi",
    te: "Telugu",
  })[normalizeConsultLanguage(language)] || "English";
}

function getSpeechLocale(language) {
  return ({
    en: "en-US",
    hi: "hi-IN",
    mr: "mr-IN",
    te: "te-IN",
  })[normalizeConsultLanguage(language)] || "en-US";
}

function getVoiceFallbackLocales(language) {
  const normalized = normalizeConsultLanguage(language);
  if (normalized === "mr") return ["mr-IN", "hi-IN", "en-IN", "en-US"];
  if (normalized === "hi") return ["hi-IN", "en-IN", "en-US"];
  if (normalized === "te") return ["te-IN", "en-IN", "en-US"];
  return ["en-IN", "en-US", "en-GB"];
}

function shouldPreferBrowserVoice(language) {
  // Low-latency mode: browser TTS starts faster than network streaming on most setups.
  // Keep Piper as fallback when browser TTS is unavailable.
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function normalizeAssistantSpeechText(text) {
  return String(text || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[_#>*-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!?;:])/g, "$1")
    .trim();
}

function splitSpeechIntoChunks(text) {
  const normalized = normalizeAssistantSpeechText(text);
  if (!normalized) {
    return [];
  }

  const chunks = normalized
    .split(/(?<=[.!?।])/u)
    .map((item) => item.trim())
    .filter(Boolean);

  const clauseChunks = chunks.length > 1
    ? chunks
    : normalized
    .split(/(?<=,|;|:)\s+/u)
    .map((item) => item.trim())
    .filter(Boolean);

  const maxChunkLength = 140;
  const flattened = clauseChunks.flatMap((chunk) => {
    if (chunk.length <= maxChunkLength) {
      return [chunk];
    }
    const words = chunk.split(/\s+/).filter(Boolean);
    const compact = [];
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > maxChunkLength && current) {
        compact.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) {
      compact.push(current);
    }
    return compact;
  });

  const firstChunkMaxLength = 64;
  if (!flattened.length || flattened[0].length <= firstChunkMaxLength) {
    return flattened;
  }

  const words = flattened[0].split(/\s+/).filter(Boolean);
  let firstChunk = "";
  const remainderWords = [];
  for (const word of words) {
    const candidate = firstChunk ? `${firstChunk} ${word}` : word;
    if (candidate.length <= firstChunkMaxLength || !firstChunk) {
      firstChunk = candidate;
    } else {
      remainderWords.push(word);
    }
  }

  if (!remainderWords.length) {
    return flattened;
  }

  const remainder = flattened[0].slice(firstChunk.length).trim();
  return [firstChunk, remainder, ...flattened.slice(1)].filter(Boolean);
}

function getSpeechProsody(language) {
  switch (normalizeConsultLanguage(language)) {
    case "hi":
      return { rate: 0.94, pitch: 1.02, volume: 1 };
    case "mr":
      return { rate: 0.95, pitch: 1.01, volume: 1 };
    case "te":
      return { rate: 0.93, pitch: 1.03, volume: 1 };
    default:
      return { rate: 0.97, pitch: 1.02, volume: 1 };
  }
}

function pickBestVoiceForLanguage(language) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const locale = getSpeechLocale(language);
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) {
    return null;
  }
  const languageMatchers = {
    "hi-IN": [/Hindi/i, /hi[-_ ]IN/i],
    "mr-IN": [/Marathi/i, /mr[-_ ]IN/i],
    "te-IN": [/Telugu/i, /te[-_ ]IN/i],
    "en-US": [/Google UK English Female/i, /Microsoft Aria/i, /Microsoft Jenny/i, /Microsoft Zira/i, /Samantha/i, /Google US English/i],
  };
  for (const matcher of languageMatchers[locale] || []) {
    const match = voices.find((voice) => matcher.test(voice.name) || matcher.test(voice.lang));
    if (match) {
      return match;
    }
  }
  const fallbackLocales = getVoiceFallbackLocales(language);
  return voices.find((voice) => fallbackLocales.includes(voice.lang))
    || voices.find((voice) => fallbackLocales.some((item) => voice.lang?.startsWith(item.split("-")[0])))
    || pickBestVoice();
}

function localizeDoctorText(language, key, params = {}) {
  const lang = normalizeConsultLanguage(language);
  const map = {
    en: {
      liveListening: "Live listening",
      voicePaused: "Voice loop paused",
      briefingDoctor: "AI briefing doctor",
      aiSpeaking: "AI speaking",
      responseReady: "Voice response ready",
      aiAnalyzing: "AI is analyzing",
      openingQueue: "Opening the live queue.",
      openingHistory: "Opening the patient history panel.",
      openingContext: "Opening the patient context panel.",
      openingActivity: "Opening recent activity.",
      hidingPanel: "Hiding the side panel.",
      showingPanel: "Showing the side panel.",
      openingVitals: "Opening vitals.",
      openingLabs: "Opening lab reports.",
      openingImaging: "Opening imaging.",
      openingChat: "Opening AI chat.",
      openingPrescription: "Opening the prescription editor.",
      openingAddMedicine: "Opening add medicine.",
      prescriptionCapturePrompt: "Say add to prescription first.",
      prescriptionCaptureStarted: "Prescription entry started. Say medicine, dosage, frequency, and duration.",
      prescriptionCapturePending: "Prescription entry updated. Still needed: {value}.",
      prescriptionCaptureComplete: "Medicine added to prescription: {value}.",
      confirmingVisit: "Confirming and sending this consultation.",
      nextPatientReady: "Opening the next patient.",
      noNextPatient: "No next patient is available right now.",
      askOpenNextPatient: "Consultation is complete. Do you want to move forward or stay on chat?",
      askQueueEnded: "Patient queue has ended. Do you want to move forward or stay on chat?",
      continueWithoutPatient: "Continuing chat. You can keep talking here or return to the doctor assistant.",
      endingSession: "Ending this session and opening the doctor assistant.",
      nextPatientCancelled: "Okay. I will stay on this screen.",
      starterPrescriptionReady: "A draft starter prescription is ready for review.",
      voiceInterrupted: "Voice loop interrupted",
      repeatSnapshot: "Repeating the patient snapshot for {name}.",
      historySummary: "History summary: {value}.",
      currentVitals: "Current vitals: {value}.",
      allergies: "Recorded allergies: {value}.",
      identity: "{name}, {value}.",
      diagnosis: "Working diagnosis: {value}.",
      medicines: "Draft medicines: {value}.",
      tests: "Suggested tests: {value}.",
      labTestAdded: "Lab test added: {value}.",
      labTestsAdded: "Lab tests added: {value}.",
      labTestExists: "That lab test is already on the list: {value}.",
      prescriptionUpdated: "Prescription draft updated: {value}.",
    },
    hi: {
      liveListening: "लाइव सुन रहा है",
      voicePaused: "वॉइस लूप रुका है",
      briefingDoctor: "एआई डॉक्टर को ब्रीफ कर रहा है",
      aiSpeaking: "एआई बोल रहा है",
      responseReady: "वॉइस उत्तर तैयार है",
      aiAnalyzing: "एआई विश्लेषण कर रहा है",
      openingQueue: "लाइव कतार खोल रहा हूँ।",
      openingHistory: "रोगी का इतिहास पैनल खोल रहा हूँ।",
      openingContext: "रोगी संदर्भ पैनल खोल रहा हूँ।",
      openingActivity: "हाल की गतिविधि खोल रहा हूँ।",
      hidingPanel: "साइड पैनल छिपा रहा हूँ।",
      showingPanel: "साइड पैनल दिखा रहा हूँ।",
      openingVitals: "वाइटल्स खोल रहा हूँ।",
      openingLabs: "लैब रिपोर्ट खोल रहा हूँ।",
      openingImaging: "इमेजिंग खोल रहा हूँ।",
      openingChat: "एआई चैट खोल रहा हूँ।",
      openingPrescription: "प्रिस्क्रिप्शन एडिटर खोल रहा हूँ।",
      openingAddMedicine: "दवा जोड़ने का फ़ॉर्म खोल रहा हूँ।",
      prescriptionCapturePrompt: "पहले add to prescription बोलें।",
      prescriptionCaptureStarted: "प्रिस्क्रिप्शन एंट्री शुरू हुई। दवा, डोज, फ्रीक्वेंसी और ड्यूरेशन बोलें।",
      prescriptionCapturePending: "प्रिस्क्रिप्शन एंट्री अपडेट हुई। अभी चाहिए: {value}.",
      prescriptionCaptureComplete: "दवा प्रिस्क्रिप्शन में जोड़ दी गई: {value}.",
      confirmingVisit: "इस कंसल्टेशन को कन्फर्म करके भेज रहा हूँ।",
      nextPatientReady: "अगले मरीज को खोल रहा हूँ।",
      noNextPatient: "अभी अगला मरीज उपलब्ध नहीं है।",
      askOpenNextPatient: "कंसल्टेशन पूरा हो गया है। क्या आप आगे बढ़ना चाहते हैं या चैट पर रहना चाहते हैं?",
      askQueueEnded: "मरीजों की कतार समाप्त हो गई है। क्या आप आगे बढ़ना चाहते हैं या चैट पर रहना चाहते हैं?",
      continueWithoutPatient: "चैट जारी है। आप यहीं बात जारी रख सकते हैं या डॉक्टर असिस्टेंट पर लौट सकते हैं।",
      endingSession: "यह सेशन बंद करके डॉक्टर असिस्टेंट खोल रहा हूँ।",
      nextPatientCancelled: "ठीक है। मैं इसी स्क्रीन पर रहता हूँ।",
      starterPrescriptionReady: "रिव्यू के लिए ड्राफ्ट प्रिस्क्रिप्शन तैयार है।",
      voiceInterrupted: "वॉइस लूप बाधित हुआ",
      repeatSnapshot: "{name} की मरीज जानकारी फिर से बता रहा हूँ।",
      historySummary: "इतिहास सारांश: {value}.",
      currentVitals: "वर्तमान वाइटल्स: {value}.",
      allergies: "रिकॉर्ड की गई एलर्जी: {value}.",
      identity: "{name}, {value}.",
      diagnosis: "वर्किंग डायग्नोसिस: {value}.",
      medicines: "ड्राफ्ट दवाएँ: {value}.",
      tests: "सुझाए गए टेस्ट: {value}.",
      labTestAdded: "लैब टेस्ट जोड़ दिया गया: {value}.",
      labTestsAdded: "लैब टेस्ट जोड़ दिए गए: {value}.",
      labTestExists: "यह लैब टेस्ट पहले से सूची में है: {value}.",
      prescriptionUpdated: "प्रिस्क्रिप्शन ड्राफ्ट अपडेट हुआ: {value}.",
    },
    mr: {
      liveListening: "लाइव्ह ऐकत आहे",
      voicePaused: "व्हॉइस लूप थांबला आहे",
      briefingDoctor: "एआय डॉक्टरला ब्रीफ करत आहे",
      aiSpeaking: "एआय बोलत आहे",
      responseReady: "व्हॉइस उत्तर तयार आहे",
      aiAnalyzing: "एआय विश्लेषण करत आहे",
      openingQueue: "लाइव्ह रांग उघडत आहे.",
      openingHistory: "रुग्णाचा इतिहास पॅनेल उघडत आहे.",
      openingContext: "रुग्ण संदर्भ पॅनेल उघडत आहे.",
      openingActivity: "अलीकडील हालचाल उघडत आहे.",
      hidingPanel: "साइड पॅनेल लपवत आहे.",
      showingPanel: "साइड पॅनेल दाखवत आहे.",
      openingVitals: "व्हायटल्स उघडत आहे.",
      openingLabs: "लॅब अहवाल उघडत आहे.",
      openingImaging: "इमेजिंग उघडत आहे.",
      openingChat: "एआय चॅट उघडत आहे.",
      openingPrescription: "प्रिस्क्रिप्शन एडिटर उघडत आहे.",
      openingAddMedicine: "नवे औषध जोडण्याचा फॉर्म उघडत आहे.",
      prescriptionCapturePrompt: "आधी add to prescription म्हणा.",
      prescriptionCaptureStarted: "प्रिस्क्रिप्शन एंट्री सुरू झाली. औषध, डोस, फ्रीक्वेन्सी आणि ड्युरेशन सांगा.",
      prescriptionCapturePending: "प्रिस्क्रिप्शन एंट्री अपडेट झाली. अजून हवे: {value}.",
      prescriptionCaptureComplete: "औषध प्रिस्क्रिप्शनमध्ये जोडले: {value}.",
      confirmingVisit: "ही कन्सल्टेशन कन्फर्म करून पाठवत आहे.",
      nextPatientReady: "पुढचा रुग्ण उघडत आहे.",
      noNextPatient: "आत्ता पुढचा रुग्ण उपलब्ध नाही.",
      askOpenNextPatient: "कन्सल्टेशन पूर्ण झाले आहे. पुढे जायचे का चॅटवर थांबायचे?",
      askQueueEnded: "रुग्णांची रांग संपली आहे. पुढे जायचे का चॅटवर थांबायचे?",
      continueWithoutPatient: "चॅट सुरू ठेवत आहे. तुम्ही इथेच बोलणे सुरू ठेवू शकता किंवा डॉक्टर असिस्टंटकडे जाऊ शकता.",
      endingSession: "हे सत्र बंद करून डॉक्टर असिस्टंट उघडत आहे.",
      nextPatientCancelled: "ठीक आहे. मी याच स्क्रीनवर थांबतो.",
      starterPrescriptionReady: "रिव्ह्यूसाठी मसुदा प्रिस्क्रिप्शन तयार आहे.",
      voiceInterrupted: "व्हॉइस लूप खंडित झाला",
      repeatSnapshot: "{name} साठी रुग्णाचा सारांश पुन्हा सांगत आहे.",
      historySummary: "इतिहास सारांश: {value}.",
      currentVitals: "सध्याचे व्हायटल्स: {value}.",
      allergies: "नोंदवलेल्या अॅलर्जी: {value}.",
      identity: "{name}, {value}.",
      diagnosis: "वर्किंग डायग्नोसिस: {value}.",
      medicines: "मसुदा औषधे: {value}.",
      tests: "सुचवलेले टेस्ट: {value}.",
      labTestAdded: "लॅब टेस्ट जोडला: {value}.",
      labTestsAdded: "लॅब टेस्ट जोडले: {value}.",
      labTestExists: "हा लॅब टेस्ट आधीच यादीत आहे: {value}.",
      prescriptionUpdated: "प्रिस्क्रिप्शन मसुदा अपडेट झाला: {value}.",
    },
    te: {
      liveListening: "లైవ్‌గా వింటోంది",
      voicePaused: "వాయిస్ లూప్ నిలిచింది",
      briefingDoctor: "ఎఐ డాక్టర్‌కు బ్రీఫ్ చెబుతోంది",
      aiSpeaking: "ఎఐ మాట్లాడుతోంది",
      responseReady: "వాయిస్ సమాధానం సిద్ధంగా ఉంది",
      aiAnalyzing: "ఎఐ విశ్లేషిస్తోంది",
      openingQueue: "లైవ్ క్యూను తెరుస్తున్నాను.",
      openingHistory: "రోగి చరిత్ర ప్యానెల్ తెరుస్తున్నాను.",
      openingContext: "రోగి కాంటెక్స్ట్ ప్యానెల్ తెరుస్తున్నాను.",
      openingActivity: "ఇటీవలి కార్యకలాపాలను తెరుస్తున్నాను.",
      hidingPanel: "సైడ్ ప్యానెల్ దాచుతున్నాను.",
      showingPanel: "సైడ్ ప్యానెల్ చూపిస్తున్నాను.",
      openingVitals: "వైటల్స్ తెరుస్తున్నాను.",
      openingLabs: "ల్యాబ్ రిపోర్ట్స్ తెరుస్తున్నాను.",
      openingImaging: "ఇమేజింగ్ తెరుస్తున్నాను.",
      openingChat: "ఎఐ చాట్ తెరుస్తున్నాను.",
      openingPrescription: "ప్రిస్క్రిప్షన్ ఎడిటర్ తెరుస్తున్నాను.",
      openingAddMedicine: "కొత్త మందు జోడించే ఫారమ్ తెరుస్తున్నాను.",
      prescriptionCapturePrompt: "ముందు add to prescription అని చెప్పండి.",
      prescriptionCaptureStarted: "ప్రిస్క్రిప్షన్ ఎంట్రీ ప్రారంభమైంది. మందు, డోసేజ్, ఫ్రీక్వెన్సీ, డ్యురేషన్ చెప్పండి.",
      prescriptionCapturePending: "ప్రిస్క్రిప్షన్ ఎంట్రీ అప్‌డేట్ అయింది. ఇంకా కావాల్సింది: {value}.",
      prescriptionCaptureComplete: "మందు ప్రిస్క్రిప్షన్‌లో జోడించబడింది: {value}.",
      confirmingVisit: "ఈ కన్సల్టేషన్‌ను నిర్ధారించి పంపిస్తున్నాను.",
      nextPatientReady: "తర్వాతి రోగిని తెరుస్తున్నాను.",
      noNextPatient: "ఇప్పుడే తర్వాతి రోగి అందుబాటులో లేడు.",
      askOpenNextPatient: "కన్సల్టేషన్ పూర్తయింది. ముందుకు వెళ్లాలా లేదా చాట్‌లోనే ఉండాలా?",
      askQueueEnded: "రోగుల క్యూ ముగిసింది. ముందుకు వెళ్లాలా లేదా చాట్‌లోనే ఉండాలా?",
      continueWithoutPatient: "చాట్ కొనసాగుతోంది. మీరు ఇక్కడే కొనసాగించవచ్చు లేదా డాక్టర్ అసిస్టెంట్‌కు వెళ్లవచ్చు.",
      endingSession: "ఈ సెషన్‌ను ముగించి డాక్టర్ అసిస్టెంట్‌ను తెరవుతున్నాను.",
      nextPatientCancelled: "సరే. ఇదే స్క్రీన్‌లో ఉంటాను.",
      starterPrescriptionReady: "సమీక్ష కోసం డ్రాఫ్ట్ ప్రిస్క్రిప్షన్ సిద్ధంగా ఉంది.",
      voiceInterrupted: "వాయిస్ లూప్ అంతరాయం కలిగింది",
      repeatSnapshot: "{name} కోసం రోగి వివరాలను మళ్లీ చెబుతున్నాను.",
      historySummary: "చరిత్ర సారాంశం: {value}.",
      currentVitals: "ప్రస్తుత వైటల్స్: {value}.",
      allergies: "నమోదైన అలెర్జీలు: {value}.",
      identity: "{name}, {value}.",
      diagnosis: "ప్రస్తుత నిర్ధారణ దిశ: {value}.",
      medicines: "డ్రాఫ్ట్ మందులు: {value}.",
      tests: "సూచించిన పరీక్షలు: {value}.",
      labTestAdded: "ల్యాబ్ టెస్ట్ జోడించబడింది: {value}.",
      labTestsAdded: "ల్యాబ్ టెస్టులు జోడించబడ్డాయి: {value}.",
      labTestExists: "ఆ ల్యాబ్ టెస్ట్ ఇప్పటికే జాబితాలో ఉంది: {value}.",
      prescriptionUpdated: "ప్రిస్క్రిప్షన్ డ్రాఫ్ట్ అప్‌డేట్ అయింది: {value}.",
    },
  };
  let template = (map[lang] || map.en)[key] || map.en[key] || "";
  Object.entries(params).forEach(([paramKey, value]) => {
    template = template.replaceAll(`{${paramKey}}`, String(value));
  });
  return template;
}

function buildLocalizedDoctorBrief(language, patient, consultationData, currentQueuePosition, vitals) {
  const lang = normalizeConsultLanguage(language);
  const values = {
    name: patient.name,
    age: patient.age,
    gender: patient.gender,
    queue: currentQueuePosition,
    complaint: patient.complaint || "not recorded",
    allergies: consultationData?.allergies || "none recorded",
    pulse: vitals.heartRate || consultationData?.vitals?.heartRate || "not recorded",
    systolic: vitals.systolic || consultationData?.vitals?.systolicBp || "not recorded",
    diastolic: vitals.diastolic || consultationData?.vitals?.diastolicBp || "not recorded",
    temp: vitals.temperature || consultationData?.vitals?.temperatureF || "not recorded",
    oxygen: vitals.oxygen || consultationData?.vitals?.oxygenSaturation || "not recorded",
  };
  const templates = {
    en: "{name} is ready for consultation. Age {age}, {gender}. Queue number {queue}. Chief complaint: {complaint}. Allergies: {allergies}. Vitals: pulse {pulse}, blood pressure {systolic} over {diastolic}, temperature {temp}, oxygen saturation {oxygen}.",
    hi: "{name} परामर्श के लिए तैयार हैं। आयु {age}, {gender}. कतार क्रमांक {queue}. मुख्य शिकायत: {complaint}. एलर्जी: {allergies}. वाइटल्स: पल्स {pulse}, रक्तचाप {systolic} पर {diastolic}, तापमान {temp}, ऑक्सीजन सैचुरेशन {oxygen}.",
    mr: "{name} तपासणीसाठी तयार आहेत. वय {age}, {gender}. रांग क्रमांक {queue}. मुख्य तक्रार: {complaint}. अॅलर्जी: {allergies}. व्हायटल्स: नाडी {pulse}, रक्तदाब {systolic} वर {diastolic}, तापमान {temp}, ऑक्सिजन सॅच्युरेशन {oxygen}.",
    te: "{name} కన్సల్టేషన్‌కు సిద్ధంగా ఉన్నారు. వయస్సు {age}, {gender}. క్యూ నంబర్ {queue}. ప్రధాన ఫిర్యాదు: {complaint}. అలెర్జీలు: {allergies}. వైటల్స్: పల్స్ {pulse}, రక్తపోటు {systolic} పై {diastolic}, ఉష్ణోగ్రత {temp}, ఆక్సిజన్ సాచ్యురేషన్ {oxygen}.",
  };
  let text = templates[lang] || templates.en;
  Object.entries(values).forEach(([paramKey, value]) => {
    text = text.replaceAll(`{${paramKey}}`, String(value));
  });
  return text;
}

function buildStarterMedicines(complaint) {
  const source = String(complaint || "").toLowerCase();
  if (!source) {
    return [];
  }
  if (source.includes("fever") || source.includes("body pain")) {
    return [{ name: "Paracetamol", dosage: "500 mg", frequency: "SOS / as advised", duration: "3 days" }];
  }
  if (source.includes("cough") || source.includes("cold")) {
    return [{ name: "Cough relief syrup", dosage: "5 ml", frequency: "Twice daily", duration: "5 days" }];
  }
  if (source.includes("gas") || source.includes("stomach") || source.includes("acidity")) {
    return [{ name: "Pantoprazole", dosage: "40 mg", frequency: "Once daily", duration: "5 days" }];
  }
  if (source.includes("headache")) {
    return [{ name: "Paracetamol", dosage: "500 mg", frequency: "SOS / as advised", duration: "3 days" }];
  }
  return [{ name: "Supportive care", dosage: "As advised", frequency: "Per doctor review", duration: "Short course" }];
}

function buildStarterPrescriptionSpeech(language, medicines) {
  if (!Array.isArray(medicines) || !medicines.length) {
    return "";
  }
  const summary = medicines
    .map((item) => [item.name, item.dosage, item.frequency, item.duration].filter(Boolean).join(" "))
    .join(", ");
  const lang = normalizeConsultLanguage(language);
  if (lang === "hi") {
    return `प्रारंभिक प्रिस्क्रिप्शन सुझाव: ${summary}. कृपया रिव्यू करके कन्फर्म करें।`;
  }
  if (lang === "mr") {
    return `सुरुवातीचा प्रिस्क्रिप्शन सल्ला: ${summary}. कृपया तपासून कन्फर्म करा.`;
  }
  if (lang === "te") {
    return `ప్రారంభ ప్రిస్క్రిప్షన్ సూచన: ${summary}. దయచేసి చూసి నిర్ధారించండి.`;
  }
  return `Initial prescription suggestion: ${summary}. Please review and confirm.`;
}

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4L12 3Z" />
      <path d="m18.5 15 1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z" />
    </svg>
  );
}

function TickIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function AttachmentIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21.4 11.1 12 20.5a6 6 0 1 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.4 9.4a2 2 0 1 1-2.8-2.8l8.5-8.5" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="6" height="6" rx="1.4" />
      <rect x="14" y="4" width="6" height="6" rx="1.4" />
      <rect x="4" y="14" width="6" height="6" rx="1.4" />
      <rect x="14" y="14" width="6" height="6" rx="1.4" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
      <circle cx="9.5" cy="7" r="3.2" />
      <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.4a3.2 3.2 0 0 1 0 6.2" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.8v4.8l3.2 1.8" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M21.5 12h-2.2M4.7 12H2.5M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6M18.7 18.7l-1.6-1.6M6.9 6.9 5.3 5.3" />
    </svg>
  );
}

function makePatient(routePatient, consultationData, patientId) {
  if (!patientId) {
    return {
      id: null,
      name: "Doctor AI Assistant",
      firstName: "Doctor",
      lastName: "AI Assistant",
      age: "-",
      gender: "General mode",
      blood: "-",
      complaint: "General clinical and workflow support",
      queueNumber: "-",
    };
  }
  const name = consultationData?.patientName || routePatient?.name || "Patient";
  const parts = name.trim().split(/\s+/);
  return {
    id: patientId,
    name,
    firstName: parts[0] || routePatient?.firstName || "",
    lastName: parts.slice(1).join(" ") || routePatient?.lastName || "",
    age: consultationData?.age ?? routePatient?.age ?? "-",
    gender: consultationData?.gender || routePatient?.gender || "-",
    blood: consultationData?.bloodGroup || routePatient?.blood || "-",
    complaint: consultationData?.chiefComplaint || routePatient?.complaint || "-",
    queueNumber: consultationData?.queueNumber || routePatient?.queueNumber || "-",
  };
}

function createPayload(vitals, diagnoses, medicines, orderedTests, doctorNotes, followUpInstructions) {
  return {
    vitals: {
      heartRate: vitals.heartRate ? Number(vitals.heartRate) : null,
      systolicBp: vitals.systolic ? Number(vitals.systolic) : null,
      diastolicBp: vitals.diastolic ? Number(vitals.diastolic) : null,
      temperatureF: vitals.temperature ? Number(vitals.temperature) : null,
      oxygenSaturation: vitals.oxygen ? Number(vitals.oxygen) : null,
    },
    diagnoses,
    medicines,
    orderedTests,
    doctorNotes,
    followUpInstructions,
  };
}

function mapNextPatient(nextPatient) {
  if (!nextPatient) return null;
  const firstName = nextPatient.patientFirstName || "";
  const lastName = nextPatient.patientLastName || "";
  const name = `${firstName} ${lastName}`.trim() || "Patient";
  return {
    id: nextPatient.patientId,
    queueId: nextPatient.queueId,
    queueNumber: nextPatient.queueNumber,
    name,
    firstName,
    lastName,
    age: nextPatient.age ?? "-",
    gender: nextPatient.gender || "-",
    blood: nextPatient.bloodGroup || "-",
    complaint: nextPatient.chiefComplaint || "Medical cause not recorded yet.",
    status: nextPatient.status || "ASSIGNED",
  };
}

function buildAgentPrompt(patient, consultationData, history) {
  const visitNotes = (history || [])
    .slice(0, 3)
    .map((item) => `${item.title || "Visit"}: ${item.doctorNotes || item.summary || "No notes"}`)
    .join(" | ");
  return [
    `Patient ${patient.name}, ${patient.age} ${patient.gender}.`,
    `Chief complaint: ${patient.complaint}.`,
    `Known allergies: ${consultationData?.allergies || "None recorded"}.`,
    visitNotes ? `Previous history: ${visitNotes}.` : "",
    "Run a consultation analysis with diagnosis direction, medicines, tests, and doctor advice.",
  ]
    .filter(Boolean)
    .join(" ");
}

function buildConversationPrompt(patient, consultationData, history, conversationTurns, latestDoctorUtterance) {
  const recentTurns = conversationTurns
    .slice(-6)
    .map((turn) => `${turn.role === "doctor" ? "Doctor" : "AI"}: ${turn.text}`)
    .join("\n");
  return [
    "You are in a live doctor-AI consultation conversation.",
    "Reply conversationally in 1 to 3 short sentences unless the doctor asks for a detailed answer.",
    "Do not repeat the full patient summary every turn.",
    "Acknowledge the doctor's latest utterance directly, then answer or ask the next useful question.",
    "If the doctor asks about patient history, summarize the previous visits clearly, specifically, and directly.",
    `Patient: ${patient.name}, ${patient.age}, ${patient.gender}.`,
    `Chief complaint: ${patient.complaint || consultationData?.chiefComplaint || "Not recorded"}.`,
    `Allergies: ${consultationData?.allergies || "None recorded"}.`,
    history?.length ? `Relevant history: ${(history || []).slice(0, 2).map((item) => item.title || item.summary || item.doctorNotes).filter(Boolean).join(" | ")}` : "",
    recentTurns ? `Conversation so far:\n${recentTurns}` : "",
    `Doctor just said: ${latestDoctorUtterance}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function buildTranscriptContext(patient, consultationData, history, conversationTurns, liveTranscript) {
  const recentTurns = conversationTurns
    .slice(-6)
    .map((turn) => `${turn.role === "doctor" ? "Doctor" : "AI"}: ${turn.text}`)
    .join("\n");
  return [
    `Patient: ${patient.name}, ${patient.age}, ${patient.gender}.`,
    `Chief complaint: ${patient.complaint || consultationData?.chiefComplaint || "Not recorded"}.`,
    `Allergies: ${consultationData?.allergies || "None recorded"}.`,
    history?.length ? `Medical history: ${(history || []).slice(0, 3).map((item) => item.title || item.summary || item.doctorNotes).filter(Boolean).join(" | ")}` : "",
    liveTranscript ? `Live speech transcript: ${liveTranscript}` : "",
    recentTurns ? `Recent conversation:\n${recentTurns}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function countWords(text) {
  return String(text || "").trim().split(/\s+/).filter(Boolean).length;
}

function normalizeSpeechText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyAssistantEcho(candidateText, assistantText) {
  const candidate = normalizeSpeechText(candidateText);
  const assistant = normalizeSpeechText(assistantText);
  if (!candidate || !assistant) {
    return false;
  }
  if (candidate.length >= 18 && assistant.includes(candidate)) {
    return true;
  }
  const candidateWords = candidate.split(" ").filter(Boolean);
  if (candidateWords.length < 4) {
    return false;
  }
  const assistantWords = new Set(assistant.split(" ").filter(Boolean));
  const overlapCount = candidateWords.filter((word) => assistantWords.has(word)).length;
  return overlapCount / candidateWords.length >= 0.82;
}

function parseStructuredMedicineCommand(text) {
  const source = String(text || "").trim();
  const lower = source.toLowerCase();
  if (!source || (!lower.includes("medicine") && !lower.includes("medication") && !lower.includes("drug"))) {
    return null;
  }

  const labels = [
    { field: "name", matches: ["medicine", "medication", "drug"] },
    { field: "dosage", matches: ["dosage", "dose"] },
    { field: "frequency", matches: ["frequency"] },
    { field: "duration", matches: ["duration"] },
  ];

  const positions = labels.flatMap(({ field, matches }) => matches.map((label) => {
    const index = lower.indexOf(label);
    return index >= 0 ? { field, label, index } : null;
  })).filter(Boolean).sort((a, b) => a.index - b.index);

  if (!positions.length) {
    return null;
  }

  const parsed = { name: "", dosage: "", frequency: "", duration: "" };
  positions.forEach((item, index) => {
    const start = item.index + item.label.length;
    const end = index + 1 < positions.length ? positions[index + 1].index : source.length;
    const value = source.slice(start, end).trim().replace(/^[:,-]\s*/, "").trim();
    if (!value) {
      return;
    }
    parsed[item.field] = value;
  });

  return parsed.name ? parsed : null;
}

function parsePrescriptionEntryFields(text) {
  const source = String(text || "").trim();
  if (!source) {
    return null;
  }

  const pattern = /\b(medicine|medication|drug|dosage|dose|frequency|duration)\b\s*(?:\[([^\]]+)\]|[:,-]\s*([^\n,;]+)|\s+([^\n,;]+))/gi;
  const parsed = {};
  let match = pattern.exec(source);

  while (match) {
    const rawLabel = String(match[1] || "").toLowerCase();
    const value = [match[2], match[3], match[4]].find(Boolean)?.trim() || "";
    const field = rawLabel === "medicine" || rawLabel === "medication" || rawLabel === "drug"
      ? "name"
      : rawLabel === "dose"
        ? "dosage"
        : rawLabel;

    if (field && value) {
      parsed[field] = value;
    }
    match = pattern.exec(source);
  }

  const directCommandMatch = source.match(/^(?:please\s+)?(?:add|new)\s+(?:to\s+)?(?:prescription|medicine|medication|drug)\b[\s:,-]*(.+)$/i);
  if (directCommandMatch?.[1] && !parsed.name) {
    const commandBody = directCommandMatch[1].trim();
    const nextFieldMatch = commandBody.match(/\b(?:medicine|medication|drug|dosage|dose|frequency|duration)\b/i);
    const inferredName = (nextFieldMatch ? commandBody.slice(0, nextFieldMatch.index) : commandBody)
      .replace(/^[:,-]\s*/, "")
      .replace(/[.?!]+$/, "")
      .trim();

    if (inferredName) {
      parsed.name = inferredName;
    }
  }

  return Object.keys(parsed).length ? parsed : null;
}

function getMissingPrescriptionFields(medicine) {
  return [
    { key: "name", label: "medicine" },
    { key: "dosage", label: "dosage" },
    { key: "frequency", label: "frequency" },
    { key: "duration", label: "duration" },
  ].filter((item) => !String(medicine?.[item.key] || "").trim()).map((item) => item.label);
}

function upsertMedicineEntry(entries, medicine) {
  const normalizedName = String(medicine?.name || "").trim().toLowerCase();
  if (!normalizedName) {
    return entries;
  }

  const nextEntry = {
    name: String(medicine.name || "").trim(),
    dosage: String(medicine.dosage || "").trim(),
    frequency: String(medicine.frequency || "").trim(),
    duration: String(medicine.duration || "").trim(),
  };

  const index = entries.findIndex((item) => String(item?.name || "").trim().toLowerCase() === normalizedName);
  if (index >= 0) {
    const next = [...entries];
    next[index] = nextEntry;
    return next;
  }
  return [...entries, nextEntry];
}

function removeMedicineEntry(entries, medicineName) {
  const normalizedName = String(medicineName || "").trim().toLowerCase();
  if (!normalizedName) {
    return entries;
  }
  return (Array.isArray(entries) ? entries : []).filter((item) => String(item?.name || "").trim().toLowerCase() !== normalizedName);
}

function extractMedicineDetails(source) {
  const text = String(source || "").trim();
  if (!text) {
    return {};
  }

  const dosageMatch = text.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml)\b/i);
  const durationMatch = text.match(/\bfor\s+([^,.;]+?(?:day|days|week|weeks|month|months))\b/i);
  const frequencyMatch = text.match(/\b(once daily|twice daily|thrice daily|daily|once a day|twice a day|thrice a day|sos|as advised|od|bd|tid|qid|hs)\b/i);

  return {
    dosage: dosageMatch?.[0]?.trim() || "",
    duration: durationMatch?.[1]?.trim() || "",
    frequency: frequencyMatch?.[1]?.trim() || "",
  };
}

function applyMedicationCommand(text, currentMedicines) {
  const source = String(text || "").trim();
  const normalizedSource = source.toLowerCase();
  const medicineList = Array.isArray(currentMedicines) ? currentMedicines : [];

  if (!source || !/\b(add|start|include|remove|stop|delete|discontinue|reduce|decrease|increase|change|update|modify|replace)\b/i.test(source)) {
    return null;
  }

  let nextMedicines = medicineList.map((item) => ({
    name: String(item?.name || "").trim(),
    dosage: String(item?.dosage || "").trim(),
    frequency: String(item?.frequency || "").trim(),
    duration: String(item?.duration || "").trim(),
  }));
  let changed = false;

  const removeMatch = source.match(/\b(?:remove|stop|delete|discontinue)\s+([a-z][a-z0-9\s-]*)/i);
  if (removeMatch?.[1]) {
    const medicineName = removeMatch[1].trim().split(/\s+(?:for|with|because|and)\b/i)[0].trim();
    const filtered = removeMedicineEntry(nextMedicines, medicineName);
    if (filtered.length !== nextMedicines.length) {
      nextMedicines = filtered;
      changed = true;
    }
  }

  const updatePatterns = [
    /\b(?:reduce|decrease|increase|change|update|modify)\s+([a-z][a-z0-9\s-]*?)\s+to\s+([^,.]+?)(?=\s+\band\b|$)/ig,
    /\b(?:reduce|decrease|increase|change|update|modify)\s+([a-z][a-z0-9\s-]*?)\s+([^,.]+?)(?=\s+\band\b|$)/ig,
  ];

  updatePatterns.forEach((pattern) => {
    let match = pattern.exec(source);
    while (match) {
      const medicineName = String(match[1] || "").trim();
      const updateText = String(match[2] || "").trim();
      const details = extractMedicineDetails(updateText);
      const index = nextMedicines.findIndex((item) => item.name.toLowerCase() === medicineName.toLowerCase());
      if (index >= 0) {
        nextMedicines[index] = {
          ...nextMedicines[index],
          dosage: details.dosage || nextMedicines[index].dosage,
          frequency: details.frequency || nextMedicines[index].frequency,
          duration: details.duration || nextMedicines[index].duration,
        };
        changed = true;
      }
      match = pattern.exec(source);
    }
  });

  const addMatches = source.matchAll(/\b(?:add|start|include)(?:\s+(?:medicine|medication|drug|prescription))?\s+([a-z][a-z0-9\s-]*?)(?=\s+\band\b|$)/ig);
  for (const match of addMatches) {
    const rawClause = String(match[1] || "").trim();
    if (!rawClause) {
      continue;
    }
    const details = extractMedicineDetails(rawClause);
    const name = rawClause
      .replace(/\bfor\s+[^,.;]+$/i, "")
      .replace(/\b(once daily|twice daily|thrice daily|daily|once a day|twice a day|thrice a day|sos|as advised|od|bd|tid|qid|hs)\b.*$/i, "")
      .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml)\b.*$/i, "")
      .trim();

    if (!name) {
      continue;
    }

    nextMedicines = upsertMedicineEntry(nextMedicines, {
      name,
      dosage: details.dosage,
      frequency: details.frequency,
      duration: details.duration,
    });
    changed = true;
  }

  if (!changed && /\bshow final prescription\b/.test(normalizedSource)) {
    return medicineList;
  }

  return changed ? nextMedicines : null;
}

function buildPrescriptionDraftReply(medicines) {
  const list = (Array.isArray(medicines) ? medicines : [])
    .filter((item) => String(item?.name || "").trim())
    .map((item) => {
      const details = [item?.dosage, item?.frequency, item?.duration].filter(Boolean).join(" - ");
      return details ? `${item.name} (${details})` : item.name;
    });

  return list.length
    ? `Current draft medicines: ${list.join(", ")}.`
    : "There are no medicines drafted yet for this consultation.";
}

function mergeUniqueTests(existingTests, nextTests) {
  const next = Array.isArray(existingTests) ? [...existingTests] : [];
  (Array.isArray(nextTests) ? nextTests : []).forEach((item) => {
    const clean = String(item || "").trim();
    if (!clean) {
      return;
    }
    if (!next.some((existing) => String(existing || "").trim().toLowerCase() === clean.toLowerCase())) {
      next.push(clean);
    }
  });
  return next;
}

function parseLabTestCommand(text) {
  const source = String(text || "").trim();
  const lower = source.toLowerCase();
  if (!source) {
    return null;
  }

  const patterns = [
    /^(?:please\s+)?(?:add|order|request|include)\s+(?:the\s+)?(?:lab\s+)?(?:test|tests|report|reports|lab report|lab reports|investigation|investigations)\s+(.+)$/i,
    /^(?:please\s+)?(?:add|order|request|include)\s+(.+?)\s+(?:as\s+)?(?:a\s+)?(?:lab\s+)?(?:test|report|investigation)s?$/i,
  ];

  const matched = patterns.map((pattern) => source.match(pattern)).find(Boolean);
  const rawValue = matched?.[1]?.trim();
  if (!rawValue) {
    return null;
  }

  const cleanedValue = rawValue
    .replace(/\bfor (?:this|the) patient\b/gi, "")
    .replace(/\bplease\b/gi, "")
    .trim()
    .replace(/[.?!]+$/, "")
    .trim();

  if (!cleanedValue) {
    return null;
  }

  const tests = cleanedValue
    .split(/\s*(?:,| and | & |\/)\s*/i)
    .map((item) => item.trim())
    .filter(Boolean);

  return tests.length ? tests : [cleanedValue];
}

function normalizeList(values) {
  return Array.isArray(values) ? values.filter(Boolean) : [];
}

function buildDoctorBriefData(patient, consultationData, history, vitals, diagnoses, medicines, orderedTests, agentResponse, currentQueuePosition) {
  const recordedVitals = consultationData?.vitals || {};
  const activeDiagnoses = normalizeList(agentResponse?.diagnosisSuggestions?.length ? agentResponse.diagnosisSuggestions : diagnoses);
  const activeTests = normalizeList(agentResponse?.suggestedTests?.length ? agentResponse.suggestedTests : orderedTests);
  const activeHistory = normalizeList(agentResponse?.historyHighlights?.length ? agentResponse.historyHighlights : history.slice(0, 3).map((item) => item.title || item.summary || item.doctorNotes));
  const activeMedicines = normalizeList(agentResponse?.prescriptionSuggestions?.length ? agentResponse.prescriptionSuggestions : medicines)
    .map((item) => {
      const name = item?.name || "Medicine";
      const details = [item?.dosage, item?.frequency, item?.duration].filter(Boolean).join(" · ");
      return details ? `${name} (${details})` : name;
    });

  return {
    patientName: patient.name,
    demographics: `${patient.age} yrs • ${patient.gender}`,
    queue: `Queue #${currentQueuePosition}`,
    complaint: patient.complaint || consultationData?.chiefComplaint || "Not recorded",
    allergies: consultationData?.allergies || "None recorded",
    vitals: [
      `Pulse ${vitals.heartRate || recordedVitals.heartRate || "NR"}`,
      `BP ${vitals.systolic || recordedVitals.systolicBp || "NR"}/${vitals.diastolic || recordedVitals.diastolicBp || "NR"}`,
      `Temp ${vitals.temperature || recordedVitals.temperatureF || "NR"}`,
      `SpO2 ${vitals.oxygen || recordedVitals.oxygenSaturation || "NR"}`,
    ],
    history: activeHistory.length ? activeHistory : ["No previous completed visits recorded"],
    diagnoses: activeDiagnoses.length ? activeDiagnoses : ["Diagnosis draft pending"],
    medicines: activeMedicines.length ? activeMedicines : ["Prescription draft pending"],
    tests: activeTests.length ? activeTests : ["No tests drafted"],
    note: agentResponse?.symptomSummary || consultationData?.doctorNotes || "Live patient snapshot ready for repeat questions.",
  };
}

function DoctorBriefTemplate({ data, title, subtitle, footer }) {
  return (
    <section className="consult-brief-template">
      <div className="consult-brief-head">
        <div>
          <span>{title}</span>
          <h3>{data.patientName}</h3>
        </div>
        <div className="consult-brief-meta">
          <strong>{data.demographics}</strong>
          <span>{data.queue}</span>
        </div>
      </div>

      {subtitle ? <p className="consult-brief-subtitle">{subtitle}</p> : null}

      <div className="consult-brief-grid">
        <article className="consult-brief-block accent">
          <label>Chief Complaint</label>
          <strong>{data.complaint}</strong>
          <span>Allergies: {data.allergies}</span>
        </article>
        <article className="consult-brief-block">
          <label>Vitals</label>
          <ul>
            {data.vitals.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
        <article className="consult-brief-block">
          <label>History Highlights</label>
          <ul>
            {data.history.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
        <article className="consult-brief-block">
          <label>Working Diagnosis</label>
          <ul>
            {data.diagnoses.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
        <article className="consult-brief-block">
          <label>Draft Medicines</label>
          <ul>
            {data.medicines.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
        <article className="consult-brief-block">
          <label>Suggested Tests</label>
          <ul>
            {data.tests.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </article>
      </div>

      <div className="consult-brief-footer">
        <p>{data.note}</p>
        {footer ? <span>{footer}</span> : null}
      </div>
    </section>
  );
}

function detectQuickDoctorReply(text, briefData, language) {
  const normalized = String(text || "").toLowerCase().trim();
  if (!normalized) return null;

  const wantsRepeat = normalized.includes("again") || normalized.includes("repeat") || normalized.includes("recap") || normalized.includes("once more");
  const wantsSummary = normalized.includes("summary") || normalized.includes("brief") || normalized.includes("tell me about the patient") || normalized.includes("patient info");
  const wantsHistory = normalized.includes("history") || normalized.includes("previous visit") || normalized.includes("past history");
  const wantsVitals = normalized.includes("vitals") || normalized.includes("bp") || normalized.includes("blood pressure") || normalized.includes("pulse") || normalized.includes("oxygen") || normalized.includes("spo2") || normalized.includes("temperature");
  const wantsAllergy = normalized.includes("allerg");
  const wantsDiagnosis = normalized.includes("diagnosis");
  const wantsMedicines = normalized.includes("medicine") || normalized.includes("medication") || normalized.includes("prescription") || normalized.includes("drug");
  const wantsTests = normalized.includes("test") || normalized.includes("lab") || normalized.includes("investigation");
  const wantsIdentity = normalized.includes("name") || normalized.includes("age") || normalized.includes("gender") || normalized.includes("sex");

  if (wantsRepeat || wantsSummary) {
    return {
      reply: localizeDoctorText(language, "repeatSnapshot", { name: briefData.patientName }),
      templateTitle: wantsRepeat ? "Repeated Patient Snapshot" : "Patient Snapshot",
    };
  }
  if (wantsHistory) {
    return {
      reply: localizeDoctorText(language, "historySummary", { value: briefData.history.join(" | ") }),
      templateTitle: "History Snapshot",
    };
  }
  if (wantsVitals) {
    return { reply: localizeDoctorText(language, "currentVitals", { value: briefData.vitals.join(", ") }) };
  }
  if (wantsAllergy) {
    return { reply: localizeDoctorText(language, "allergies", { value: briefData.allergies }) };
  }
  if (wantsIdentity) {
    return { reply: localizeDoctorText(language, "identity", { name: briefData.patientName, value: `${briefData.demographics}. ${briefData.queue}` }) };
  }
  if (wantsDiagnosis) {
    return { reply: localizeDoctorText(language, "diagnosis", { value: briefData.diagnoses.join(", ") }) };
  }
  if (wantsMedicines) {
    return { reply: localizeDoctorText(language, "medicines", { value: briefData.medicines.join(", ") }) };
  }
  if (wantsTests) {
    return { reply: localizeDoctorText(language, "tests", { value: briefData.tests.join(", ") }) };
  }
  return null;
}

function isHistoryIntent(text) {
  const normalized = String(text || "").toLowerCase();
  return (
    normalized.includes("history") ||
    normalized.includes("previous visit") ||
    normalized.includes("past history") ||
    normalized.includes("medical history") ||
    normalized.includes("old record")
  );
}

function isAnalysisIntent(text) {
  const normalized = String(text || "").toLowerCase();
  return (
    normalized.includes("analysis") ||
    normalized.includes("diagnosis") ||
    normalized.includes("assess") ||
    normalized.includes("prescription") ||
    normalized.includes("medicine") ||
    normalized.includes("medication") ||
    normalized.includes("treatment") ||
    normalized.includes("test") ||
    normalized.includes("lab") ||
    normalized.includes("report") ||
    normalized.includes("plan") ||
    normalized.includes("clinical summary")
  );
}

function detectAppCommand(text, language) {
  const normalized = String(text || "").toLowerCase().trim();
  if (!normalized) return null;
  const addMedicineMatch = normalized.match(/(?:add|new)\s+(?:medicine|medication|drug|prescription)\s+(.+)$/);
  const labTestCommand = parseLabTestCommand(text);
  if (/^add\s+to\s+prescription\b/.test(normalized)) {
    return { type: "prescription-capture", reply: localizeDoctorText(language, "prescriptionCaptureStarted") };
  }
  if (labTestCommand?.length) {
    return { type: "lab-test", tests: labTestCommand };
  }
  if (/^(open|show)\s+queue\b/.test(normalized)) {
    return { type: "panel", panel: "queue", reply: localizeDoctorText(language, "openingQueue") };
  }
  if (/^(open|show)\s+(patient\s+)?history\b/.test(normalized)) {
    return { type: "panel", panel: "history", reply: localizeDoctorText(language, "openingHistory") };
  }
  if (/^(open|show)\s+context\b/.test(normalized)) {
    return { type: "panel", panel: "context", reply: localizeDoctorText(language, "openingContext") };
  }
  if (/^(open|show)\s+activity\b/.test(normalized)) {
    return { type: "panel", panel: "activity", reply: localizeDoctorText(language, "openingActivity") };
  }
  if (normalized === "hide" || /^hide\s+panel\b/.test(normalized)) {
    return { type: "panel-visibility", hidden: true, reply: localizeDoctorText(language, "hidingPanel") };
  }
  if (/^show\s+panel\b/.test(normalized)) {
    return { type: "panel-visibility", hidden: false, reply: localizeDoctorText(language, "showingPanel") };
  }
  if (/^(open|show)\s+lab/.test(normalized) || /^(open|show)\s+lab reports?\b/.test(normalized)) {
    return { type: "tab", tab: "reports", reply: localizeDoctorText(language, "openingLabs") };
  }
  if (/^(open|show)\s+(ai\s+)?chat\b/.test(normalized)) {
    return { type: "tab", tab: "chat", reply: localizeDoctorText(language, "openingChat") };
  }
  if (
    /(?:take\s+me\s+)?back\s+to\s+(?:the\s+)?dashboard\b/.test(normalized)
    || /^(?:go|open|take\s+me)\s+to\s+(?:the\s+)?dashboard\b/.test(normalized)
    || /^(?:return|exit)\s+to\s+(?:the\s+)?dashboard\b/.test(normalized)
    || /^(?:exit|close|leave)\s+(?:the\s+)?(?:agent|assistant|screen|workspace)\b/.test(normalized)
    || /^(?:go|take\s+me)\s+back\b/.test(normalized)
  ) {
    return { type: "navigation", path: "/doctor/appointments", reply: "Returning to the dashboard." };
  }
  if (/^(open|show|edit)\s+(prescription|medicine|medications)\b/.test(normalized)) {
    return { type: "prescription-view", reply: localizeDoctorText(language, "openingPrescription") };
  }
  if (addMedicineMatch && !parsePrescriptionEntryFields(text)) {
    return { type: "prescription-capture", reply: localizeDoctorText(language, "prescriptionCaptureStarted") };
  }
  if (/^(add|new)\s+(medicine|medication|drug)\b/.test(normalized)) {
    return { type: "prescription-capture", reply: localizeDoctorText(language, "prescriptionCaptureStarted") };
  }
  if (/^(confirm|send|confirm and send|complete visit|finish consultation)\b/.test(normalized) || /(कन्फर्म|भेजो|पाठव|पाठवा|कंसల్టेशन పూర్తి|పంపించు)/.test(text)) {
    return { type: "action", action: "complete-visit", reply: localizeDoctorText(language, "confirmingVisit") };
  }
  if (/^(next patient|open next patient|call next patient)\b/.test(normalized) || /(अगला मरीज|पुढचा रुग्ण|తర్వాతి రోగి)/.test(text)) {
    return { type: "action", action: "next-patient", reply: localizeDoctorText(language, "nextPatientReady") };
  }
  return null;
}

export default function DoctorConsultationPage({ modeOverride = null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { patientId } = useParams();
  const routePatient = location.state?.patient || null;
  const launchMode = modeOverride === "agent" || location.state?.launchMode === "agent" ? "agent" : "consultation";
  const [consultationData, setConsultationData] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [completionPending, setCompletionPending] = useState(false);
  const [pendingCompletionSeconds, setPendingCompletionSeconds] = useState(0);
  const [completingVisit, setCompletingVisit] = useState(false);
  const [completionData, setCompletionData] = useState(null);
  const [awaitingNextPatientConfirmation, setAwaitingNextPatientConfirmation] = useState(false);
  const [awaitingQueueEndConfirmation, setAwaitingQueueEndConfirmation] = useState(false);
  const [diagnoses, setDiagnoses] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [orderedTests, setOrderedTests] = useState([]);
  const [doctorNotes, setDoctorNotes] = useState("");
  const [followUpInstructions, setFollowUpInstructions] = useState("");
  const [vitals, setVitals] = useState({ heartRate: "", systolic: "", diastolic: "", temperature: "", oxygen: "" });
  const [newDiagnosis, setNewDiagnosis] = useState("");
  const [newTest, setNewTest] = useState("");
  const [newMedicine, setNewMedicine] = useState({ name: "", dosage: "", frequency: "", duration: "" });
  const [showDiagnosisModal, setShowDiagnosisModal] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [showMedicineModal, setShowMedicineModal] = useState(false);
  const [prescriptionCaptureActive, setPrescriptionCaptureActive] = useState(false);
  const [savingVitals, setSavingVitals] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentResponse, setAgentResponse] = useState(null);
  const [activeTab, setActiveTab] = useState("chat");
  const [sidePanel, setSidePanel] = useState("context");
  const [sidePanelHidden, setSidePanelHidden] = useState(false);
  const [liveQueue, setLiveQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [commandInput, setCommandInput] = useState("");
  const [lastSubmittedCommand, setLastSubmittedCommand] = useState("");
  const [lastSubmittedAt, setLastSubmittedAt] = useState("");
  const [lastAgentReplyAt, setLastAgentReplyAt] = useState("");
  const [conversationTurns, setConversationTurns] = useState([]);
  const [visualMode, setVisualMode] = useState("default");
  const [listenerEnabled, setListenerEnabled] = useState(true);
  const [voiceAutoMode, setVoiceAutoMode] = useState(true);
  const [consultLanguage, setConsultLanguage] = useState(() => normalizeConsultLanguage(window.localStorage.getItem("doctor-consult-language") || "en"));
  const [voiceStatus, setVoiceStatus] = useState(localizeDoctorText("en", "liveListening"));
  const [autoBriefEnabled, setAutoBriefEnabled] = useState(true);
  const [analysisPanelVisible, setAnalysisPanelVisible] = useState(false);
  const initialLoadDone = useRef(false);
  const lastProcessedTranscriptRef = useRef("");
  const transcriptCursorRef = useRef("");
  const speechTimeoutRef = useRef(null);
  const speechResumeRef = useRef(null);
  const assistantSpeakingRef = useRef(false);
  const assistantSpeechTextRef = useRef("");
  const speechTokenRef = useRef(0);
  const completionTimeoutRef = useRef(null);
  const completionCountdownRef = useRef(null);
  const completionDeadlineRef = useRef(null);
  const pendingCompletionPayloadRef = useRef(null);
  const hasSpokenBriefRef = useRef(false);
  const hasAskedNextPatientRef = useRef(false);
  const threadRef = useRef(null);
  const stickThreadToBottomRef = useRef(true);

  const { isSupported: speechSupported, isListening, transcript, lastResult, stopListening } = useContinuousSpeech({
    lang: getSpeechLocale(consultLanguage),
    autoStart: listenerEnabled,
  });
  const { speak: speakPiperTts, stop: stopPiperTts } = usePiperTtsStream({ enabled: true });

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return undefined;
    }

    const preloadVoices = () => {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // no-op
      }
    };

    preloadVoices();
    window.speechSynthesis.onvoiceschanged = preloadVoices;
    return () => {
      if (window.speechSynthesis.onvoiceschanged === preloadVoices) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  useEffect(() => {
    window.localStorage.setItem("doctor-consult-language", consultLanguage);
  }, [consultLanguage]);

  function syncThreadScrollState(node) {
    const distanceFromBottom = node.scrollHeight - node.scrollTop - node.clientHeight;
    stickThreadToBottomRef.current = distanceFromBottom <= 120;
  }

  function scrollThreadToBottom(behavior = "auto") {
    const node = threadRef.current;
    if (!node) {
      return;
    }
    node.scrollTo({
      top: node.scrollHeight,
      behavior,
    });
  }

  function finalizePrescriptionEntry(entry, replyAt = new Date().toISOString()) {
    const normalizedEntry = {
      name: String(entry?.name || "").trim(),
      dosage: String(entry?.dosage || "").trim(),
      frequency: String(entry?.frequency || "").trim(),
      duration: String(entry?.duration || "").trim(),
    };

    setMedicines((prev) => upsertMedicineEntry(prev, normalizedEntry));
    setConsultationData((prev) => (prev ? ({
      ...prev,
      medicines: upsertMedicineEntry(Array.isArray(prev.medicines) ? prev.medicines : [], normalizedEntry),
    }) : prev));
    setAgentResponse((prev) => {
      const current = Array.isArray(prev?.prescriptionSuggestions) ? prev.prescriptionSuggestions : medicines;
      return {
        ...prev,
        prescriptionSuggestions: upsertMedicineEntry(current, normalizedEntry),
        liveModelUsed: prev?.liveModelUsed || false,
      };
    });
    setAnalysisPanelVisible(true);
    setShowMedicineModal(false);
    setPrescriptionCaptureActive(false);
    setNewMedicine({ name: "", dosage: "", frequency: "", duration: "" });

    const medicineSummary = [normalizedEntry.name, normalizedEntry.dosage, normalizedEntry.frequency, normalizedEntry.duration]
      .filter(Boolean)
      .join(" ");
    const reply = localizeDoctorText(consultLanguage, "prescriptionCaptureComplete", { value: medicineSummary });
    setLastAgentReplyAt(replyAt);
    setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
    return reply;
  }

  function finalizeLabTestsEntry(testNames, replyAt = new Date().toISOString()) {
    const cleanedTests = (Array.isArray(testNames) ? testNames : [])
      .map((item) => String(item || "").trim())
      .filter(Boolean);

    if (!cleanedTests.length) {
      return "";
    }

    const existingTests = orderedTests;
    const addedTests = cleanedTests.filter((test) => !existingTests.some((existing) => String(existing || "").trim().toLowerCase() === test.toLowerCase()));
    const nextTests = mergeUniqueTests(existingTests, cleanedTests);

    setOrderedTests(nextTests);
    setActiveTab("reports");
    setAnalysisPanelVisible(true);
    setAgentResponse((prev) => ({
      ...prev,
      suggestedTests: mergeUniqueTests(prev?.suggestedTests || existingTests, cleanedTests),
      liveModelUsed: prev?.liveModelUsed || false,
    }));

    const reply = addedTests.length
      ? localizeDoctorText(
        consultLanguage,
        addedTests.length > 1 ? "labTestsAdded" : "labTestAdded",
        { value: addedTests.join(", ") },
      )
      : localizeDoctorText(consultLanguage, "labTestExists", { value: cleanedTests.join(", ") });

    setLastAgentReplyAt(replyAt);
    setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
    return reply;
  }

  useEffect(() => {
    setVoiceStatus((current) => {
      const knownStatuses = new Set([
        localizeDoctorText("en", "liveListening"),
        localizeDoctorText("en", "voicePaused"),
        localizeDoctorText("en", "briefingDoctor"),
        localizeDoctorText("en", "aiSpeaking"),
        localizeDoctorText("en", "responseReady"),
        localizeDoctorText("en", "aiAnalyzing"),
        localizeDoctorText("hi", "liveListening"),
        localizeDoctorText("hi", "voicePaused"),
        localizeDoctorText("hi", "briefingDoctor"),
        localizeDoctorText("hi", "aiSpeaking"),
        localizeDoctorText("hi", "responseReady"),
        localizeDoctorText("hi", "aiAnalyzing"),
        localizeDoctorText("mr", "liveListening"),
        localizeDoctorText("mr", "voicePaused"),
        localizeDoctorText("mr", "briefingDoctor"),
        localizeDoctorText("mr", "aiSpeaking"),
        localizeDoctorText("mr", "responseReady"),
        localizeDoctorText("mr", "aiAnalyzing"),
        localizeDoctorText("te", "liveListening"),
        localizeDoctorText("te", "voicePaused"),
        localizeDoctorText("te", "briefingDoctor"),
        localizeDoctorText("te", "aiSpeaking"),
        localizeDoctorText("te", "responseReady"),
        localizeDoctorText("te", "aiAnalyzing"),
      ]);
      if (!knownStatuses.has(current)) {
        return current;
      }
      if (current === localizeDoctorText("en", "voicePaused")
        || current === localizeDoctorText("hi", "voicePaused")
        || current === localizeDoctorText("mr", "voicePaused")
        || current === localizeDoctorText("te", "voicePaused")) {
        return localizeDoctorText(consultLanguage, "voicePaused");
      }
      if (current === localizeDoctorText("en", "briefingDoctor")
        || current === localizeDoctorText("hi", "briefingDoctor")
        || current === localizeDoctorText("mr", "briefingDoctor")
        || current === localizeDoctorText("te", "briefingDoctor")) {
        return localizeDoctorText(consultLanguage, "briefingDoctor");
      }
      if (current === localizeDoctorText("en", "aiSpeaking")
        || current === localizeDoctorText("hi", "aiSpeaking")
        || current === localizeDoctorText("mr", "aiSpeaking")
        || current === localizeDoctorText("te", "aiSpeaking")) {
        return localizeDoctorText(consultLanguage, "aiSpeaking");
      }
      if (current === localizeDoctorText("en", "responseReady")
        || current === localizeDoctorText("hi", "responseReady")
        || current === localizeDoctorText("mr", "responseReady")
        || current === localizeDoctorText("te", "responseReady")) {
        return localizeDoctorText(consultLanguage, "responseReady");
      }
      if (current === localizeDoctorText("en", "aiAnalyzing")
        || current === localizeDoctorText("hi", "aiAnalyzing")
        || current === localizeDoctorText("mr", "aiAnalyzing")
        || current === localizeDoctorText("te", "aiAnalyzing")) {
        return localizeDoctorText(consultLanguage, "aiAnalyzing");
      }
      return localizeDoctorText(consultLanguage, "liveListening");
    });
  }, [consultLanguage]);

  useEffect(() => {
    let cancelled = false;
    cancelPendingCompletion();
    hasSpokenBriefRef.current = false;
    lastProcessedTranscriptRef.current = "";
    transcriptCursorRef.current = "";
    setLoading(true);
    setConsultationData(null);
    setHistoryData([]);
    setConversationTurns([]);
    setAgentResponse(null);
    setShowMedicineModal(false);
    setPrescriptionCaptureActive(false);
    setNewMedicine({ name: "", dosage: "", frequency: "", duration: "" });
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    if (!patientId) {
      initialLoadDone.current = true;
      setError("");
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    async function load() {
      try {
        const [consultation, history] = await Promise.all([
          getDoctorConsultation(patientId),
          getDoctorMedicalHistory(patientId).catch(() => ({ history: [] })),
        ]);
        if (cancelled) return;
        setConsultationData(consultation);
        setHistoryData(history?.history || []);
        setDiagnoses(consultation.diagnoses || []);
        setMedicines((consultation.medicines || []).map((item) => ({ ...item })));
        setOrderedTests(consultation.orderedTests || []);
        setDoctorNotes(consultation.doctorNotes || "");
        setFollowUpInstructions(consultation.followUpInstructions || "");
        setConversationTurns([]);
        setShowMedicineModal(false);
        setPrescriptionCaptureActive(false);
        setNewMedicine({ name: "", dosage: "", frequency: "", duration: "" });
        transcriptCursorRef.current = "";
        lastProcessedTranscriptRef.current = "";
        setVitals({
          heartRate: consultation.vitals?.heartRate != null ? String(consultation.vitals.heartRate) : "",
          systolic: consultation.vitals?.systolicBp != null ? String(consultation.vitals.systolicBp) : "",
          diastolic: consultation.vitals?.diastolicBp != null ? String(consultation.vitals.diastolicBp) : "",
          temperature: consultation.vitals?.temperatureF != null ? String(consultation.vitals.temperatureF) : "",
          oxygen: consultation.vitals?.oxygenSaturation != null ? String(consultation.vitals.oxygenSaturation) : "",
        });
        initialLoadDone.current = true;
        setError("");
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError.message || "Unable to load consultation");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [patientId]);

  useEffect(() => {
    let cancelled = false;

    async function loadQueue() {
      try {
        setQueueLoading(true);
        const queue = await getDoctorTodayQueue();
        if (!cancelled) {
          const list = Array.isArray(queue) ? queue : [];
          setLiveQueue(list);
        }
      } catch {
        if (!cancelled) {
          setLiveQueue([]);
        }
      } finally {
        if (!cancelled) {
          setQueueLoading(false);
        }
      }
    }

    loadQueue();
    const timer = window.setInterval(loadQueue, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!patientId) return undefined;
    if (!initialLoadDone.current || loading) return undefined;
    const timeoutId = window.setTimeout(async () => {
      try {
        setSavingDraft(true);
        const updated = await updateDoctorConsultationDraft(
          patientId,
          createPayload(vitals, diagnoses, medicines, orderedTests, doctorNotes, followUpInstructions)
        );
        setConsultationData(updated);
      } catch {
        // autosave remains non-blocking in consult mode
      } finally {
        setSavingDraft(false);
      }
    }, 700);
    return () => window.clearTimeout(timeoutId);
  }, [vitals, diagnoses, medicines, orderedTests, doctorNotes, followUpInstructions, patientId, loading]);

  const patient = useMemo(
    () => makePatient(routePatient, consultationData, patientId),
    [routePatient, consultationData, patientId]
  );

  const hasVitals = Object.values(vitals).some((value) => String(value).trim() !== "");
  const activeQueue = useMemo(
    () =>
      liveQueue.filter((item) => {
        const status = String(item?.status || "").toUpperCase();
        return status !== "COMPLETED" && status !== "CANCELLED" && status !== "NO_SHOW";
      }),
    [liveQueue]
  );
  const currentQueuePosition = useMemo(
    () => (patientId
      ? activeQueue.findIndex((item) => String(item?.patientId || "") === String(patientId || "")) + 1 || patient.queueNumber || "-"
      : "-"),
    [activeQueue, patient.queueNumber, patientId]
  );
  const timelineItems = useMemo(
    () =>
      [
        consultationData?.startedAt
          ? { label: "Consultation started", value: formatClockLabel(consultationData.startedAt) }
          : null,
        consultationData?.queueStatus
          ? { label: "Queue status", value: consultationData.queueStatus }
          : null,
        historyData[0]
          ? { label: historyData[0].title || "Last visit", value: historyData[0].doctorNotes || historyData[0].summary || "Recorded in history" }
          : null,
        completionPending ? { label: "Auto end", value: `Session closes in ${pendingCompletionSeconds}s unless undone` } : null,
        savingDraft ? { label: "Draft sync", value: "Saving latest consultation changes" } : null,
      ].filter(Boolean),
    [completionPending, consultationData?.queueStatus, consultationData?.startedAt, historyData, pendingCompletionSeconds, savingDraft]
  );
  const transcriptText = useMemo(() => {
    const symptomParts = [transcript.trim(), patient.complaint];
    if (doctorNotes.trim()) symptomParts.push(doctorNotes.trim());
    return symptomParts.filter(Boolean).join(" ");
  }, [doctorNotes, patient.complaint, transcript]);
  const doctorBriefData = useMemo(
    () => buildDoctorBriefData(patient, consultationData, historyData, vitals, diagnoses, medicines, orderedTests, agentResponse, currentQueuePosition),
    [agentResponse, consultationData, currentQueuePosition, diagnoses, historyData, medicines, orderedTests, patient, vitals]
  );
  const patientVoiceBrief = useMemo(() => {
    if (!patientId) {
      return "Doctor AI Assistant is ready. You can ask general clinical, operational, or workflow questions even without an active patient.";
    }
    const starterMedicines = medicines.length ? medicines : buildStarterMedicines(consultationData?.chiefComplaint || patient.complaint);
    const brief = buildLocalizedDoctorBrief(consultLanguage, patient, consultationData, currentQueuePosition, vitals);
    const starterSpeech = buildStarterPrescriptionSpeech(consultLanguage, starterMedicines);
    return [brief, starterSpeech].filter(Boolean).join(" ");
  }, [
    consultLanguage,
    consultationData?.allergies,
    consultationData?.chiefComplaint,
    consultationData?.vitals?.diastolicBp,
    consultationData?.vitals?.heartRate,
    consultationData?.vitals?.oxygenSaturation,
    consultationData?.vitals?.systolicBp,
    consultationData?.vitals?.temperatureF,
    currentQueuePosition,
    medicines,
    patient.age,
    patient.complaint,
    patient.gender,
    patient.name,
    vitals.diastolic,
    vitals.heartRate,
    vitals.oxygen,
    vitals.systolic,
    vitals.temperature,
  ]);

  useEffect(() => {
    if (!patientId) {
      return;
    }
    if (!consultationData) {
      return;
    }
    if (Array.isArray(consultationData.medicines) && consultationData.medicines.length) {
      return;
    }
    const starterMedicines = buildStarterMedicines(consultationData?.chiefComplaint || patient.complaint);
    if (!starterMedicines.length) {
      return;
    }
    setMedicines((prev) => (prev.length ? prev : starterMedicines));
    setAgentResponse((prev) => {
      if (prev?.prescriptionSuggestions?.length) {
        return prev;
      }
      const medicineSummary = starterMedicines
        .map((item) => [item.name, item.dosage, item.frequency, item.duration].filter(Boolean).join(" "))
        .join(", ");
      return {
        ...prev,
        patientBrief: prev?.patientBrief || `Starter prescription drafted for ${patient.name}.`,
        symptomSummary: prev?.symptomSummary || `Initial consultation draft prepared from the chief complaint: ${consultationData?.chiefComplaint || patient.complaint || "Not recorded"}.`,
        prescriptionSuggestions: starterMedicines,
        aiSuggestions: prev?.aiSuggestions?.length ? prev.aiSuggestions : [localizeDoctorText(consultLanguage, "starterPrescriptionReady")],
        agentReply: prev?.agentReply || `Initial prescription suggestion ready: ${medicineSummary}. Please review, modify if needed, then confirm and send.`,
        liveModelUsed: prev?.liveModelUsed || false,
      };
    });
    setConversationTurns((prev) => {
      if (prev.length) {
        return prev;
      }
      const medicineSummary = starterMedicines
        .map((item) => [item.name, item.dosage, item.frequency, item.duration].filter(Boolean).join(" "))
        .join(", ");
      return [
        {
          role: "ai",
          text: `Initial prescription suggestion ready: ${medicineSummary}. Please review, modify if needed, then confirm and send.`,
          at: new Date().toISOString(),
          kind: "text",
        },
      ];
    });
    setAnalysisPanelVisible(true);
    setActiveTab("chat");
  }, [consultLanguage, consultationData, patient.complaint, patient.name, patientId]);

  function speakAssistantWithBrowserFallback(text, language, { onend, onerror } = {}) {
    if (!("speechSynthesis" in window) || !text) {
      onend?.();
      return;
    }
    if (speechResumeRef.current) {
      window.clearTimeout(speechResumeRef.current);
    }
    const speechToken = speechTokenRef.current + 1;
    speechTokenRef.current = speechToken;
    assistantSpeakingRef.current = true;
    assistantSpeechTextRef.current = text;
    window.speechSynthesis.cancel();
    setListenerEnabled(voiceAutoMode);
    setVoiceStatus(localizeDoctorText(language, "aiSpeaking"));

    const chunks = splitSpeechIntoChunks(text);
    const { rate, pitch, volume } = getSpeechProsody(language);

    const speakChunks = (voiceOverride = null, index = 0) => {
      if (index >= chunks.length) {
        onend?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      const chosenVoice = voiceOverride || pickBestVoiceForLanguage(language);
      utterance.voice = chosenVoice || null;
      utterance.lang = chosenVoice?.lang || getSpeechLocale(language);
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = volume;
      utterance.onend = () => speakChunks(voiceOverride, index + 1);
      utterance.onerror = () => {
        if (!voiceOverride) {
          const fallbackVoice = pickBestVoice();
          if (fallbackVoice && fallbackVoice !== chosenVoice) {
            speakChunks(fallbackVoice, index);
            return;
          }
        }
        assistantSpeakingRef.current = false;
        assistantSpeechTextRef.current = "";
        onerror?.();
      };
      window.speechSynthesis.speak(utterance);
    };

    speakChunks();
  }

  async function speakAssistantText(text, language, { onend, onerror } = {}) {
    const cleanText = normalizeAssistantSpeechText(text);
    if (!cleanText) {
      onend?.();
      return;
    }

    if (speechResumeRef.current) {
      window.clearTimeout(speechResumeRef.current);
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopPiperTts();
    setListenerEnabled(false);
    setVoiceStatus(localizeDoctorText(language, "aiSpeaking"));

    if (shouldPreferBrowserVoice(language)) {
      speakAssistantWithBrowserFallback(cleanText, language, { onend, onerror });
      return;
    }

    try {
      const chunks = splitSpeechIntoChunks(cleanText);
      const streamChunks = chunks.length ? chunks : [cleanText];
      for (const chunk of streamChunks) {
        await speakPiperTts({ text: chunk, language });
      }
      onend?.();
      return;
    } catch (streamError) {
      stopPiperTts();
      console.warn(`Streaming TTS failed for ${language}, trying HTTP fallback:`, streamError);
    }

    try {
      await playPiperAudioViaHttp(cleanText, language);
      onend?.();
    } catch (httpError) {
      console.warn(`HTTP TTS failed for ${language}, trying fallback playback:`, httpError);
      if ("speechSynthesis" in window) {
        speakAssistantWithBrowserFallback(cleanText, language, { onend, onerror });
        return;
      }
      onerror?.(httpError);
    }
  }

  function interruptAssistantSpeechForDoctor() {
    assistantSpeakingRef.current = false;
    assistantSpeechTextRef.current = "";
    if (speechResumeRef.current) {
      window.clearTimeout(speechResumeRef.current);
      speechResumeRef.current = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopPiperTts();
    setListenerEnabled(voiceAutoMode);
    setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
  }

  async function resolveNextPatient() {
    let nextPatient = null;
    try {
      const upcoming = await getDoctorUpcomingPatients();
      nextPatient = Array.isArray(upcoming) ? upcoming[0] || null : null;
    } catch {
      nextPatient = null;
    }
    if (!nextPatient) {
      try {
        const todayQueue = await getDoctorTodayQueue();
        const list = Array.isArray(todayQueue) ? todayQueue : [];
        nextPatient = list.find((item) => {
          const status = String(item?.status || "").toUpperCase();
          const eligible = status && status !== "COMPLETED" && status !== "CANCELLED" && status !== "NO_SHOW";
          return eligible && String(item?.patientId || "") !== String(patientId || "");
        }) || null;
      } catch {
        nextPatient = null;
      }
    }
    return nextPatient;
  }

  function clearPendingCompletionTimers() {
    if (completionTimeoutRef.current) {
      window.clearTimeout(completionTimeoutRef.current);
      completionTimeoutRef.current = null;
    }
    if (completionCountdownRef.current) {
      window.clearInterval(completionCountdownRef.current);
      completionCountdownRef.current = null;
    }
    completionDeadlineRef.current = null;
  }

  function cancelPendingCompletion() {
    clearPendingCompletionTimers();
    pendingCompletionPayloadRef.current = null;
    setCompletionPending(false);
    setPendingCompletionSeconds(0);
    setCompletingVisit(false);
  }

  async function finalizeVisitCompletion(payloadOverride) {
    const payload = payloadOverride || pendingCompletionPayloadRef.current
      || createPayload(vitals, diagnoses, medicines, orderedTests, doctorNotes, followUpInstructions);
    clearPendingCompletionTimers();
    setCompletionPending(false);
    setPendingCompletionSeconds(0);
    setCompletingVisit(true);
    try {
      const result = await completeDoctorConsultation(patientId, payload);
      let nextPatient = result?.nextPatient || null;
      if (!nextPatient) {
        nextPatient = await resolveNextPatient();
      }
      setCompletionData({ ...result, nextPatient });
      setAwaitingNextPatientConfirmation(true);
      setAwaitingQueueEndConfirmation(false);
      hasAskedNextPatientRef.current = false;
      lastProcessedTranscriptRef.current = "";
      transcriptCursorRef.current = "";
      setActiveTab("chat");
      const replyAt = new Date().toISOString();
      const reply = nextPatient
        ? localizeDoctorText(consultLanguage, "askOpenNextPatient")
        : localizeDoctorText(consultLanguage, "askQueueEnded");
      setLastAgentReplyAt(replyAt);
      setAgentResponse((prev) => ({ ...prev, agentReply: reply, liveModelUsed: false }));
      setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
    } catch (completeError) {
      setError(completeError.message || "Unable to complete consultation");
    } finally {
      pendingCompletionPayloadRef.current = null;
      setCompletingVisit(false);
    }
  }

  async function handleOpenNextPatient() {
    const nextPatient = await resolveNextPatient();
    const nextPatientId = nextPatient?.patientId ?? nextPatient?.id ?? null;
    if (!nextPatientId) {
      return false;
    }
    cancelPendingCompletion();
    setCompletionData(null);
    setAwaitingNextPatientConfirmation(false);
    setAwaitingQueueEndConfirmation(false);
    hasAskedNextPatientRef.current = false;
    hasSpokenBriefRef.current = false;
    setConversationTurns([]);
    setAgentResponse(null);
    setShowMedicineModal(false);
    setPrescriptionCaptureActive(false);
    setNewMedicine({ name: "", dosage: "", frequency: "", duration: "" });
    setCommandInput("");
    setError("");
    lastProcessedTranscriptRef.current = "";
    transcriptCursorRef.current = "";
    setLoading(true);
    setConsultationData(null);
    setHistoryData([]);
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    navigate(`/doctor/patients/${nextPatientId}/consultation`, {
      replace: true,
      state: { launchMode: "agent", patient: mapNextPatient(nextPatient) },
    });
    return true;
  }

  useEffect(() => () => {
    clearPendingCompletionTimers();
    globalAudioManager.stopAudio();
    if (speechTimeoutRef.current) {
      window.clearTimeout(speechTimeoutRef.current);
    }
    if (speechResumeRef.current) {
      window.clearTimeout(speechResumeRef.current);
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopPiperTts();
  }, []);

  useLayoutEffect(() => {
    if (activeTab !== "chat") {
      return undefined;
    }

    const shouldAnimate = conversationTurns.length > 0 && !loading;
    stickThreadToBottomRef.current = true;
    scrollThreadToBottom(shouldAnimate ? "smooth" : "auto");

    const frameId = window.requestAnimationFrame(() => {
      scrollThreadToBottom(shouldAnimate ? "smooth" : "auto");
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [activeTab, analysisPanelVisible, conversationTurns, loading]);

  useEffect(() => {
    const node = threadRef.current;
    if (activeTab !== "chat" || !node || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver(() => {
      if (stickThreadToBottomRef.current) {
        scrollThreadToBottom("auto");
        return;
      }
      syncThreadScrollState(node);
    });

    observer.observe(node);
    Array.from(node.children).forEach((child) => observer.observe(child));
    syncThreadScrollState(node);

    return () => observer.disconnect();
  }, [activeTab, analysisPanelVisible, conversationTurns]);

  useEffect(() => {
    if (!autoBriefEnabled || loading || !consultationData || hasSpokenBriefRef.current) {
      return;
    }
    if (!patientVoiceBrief.trim()) {
      return;
    }
    hasSpokenBriefRef.current = true;
    setVoiceStatus(localizeDoctorText(consultLanguage, "briefingDoctor"));
    speakAssistantText(patientVoiceBrief, consultLanguage, {
      onend: () => {
      setListenerEnabled(voiceAutoMode);
      setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
      },
      onerror: () => {
      setListenerEnabled(voiceAutoMode);
      setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
      },
    });
  }, [autoBriefEnabled, consultLanguage, consultationData, loading, patientVoiceBrief, voiceAutoMode]);

  async function handleSaveVitals() {
    if (!patientId) {
      setError("Select a patient to save vitals.");
      return;
    }
    if (!hasVitals) return;
    try {
      setSavingVitals(true);
      const saved = await saveDoctorConsultationVitals(patientId, {
        heartRate: vitals.heartRate ? Number(vitals.heartRate) : null,
        systolicBp: vitals.systolic ? Number(vitals.systolic) : null,
        diastolicBp: vitals.diastolic ? Number(vitals.diastolic) : null,
        temperatureF: vitals.temperature ? Number(vitals.temperature) : null,
        oxygenSaturation: vitals.oxygen ? Number(vitals.oxygen) : null,
      });
      setConsultationData((prev) => ({ ...prev, vitals: saved }));
      setError("");
    } catch (saveError) {
      setError(saveError.message || "Unable to save vitals");
    } finally {
      setSavingVitals(false);
    }
  }

  async function handleRunAnalysis(promptOverride, options = {}) {
    try {
      setAgentLoading(true);
      const submittedPrompt = promptOverride?.trim() || commandInput.trim() || buildAgentPrompt(patient, consultationData, historyData);
      const submittedAt = new Date().toISOString();
      const nextConversationTurns = [...conversationTurns, { role: "doctor", text: submittedPrompt, at: submittedAt }];
      const requestedHistory = isHistoryIntent(submittedPrompt);
      const requestedAnalysis = options.forceAnalysis || isAnalysisIntent(submittedPrompt) || submittedPrompt === buildAgentPrompt(patient, consultationData, historyData);
      const normalizedPrompt = submittedPrompt.toLowerCase();
      const prescriptionFields = parsePrescriptionEntryFields(submittedPrompt);
      const medicationCommandResult = applyMedicationCommand(submittedPrompt, medicines);
      const appCommand = detectAppCommand(submittedPrompt, consultLanguage);
      setLastSubmittedCommand(submittedPrompt);
      setLastSubmittedAt(submittedAt);
      setConversationTurns(nextConversationTurns);
      setAnalysisPanelVisible(requestedAnalysis);
      if (awaitingNextPatientConfirmation) {
        const normalizedPrompt = submittedPrompt.toLowerCase();
        const shouldOpenNextPatient = /\b(yes|yeah|yep|yup|sure|ok|okay|open|next|move|forward|proceed|continue)\b/.test(normalizedPrompt)
          || /(हाँ|हां|हो|होय|అవును)/.test(submittedPrompt);
        if (!shouldOpenNextPatient) {
          const replyAt = new Date().toISOString();
          const reply = localizeDoctorText(consultLanguage, "nextPatientCancelled");
          setAgentResponse((prev) => ({ ...prev, agentReply: reply, liveModelUsed: false }));
          setLastAgentReplyAt(replyAt);
          setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
          setCommandInput("");
          setError("");
          return;
        }
        setAwaitingNextPatientConfirmation(false);
        const opened = await handleOpenNextPatient();
        if (!opened) {
          navigate("/doctor/agent", { replace: true });
        }
        return;
      }
      if (awaitingQueueEndConfirmation) {
        setAwaitingQueueEndConfirmation(false);
        const normalizedPrompt = submittedPrompt.toLowerCase();
        const shouldEndSession = /\b(end|close|stop|exit|finish)\b/.test(normalizedPrompt) || /(समाप्त|बंद|खत्म|थांब|ముగించు|ఆపు)/.test(submittedPrompt);
        const replyAt = new Date().toISOString();
        const reply = shouldEndSession
          ? localizeDoctorText(consultLanguage, "endingSession")
          : localizeDoctorText(consultLanguage, "continueWithoutPatient");
        setAgentResponse((prev) => ({ ...prev, agentReply: reply, liveModelUsed: false }));
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
        setCommandInput("");
        setError("");
        if (shouldEndSession) {
          navigate("/doctor/agent", { replace: true });
          return;
        }
        speakAssistantText(reply, consultLanguage, {
          onend: () => {
            speechResumeRef.current = window.setTimeout(() => {
              setListenerEnabled(voiceAutoMode);
              setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
            }, 280);
          },
          onerror: () => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          },
        });
        return;
      }
      if (prescriptionFields) {
        const baseMedicine = prescriptionCaptureActive
          ? newMedicine
          : { name: "", dosage: "", frequency: "", duration: "" };
        const nextMedicine = {
          ...baseMedicine,
          ...prescriptionFields,
        };
        setNewMedicine(nextMedicine);
        setShowMedicineModal(false);
        const missingFields = getMissingPrescriptionFields(nextMedicine);
        const replyAt = new Date().toISOString();
        const reply = missingFields.length
          ? localizeDoctorText(consultLanguage, "prescriptionCapturePending", { value: missingFields.join(", ") })
          : finalizePrescriptionEntry(nextMedicine, replyAt);
        if (missingFields.length) {
          setPrescriptionCaptureActive(true);
          setLastAgentReplyAt(replyAt);
          setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
        }
        setCommandInput("");
        setError("");
        speakAssistantText(reply, consultLanguage, {
          onend: () => {
            speechResumeRef.current = window.setTimeout(() => {
              setListenerEnabled(voiceAutoMode);
              setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
            }, 280);
          },
          onerror: () => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          },
        });
        return;
      }
      if (medicationCommandResult) {
        setMedicines(medicationCommandResult);
        setConsultationData((prev) => (prev ? { ...prev, medicines: medicationCommandResult } : prev));
        const replyAt = new Date().toISOString();
        const reply = `Prescription draft updated. ${buildPrescriptionDraftReply(medicationCommandResult)}`;
        setAgentResponse((prev) => ({
          ...prev,
          prescriptionSuggestions: medicationCommandResult,
          agentReply: reply,
          liveModelUsed: false,
        }));
        setAnalysisPanelVisible(true);
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
        setCommandInput("");
        setError("");
        speakAssistantText(reply, consultLanguage, {
          onend: () => {
            speechResumeRef.current = window.setTimeout(() => {
              setListenerEnabled(voiceAutoMode);
              setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
            }, 280);
          },
          onerror: () => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          },
        });
        return;
      }
      if (
        /\b(final prescription|current prescription|draft prescription)\b/.test(normalizedPrompt)
        || /^(show|generate|give|read|what(?:'s| is))\s+.*\bprescription\b/.test(normalizedPrompt)
      ) {
        const replyAt = new Date().toISOString();
        const reply = buildPrescriptionDraftReply(medicines);
        setAgentResponse((prev) => ({
          ...prev,
          prescriptionSuggestions: medicines,
          agentReply: reply,
          liveModelUsed: false,
        }));
        setAnalysisPanelVisible(true);
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
        setCommandInput("");
        setError("");
        speakAssistantText(reply, consultLanguage, {
          onend: () => {
            speechResumeRef.current = window.setTimeout(() => {
              setListenerEnabled(voiceAutoMode);
              setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
            }, 280);
          },
          onerror: () => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          },
        });
        return;
      }
      if (appCommand?.type === "prescription-capture") {
        const replyAt = new Date().toISOString();
        setPrescriptionCaptureActive(true);
        setShowMedicineModal(false);
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [...prev, { role: "ai", text: appCommand.reply, at: replyAt }]);
        setCommandInput("");
        setError("");
        speakAssistantText(appCommand.reply, consultLanguage, {
          onend: () => {
            speechResumeRef.current = window.setTimeout(() => {
              setListenerEnabled(voiceAutoMode);
              setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
            }, 280);
          },
          onerror: () => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          },
        });
        return;
      }
      if (appCommand?.type === "prescription-view") {
        const replyAt = new Date().toISOString();
        setAnalysisPanelVisible(true);
        setActiveTab("chat");
        setShowMedicineModal(false);
        setPrescriptionCaptureActive(false);
        setAgentResponse((prev) => ({ ...prev, agentReply: appCommand.reply, liveModelUsed: false }));
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [...prev, { role: "ai", text: appCommand.reply, at: replyAt }]);
        setCommandInput("");
        setError("");
        speakAssistantText(appCommand.reply, consultLanguage, {
          onend: () => {
            speechResumeRef.current = window.setTimeout(() => {
              setListenerEnabled(voiceAutoMode);
              setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
            }, 280);
          },
          onerror: () => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          },
        });
        return;
      }
      if (appCommand?.type === "panel") {
        setSidePanel(appCommand.panel);
        setSidePanelHidden(false);
      }
      if (appCommand?.type === "panel-visibility") {
        setSidePanelHidden(appCommand.hidden);
      }
      if (appCommand?.type === "tab") {
        setActiveTab(appCommand.tab);
      }
      if (appCommand?.type === "lab-test") {
        const replyAt = new Date().toISOString();
        const reply = finalizeLabTestsEntry(appCommand.tests, replyAt);
        setCommandInput("");
        setError("");
        if (reply) {
          speakAssistantText(reply, consultLanguage, {
            onend: () => {
              speechResumeRef.current = window.setTimeout(() => {
                setListenerEnabled(voiceAutoMode);
                setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
              }, 280);
            },
            onerror: () => {
              setListenerEnabled(voiceAutoMode);
              setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
            },
          });
        }
        return;
      }
      if (appCommand?.type === "navigation") {
        const replyAt = new Date().toISOString();
        setAgentResponse((prev) => ({ ...prev, agentReply: appCommand.reply, liveModelUsed: false }));
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [...prev, { role: "ai", text: appCommand.reply, at: replyAt }]);
        setCommandInput("");
        setError("");
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        setListenerEnabled(false);
        stopListening?.();
        navigate(appCommand.path);
        return;
      }
      if (appCommand && !requestedAnalysis && ["panel", "panel-visibility", "tab"].includes(appCommand.type)) {
        const replyAt = new Date().toISOString();
        const localResponse = {
          agentReply: appCommand.reply,
          liveModelUsed: true,
          patientBrief: "",
        };
        setAgentResponse((prev) => ({ ...prev, ...localResponse }));
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [...prev, { role: "ai", text: localResponse.agentReply, at: replyAt }]);
        setCommandInput("");
        setError("");
        speakAssistantText(localResponse.agentReply, consultLanguage, {
          onend: () => {
          speechResumeRef.current = window.setTimeout(() => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          }, 280);
          },
          onerror: () => {
          setListenerEnabled(voiceAutoMode);
          setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          },
        });
        return;
      }
      if (appCommand?.type === "action") {
        if (!patientId && (appCommand.action === "complete-visit" || appCommand.action === "next-patient")) {
          const reply = appCommand.action === "next-patient"
            ? localizeDoctorText(consultLanguage, "noNextPatient")
            : "No active patient is selected. Open a patient first to complete a consultation.";
          setAgentResponse((prev) => ({ ...prev, agentReply: reply, liveModelUsed: false }));
          setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: new Date().toISOString() }]);
          return;
        }
        if (appCommand.action === "complete-visit") {
          const replyAt = new Date().toISOString();
          setConversationTurns((prev) => [...prev, { role: "ai", text: appCommand.reply, at: replyAt }]);
          setLastAgentReplyAt(replyAt);
          await handleCompleteVisit();
          return;
        }
        if (appCommand.action === "next-patient") {
          const opened = await handleOpenNextPatient();
          if (!opened) {
            setAgentResponse((prev) => ({ ...prev, agentReply: localizeDoctorText(consultLanguage, "noNextPatient") }));
            setConversationTurns((prev) => [...prev, { role: "ai", text: localizeDoctorText(consultLanguage, "noNextPatient"), at: new Date().toISOString() }]);
          } else {
            setConversationTurns((prev) => [...prev, { role: "ai", text: appCommand.reply, at: new Date().toISOString() }]);
          }
          return;
        }
      }
      if (!patientId && requestedAnalysis) {
        const replyAt = new Date().toISOString();
        const reply = "I can talk with you in this workspace, but patient-specific analysis needs an active patient context.";
        setAgentResponse((prev) => ({ ...prev, agentReply: reply, liveModelUsed: false }));
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt, kind: "text" }]);
        setCommandInput("");
        setError("");
        return;
      }
      const quickReply = !requestedAnalysis ? detectQuickDoctorReply(submittedPrompt, doctorBriefData, consultLanguage) : null;
      if (quickReply) {
        const replyAt = new Date().toISOString();
        const localResponse = {
          agentReply: quickReply.reply,
          liveModelUsed: false,
          patientBrief: doctorBriefData.complaint,
        };
        setAgentResponse((prev) => ({ ...prev, ...localResponse }));
        setLastAgentReplyAt(replyAt);
        setConversationTurns((prev) => [
          ...prev,
          {
            role: "ai",
            text: quickReply.reply,
            at: replyAt,
            kind: quickReply.templateTitle ? "brief-template" : "text",
            templateTitle: quickReply.templateTitle || "",
          },
        ]);
        setCommandInput("");
        setError("");
        speakAssistantText(quickReply.reply, consultLanguage, {
          onend: () => {
            speechResumeRef.current = window.setTimeout(() => {
              setListenerEnabled(voiceAutoMode);
              setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
            }, 280);
          },
          onerror: () => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          },
        });
        return;
      }
      setVoiceStatus(localizeDoctorText(consultLanguage, "aiAnalyzing"));
      
      // Agent works in general mode with or without patient selected
      // If patient selected, include patient context; otherwise just answer general questions
      const agentPayload = {
        transcript: buildTranscriptContext(patient, consultationData, historyData, nextConversationTurns, transcriptText),
        message: submittedPrompt,
        language: getConsultLanguageLabel(consultLanguage),
      };
      
      // Call agent API - works with or without patient
      const response = patientId && patientId > 0 
        ? await runDoctorAgent(patientId, agentPayload)
        : await runGeneralAgent(agentPayload);

      const resumeVoiceAfterSpeech = {
        onend: () => {
          speechResumeRef.current = window.setTimeout(() => {
            setListenerEnabled(voiceAutoMode);
            setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
          }, 280);
        },
        onerror: () => {
          setListenerEnabled(voiceAutoMode);
          setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
        },
      };

      setAgentResponse(response);
      setLastAgentReplyAt(new Date().toISOString());
      if (response?.agentReply) {
        setConversationTurns((prev) => [...prev, { role: "ai", text: response.agentReply, at: new Date().toISOString(), kind: "text" }]);
        // Trigger TTS immediately on reply arrival instead of after all UI updates.
        speakAssistantText(response.agentReply, consultLanguage, resumeVoiceAfterSpeech);
      }
      if (requestedAnalysis && response?.diagnosisSuggestions?.length) {
        setDiagnoses((prev) => {
          const next = [...prev];
          response.diagnosisSuggestions.forEach((item) => {
            if (!next.some((existing) => existing.toLowerCase() === String(item).toLowerCase())) {
              next.push(item);
            }
          });
          return next;
        });
      }
      if (response?.prescriptionSuggestions?.length) {
        const normalizedMedicines = response.prescriptionSuggestions
          .map((item) => ({
            name: item?.name || "",
            dosage: item?.dosage || "",
            frequency: item?.frequency || "",
            duration: item?.duration || "",
          }))
          .filter((item) => item.name.trim());
        if (normalizedMedicines.length) {
          setMedicines(normalizedMedicines);
          setConsultationData((prev) => (prev ? { ...prev, medicines: normalizedMedicines } : prev));
        }
      }
      if (requestedAnalysis && response?.suggestedTests?.length) {
        setOrderedTests((prev) => [...new Set([...prev, ...response.suggestedTests])]);
      }
      if (requestedAnalysis && !doctorNotes.trim() && response?.symptomSummary) {
        setDoctorNotes(response.symptomSummary);
      }
      if (requestedAnalysis && !followUpInstructions.trim() && response?.aiSuggestions?.[0]) {
        setFollowUpInstructions(response.aiSuggestions[0]);
      }
      setCommandInput("");
      setActiveTab("chat");
      setSidePanel(requestedHistory ? "history" : "context");
      if (!response?.agentReply) {
        setVoiceStatus(listenerEnabled ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "responseReady"));
      }
      setError("");
    } catch (runError) {
      setError(runError.message || "Unable to run AI analysis");
      setVoiceStatus(localizeDoctorText(consultLanguage, "voiceInterrupted"));
    } finally {
      setAgentLoading(false);
    }
  }

  useEffect(() => {
    if (!voiceAutoMode || !speechSupported || !listenerEnabled || agentLoading) {
      return;
    }
    if (awaitingNextPatientConfirmation || awaitingQueueEndConfirmation) {
      return;
    }
    const cleanTranscript = transcript.trim();
    if (!cleanTranscript || cleanTranscript.length < 6) {
      return;
    }
    const priorTranscript = transcriptCursorRef.current;
    const deltaTranscript = cleanTranscript.startsWith(priorTranscript)
      ? cleanTranscript.slice(priorTranscript.length).trim()
      : cleanTranscript;
    if (!deltaTranscript || deltaTranscript.length < 4) {
      return;
    }
    if (assistantSpeakingRef.current) {
      if (isLikelyAssistantEcho(deltaTranscript, assistantSpeechTextRef.current)) {
        transcriptCursorRef.current = cleanTranscript;
        return;
      }
      interruptAssistantSpeechForDoctor();
    }
    const wordCount = countWords(deltaTranscript);
    const hasTerminalPunctuation = /[.?!,:;]$/.test(deltaTranscript);
    const shouldSend = lastResult?.isFinal
      ? wordCount >= 2 || deltaTranscript.length >= 12 || hasTerminalPunctuation
      : wordCount >= 4 || deltaTranscript.length >= 24 || hasTerminalPunctuation;
    if (!shouldSend) {
      return;
    }
    const normalizedDelta = deltaTranscript.replace(/\s+/g, " ").trim().toLowerCase();
    const normalizedLast = lastProcessedTranscriptRef.current.replace(/\s+/g, " ").trim().toLowerCase();
    if (!normalizedDelta || normalizedDelta === normalizedLast || normalizedLast.endsWith(normalizedDelta)) {
      return;
    }
    if (speechTimeoutRef.current) {
      window.clearTimeout(speechTimeoutRef.current);
    }
    speechTimeoutRef.current = window.setTimeout(() => {
      if (normalizedDelta === lastProcessedTranscriptRef.current.replace(/\s+/g, " ").trim().toLowerCase()) {
        return;
      }
      lastProcessedTranscriptRef.current = deltaTranscript;
      transcriptCursorRef.current = cleanTranscript;
      handleRunAnalysis(deltaTranscript);
    }, lastResult?.isFinal ? 120 : 420);
    return () => {
      if (speechTimeoutRef.current) {
        window.clearTimeout(speechTimeoutRef.current);
      }
    };
  }, [agentLoading, awaitingNextPatientConfirmation, awaitingQueueEndConfirmation, lastResult?.isFinal, listenerEnabled, speechSupported, transcript, voiceAutoMode]);

  useEffect(() => {
    if (!awaitingNextPatientConfirmation || hasAskedNextPatientRef.current) {
      return;
    }
    hasAskedNextPatientRef.current = true;
    speakAssistantText(localizeDoctorText(consultLanguage, "askOpenNextPatient"), consultLanguage, {
      onend: () => {
        setListenerEnabled(true);
        setVoiceStatus(localizeDoctorText(consultLanguage, "liveListening"));
      },
      onerror: () => {
        setListenerEnabled(true);
        setVoiceStatus(localizeDoctorText(consultLanguage, "liveListening"));
      },
    });
  }, [awaitingNextPatientConfirmation, consultLanguage]);

  useEffect(() => {
    if (!awaitingNextPatientConfirmation || !listenerEnabled) {
      return;
    }
    const cleanTranscript = transcript.trim();
    if (!cleanTranscript) {
      return;
    }
    const priorTranscript = transcriptCursorRef.current;
    const deltaTranscript = cleanTranscript.startsWith(priorTranscript)
      ? cleanTranscript.slice(priorTranscript.length).trim()
      : cleanTranscript;
    if (!deltaTranscript) {
      return;
    }
    const normalized = deltaTranscript.toLowerCase();
    const saidYes = /\b(yes|yeah|yep|yup|sure|ok|okay|open|next|move|forward|proceed|continue)\b/.test(normalized) || /(हाँ|हां|हो|होय|అవును)/.test(deltaTranscript);
    if (!saidYes) {
      return;
    }
    transcriptCursorRef.current = cleanTranscript;
    lastProcessedTranscriptRef.current = deltaTranscript;
    setAwaitingNextPatientConfirmation(false);
    handleOpenNextPatient().then((opened) => {
      if (!opened) {
        navigate("/doctor/agent", { replace: true });
      }
    });
  }, [awaitingNextPatientConfirmation, listenerEnabled, transcript]);

  useEffect(() => {
    if (!awaitingQueueEndConfirmation || !listenerEnabled) {
      return;
    }
    const cleanTranscript = transcript.trim();
    if (!cleanTranscript) {
      return;
    }
    const priorTranscript = transcriptCursorRef.current;
    const deltaTranscript = cleanTranscript.startsWith(priorTranscript)
      ? cleanTranscript.slice(priorTranscript.length).trim()
      : cleanTranscript;
    if (!deltaTranscript) {
      return;
    }
    transcriptCursorRef.current = cleanTranscript;
    lastProcessedTranscriptRef.current = deltaTranscript;
    setAwaitingQueueEndConfirmation(false);
    const normalized = deltaTranscript.toLowerCase();
    const shouldEndSession = /\b(end|close|stop|exit|finish)\b/.test(normalized) || /(समाप्त|बंद|खत्म|थांब|ముగించు|ఆపు)/.test(deltaTranscript);
    const reply = shouldEndSession
      ? localizeDoctorText(consultLanguage, "endingSession")
      : localizeDoctorText(consultLanguage, "continueWithoutPatient");
    const replyAt = new Date().toISOString();
    setLastAgentReplyAt(replyAt);
    setAgentResponse((prev) => ({ ...prev, agentReply: reply, liveModelUsed: false }));
    setConversationTurns((prev) => [...prev, { role: "ai", text: reply, at: replyAt }]);
    if (shouldEndSession) {
      navigate("/doctor/agent", { replace: true });
      return;
    }
    speakAssistantText(reply, consultLanguage, {
      onend: () => {
        setListenerEnabled(true);
        setVoiceStatus(localizeDoctorText(consultLanguage, "liveListening"));
      },
      onerror: () => {
        setListenerEnabled(true);
        setVoiceStatus(localizeDoctorText(consultLanguage, "liveListening"));
      },
    });
  }, [awaitingQueueEndConfirmation, consultLanguage, listenerEnabled, navigate, transcript]);

  async function handleCompleteVisit() {
    if (!patientId) {
      setError("Select a patient to complete a consultation.");
      return;
    }
    if (completionPending || completingVisit) {
      return;
    }
    const payload = createPayload(vitals, diagnoses, medicines, orderedTests, doctorNotes, followUpInstructions);
    try {
      setError("");
      setSavingDraft(true);
      const updated = await updateDoctorConsultationDraft(patientId, payload);
      setConsultationData(updated);
    } catch {
      // keep completion flow resilient even if draft sync is temporarily unavailable
    } finally {
      setSavingDraft(false);
    }
    pendingCompletionPayloadRef.current = payload;
    clearPendingCompletionTimers();
    completionDeadlineRef.current = Date.now() + COMPLETION_UNDO_WINDOW_MS;
    setCompletionPending(true);
    setPendingCompletionSeconds(Math.ceil(COMPLETION_UNDO_WINDOW_MS / 1000));
    completionCountdownRef.current = window.setInterval(() => {
      const remainingMs = Math.max(0, (completionDeadlineRef.current || 0) - Date.now());
      setPendingCompletionSeconds(Math.max(0, Math.ceil(remainingMs / 1000)));
    }, 200);
    completionTimeoutRef.current = window.setTimeout(() => {
      finalizeVisitCompletion(payload);
    }, COMPLETION_UNDO_WINDOW_MS);
  }

  function handleClearChats() {
    setConversationTurns([]);
    setAgentResponse(null);
    setShowMedicineModal(false);
    setPrescriptionCaptureActive(false);
    setNewMedicine({ name: "", dosage: "", frequency: "", duration: "" });
    setLastSubmittedCommand("");
    setLastSubmittedAt("");
    setLastAgentReplyAt("");
    setCommandInput("");
    setError("");
    cancelPendingCompletion();
    setAwaitingNextPatientConfirmation(false);
    setAwaitingQueueEndConfirmation(false);
    lastProcessedTranscriptRef.current = "";
    transcriptCursorRef.current = "";
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopPiperTts();
    hasSpokenBriefRef.current = false;
    hasAskedNextPatientRef.current = false;
    setListenerEnabled(voiceAutoMode);
    setVoiceStatus(voiceAutoMode ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
    setSidePanel("context");
    setActiveTab("chat");
    setAnalysisPanelVisible(false);
  }

  return (
    <section className={`consult-mode ${launchMode === "agent" ? "agent-entry" : ""} ${visualMode === "alt" ? "visual-alt" : ""}`}>
      <div className="consult-mode-entry" aria-hidden="true" />
      <div className="consult-mode-shell">
        <aside className="consult-mode-rail">
          <button
            type="button"
            className="consult-rail-button"
            onClick={() => navigate(patient.id ? `/doctor/patients/${patient.id}` : "/doctor/appointments", { state: patient.id ? { patient } : undefined })}
            aria-label={patient.id ? "Back to patient profile" : "Back to appointments"}
          >
            <BackIcon />
          </button>
          <div className="consult-rail-divider" />
          <button type="button" className="consult-rail-button active" aria-label="Consultation workspace" onClick={() => { setActiveTab("chat"); setSidePanelHidden(false); }}>
            <GridIcon />
          </button>
          <button type="button" className={`consult-rail-button ${sidePanel === "queue" && !sidePanelHidden ? "active" : ""}`} aria-label="Patient queue" onClick={() => { setSidePanel("queue"); setSidePanelHidden(false); }}>
            <UsersIcon />
          </button>
          <button type="button" className={`consult-rail-button ${sidePanel === "activity" && !sidePanelHidden ? "active" : ""}`} aria-label="Recent activity" onClick={() => { setSidePanel("activity"); setSidePanelHidden(false); }}>
            <ClockIcon />
          </button>
          <div className="consult-rail-spacer" />
          <button type="button" className={`consult-rail-button ${visualMode === "alt" ? "active" : ""}`} aria-label="Theme tools" onClick={() => setVisualMode((prev) => (prev === "default" ? "alt" : "default"))}>
            <SunIcon />
          </button>
        </aside>

        <div className="consult-mode-main-shell">
          <header className="consult-mode-topbar">
            <div className="consult-mode-topbar-left">
              <div className="consult-mode-avatar">{patient.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}</div>
              <div>
                <h1>{patient.name}</h1>
                <p>{patient.id ? `${patient.age} yrs · ${patient.gender} · Reg #${patient.id} · ${patient.complaint}` : `${patient.gender} · ${patient.complaint}`}</p>
              </div>
              <span className="consult-mode-status">{patient.id ? "In Consultation" : "Assistant Ready"}</span>
            </div>
            <div className="consult-mode-topbar-actions">
              <button type="button" className={`consult-mode-chip ${sidePanel === "queue" && !sidePanelHidden ? "active" : ""}`} onClick={() => { setSidePanel("queue"); setSidePanelHidden(false); }}>
                Queue ({activeQueue.length || 0})
              </button>
              <button type="button" className={`consult-mode-chip ${sidePanel === "context" && !sidePanelHidden ? "active" : ""}`} onClick={() => { setSidePanel("context"); setSidePanelHidden(false); }}>
                Context
              </button>
              <button type="button" className={`consult-mode-chip ${sidePanel === "history" && !sidePanelHidden ? "active" : ""}`} onClick={() => { setSidePanel("history"); setSidePanelHidden(false); }}>
                History
              </button>
              <button
                type="button"
                className={`consult-mode-chip ${sidePanelHidden ? "active" : ""}`}
                onClick={() => setSidePanelHidden((prev) => !prev)}
              >
                {sidePanelHidden ? "Show Panel" : "Hide Panel"}
              </button>
              <button
                type="button"
                className="consult-mode-chip"
                onClick={handleClearChats}
              >
                Clear Chats
              </button>
              <button
                type="button"
                className={`consult-mode-chip ${voiceAutoMode ? "active" : ""}`}
                onClick={() => {
                  const next = !voiceAutoMode;
                  setVoiceAutoMode(next);
                  setListenerEnabled(next);
                  setVoiceStatus(next ? localizeDoctorText(consultLanguage, "liveListening") : localizeDoctorText(consultLanguage, "voicePaused"));
                  if (!next) {
                    stopListening();
                    if ("speechSynthesis" in window) {
                      window.speechSynthesis.cancel();
                    }
                    stopPiperTts();
                  }
                }}
              >
                {voiceAutoMode ? "Auto Voice On" : "Auto Voice Off"}
              </button>
              <button
                type="button"
                className={`consult-mode-chip ${autoBriefEnabled ? "active" : ""}`}
                onClick={() => {
                  const next = !autoBriefEnabled;
                  setAutoBriefEnabled(next);
                  if (next) {
                    hasSpokenBriefRef.current = false;
                  } else if ("speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                    stopPiperTts();
                  }
                }}
              >
                {autoBriefEnabled ? "Auto Brief On" : "Auto Brief Off"}
              </button>
              <label className="consult-mode-language">
                <span>Language</span>
                <select value={consultLanguage} onChange={(event) => setConsultLanguage(normalizeConsultLanguage(event.target.value))}>
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="mr">Marathi</option>
                  <option value="te">Telugu</option>
                </select>
              </label>
            </div>
          </header>

          <nav className="consult-mode-tabs">
            {[
              { id: "chat", label: "AI Chat" },
              { id: "reports", label: "Lab Reports" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`consult-mode-tab ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {error ? <div className="consult-mode-banner error">{error}</div> : null}
          {loading ? <div className="consult-mode-banner">Loading consultation workspace...</div> : null}
          {completionPending ? (
            <div className="consult-mode-banner pending">
              <span>Prescription confirmed. This patient session will end in {pendingCompletionSeconds}s.</span>
              <div className="consult-mode-banner-actions">
                <button type="button" className="consult-mode-button ghost" onClick={cancelPendingCompletion}>
                  Undo
                </button>
                <button
                  type="button"
                  className="consult-mode-button muted"
                  onClick={() => {
                    cancelPendingCompletion();
                    setShowMedicineModal(true);
                  }}
                >
                  Edit Prescription
                </button>
              </div>
            </div>
          ) : null}

          {!loading ? (
            <main className={`consult-mode-layout${sidePanelHidden ? " panel-hidden" : ""}`}>
              <section className="consult-mode-chat-panel">
            {activeTab === "chat" ? (
              <>
                <div
                  ref={threadRef}
                  className="consult-thread"
                  onScroll={(event) => syncThreadScrollState(event.currentTarget)}
                >
                  <article className="consult-bubble ai intro template">
                    <div className="consult-bubble-avatar">AI</div>
                    <div className="consult-bubble-card">
                      <DoctorBriefTemplate
                        data={doctorBriefData}
                        title={patient.id ? "Live Patient Snapshot" : "Assistant Workspace"}
                        subtitle={agentResponse?.patientBrief || (patient.id
                          ? `Good morning, Doctor. ${patient.name} is ready for consultation. I can repeat this brief anytime and answer direct case questions instantly.`
                          : "Good morning, Doctor. I am ready for general clinical and workflow conversation even without an active patient.")}
                        footer={`${voiceStatus} · ${formatClockLabel(consultationData?.startedAt)}`}
                      />
                    </div>
                  </article>

                  {conversationTurns.length ? conversationTurns.map((turn, index) => (
                    <article key={`${turn.role}-${turn.at || index}-${index}`} className={`consult-bubble ${turn.role === "doctor" ? "doctor" : "ai"} ${turn.kind === "brief-template" ? "template" : ""}`}>
                      {turn.role === "doctor" ? (
                        <>
                          <div className="consult-bubble-card">
                            <p>{turn.text}</p>
                            <span>{formatClockLabel(turn.at || lastSubmittedAt)}</span>
                          </div>
                          <div className="consult-bubble-doctor-badge">Dr</div>
                        </>
                      ) : (
                        <>
                          <div className="consult-bubble-avatar">AI</div>
                          <div className="consult-bubble-card">
                            {turn.kind === "brief-template" ? (
                              <DoctorBriefTemplate
                                data={doctorBriefData}
                                title={turn.templateTitle || (patient.id ? "Patient Snapshot" : "Assistant Workspace")}
                                subtitle={turn.text}
                                footer={formatClockLabel(turn.at || lastAgentReplyAt)}
                              />
                            ) : (
                              <>
                                <p>{turn.text}</p>
                                <span>{formatClockLabel(turn.at || lastAgentReplyAt)}</span>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </article>
                  )) : (
                    <article className="consult-bubble ai">
                      <div className="consult-bubble-avatar">AI</div>
                      <div className="consult-bubble-card">
                        <p>Analysis standby. I can generate diagnosis direction, tests, prescription drafts, and direct answers to anything the doctor asks.</p>
                        <span>Waiting for analysis</span>
                      </div>
                    </article>
                  )}

                  {analysisPanelVisible && (diagnoses.length || medicines.length || agentResponse?.symptomSummary || agentResponse?.aiSuggestions?.length) ? (
                    <section className="consult-analysis-card">
                      <div className="consult-analysis-head">
                        <div>
                          <span>AI Medical Analysis</span>
                          <h2>{diagnoses[0] || "Consultation draft ready"}</h2>
                        </div>
                        <div className="consult-confidence">{agentResponse?.liveModelUsed ? "Live AI" : "Draft"}</div>
                      </div>

                      <div className="consult-analysis-block">
                        <h3>Diagnosis</h3>
                        <p>{agentResponse?.symptomSummary || doctorNotes || "No symptom summary yet."}</p>
                        <div className="consult-chip-row">
                          {diagnoses.length ? diagnoses.map((item, index) => (
                            <button key={`${item}-${index}`} type="button" className="consult-pill" onClick={() => setDiagnoses((prev) => prev.filter((_, i) => i !== index))}>
                              {item} ×
                            </button>
                          )) : <span className="consult-subtle">No diagnosis added yet</span>}
                        </div>
                      </div>

                      <div className="consult-analysis-block">
                        <h3>Suggested Prescription</h3>
                        <div className="consult-med-list">
                          {medicines.length ? medicines.map((item, index) => (
                            <div key={`${item.name}-${index}`} className="consult-med-row">
                              <div>
                                <strong>{item.name || "Medicine"}</strong>
                                <span>{[item.dosage, item.frequency, item.duration].filter(Boolean).join(" · ") || "Draft details pending"}</span>
                              </div>
                              <button type="button" className="consult-inline-remove" onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== index))}>Remove</button>
                            </div>
                          )) : <span className="consult-subtle">No medicines drafted yet</span>}
                        </div>
                      </div>

                      <div className="consult-analysis-block">
                        <h3>Advice</h3>
                        <p>{followUpInstructions || agentResponse?.aiSuggestions?.[0] || (patient.id ? "Add discharge or follow-up advice for this patient." : "General assistant mode is active. Open a patient to generate patient-specific advice.")}</p>
                      </div>

                      <div className="consult-analysis-actions">
                        <button type="button" className="consult-mode-button primary" onClick={handleCompleteVisit} disabled={!patient.id || completionPending || completingVisit}>
                          <TickIcon />{completionPending ? `Ending in ${pendingCompletionSeconds}s` : completingVisit ? "Ending..." : "Confirm & Send"}
                        </button>
                        <button type="button" className="consult-mode-button muted" onClick={() => handleRunAnalysis("", { forceAnalysis: true })} disabled={!patient.id || agentLoading}>
                          {agentLoading ? "Regenerating..." : "Regenerate"}
                        </button>
                      </div>
                    </section>
                  ) : null}
                </div>

                <div className="consult-compose-bar">
                  <button type="button" className="consult-compose-side" onClick={() => handleRunAnalysis("", { forceAnalysis: true })} disabled={!patient.id || agentLoading}><SparkIcon /></button>
                  <input
                    value={commandInput}
                    onChange={(event) => setCommandInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleRunAnalysis();
                      }
                    }}
                    placeholder='Ask AI or type a command... try "open queue"'
                  />
                  <button type="button" className="consult-compose-side" onClick={() => setShowTestModal(true)}><AttachmentIcon /></button>
                  <button type="button" className="consult-compose-send" onClick={handleRunAnalysis} disabled={agentLoading}>
                    {agentLoading ? "..." : ">"}
                  </button>
                </div>
              </>
            ) : null}

            {activeTab === "reports" ? (
              <section className="consult-tab-card">
                <div className="consult-section-head">
                  <div>
                    <span>Lab Reports</span>
                    <h2>Orders and results</h2>
                  </div>
                  <button type="button" className="consult-mode-button ghost" onClick={() => setShowTestModal(true)}>Add Test</button>
                </div>
                <div className="consult-chip-row">
                  {orderedTests.length ? orderedTests.map((test, index) => (
                    <button key={`${test}-${index}`} type="button" className="consult-pill" onClick={() => setOrderedTests((prev) => prev.filter((_, i) => i !== index))}>
                      {test} ×
                    </button>
                  )) : <span className="consult-subtle">No lab tests ordered yet.</span>}
                </div>
              </section>
            ) : null}
              </section>

              {!sidePanelHidden ? (
              <aside className="consult-mode-context-panel">
                <div className="consult-context-head">
                  <h2>{sidePanel === "queue" ? "Live queue" : sidePanel === "history" ? (patient.id ? "Patient history" : "Assistant history") : sidePanel === "activity" ? "Recent activity" : (patient.id ? "Patient context" : "Assistant context")}</h2>
                  <button type="button" onClick={() => setSidePanelHidden(true)}>hide</button>
                </div>

                {sidePanel === "context" ? (
                <>
                <section className="consult-context-card">
                  <span>{patient.id ? "Patient Info" : "Assistant Info"}</span>
                  <div className="consult-info-cards">
                    <article className="consult-info-card hero">
                      <label>Name</label>
                      <strong>{patient.name}</strong>
                      <span>{patient.id ? `${patient.age} yrs · ${patient.gender}` : patient.gender}</span>
                    </article>
                    <article className="consult-info-card">
                      <label>Queue</label>
                      <strong>{patient.id ? `#${currentQueuePosition}` : "Not selected"}</strong>
                    </article>
                    <article className="consult-info-card">
                      <label>Blood Pressure</label>
                      <strong>{patient.id ? `${vitals.systolic || consultationData?.vitals?.systolicBp || "-"} / ${vitals.diastolic || consultationData?.vitals?.diastolicBp || "-"}` : "No patient selected"}</strong>
                    </article>
                    <article className="consult-info-card">
                      <label>Temperature</label>
                      <strong>{patient.id ? `${vitals.temperature || consultationData?.vitals?.temperatureF || "-"}°F` : "No patient selected"}</strong>
                    </article>
                    <article className="consult-info-card">
                      <label>SpO₂</label>
                      <strong>{patient.id ? `${vitals.oxygen || consultationData?.vitals?.oxygenSaturation || "-"}%` : "No patient selected"}</strong>
                    </article>
                    <article className="consult-info-card">
                      <label>Pulse</label>
                      <strong>{patient.id ? `${vitals.heartRate || consultationData?.vitals?.heartRate || "-"} bpm` : "No patient selected"}</strong>
                    </article>
                    <article className="consult-info-card accent">
                      <label>Voice</label>
                      <strong>{speechSupported ? (isListening ? "Listening" : voiceStatus) : "Unsupported"}</strong>
                      <span>{autoBriefEnabled ? "Auto patient brief enabled" : "Manual brief mode"}</span>
                    </article>
                  </div>
                </section>

                <section className="consult-context-card">
                  <span>Symptoms</span>
                  <div className="consult-chip-row">
                    {[patient.complaint, ...(agentResponse?.diagnosisSuggestions || []).slice(0, 3)].filter(Boolean).map((item, index) => (
                      <div key={`${item}-${index}`} className="consult-symptom-tag">{item}</div>
                    ))}
                  </div>
                </section>

                <section className="consult-context-card accent">
                  <span>Live Transcript</span>
                  <p>"{transcript || transcriptText || (patient.id ? "Patient reports symptoms for live speech-to-text capture." : "Doctor AI Assistant is ready for live conversation.")}"</p>
                </section>

                <section className="consult-context-card">
                  <span>Past History</span>
                  <div className="consult-history-stack">
                    {(historyData.length ? historyData.slice(0, 4) : consultationData?.previousVisits || []).map((item, index) => (
                      <article key={item.consultationId || item.label || index}>
                        <strong>{item.title || item.label || "Previous visit"}</strong>
                        <p>{item.doctorNotes || item.summary || "No notes recorded."}</p>
                      </article>
                    ))}
                    {!historyData.length && !consultationData?.previousVisits?.length ? (
                      <article>
                        <strong>No history</strong>
                        <p>No previous completed visits found.</p>
                      </article>
                    ) : null}
                  </div>
                </section>
                </>
                ) : null}

                {sidePanel === "queue" ? (
                <section className="consult-context-card">
                  <span>Today Queue</span>
                  <div className="consult-history-stack">
                    {queueLoading ? <article><strong>Refreshing queue</strong><p>Loading live queue data from the database.</p></article> : null}
                    {!queueLoading && activeQueue.length ? activeQueue.map((item) => {
                      const fullName = `${item.patientFirstName || ""} ${item.patientLastName || ""}`.trim() || "Patient";
                      const isCurrent = String(item.patientId || "") === String(patientId || "");
                      return (
                        <article key={item.queueId || item.patientId} className={isCurrent ? "is-current" : ""}>
                          <strong>#{item.queueNumber || "-"} {fullName}</strong>
                          <p>{item.chiefComplaint || "No complaint recorded"} · {formatQueueTime(item.scheduledTime || item.joinedAt)} · {item.status || "Waiting"}</p>
                        </article>
                      );
                    }) : !queueLoading ? (
                      <article>
                        <strong>No queue data</strong>
                        <p>No active patients found in today&apos;s queue.</p>
                      </article>
                    ) : null}
                  </div>
                </section>
                ) : null}

                {sidePanel === "history" ? (
                <section className="consult-context-card history-panel">
                  <span>Visit History</span>
                  <div className="consult-history-stack">
                    {(historyData.length ? historyData : consultationData?.previousVisits || []).map((item, index) => (
                      <article key={item.consultationId || item.label || index}>
                        <strong>{item.title || item.label || "Previous visit"}</strong>
                        <p>{item.doctorNotes || item.summary || "No notes recorded."}</p>
                      </article>
                    ))}
                    {!historyData.length && !consultationData?.previousVisits?.length ? (
                      <article>
                        <strong>No history</strong>
                        <p>No previous completed visits found.</p>
                      </article>
                    ) : null}
                  </div>
                </section>
                ) : null}

                {sidePanel === "activity" ? (
                <section className="consult-context-card">
                  <span>Recent Activity</span>
                  <div className="consult-history-stack">
                    {timelineItems.length ? timelineItems.map((item, index) => (
                      <article key={`${item.label}-${index}`}>
                        <strong>{item.label}</strong>
                        <p>{item.value}</p>
                      </article>
                    )) : (
                      <article>
                        <strong>No recent activity</strong>
                        <p>Consultation activity will appear here as the draft changes.</p>
                      </article>
                    )}
                  </div>
                </section>
                ) : null}
              </aside>
              ) : null}
            </main>
          ) : null}
        </div>
      </div>

      {showDiagnosisModal ? (
        <div className="consult-modal-backdrop" onClick={() => setShowDiagnosisModal(false)}>
          <div className="consult-modal-panel" onClick={(event) => event.stopPropagation()}>
            <h3>Add Diagnosis</h3>
            <input value={newDiagnosis} onChange={(event) => setNewDiagnosis(event.target.value)} placeholder="Enter diagnosis" autoFocus />
            <div className="consult-modal-actions">
              <button type="button" className="consult-mode-button ghost" onClick={() => setShowDiagnosisModal(false)}>Cancel</button>
              <button
                type="button"
                className="consult-mode-button primary"
                onClick={() => {
                  const clean = newDiagnosis.trim();
                  if (clean && !diagnoses.some((item) => item.toLowerCase() === clean.toLowerCase())) {
                    setDiagnoses((prev) => [...prev, clean]);
                  }
                  setNewDiagnosis("");
                  setShowDiagnosisModal(false);
                }}
              >
                Add Diagnosis
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showTestModal ? (
        <div className="consult-modal-backdrop" onClick={() => setShowTestModal(false)}>
          <div className="consult-modal-panel" onClick={(event) => event.stopPropagation()}>
            <h3>Add Lab Test</h3>
            <input value={newTest} onChange={(event) => setNewTest(event.target.value)} placeholder="Enter test name" autoFocus />
            <div className="consult-modal-actions">
              <button type="button" className="consult-mode-button ghost" onClick={() => setShowTestModal(false)}>Cancel</button>
              <button
                type="button"
                className="consult-mode-button primary"
                onClick={() => {
                  const clean = newTest.trim();
                  if (clean) {
                    setOrderedTests((prev) => [...prev, clean]);
                  }
                  setNewTest("");
                  setShowTestModal(false);
                }}
              >
                Add Test
              </button>
            </div>
          </div>
        </div>
      ) : null}

    </section>
  );
}
