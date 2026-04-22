import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/processing.css";

export default function ProcessingPage() {
  const navigate = useNavigate();
  const steps = [
    "Verifying identity...",
    "Checking doctor availability...",
    "Analysing queue position...",
    "Applying FCFS algorithm...",
    "Assigning appointment slot..."
  ];
  const [doneCount, setDoneCount] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setDoneCount((prev) => {
        if (prev >= steps.length) {
          clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [steps.length]);

  useEffect(() => {
    if (doneCount >= steps.length) {
      const timeout = setTimeout(() => {
        navigate("/appointment");
      }, 600);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [doneCount, steps.length, navigate]);

  return (
    <section id="s5" className="screen processing-page">
      <div className="orbit-wrap">
        <div className="orbit-ring" />
        <div className="orbit-ring" />
        <div className="orbit-ring" />
        <div className="orbit-core">
          <div className="orbit-icon">
            <svg
              width="38"
              height="38"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(255,255,255,.9)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <circle cx="3" cy="6" r="1" fill="rgba(255,255,255,.9)" />
              <circle cx="3" cy="12" r="1" fill="rgba(255,255,255,.9)" />
              <circle cx="3" cy="18" r="1" fill="rgba(255,255,255,.9)" />
            </svg>
          </div>
        </div>
      </div>

      <h2 className="proc-title">Processing Your Request</h2>
      <p className="proc-sub">
        Checking doctor availability and assigning your appointment slot based on the current queue.
      </p>

      <div className="steps-box" id="stepsBox">
        {steps.map((label, index) => {
          const isDone = index < doneCount;
          return (
            <div className="step-row" key={label}>
              <div className={`step-circle ${isDone ? "done" : ""}`} id={`pc${index}`}>
                {isDone ? (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--green)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : null}
              </div>
              <span className={`step-txt ${isDone ? "done" : ""}`} id={`pt${index}`}>
                {label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="dots-loader">
        <span />
        <span />
        <span />
      </div>
    </section>
  );
}
