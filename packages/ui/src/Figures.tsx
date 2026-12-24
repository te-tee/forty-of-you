import { figurePath } from "./paper/shape.ts";

const DOWN = figurePath(0);
const UP = figurePath(1);

/** One paper figure. Arms up is a yes, and hands down is a no, so colour is never the only sign. */
export function Figure({ yes, className = "" }: { yes: boolean; className?: string }) {
  return (
    <svg className={`figure ${yes ? "figure-yes" : "figure-no"} ${className}`} viewBox="-52 -4 104 150" aria-hidden="true">
      <path d={yes ? UP : DOWN} />
    </svg>
  );
}

/** The mark of Forty of You: three in a chain, one of them with a different answer. */
export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 300 150" aria-hidden="true">
      <path d={DOWN} transform="translate(50 3)" />
      <path d={UP} transform="translate(150 3)" />
      <path d={DOWN} transform="translate(250 3)" />
    </svg>
  );
}
