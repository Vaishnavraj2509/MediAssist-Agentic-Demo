import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../styles/landing.css";
import { submitPortalLogin } from "../utils/portalLogin.js";
import { getPortalHomePath } from "../utils/session.js";

function HeartIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        d="M12 20.1c-3.2-2-6.4-4.9-8-8.2-1.1-2.1-.6-4.8 1.3-6.4 1.9-1.7 4.7-1.5 6.4.4l.3.3.3-.3c1.8-1.9 4.5-2.1 6.4-.4 1.8 1.7 2.3 4.3 1.3 6.4-1.7 3.3-4.8 6.2-8 8.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UsersIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M8.6 12.2a3.1 3.1 0 1 0 0-6.2 3.1 3.1 0 0 0 0 6.2Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M15.8 10.9a2.7 2.7 0 1 0 0-5.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M3.9 18.4c.9-2.6 3-4 6-4 2.9 0 5 1.4 5.9 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M15.3 14.9c2 .2 3.5 1.2 4.4 3.1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function StethoscopeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M8 4.7v5.2a4 4 0 0 0 8 0V4.7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 5.8H6.5M17.5 5.8H16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 14v1.5a4.3 4.3 0 0 0 8.6 0v-1.3a1.7 1.7 0 1 0-3.4 0v1.3a.9.9 0 1 1-1.8 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ActivityIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M3.5 12h4l1.7-3.4 3.1 7 2.3-4.4h5.9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function AwardIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <circle cx="12" cy="8.2" r="4.3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="m8.9 12 1.1 6.1 2-1.6 2 1.6 1.1-6.1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function VideoIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="3.8" y="6.6" width="11.8" height="10.8" rx="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="m15.6 10 4.6-2.2v8.4L15.6 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function HomeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M4 10.2 12 4l8 6.2v8.1a1 1 0 0 1-1 1h-4.9v-5.1H9.9v5.1H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function PillIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M8.6 6.2a4.2 4.2 0 0 1 6 0l1.8 1.8a4.2 4.2 0 0 1 0 6l-4.5 4.5a4.2 4.2 0 0 1-6 0l-1.8-1.8a4.2 4.2 0 0 1 0-6l4.5-4.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="m8.2 16 7.6-7.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ShieldIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M12 4.4 18.3 7v4.2c0 4-2.5 6.9-6.3 8.4-3.8-1.5-6.3-4.4-6.3-8.4V7L12 4.4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="4.7" y="6.1" width="14.6" height="13.2" rx="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.3 4.7v3M15.7 4.7v3M4.7 9.2h14.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="m8.6 12.2 2.2 2.3 4.6-4.9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M5 12h10M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SparklesIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2L12 3Zm6.2 11.4.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1Zm-12.6-.6.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8.8-2.4Z" fill="currentColor" />
    </svg>
  );
}

function MailIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M4.8 7.2h14.4a1.7 1.7 0 0 1 1.7 1.7v6.2a1.7 1.7 0 0 1-1.7 1.7H4.8a1.7 1.7 0 0 1-1.7-1.7V8.9a1.7 1.7 0 0 1 1.7-1.7Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="m4.4 8 7.6 5.5L19.6 8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function LockIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M7.4 10.2V8.6a4.6 4.6 0 0 1 9.2 0v1.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="4.9" y="10.2" width="14.2" height="9" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function EyeIcon({ open, ...props }) {
  if (open) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
        <path d="M2.8 12s3.3-5.6 9.2-5.6 9.2 5.6 9.2 5.6-3.3 5.6-9.2 5.6S2.8 12 2.8 12Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M3.2 3.2 20.8 20.8M9.8 9.8a3.1 3.1 0 0 0 4.4 4.4M6 6.3C4 7.8 2.8 10 2.8 10s3.3 5.6 9.2 5.6c1.7 0 3.1-.4 4.4-1M18.1 13.9c2-1.5 3.1-3.9 3.1-3.9S17.9 4.4 12 4.4c-1.4 0-2.7.3-3.9.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon(props) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ImageWithFallback({ src, alt, className }) {
  return <img src={src} alt={alt} className={className} loading="lazy" />;
}

function LoginPortal({ type, onClose }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isDoctor = type === "doctor";
  const title = isDoctor ? "Doctor Portal" : "Patient Portal";
  const subtitle = isDoctor ? "Manage your practice efficiently" : "Your health, your control";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await submitPortalLogin({
        email,
        password,
        portal: type,
      });
      onClose();
      navigate(getPortalHomePath(type));
    } catch (err) {
      setError(err.message || "Unable to sign in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lp-modal-shell" role="dialog" aria-modal="true">
      <div className="lp-modal-backdrop" onClick={onClose} />
      <div className={`lp-login-modal ${isDoctor ? "doctor-modal" : "patient-modal"}`} onClick={(event) => event.stopPropagation()}>
        <div className="lp-login-surface" />
        <div className={`lp-login-orb orb-top ${isDoctor ? "doctor" : "patient"}`} />
        <div className={`lp-login-orb orb-bottom ${isDoctor ? "doctor-alt" : "patient-alt"}`} />

        <button className="lp-login-close" type="button" onClick={onClose} aria-label="Close portal">
          <CloseIcon />
        </button>

        <div className="lp-login-head">
          <div className={`lp-login-badge ${isDoctor ? "doctor" : "patient"}`}>
            {isDoctor ? <StethoscopeIcon /> : <PillIcon />}
          </div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>

        <form className="lp-login-form" onSubmit={handleSubmit}>
          {error ? <div className="lp-login-error">{error}</div> : null}

          <div className="lp-login-field delay-1">
            <label htmlFor={`${type}-email`}>Email Address</label>
            <div className={`lp-login-input-wrap ${isDoctor ? "doctor" : "patient"}`}>
              <span className="lp-login-input-glow" />
              <span className="lp-login-input-icon">
                <MailIcon />
              </span>
              <input
                id={`${type}-email`}
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={loading}
              />
            </div>
          </div>

          <div className="lp-login-field delay-2">
            <label htmlFor={`${type}-password`}>Password</label>
            <div className={`lp-login-input-wrap ${isDoctor ? "doctor" : "patient"}`}>
              <span className="lp-login-input-glow" />
              <span className="lp-login-input-icon">
                <LockIcon />
              </span>
              <input
                id={`${type}-password`}
                type={showPassword ? "text" : "password"}
                placeholder="........"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading}
              />
              <button
                type="button"
                className="lp-login-eye"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>
          </div>

            <div className="lp-login-row delay-3 lp-login-row-end">
              <a href="#" onClick={(event) => event.preventDefault()} className={isDoctor ? "doctor-link" : "patient-link"}>
                Forgot password?
              </a>
            </div>

          <button type="submit" className={`lp-login-submit ${isDoctor ? "doctor" : "patient"} delay-4`} disabled={loading}>
            <span>{loading ? "Signing In..." : "Sign In Securely"}</span>
            <span className="lp-login-submit-shine" />
          </button>

          <p className="lp-login-foot delay-5">
            Don't have an account?{" "}
            <a
              href={isDoctor ? "/doctor/register" : "/register"}
              onClick={(event) => {
                event.preventDefault();
                onClose();
                navigate(isDoctor ? "/doctor/register" : "/register");
              }}
              className={isDoctor ? "doctor-link" : "patient-link"}
            >
              Create one now
            </a>
          </p>
        </form>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: VideoIcon, title: "Virtual Consultations", description: "HD video calls with specialists from anywhere", tone: "blue" },
  { icon: HomeIcon, title: "Home Visits", description: "Doctors at your doorstep within 60 minutes", tone: "teal" },
  { icon: PillIcon, title: "E-Prescriptions", description: "Digital prescriptions delivered instantly", tone: "purple" },
  { icon: ShieldIcon, title: "Data Security", description: "Bank-grade encryption for your health data", tone: "orange" },
];

const STATS = [
  { icon: UsersIcon, value: "50K+", label: "Active Patients", color: "blue" },
  { icon: StethoscopeIcon, value: "1,200+", label: "Expert Doctors", color: "teal" },
  { icon: ActivityIcon, value: "100K+", label: "Consultations", color: "purple" },
  { icon: AwardIcon, value: "4.9/5", label: "Avg Rating", color: "orange" },
];

const STEPS = [
  { step: "01", title: "Select Your Doctor", desc: "Browse through 1000+ verified specialists and choose based on ratings, experience, and availability", icon: UsersIcon, tone: "blue" },
  { step: "02", title: "Book Consultation", desc: "Choose between video call or home visit. Pick your preferred time slot and confirm instantly", icon: CalendarIcon, tone: "teal" },
  { step: "03", title: "Get Treatment", desc: "Receive expert care, digital prescriptions, and follow-up support all in one place", icon: CheckIcon, tone: "purple" },
];

const PARTICLES = [
  { left: "8%", top: "18%", delay: "0s", duration: "4.2s" },
  { left: "16%", top: "72%", delay: "1s", duration: "3.8s" },
  { left: "23%", top: "28%", delay: "1.8s", duration: "4.4s" },
  { left: "36%", top: "14%", delay: "0.7s", duration: "3.6s" },
  { left: "43%", top: "82%", delay: "2.1s", duration: "4.6s" },
  { left: "52%", top: "22%", delay: "1.1s", duration: "3.9s" },
  { left: "61%", top: "65%", delay: "0.4s", duration: "4.3s" },
  { left: "74%", top: "18%", delay: "1.6s", duration: "3.7s" },
  { left: "84%", top: "48%", delay: "2.3s", duration: "4.5s" },
  { left: "92%", top: "26%", delay: "1.4s", duration: "3.8s" },
];

export default function LandingPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [doctorLoginOpen, setDoctorLoginOpen] = useState(false);
  const [patientLoginOpen, setPatientLoginOpen] = useState(false);
  const [portalChoiceOpen, setPortalChoiceOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [processVisible, setProcessVisible] = useState(false);
  const processRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!processRef.current || processVisible) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setProcessVisible(true);
          observer.disconnect();
        }
      },
      {
        threshold: 0.2,
        rootMargin: "0px 0px -10% 0px",
      }
    );

    observer.observe(processRef.current);

    return () => observer.disconnect();
  }, [processVisible]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const portal = params.get("portal");

    if (portal === "doctor") {
      setPortalChoiceOpen(false);
      setPatientLoginOpen(false);
      setDoctorLoginOpen(true);
      navigate("/", { replace: true });
    } else if (portal === "patient") {
      setPortalChoiceOpen(false);
      setDoctorLoginOpen(false);
      setPatientLoginOpen(true);
      navigate("/", { replace: true });
    }
  }, [location.search, navigate]);

  const particles = useMemo(() => PARTICLES, []);

  return (
    <div className="lp-page">
      <div className="lp-bg-base" />
      <div className="lp-bg-mesh" />

      <header className={`lp-header ${scrolled ? "scrolled" : ""}`}>
        <div className="lp-container lp-header-inner">
          <div className="lp-brand">
            <div className="lp-brand-glow" />
            <div className="lp-brand-mark">
              <HeartIcon />
            </div>
            <div className="lp-brand-text">
              Medi<span>Assist</span>
            </div>
          </div>

          <div className="lp-header-actions">
            <button type="button" className="lp-header-btn ghost" onClick={() => setDoctorLoginOpen(true)}>
              <span>Doctor</span>
            </button>
            <button type="button" className="lp-header-btn primary" onClick={() => setPatientLoginOpen(true)}>
              <span>Patient</span>
            </button>
          </div>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-media">
          <div className="lp-hero-overlay" />
          <ImageWithFallback
            src="https://images.unsplash.com/photo-1758691463606-1493d79cc577?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkb2N0b3IlMjBtZWRpY2FsJTIwY29uc3VsdGF0aW9uJTIwaG9tZXxlbnwxfHx8fDE3NzQ1OTE5MDJ8MA&ixlib=rb-4.1.0&q=80&w=1080"
            alt="Medical background"
            className="lp-hero-image"
          />
        </div>

        {particles.map((particle, index) => (
          <span
            key={index}
            className="lp-particle"
            style={{ left: particle.left, top: particle.top, animationDelay: particle.delay, animationDuration: particle.duration }}
          />
        ))}

        <div className="lp-container lp-hero-content">
          <div className="lp-hero-badge">
            <SparklesIcon />
            <span>AI-Powered Healthcare Platform</span>
          </div>

          <h1>
            <span className="plain">Healthcare</span>
            <br />
            <span className="gradient">Reimagined</span>
          </h1>

          <p>
            Experience premium medical consultations at home. Connect with certified specialists
            through video or in-person visits, anytime you need.
          </p>

          <div className="lp-stats-grid">
            {STATS.map((stat) => {
              const Icon = stat.icon;
              return (
                <article key={stat.label} className="lp-stat-card">
                  <div className={`lp-stat-layer ${stat.color}`} />
                  <Icon className={`lp-stat-icon-svg ${stat.color}`} />
                  <div className="lp-stat-value">{stat.value}</div>
                  <div className="lp-stat-label">{stat.label}</div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="lp-features">
        <div className="lp-section-bg">
          <ImageWithFallback
            src="https://images.unsplash.com/photo-1758691463610-3c2ecf5fb3fa?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxoZWFsdGhjYXJlJTIwcHJvZmVzc2lvbmFsJTIwdGFibGV0fGVufDF8fHx8MTc3NDUyOTc4Mnww&ixlib=rb-4.1.0&q=80&w=1080"
            alt="Healthcare background"
            className="lp-section-image"
          />
        </div>

        <div className="lp-container">
          <div className="lp-section-head">
            <h2>
              Features That <span>Matter</span>
            </h2>
            <p>Everything you need for complete healthcare management</p>
          </div>

          <div className="lp-feature-grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.title} className="lp-feature-card">
                  <div className={`lp-feature-overlay ${feature.tone}`} />
                  <div className={`lp-feature-icon ${feature.tone}`}>
                    <Icon />
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section ref={processRef} className={`lp-process ${processVisible ? "visible" : ""}`}>
        <div className="lp-container process">
          <div className="lp-section-head">
            <h2>
              Simple <span>Process</span>
            </h2>
            <p>Get started in three easy steps</p>
          </div>

          <div className="lp-process-list">
            {STEPS.map((item, index) => {
              const Icon = item.icon;
              return (
                <article key={item.step} className="lp-process-item">
                  <div className="lp-process-side">
                    <div className={`lp-process-glow ${item.tone}`} />
                    <div className={`lp-process-icon ${item.tone}`}>
                      <Icon />
                    </div>
                    {index < STEPS.length - 1 ? <div className="lp-process-line" /> : null}
                  </div>
                  <div className="lp-process-card">
                    <div className="lp-process-number">{item.step}</div>
                    <h3>{item.title}</h3>
                    <p>{item.desc}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="lp-final-cta">
        <div className="lp-final-bg">
          <div className="lp-final-wash" />
          <ImageWithFallback
            src="https://images.unsplash.com/photo-1758691462321-9b6c98c40f7e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxwYXRpZW50JTIwaG9tZSUyMGhlYWx0aGNhcmV8ZW58MXx8fHwxNzc0NTkxOTAzfDA&ixlib=rb-4.1.0&q=80&w=1080"
            alt="CTA background"
            className="lp-final-image"
          />
        </div>

        <div className="lp-final-blob blob-right" />
        <div className="lp-final-blob blob-left" />

        <div className="lp-container lp-final-content">
          <div className="lp-final-badge">
            <SparklesIcon />
            <span>Limited Time Offer</span>
          </div>

          <h2>
            Ready to Transform Your
            <br />
            <span>Healthcare Experience?</span>
          </h2>

          <p>Join 50,000+ satisfied patients. Get your first consultation at 50% off.</p>

          <button type="button" className="lp-final-btn" onClick={() => setPortalChoiceOpen(true)}>
            <span>Start Your Journey</span>
            <ArrowIcon />
            <span className="lp-final-btn-shine" />
          </button>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-grid">
            <div>
              <div className="lp-footer-brand">
                <div className="lp-footer-mark">
                  <HeartIcon />
                </div>
                <span>MediAssist</span>
              </div>
              <p className="lp-footer-copy">
                Revolutionizing healthcare delivery with cutting-edge technology and compassionate care.
              </p>
            </div>

            <div>
              <h4>Services</h4>
              <ul>
                <li><a href="#">Video Consultation</a></li>
                <li><a href="#">Home Visits</a></li>
                <li><a href="#">Lab Tests</a></li>
                <li><a href="#">Pharmacy</a></li>
              </ul>
            </div>

            <div>
              <h4>Company</h4>
              <ul>
                <li><a href="#">About Us</a></li>
                <li><a href="#">Careers</a></li>
                <li><a href="#">Press</a></li>
                <li><a href="#">Contact</a></li>
              </ul>
            </div>

            <div>
              <h4>Legal</h4>
              <ul>
                <li><a href="#">Privacy</a></li>
                <li><a href="#">Terms</a></li>
                <li><a href="#">HIPAA</a></li>
                <li><a href="#">Licensing</a></li>
              </ul>
            </div>
          </div>

          <div className="lp-footer-bottom">
            <p>&copy; 2026 MediAssist. All rights reserved.</p>
            <div className="lp-socials">
              {["T", "L", "I"].map((label) => (
                <a key={label} href="#" aria-label={`social-${label.toLowerCase()}`}>{label}</a>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {portalChoiceOpen ? (
        <div className="lp-modal-shell" role="dialog" aria-modal="true">
          <div className="lp-modal-backdrop" onClick={() => setPortalChoiceOpen(false)} />
          <div className="lp-choice-modal" onClick={(event) => event.stopPropagation()}>
            <div className="lp-login-surface" />
            <div className="lp-login-orb orb-top patient" />
            <div className="lp-login-orb orb-bottom doctor-alt" />

            <button
              className="lp-login-close"
              type="button"
              onClick={() => setPortalChoiceOpen(false)}
              aria-label="Close portal chooser"
            >
              <CloseIcon />
            </button>

            <div className="lp-choice-head">
              <div className="lp-choice-badge">
                <HeartIcon />
              </div>
              <h2>Choose Your Portal</h2>
              <p>Select how you want to continue with MediAssist</p>
            </div>

            <div className="lp-choice-grid">
              <button
                type="button"
                className="lp-choice-card doctor"
                onClick={() => {
                  setPortalChoiceOpen(false);
                  setDoctorLoginOpen(true);
                }}
              >
                <div className="lp-choice-icon doctor">
                  <StethoscopeIcon />
                </div>
                <h3>Doctor</h3>
                <p>Manage consultations, patients, and your practice workflow.</p>
              </button>

              <button
                type="button"
                className="lp-choice-card patient"
                onClick={() => {
                  setPortalChoiceOpen(false);
                  setPatientLoginOpen(true);
                }}
              >
                <div className="lp-choice-icon patient">
                  <PillIcon />
                </div>
                <h3>Patient</h3>
                <p>Book appointments, access care, and manage your health journey.</p>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {doctorLoginOpen ? <LoginPortal type="doctor" onClose={() => setDoctorLoginOpen(false)} /> : null}
      {patientLoginOpen ? <LoginPortal type="patient" onClose={() => setPatientLoginOpen(false)} /> : null}
    </div>
  );
}
