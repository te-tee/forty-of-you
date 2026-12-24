import { witnessSite } from "@forty/witness/vite";
import witness from "./witness.json" with { type: "json" };

export default witnessSite(witness);
