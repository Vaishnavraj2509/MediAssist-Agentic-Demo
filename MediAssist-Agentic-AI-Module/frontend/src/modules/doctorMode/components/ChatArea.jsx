import { ArrowDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import AiDiagnosisCard from "./AiDiagnosisCard.jsx";

export default function ChatArea({
  messages,
  onConfirmPrescription,
  onSavePrescription,
  onRegenerateAnalysis,
}) {
  const scrollRef = useRef(null);
  const lastMessageIdRef = useRef(null);
  const stickToBottomRef = useRef(true);
  const [showScrollButton, setShowScrollButton] = useState(false);

  function scrollToBottom(behavior = "smooth") {
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    node.scrollTo({
      top: node.scrollHeight,
      behavior,
    });
  }

  function syncScrollState(node) {
    const distanceFromBottom = node.scrollHeight - node.scrollTop - node.clientHeight;
    const isNearBottom = distanceFromBottom <= 120;
    stickToBottomRef.current = isNearBottom;
    setShowScrollButton(!isNearBottom);
  }

  useLayoutEffect(() => {
    const latestMessage = messages[messages.length - 1];
    const latestMessageId = latestMessage?.id || null;
    const shouldAnimate = lastMessageIdRef.current !== null && latestMessageId !== lastMessageIdRef.current;
    lastMessageIdRef.current = latestMessageId;

    stickToBottomRef.current = true;
    setShowScrollButton(false);

    scrollToBottom(shouldAnimate ? "smooth" : "auto");

    const frameId = window.requestAnimationFrame(() => {
      scrollToBottom(shouldAnimate ? "smooth" : "auto");
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [messages]);

  useEffect(() => {
    if (!messages.length) {
      setShowScrollButton(false);
    }
  }, [messages.length]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver(() => {
      if (stickToBottomRef.current) {
        scrollToBottom("auto");
        return;
      }
      syncScrollState(node);
    });

    observer.observe(node);
    Array.from(node.children).forEach((child) => observer.observe(child));
    syncScrollState(node);

    return () => observer.disconnect();
  }, [messages]);

  return (
    <div className="dm-chat-area">
      <div
        ref={scrollRef}
        className="dm-chat-scroll"
        onScroll={(event) => {
          syncScrollState(event.currentTarget);
        }}
      >
        {messages.map((message) => (
          <div key={message.id} className={`dm-msg ${message.role === "doctor" ? "doc" : "ai"}`}>
            <div className="dm-msg-avatar">{message.role === "doctor" ? "Dr" : "AI"}</div>
            <div className="dm-msg-stack">
              <div className="dm-bubble">{message.text}</div>
              {message.analysis ? (
                <AiDiagnosisCard
                  analysis={message.analysis}
                  onConfirm={() => onConfirmPrescription?.(message.id, message.analysis)}
                  onEditSave={(draft) => onSavePrescription?.(message.id, draft)}
                  onRegenerate={() => onRegenerateAnalysis?.(message.id, message.analysis)}
                />
              ) : null}
              <div className="dm-msg-time">{message.time}</div>
            </div>
          </div>
        ))}
      </div>
      {showScrollButton ? (
        <button type="button" className="dm-scroll-bottom-btn" onClick={() => scrollToBottom("smooth")}>
          <ArrowDown size={16} />
          Latest
        </button>
      ) : null}
    </div>
  );
}
