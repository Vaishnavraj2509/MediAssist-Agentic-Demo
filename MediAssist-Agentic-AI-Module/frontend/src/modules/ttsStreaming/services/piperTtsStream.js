const DEFAULT_SAMPLE_RATE = 22050;
const DEFAULT_CHANNELS = 1;
const DEFAULT_CHUNK_SIZE = 4096;
const DEFAULT_PLAYBACK_LEAD_SECONDS = 0.015;
const BOUNDARY_SMOOTH_SAMPLES = 48;

function resolveStreamUrl(explicitUrl) {
  if (explicitUrl) {
    return [explicitUrl];
  }

  if (typeof window === "undefined") {
    return ["ws://localhost:8080/tts-stream", "ws://localhost:8080/api/tts-stream"];
  }

  const configuredUrl = import.meta.env.VITE_TTS_STREAM_WS_URL;
  if (configuredUrl) {
    return [configuredUrl];
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const host = window.location.hostname || "localhost";
  return [
    `${protocol}//${host}:8080/api/tts-stream`,
    `${protocol}//${host}:8080/tts-stream`,
    `${protocol}//localhost:8080/api/tts-stream`,
    `${protocol}//localhost:8080/tts-stream`,
  ];
}

export function getDefaultPiperTtsStreamUrls(explicitUrl) {
  return resolveStreamUrl(explicitUrl);
}

function pcm16ToFloat32(arrayBuffer) {
  const pcmData = new Int16Array(arrayBuffer);
  const audioData = new Float32Array(pcmData.length);

  for (let index = 0; index < pcmData.length; index += 1) {
    audioData[index] = pcmData[index] / 32768;
  }

  return audioData;
}

function buildPayload(input) {
  if (typeof input === "string") {
    return { text: input.trim(), language: "en" };
  }

  return {
    text: String(input?.text || "").trim(),
    language: String(input?.language || "en").trim() || "en",
  };
}

export function createPiperTtsStream({
  url,
  sampleRate = DEFAULT_SAMPLE_RATE,
  channels = DEFAULT_CHANNELS,
  chunkSize = DEFAULT_CHUNK_SIZE,
  onStatus,
  onError,
} = {}) {
  let audioContext = null;
  let socket = null;
  let socketOpenPromise = null;
  let nextPlaybackTime = 0;
  let currentRequest = null;
  let streamUnavailableUntil = 0;
  let pendingOddByte = null;
  let lastSamplePerChannel = new Float32Array(channels);
  let hasLastSample = false;
  const activeSources = new Set();

  const emitStatus = (status) => {
    onStatus?.(status);
  };

  const emitError = (error) => {
    onError?.(error);
  };

  const ensureAudioContext = async () => {
    if (audioContext) {
      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }
      return audioContext;
    }

    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) {
      throw new Error("Web Audio API is not supported in this browser.");
    }

    audioContext = new AudioContextCtor({ sampleRate });
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }
    nextPlaybackTime = audioContext.currentTime;
    return audioContext;
  };

  const resetPlaybackClock = () => {
    if (!audioContext) {
      nextPlaybackTime = 0;
      return;
    }

    nextPlaybackTime = Math.max(audioContext.currentTime, nextPlaybackTime);
  };

  const smoothChunkBoundary = (audioData, channels) => {
    const frameCount = Math.floor(audioData.length / channels);
    if (!frameCount) {
      return;
    }

    if (!hasLastSample) {
      return;
    }

    const smoothSamples = Math.min(BOUNDARY_SMOOTH_SAMPLES, frameCount);
    if (!smoothSamples) {
      return;
    }

    for (let channelIndex = 0; channelIndex < channels; channelIndex += 1) {
      const previous = lastSamplePerChannel[channelIndex] ?? 0;
      for (let sampleIndex = 0; sampleIndex < smoothSamples; sampleIndex += 1) {
        const t = (sampleIndex + 1) / (smoothSamples + 1);
        const startIndex = sampleIndex * channels + channelIndex;
        const current = audioData[startIndex] ?? 0;
        audioData[startIndex] = previous + (current - previous) * t;
      }
    }
  };

  const rememberChunkTail = (audioData, channels) => {
    const frameCount = Math.floor(audioData.length / channels);
    if (!frameCount) {
      return;
    }
    for (let channelIndex = 0; channelIndex < channels; channelIndex += 1) {
      const lastIndex = (frameCount - 1) * channels + channelIndex;
      lastSamplePerChannel[channelIndex] = audioData[lastIndex] ?? 0;
    }
    hasLastSample = true;
  };

  const normalizePcmChunk = (arrayBuffer) => {
    const incoming = new Uint8Array(arrayBuffer);

    if (!incoming.length) {
      return null;
    }

    let bytes = incoming;
    if (pendingOddByte !== null) {
      const merged = new Uint8Array(incoming.length + 1);
      merged[0] = pendingOddByte;
      merged.set(incoming, 1);
      bytes = merged;
      pendingOddByte = null;
    }

    if (bytes.length % 2 !== 0) {
      pendingOddByte = bytes[bytes.length - 1];
      bytes = bytes.slice(0, bytes.length - 1);
    }

    if (!bytes.length) {
      return null;
    }

    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  };

  const scheduleAudioChunk = async (arrayBuffer) => {
    const normalizedBuffer = normalizePcmChunk(arrayBuffer);
    if (!normalizedBuffer) {
      return;
    }

    const context = await ensureAudioContext();
    const float32Data = pcm16ToFloat32(normalizedBuffer);
    const frameCount = Math.floor(float32Data.length / channels);
    if (!frameCount) {
      return;
    }

    smoothChunkBoundary(float32Data, channels);

    const audioBuffer = context.createBuffer(channels, frameCount, sampleRate);
    if (channels === 1) {
      audioBuffer.copyToChannel(float32Data, 0);
    } else {
      for (let channelIndex = 0; channelIndex < channels; channelIndex += 1) {
        const channelData = audioBuffer.getChannelData(channelIndex);
        for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
          channelData[frameIndex] = float32Data[frameIndex * channels + channelIndex] ?? 0;
        }
      }
    }

    const source = context.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(context.destination);

    const startAt = Math.max(context.currentTime + DEFAULT_PLAYBACK_LEAD_SECONDS, nextPlaybackTime);
    source.start(startAt);
    nextPlaybackTime = startAt + audioBuffer.duration;

    activeSources.add(source);
    source.onended = () => {
      activeSources.delete(source);
      source.disconnect();
    };

    rememberChunkTail(float32Data, channels);
  };

  const cleanupSocket = () => {
    if (!socket) {
      return;
    }

    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    socket = null;
    socketOpenPromise = null;
  };

  const stopPlayback = () => {
    activeSources.forEach((source) => {
      try {
        source.stop();
      } catch (error) {
        // Ignore nodes that already finished naturally.
      }
      source.disconnect();
    });
    activeSources.clear();
    resetPlaybackClock();
  };

  const attachSocketListeners = (ws, resolve, reject) => {
    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      socket = ws;
      socketOpenPromise = null;
      emitStatus("connected");
      resolve(ws);
    };

    ws.onmessage = async (event) => {
      try {
        if (typeof event.data === "string") {
          if (event.data === "AUDIO_DONE") {
            pendingOddByte = null;
            hasLastSample = false;
            currentRequest?.resolve?.();
            emitStatus("idle");
            currentRequest = null;
            return;
          }
          const error = new Error(event.data);
          currentRequest?.reject?.(error);
          currentRequest = null;
          emitError(error);
          emitStatus("error");
          return;
        }

        await scheduleAudioChunk(event.data);
        emitStatus("streaming");
      } catch (error) {
        emitError(error);
        emitStatus("error");
      }
    };

    ws.onclose = () => {
      if (currentRequest) {
        currentRequest.reject?.(new Error("WebSocket closed before TTS playback completed."));
        currentRequest = null;
      }
      cleanupSocket();
      emitStatus("closed");
    };

    ws.onerror = () => {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      tryNextUrl(resolve, reject);
    };
  };

  let pendingUrls = [];

  const CONNECT_ATTEMPT_TIMEOUT_MS = 300;
  const STREAM_RETRY_BACKOFF_MS = 30000;

  const tryNextUrl = (resolve, reject) => {
    const nextUrl = pendingUrls.shift();
    if (!nextUrl) {
      const error = new Error("WebSocket connection failed.");
      streamUnavailableUntil = Date.now() + STREAM_RETRY_BACKOFF_MS;
      emitError(error);
      emitStatus("error");
      reject(error);
      return;
    }

    try {
      const ws = new WebSocket(nextUrl);
      const connectTimer = window.setTimeout(() => {
        if (ws.readyState === WebSocket.CONNECTING) {
          try {
            ws.close();
          } catch {
            // ignore close errors
          }
          tryNextUrl(resolve, reject);
        }
      }, CONNECT_ATTEMPT_TIMEOUT_MS);

      const done = () => window.clearTimeout(connectTimer);
      ws.addEventListener("open", done, { once: true });
      ws.addEventListener("error", done, { once: true });
      ws.addEventListener("close", done, { once: true });
      const originalResolve = (value) => {
        done();
        resolve(value);
      };
      const originalReject = (error) => {
        done();
        reject(error);
      };

      attachSocketListeners(ws, originalResolve, originalReject);
    } catch (error) {
      tryNextUrl(resolve, reject);
    }
  };

  const openSocket = () => {
    if (Date.now() < streamUnavailableUntil) {
      return Promise.reject(new Error("WebSocket stream temporarily unavailable."));
    }

    if (socket && socket.readyState === WebSocket.OPEN) {
      return Promise.resolve(socket);
    }

    if (socketOpenPromise) {
      return socketOpenPromise;
    }

    socketOpenPromise = new Promise((resolve, reject) => {
      pendingUrls = [...resolveStreamUrl(url)];
      tryNextUrl(resolve, reject);
    }).finally(() => {
      socketOpenPromise = null;
    });

    return socketOpenPromise;
  };

  const speak = async (input) => {
    const payload = buildPayload(input);
    if (!payload.text) {
      throw new Error("Text is required to start TTS streaming.");
    }

    if (currentRequest) {
      throw new Error("A TTS stream is already in progress.");
    }

    emitStatus("connecting");
    stopPlayback();
    pendingOddByte = null;
    hasLastSample = false;
    await ensureAudioContext();

    return new Promise(async (resolve, reject) => {
      currentRequest = { ...payload, resolve, reject };

      try {
        const ws = await openSocket();
        ws.send(JSON.stringify(payload));
        emitStatus("requested");
      } catch (error) {
        currentRequest = null;
        reject(error);
      }
    });
  };

  const prepare = async () => {
    await openSocket();
  };

  const stop = () => {
    if (currentRequest) {
      currentRequest.reject?.(new Error("TTS playback stopped by client."));
      currentRequest = null;
    }
    stopPlayback();
    pendingOddByte = null;
    hasLastSample = false;
    emitStatus("idle");
  };

  const destroy = async () => {
    stop();
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.close(1000, "Client destroyed stream");
    } else if (socket && socket.readyState === WebSocket.CONNECTING) {
      socket.close();
    }
    cleanupSocket();
    if (audioContext) {
      await audioContext.close();
      audioContext = null;
    }
  };

  return {
    chunkSize,
    prepare,
    speak,
    stop,
    destroy,
    getAudioContext: () => audioContext,
    getPreferredUrls: () => resolveStreamUrl(url),
  };
}
