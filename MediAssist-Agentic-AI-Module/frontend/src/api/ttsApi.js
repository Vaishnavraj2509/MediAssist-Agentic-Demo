import { getPortalAuthToken, logoutUser } from "../utils/session.js";

function trimTrailingSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

function resolveApiBaseUrl() {
  const configuredUrl = trimTrailingSlash(import.meta.env.VITE_API_BASE_URL);
  if (configuredUrl) {
    return configuredUrl;
  }

  if (typeof window !== "undefined") {
    const protocol = window.location.protocol;
    const host = window.location.hostname || "localhost";
    return `${protocol}//${host}:8080/api`;
  }

  return "http://localhost:8080/api";
}

function resolveDirectPiperUrl() {
  const configuredUrl = trimTrailingSlash(
    import.meta.env.VITE_PIPER_TTS_URL || import.meta.env.VITE_TTS_PIPER_URL,
  );
  if (!configuredUrl) {
    return "";
  }
  return configuredUrl.endsWith("/api/tts") ? configuredUrl : `${configuredUrl}/api/tts`;
}

const API_BASE_URL = resolveApiBaseUrl();
const TTS_BASE_URL = resolveDirectPiperUrl();

function buildHeaders(portal, extraHeaders = {}) {
  const token = getPortalAuthToken(portal);
  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseResponse(response, portal) {
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    logoutUser(portal);
    throw new Error("Session expired. Please sign in again.");
  }
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

/**
 * Get TTS service status
 */
export async function getTTSStatus() {
  try {
    const response = await fetch(`${API_BASE_URL}/tts/status`);
    if (!response.ok) {
      console.warn("TTS status endpoint not available, falling back to Piper health check");
      return await checkPiperHealth();
    }
    return await response.json();
  } catch (error) {
    console.error("Error getting TTS status:", error);
    return { enabled: false, available: false };
  }
}

/**
 * Check Piper TTS service health directly
 */
export async function checkPiperHealth() {
  if (!TTS_BASE_URL) {
    return { enabled: false, available: false };
  }

  try {
    const response = await fetch(`${TTS_BASE_URL}/health`);
    return {
      enabled: response.ok,
      available: response.ok,
      provider: "piper",
    };
  } catch (error) {
    console.warn("Piper TTS service not available:", error.message);
    return { enabled: false, available: false };
  }
}

/**
 * Get supported languages for TTS
 */
export async function getTTSLanguages() {
  try {
    const response = await fetch(`${API_BASE_URL}/tts/languages`);
    if (!response.ok) {
      console.warn("Backend TTS endpoint not available, using default languages");
      return {
        supported_languages: {
          en: "English",
          hi: "हिंदी (Hindi)",
          mr: "मराठी (Marathi)",
        },
      };
    }
    return await response.json();
  } catch (error) {
    console.error("Error getting TTS languages:", error);
    return {
      supported_languages: {
        en: "English",
        hi: "हिंदी (Hindi)",
        mr: "मराठी (Marathi)",
      },
    };
  }
}

/**
 * Synthesize speech from text using backend TTS service
 * @param {string} text - Text to convert to speech
 * @param {string} language - Language code (en, hi, mr)
 * @returns {Promise<string>} Base64 encoded audio data
 */
export async function synthesizeViaBackend(text, language = "en") {
  if (!text || !text.trim()) {
    throw new Error("Text cannot be empty");
  }

  try {
    const response = await fetch(`${API_BASE_URL}/tts/synthesize`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: text.substring(0, 5000), // Limit to 5000 chars
        language: language || "en",
      }),
    });

    if (!response.ok) {
      throw new Error(`TTS service error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.audio; // Base64 encoded audio
  } catch (error) {
    console.error("Error synthesizing speech via backend:", error);
    throw error;
  }
}

/**
 * Synthesize speech from text using Piper TTS service directly
 * @param {string} text - Text to convert to speech
 * @param {string} language - Language code (en, hi, mr)
 * @returns {Promise<Blob>} Audio blob
 */
export async function synthesizeViaPiper(text, language = "en") {
  if (!TTS_BASE_URL) {
    throw new Error("Direct Piper TTS URL is not configured");
  }

  if (!text || !text.trim()) {
    throw new Error("Text cannot be empty");
  }

  try {
    const response = await fetch(`${TTS_BASE_URL}/synthesize`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: text.substring(0, 5000),
        language: language || "en",
        format: "wav",
      }),
    });

    if (!response.ok) {
      throw new Error(`Piper TTS error: ${response.statusText}`);
    }

    return await response.blob(); // Return audio blob
  } catch (error) {
    console.error("Error synthesizing speech via Piper:", error);
    throw error;
  }
}

/**
 * Convert text to speech and play audio
 * @param {string} text - Text to convert
 * @param {string} language - Language code
 */
export async function playTextToSpeech(text, language = "en") {
  try {
    console.log(`🎤 Converting to speech (${language}): ${text.substring(0, 50)}...`);

    let audioBlob;

    try {
      // Try backend first
      const base64Audio = await synthesizeViaBackend(text, language);
      const binaryString = atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      audioBlob = new Blob([bytes], { type: "audio/wav" });
    } catch (e) {
      if (!TTS_BASE_URL) {
        throw e;
      }
      console.warn("Backend TTS failed, trying Piper directly:", e.message);
      audioBlob = await synthesizeViaPiper(text, language);
    }

    // Create audio URL and play
    const audioUrl = URL.createObjectURL(audioBlob);
    const audio = new Audio(audioUrl);
    audio.play().catch((err) => console.error("Error playing audio:", err));

    // Cleanup after playback
    audio.onended = () => {
      URL.revokeObjectURL(audioUrl);
    };

    return audio;
  } catch (error) {
    console.error("Error in playTextToSpeech:", error);
    throw error;
  }
}

/**
 * Get available voices/languages
 */
export async function getAvailableVoices() {
  return [
    { code: "en", name: "English", flag: "🇬🇧", nativeName: "English" },
    { code: "hi", name: "Hindi", flag: "🇮🇳", nativeName: "हिंदी" },
    { code: "mr", name: "Marathi", flag: "🇮🇳", nativeName: "मराठी" },
  ];
}
