import { ABOUT } from "../about.ts";
import { SAMPLES } from "../samples.ts";

const names = [...new Set(SAMPLES.map(({ person }) => person.split(" ")[0]))];

/** The floor the paper people stand on, and what everyone should know about them. */
export function Shelf() {
  return (
    <div className="desk-shelf">
      <p>
        {names.join(", ")} and {ABOUT.lender.name} are invented for this demo.
      </p>
      <a href="#how">How it works</a>
    </div>
  );
}
