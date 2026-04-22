let hasInitialised = false;

export function getSpeechRecognitionConstructor() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function initializeVoiceEngine() {
  if (hasInitialised) {
    return { supported: true, initialized: true };
  }

  const Recognition = getSpeechRecognitionConstructor();
  if (!Recognition) {
    return { supported: false, initialized: false };
  }

  hasInitialised = true;
  return { supported: true, initialized: true };
}
