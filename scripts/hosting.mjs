// The headers each site sends, in one place. `npm run hosting` writes them to each app's
// vercel.json, and scripts/serve.mjs sends the same ones on this computer.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const origins = JSON.parse(readFileSync(`${root}origins.json`, "utf8"));
export const sites = Object.keys(origins.live);

/** The two sites that are companies: whose public file they use, and where their secret is. */
export const companies = {
  lender: { id: "quillbrook", variable: "QUILLBROOK_SECRET" },
  agency: { id: "wrenfield", variable: "WRENFIELD_SECRET" },
};

/** The sites each site may load in a frame: the partners its agents call. */
const PARTNERS = { forty: ["lender", "agency", "library", "courier", "borrowers"] };

function contentSecurityPolicy(site, { framed }) {
  const partners = (PARTNERS[site] ?? []).map((name) => origins.live[name]);
  return [
    "default-src 'self'",
    // The proof checker is WebAssembly.
    "script-src 'self' 'wasm-unsafe-eval'",
    // The organisers' runtime adds its own style element.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    // The visitor picks the AI provider, so any https address must be reachable, and a
    // model server on their own computer.
    "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
    `frame-src ${partners.length ? partners.join(" ") : "'none'"}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    ...(framed ? [] : ["frame-ancestors 'none'"]),
    "require-trusted-types-for 'script'",
    // The organisers' runtime has the first policy, and our proof checker the second.
    "trusted-types agentify-website forty-checker",
  ].join("; ");
}

/** The vercel.json of one site. */
export function vercelConfig(site) {
  const publicFile = [{ key: "Access-Control-Allow-Origin", value: "*" }];
  return {
    $schema: "https://openapi.vercel.sh/vercel.json",
    framework: "vite",
    installCommand: "cd ../.. && npm ci",
    buildCommand: "npm run build",
    outputDirectory: "dist",
    headers: [
      {
        source: "/((?!bridge/).*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy(site, { framed: false }) },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // Other agent sites load this folder in a hidden frame, so it allows framing.
        source: "/bridge/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy(site, { framed: true }) },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      ...["/(.*).json", "/.well-known/(.*)"].map((source) => ({ source, headers: publicFile })),
      {
        source: "/runtime/sandbox-worker.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
          },
        ],
      },
      {
        source: "/assets/(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ],
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const site of sites) {
    writeFileSync(`${root}apps/${site}/vercel.json`, `${JSON.stringify(vercelConfig(site), null, 2)}\n`);
  }
  console.log(`Wrote vercel.json for ${sites.join(", ")}.`);
}
