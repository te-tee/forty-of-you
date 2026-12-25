// Serves the six built sites on this computer, each at its own origin and with the
// headers it has when it is live. Run `npm run build` first.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { companies, origins, root, sites, vercelConfig } from "./hosting.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
};

function headersFor(rules, pathname) {
  const headers = {};
  for (const { source, headers: entries } of rules) {
    if (!source.test(pathname)) continue;
    for (const { key, value } of entries) headers[key] = value;
  }
  return headers;
}

/** A company's server listens one port above its site. */
const apiPort = (site) => Number(new URL(origins.local[site]).port) + 1;

/**
 * Starts a company's server, as `npm run companies` built it. Without a secret of your own in
 * the company's variable it runs the test AI, whose secret is public.
 */
export async function startCompany(site) {
  const { id, variable } = companies[site];
  const program = path.join(root, "target/release", id);
  if (!existsSync(program)) return console.warn(`${id} cannot answer: run \`npm run companies\` first.`);
  const secret = process.env[variable] ?? readFileSync(path.join(root, "apps", site, "test/secret.txt"), "utf8");
  const company = spawn(program, {
    env: { PATH: process.env.PATH, [variable]: secret, VERCEL_DEV_PORT: String(apiPort(site)) },
    stdio: ["ignore", "ignore", "inherit"],
  });
  process.on("exit", () => company.kill());
  for (const start = Date.now(); Date.now() - start < 20_000; ) {
    const ready = await fetch(`http://127.0.0.1:${apiPort(site)}/api/ask`).catch(() => null);
    if (ready?.ok) return Object.assign(company, { origin: `http://127.0.0.1:${apiPort(site)}` });
    if (ready || company.exitCode !== null) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  company.kill();
  throw new Error(`The server of ${id} did not start.`);
}

function passOn(site, request, response) {
  const { method, url, headers } = request;
  const onward = http.request({ host: "127.0.0.1", port: apiPort(site), method, path: url, headers }, (answer) => {
    response.writeHead(answer.statusCode, answer.headers);
    answer.pipe(response);
  });
  onward.on("error", () => response.writeHead(502).end());
  request.pipe(onward);
}

/** Starts one site and resolves with its server. */
export async function serveSite(site) {
  const folder = path.join(root, "apps", site, "dist");
  const { hostname, port } = new URL(origins.local[site]);
  let config = JSON.stringify(vercelConfig(site));
  for (const name of sites) config = config.replaceAll(origins.live[name], origins.local[name]);
  const rules = JSON.parse(config).headers.map((rule) => ({ ...rule, source: new RegExp(`^${rule.source}$`) }));

  const server = http.createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://site").pathname);
    if (site in companies && pathname.startsWith("/api/")) return passOn(site, request, response);
    const file = path.join(folder, pathname.endsWith("/") ? `${pathname}index.html` : pathname);
    const headers = headersFor(rules, pathname);
    try {
      if (!file.startsWith(folder + path.sep)) throw new Error("Outside the site.");
      const body = await readFile(file);
      response.writeHead(200, { ...headers, "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
      response.end(request.method === "HEAD" ? undefined : body);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found\n");
    }
  });
  if (site in companies) {
    const company = await startCompany(site);
    server.on("close", () => company?.kill());
  }
  await new Promise((resolve, reject) => server.once("error", reject).listen(Number(port), hostname, resolve));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const site of sites) {
    await serveSite(site);
    console.log(`${site.padEnd(10)} ${origins.local[site]}/`);
  }
}
