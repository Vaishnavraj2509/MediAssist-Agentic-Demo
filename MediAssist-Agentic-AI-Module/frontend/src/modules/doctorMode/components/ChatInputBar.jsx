import { Mic, Paperclip, SendHorizontal } from "lucide-react";
import { useState } from "react";

const QUICK_COMMANDS = [
  { action: "queue", label: "Open Queue" },
  { action: "history", label: "Show History" },
  { action: "edit", label: "Edit Rx" },
  { action: "confirm", label: "Confirm & Send" },
];

export default function ChatInputBar({
  isVoiceListening,
  onToggleVoice,
  onSend,
  onQuickCommand,
  disabled,
}) {
  const [value, setValue] = useState("");

  function handleSend(nextValue = value) {
    const clean = nextValue.trim();
    if (!clean) {
      return;
    }
    onSend?.(clean);
    setValue("");
  }

  return (
    <div className="dm-chat-input-wrap">
      <div className="dm-chat-chip-row">
        {QUICK_COMMANDS.map((command) => (
          <button
            key={command.action}
            type="button"
            className="dm-chat-chip"
            onClick={() => onQuickCommand?.(command.action, command.label)}
          >
            {command.label}
          </button>
        ))}
      </div>
      <div className="dm-chat-input-row">
        <div className="dm-chat-input-shell">
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                handleSend();
              }
            }}
            placeholder="Ask Doctor AI Assistant or type a clinical note..."
          />
          <button type="button" className="dm-round-btn" aria-label="Attach" disabled={disabled}>
            <Paperclip size={18} />
          </button>
        </div>
        <button
          type="button"
          className={`dm-round-btn is-mic${isVoiceListening ? " is-mic-active" : ""}`}
          aria-label="Toggle microphone"
          onClick={onToggleVoice}
          disabled={disabled}
        >
          <Mic size={18} />
        </button>
        <button type="button" className="dm-round-btn is-send" aria-label="Send message" onClick={() => handleSend()}>
          <SendHorizontal size={18} />
        </button>
      </div>
    </div>
  );
}
