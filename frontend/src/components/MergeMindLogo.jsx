export function MergeMindMark({ size = 36, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mmLogoBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e1b4b" />
          <stop offset="55%" stopColor="#312e81" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id="mmLogoStroke" x1="14" y1="14" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="50%" stopColor="#818cf8" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="url(#mmLogoBg)"
        stroke="url(#mmLogoStroke)"
        strokeWidth="2.5"
      />
      <path
        d="M19 20 C19 30, 32 30, 32 37"
        stroke="#22d3ee"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M45 20 C45 30, 32 30, 32 37"
        stroke="#a855f7"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M32 37 L32 47"
        stroke="url(#mmLogoStroke)"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <circle cx="19" cy="18" r="4.5" fill="#22d3ee" />
      <circle cx="45" cy="18" r="4.5" fill="#a855f7" />
      <circle cx="32" cy="34" r="5" fill="#818cf8" stroke="#0f172a" strokeWidth="1.8" />
      <circle cx="32" cy="48" r="4" fill="#22d3ee" />
    </svg>
  );
}

export default function MergeMindLogo({
  size = 36,
  subtitle = "CODE TOGETHER. THINK SMARTER.",
  showSubtitle = true,
  className = "",
}) {
  return (
    <div className={`mm-brand ${className}`}>
      <MergeMindMark size={size} className="mm-brand-mark" />
      <div className="mm-brand-copy">
        <div className="mm-brand-name">
          MergeMind <span>AI</span>
        </div>
        {showSubtitle && <div className="mm-brand-caption">{subtitle}</div>}
      </div>
    </div>
  );
}
