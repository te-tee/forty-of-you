import type { ReactNode } from "react";

export interface SiteFrameProps {
  name: string;
  /** What kind of site this is, in a few words. */
  kind: string;
  children: ReactNode;
}

/** The header, main area and footer every site shares. */
export function SiteFrame({ name, kind, children }: SiteFrameProps) {
  return (
    <>
      <header className="site-header">
        <a href="/" className="site-name">
          {name}
        </a>
        <span className="site-kind">{kind}</span>
      </header>
      <main>{children}</main>
      <footer className="site-footer">
        <p>
          Made for the Open Agentic Web Challenge. The companies, the witnesses and the people are invented, and all
          six sites are run by the same team.
        </p>
      </footer>
    </>
  );
}
