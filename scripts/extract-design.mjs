// One-off: pull theme data, sprites and theme CSS out of the single-file design prototype.
// Usage: node scripts/extract-design.mjs design/friendslop-chaos-edition.html
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";

const src = process.argv[2];
if (!src) throw new Error("Pass the design html path");
const html = readFileSync(src, "utf8");

// ---- theme CSS: every <style> block after the compiled Tailwind one ----
const styles = [...html.matchAll(/<style(?: id="([^"]*)")?>([\s\S]*?)<\/style>/g)]
  .filter((m) => m[1] !== "tailwind-compiled")
  .map((m) => m[2].trim());
// The prototype's mobile shell is body's first div; in React it is #app-shell inside #root.
const css = styles.join("\n\n").replaceAll("> div:first-of-type", "#app-shell");
writeFileSync("src/styles/themes.css", "/* Extracted from the design prototype by scripts/extract-design.mjs */\n" + css + "\n");

// ---- theme data: evaluate the data part of the second script ----
const start = html.indexOf("const DEFAULT_COPY");
const end = html.indexOf("// ===================== Chaos Edition");
const code = html.slice(start, end);
const data = new Function(code + "\nreturn { DEFAULT_COPY, THEMES, ERROR_PAIRS, AUTH_PIGS };")();

mkdirSync("public/sprites", { recursive: true });
const written = new Map();
function saveImage(uri, name) {
  const m = uri.match(/^data:image\/([a-z+]+);base64,(.*)$/s);
  if (!m) return uri;
  const ext = m[1] === "svg+xml" ? "svg" : m[1] === "jpeg" ? "jpg" : m[1];
  const buf = Buffer.from(m[2], "base64");
  const hash = createHash("sha1").update(buf).digest("hex").slice(0, 8);
  if (written.has(hash)) return written.get(hash);
  const file = `${name}-${hash}.${ext}`;
  writeFileSync(`public/sprites/${file}`, buf);
  const url = `/sprites/${file}`;
  written.set(hash, url);
  return url;
}
function walk(obj, path) {
  for (const [k, v] of Object.entries(obj)) {
    const p = path ? `${path}-${k}` : k;
    if (typeof v === "string" && v.startsWith("data:image")) obj[k] = saveImage(v, p.replace(/[^a-zA-Z0-9-]/g, ""));
    else if (v && typeof v === "object") walk(v, p);
  }
}
walk(data.THEMES, "");
walk(data.ERROR_PAIRS, "err");
walk(data.AUTH_PIGS, "auth");

writeFileSync("src/theme/themeData.json", JSON.stringify(data, null, 1) + "\n");
console.log(`themes: ${Object.keys(data.THEMES).join(", ")}; sprites: ${written.size}; css blocks: ${styles.length}`);
