import type { CSSProperties, ReactNode } from "react";

export interface SiteFrameProps {
  name: string;
  /** What kind of site this is, in a few words. */
  kind: string;
  /** Drawn before the name. */
  mark?: ReactNode;
  /** Buttons and links at the right of the header. */
  actions?: ReactNode;
  /** The site's own colour, for its buttons and links. */
  accent?: string;
  /** The dark tone is for the room where the forty stand. */
  tone?: "light" | "dark";
  /** Pressing the name starts again, where a site has something to start. */
  onHome?(): void;
  children: ReactNode;
}

/** The header, main area and footer every site shares. */
export function SiteFrame({ name, kind, mark, actions, accent, tone = "light", onHome, children }: SiteFrameProps) {
  const style = accent ? ({ "--accent": accent } as CSSProperties) : undefined;
  return (
    <div className="site" data-tone={tone} style={style}>
      <a className="skip" href="#main">
        Skip to the content
      </a>
      <header className="site-header">
        <a
          href="/"
          className="site-name"
          onClick={(event) => {
            if (!onHome) return;
            event.preventDefault();
            onHome();
          }}
        >
          {mark}
          {name}
        </a>
        {actions ? <nav aria-label="On this page">{actions}</nav> : <span className="site-kind">{kind}</span>}
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer">
        <p>
          Made for the Open Agentic Web Challenge. The companies, the witnesses and the people are invented, and all
          six sites are run by the same team.
        </p>
      </footer>
    </div>
  );
}
