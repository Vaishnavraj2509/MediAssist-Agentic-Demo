import { Link } from "react-router-dom";

const icons = {
  home: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M3 10.5 12 4l9 6.5v8.5a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  ),
  camera: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 7.5 8.8 5.5h6.4L17 7.5h2.5a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17V9A1.5 1.5 0 0 1 4.5 7.5z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="13"
        r="3.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  ),
};

export default function Navbar({
  icon = "home",
  showSystem = false,
  theme = "light",
  showBrand = true,
  className = "",
  onToggleTheme,
}) {
  const brand = (
    <>
      <div className="logo-badge">{icons[icon]}</div>
      <div className="logo-text">
        <span className="logo-title">MediAssist</span>
        {showSystem ? (
          <span className="logo-subtitle">ENTERPRISE PORTAL</span>
        ) : null}
      </div>
    </>
  );

  return (
    <header className={`navbar ${showSystem ? "navbar-landing" : ""} ${className}`.trim()}>
      {showBrand ? (
        icon === "home" ? (
          <Link to="/" style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            {brand}
          </Link>
        ) : (
          brand
        )
      ) : null}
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
    </header>
  );
}
