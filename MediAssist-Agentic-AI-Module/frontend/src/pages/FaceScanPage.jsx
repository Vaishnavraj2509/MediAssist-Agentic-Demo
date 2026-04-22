import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/facescan.css";

export default function FaceScanPage({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [checks, setChecks] = useState([false, false, false]);
  const scanIntervalRef = useRef(null);
  const resetTimerRef = useRef(null);

  const resetScan = () => {
    setIsScanning(false);
    setProgress(0);
    setChecks([false, false, false]);
  };

  const startScan = () => {
    const patientId = localStorage.getItem("patientId");
    if (!patientId) {
      navigate("/login", { replace: true });
      return;
    }
    if (scanIntervalRef.current) return;
    setIsScanning(true);
    setProgress(0);
    setChecks([false, false, false]);

    scanIntervalRef.current = setInterval(() => {
      setProgress((prev) => Math.min(prev + 1.5, 100));
    }, 60);
  };

  useEffect(() => {
    const patientId = localStorage.getItem("patientId");
    if (!patientId) {
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (progress >= 33 && !checks[0]) {
      setChecks((prev) => [true, prev[1], prev[2]]);
    }
    if (progress >= 66 && !checks[1]) {
      setChecks((prev) => [prev[0], true, prev[2]]);
    }
    if (progress >= 90 && !checks[2]) {
      setChecks((prev) => [prev[0], prev[1], true]);
    }
    if (progress >= 100 && scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
      
      const patientId = localStorage.getItem('patientId');
      if (!patientId) {
        resetScan();
        navigate("/login", { replace: true });
        return;
      }

      resetScan();
      navigate("/medi-info");
    }
  }, [progress, checks]);

  useEffect(() => {
    return () => {
      if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  return (
    <section id="s4" className="screen auth-screen face-scan-page">
      {onToggleTheme ? (
        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
        >
          {theme === "light" ? (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle
                cx="12"
                cy="12"
                r="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>
      ) : null}
      <div className="auth-logo">
        <div className="auth-logo-icon">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        </div>
        <span className="auth-logo-text">MediAssist</span>
      </div>

      <div className="card auth-card scan-card-face">
        <div className="scan-hero-icon">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        </div>
        <h2 className="scan-title">
          Identity Verification
        </h2>
        <p className="scan-subtitle">
          Please scan your face for identity verification.
          <br />
          Ensure you are in a well-lit area.
        </p>

        <div className={`scan-frame ${isScanning ? "active" : ""}`} id="scanFrame">
          <svg
            className="scan-face-bg"
            viewBox="0 0 320 280"
            fill="none"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
          >
            <ellipse
              cx="160"
              cy="128"
              rx="66"
              ry="76"
              stroke="rgba(255,255,255,.13)"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <ellipse cx="160" cy="128" rx="50" ry="60" fill="rgba(255,255,255,.04)" />
            <circle cx="140" cy="118" r="6" fill="rgba(255,255,255,.1)" />
            <circle cx="180" cy="118" r="6" fill="rgba(255,255,255,.1)" />
            <path
              d="M145 155 Q160 168 175 155"
              stroke="rgba(255,255,255,.13)"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
            <text
              x="50%"
              y="250"
              textAnchor="middle"
              fill="rgba(0,229,255,.6)"
              fontSize="11"
              fontFamily="DM Sans,sans-serif"
              letterSpacing="2"
            >
              ALIGN FACE IN FRAME
            </text>
          </svg>
          <div className="scan-line-el" id="scanLine" />
          <div className="scan-corner sc-tl" />
          <div className="scan-corner sc-tr" />
          <div className="scan-corner sc-bl" />
          <div className="scan-corner sc-br" />
          <div className="scan-inner" id="scanInner">
            <div className="scan-avatar-circle">
              <svg
                width="64"
                height="64"
                viewBox="0 0 24 24"
                fill="none"
                stroke="rgba(255,255,255,.3)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
          </div>
        </div>

        <div className={`scan-progress-wrap ${isScanning || progress > 0 ? "show" : ""}`} id="scanProgress">
          <div className="scan-prog-header">
            <span>Scanning face...</span>
            <span id="scanPct">{Math.round(progress)}%</span>
          </div>
          <div className="prog-track">
            <div className="prog-bar" id="scanBar" style={{ width: `${progress}%` }} />
          </div>
          <div className="scan-checks">
            <div className={`scan-check ${checks[0] ? "ok" : ""}`} id="chk0">
              <div className="scan-check-dot" id="cdot0" />
              Face Detected
            </div>
            <div className={`scan-check ${checks[1] ? "ok" : ""}`} id="chk1">
              <div className="scan-check-dot" id="cdot1" />
              Position OK
            </div>
            <div className={`scan-check ${checks[2] ? "ok" : ""}`} id="chk2">
              <div className="scan-check-dot" id="cdot2" />
              Lighting OK
            </div>
          </div>
        </div>

        <button
          className="btn btn-primary btn-full scan-start-btn"
          id="scanBtn"
          onClick={startScan}
          disabled={isScanning}
        >
          <svg
            className="icon-sm"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          {isScanning ? "Scanning..." : "Start Face Scan"}
          

        </button>
        <p className="scan-privacy">🔒 Face data processed locally · Never stored</p>
      </div>
    </section>
  );
}
