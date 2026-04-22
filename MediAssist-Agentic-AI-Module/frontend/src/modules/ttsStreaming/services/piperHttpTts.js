/**
 * HTTP-based Piper TTS client (fallback when WebSocket is unavailable)
 * Uses direct HTTP calls to Backend TTS service
 */

import { globalAudioManager } from "./globalAudioManager.js";

function trimTrailingSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

function resolveBackendTtsUrl() {
  const configuredUrl = trimTrailingSlash(import.meta.env.VITE_TTS_BACKEND_URL);
  if (configuredUrl) {
    return configuredUrl;
  }

  const configuredApiBase = trimTrailingSlash(import.meta.env.VITE_API_BASE_URL);
  if (configuredApiBase) {
    return `${configuredApiBase}/tts`;
  }

  if (typeof window !== "undefined") {
    const protocol = window.location.protocol;
    const host = window.location.hostname || "localhost";
    return `${protocol}//${host}:8080/api/tts`;
  }

  return "http://localhost:8080/api/tts";
}

const BACKEND_TTS_URL = resolveBackendTtsUrl();

export async function playPiperAudioViaHttp(text, language = "en") {
  if (!text || !text.trim()) {
    throw new Error("Text is required for TTS");
  }

  try {
    // Call Backend TTS service
    const response = await fetch(`${BACKEND_TTS_URL}/synthesize`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: text.trim(),
        language: normalizeLanguage(language),
      }),
    });

    if (!response.ok) {
      throw new Error(`TTS service error: ${response.statusText}`);
    }

    // Get response
    const responseData = await response.json();
    if (!responseData.audio) {
      throw new Error("No audio data received from TTS service");
    }

    // Decode base64 audio
    const binaryString = atob(responseData.audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const audioBlob = new Blob([bytes], { type: "audio/wav" });

    // Play audio
    return playAudioBlob(audioBlob);
  } catch (error) {
    console.error("Error synthesizing speech via HTTP:", error);
    throw error;
  }
}

function normalizeLanguage(language) {
  if (!language) return "en";
  const normalized = String(language).trim().toLowerCase();
  // Map common language codes
  if (normalized === "hindi" || normalized === "hin") return "hi";
  if (normalized === "marathi" || normalized === "mar") return "mr";
  if (normalized === "english" || normalized === "eng") return "en";
  // Return as-is if already in correct format (en, hi, mr)
  return normalized;
}

export function playAudioBlob(audioBlob) {
  return globalAudioManager.playBlob(audioBlob);
}

export async function getTTSStatus() {
  try {
    const response = await fetch(`${BACKEND_TTS_URL}/health`);
    return response.ok;
  } catch {
    return false;
  }
}

export async function getSupportedLanguages() {
  try {
    const response = await fetch(`${BACKEND_TTS_URL}/languages`);
    if (response.ok) {
      const data = await response.json();
      return data.supported_languages || { en: "English", hi: "हिंदी", mr: "मराठी" };
    }
  } catch {
    // Return defaults if service unavailable
  }
  return {
    en: "English",
    hi: "हिंदी (Hindi)",
    mr: "मराठी (Marathi)",
  };
}
