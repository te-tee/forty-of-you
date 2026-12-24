import { listed } from "@forty/protocol";
import { ABOUT } from "../about.ts";
import { SAMPLES } from "../applications.ts";
import { shortName } from "../words.ts";

const names = [...new Set(SAMPLES.map(({ person }) => shortName(person)))];

/** The floor the paper people stand on, and what everyone should know about them. */
export function Shelf() {
  return (
    <div className="desk-shelf">
      <p>
        {listed([...names, ...ABOUT.companies.map(({ name, kind }) => `${shortName(name)} (${kind})`)])} are invented for
        this demo.
      </p>
      <a href="#how">How it works</a>
    </div>
  );
}
