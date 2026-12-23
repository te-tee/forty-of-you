// Serves the five built sites on this computer, each at its own origin and with the
// headers it has when it is live. Run `npm run build` first.
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { origins, root, sites, vercelConfig } from "./hosting.mjs";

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

/** Starts one site and resolves with its server. */
export async function serveSite(site) {
  const folder = path.join(root, "apps", site, "dist");
  const { hostname, port } = new URL(origins.local[site]);
  let config = JSON.stringify(vercelConfig(site));
  for (const name of sites) config = config.replaceAll(origins.live[name], origins.local[name]);
  const rules = JSON.parse(config).headers.map((rule) => ({ ...rule, source: new RegExp(`^${rule.source}$`) }));

  const server = http.createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://site").pathname);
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
  await new Promise((resolve, reject) => server.once("error", reject).listen(Number(port), hostname, resolve));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const site of sites) {
    await serveSite(site);
    console.log(`${site.padEnd(10)} ${origins.local[site]}/`);
  }
}
