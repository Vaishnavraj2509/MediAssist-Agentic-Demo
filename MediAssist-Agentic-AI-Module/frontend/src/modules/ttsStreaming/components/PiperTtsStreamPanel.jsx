import { useState } from "react";
import { usePiperTtsStream } from "../hooks/usePiperTtsStream";

export default function PiperTtsStreamPanel() {
  const [text, setText] = useState("");
  const { enabled, speak, stop, status, error, isStreaming, preferredUrls } = usePiperTtsStream();

  const handleSubmit = async (event) => {
    event.preventDefault();
    await speak(text);
  };

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="tts-stream-input">Streaming TTS text</label>
      <textarea
        id="tts-stream-input"
        rows={4}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Enter text to stream with Piper"
      />
      <div>
        <button type="submit" disabled={!enabled || !text.trim() || isStreaming}>
          Stream speech
        </button>
        <button type="button" onClick={stop}>
          Stop
        </button>
      </div>
      {!enabled ? <div>Streaming is disabled. Set `VITE_ENABLE_TTS_STREAM=true` only on a machine that runs local Piper for WebSocket TTS.</div> : null}
      <div>Status: {status}</div>
      <div>WebSocket: {preferredUrls[0] ?? "Not resolved"}</div>
      {preferredUrls[1] ? <div>Fallback: {preferredUrls[1]}</div> : null}
      {error ? <div role="alert">{error}</div> : null}
    </form>
  );
}
