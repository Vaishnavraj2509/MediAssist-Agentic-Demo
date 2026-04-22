export default function VoiceBar({ active, statusText }) {
  return (
    <div className={`dm-voice-bar${active ? " is-active" : ""}`}>
      <span className="dm-voice-dot" />
      <span>{statusText || "Listening... say a command"}</span>
    </div>
  );
}
