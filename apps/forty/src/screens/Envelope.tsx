/** The letter comes back in its envelope, unopened or unanswered. */
export function Envelope({ company, stamp }: { company: string; stamp: string }) {
  return (
    <div className="returned">
      <svg viewBox="0 0 430 280" role="img" aria-label={`The letter to ${company} in its envelope, stamped: ${stamp}`}>
        <rect width="430" height="280" rx="5" fill="#fbfcfb" />
        <path d="M0 5a5 5 0 0 1 5-5h420a5 5 0 0 1 5 5L228 150a22 22 0 0 1-26 0Z" fill="#eef2f0" />
        <path d="M1 6 202 150a22 22 0 0 0 26 0L429 6" fill="none" stroke="#c3cdc9" strokeWidth="1.5" />
        <text x="30" y="236" className="returned-to">
          {company}
        </text>
        <g transform="translate(296 212) rotate(-7)">
          <rect x="-8" y="-25" width="124" height="39" rx="6" fill="none" stroke="#0f1a18" strokeWidth="2" />
          <text x="54" y="1" textAnchor="middle" className="returned-stamp">
            {stamp}
          </text>
        </g>
      </svg>
    </div>
  );
}
