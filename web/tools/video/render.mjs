// Renderiza el bucle del hero y el tráiler a partir de scene.html (determinista: un fotograma por t).
// Uso: node tools/video/render.mjs [hero|trailer|all]
import { chromium } from "playwright-core";
import ffmpegPath from "ffmpeg-static";
import { spawn, spawnSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(ROOT, "assets/video");
const FPS = 30;
const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const which = process.argv[2] || "all";
fs.mkdirSync(OUT, { recursive: true });

const MIME = { ".html": "text/html", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/tools/video/scene.html`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

async function renderMode(mode, videoArgs, outFile, posterAt) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await page.goto(`${base}?mode=${mode}`);
  await page.evaluate(() => window.ready);
  const duration = await page.evaluate(() => window.DURATION());
  const frames = Math.round(duration * FPS);
  console.log(`[${mode}] ${duration.toFixed(1)} s, ${frames} fotogramas`);

  if (posterAt != null) {
    await page.evaluate((t) => window.seek(t), posterAt);
    await page.screenshot({ path: path.join(OUT, `${mode}-poster.jpg`), type: "jpeg", quality: 82 });
  }

  const ff = spawn(ffmpegPath, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", ...videoArgs, outFile], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((r) => ff.on("close", r));
  for (let i = 0; i < frames; i++) {
    await page.evaluate((t) => window.seek(t), i / FPS);
    const buf = await page.screenshot({ type: "jpeg", quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 150 === 0) console.log(`  ${i}/${frames}`);
  }
  ff.stdin.end();
  await done;
  await page.close();
  return duration;
}

const X264 = ["-c:v", "libx264", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];

if (which === "hero" || which === "all") {
  await renderMode("hero", [...X264, "-crf", "27", "-an"], path.join(OUT, "hero.mp4"), 1.6);
}

if (which === "trailer" || which === "all") {
  const silent = path.join(OUT, ".trailer-silent.mp4");
  const duration = await renderMode("trailer", [...X264, "-crf", "22"], silent, 17.0);

  // Audio: roncos de cada especie al entrar en el montaje + un zumbido grave y un golpe cuando se agrieta la barrera.
  const T0 = 15.6, PER = 2.1;
  const roars = ["tyrannosaurus-imperator", "triceratops-umbra", "ceratosaurus-pavonius", "telmatosaurus-mirus", "euoplocephalus-nauseabundus", "huayangosaurus-inquisitus"];
  const args = ["-y", "-loglevel", "error", "-i", silent];
  roars.forEach((s) => args.push("-t", "2.0", "-i", path.join(ROOT, "source/sounds", `${s}.mp3`)));
  const D = duration.toFixed(2);
  args.push("-f", "lavfi", "-i", `aevalsrc=0.10*sin(2*PI*55*t)+0.06*sin(2*PI*82.4*t)+0.045*sin(2*PI*110.3*t)*(0.5+0.5*sin(2*PI*0.15*t)):d=${D}:s=44100`);
  args.push("-f", "lavfi", "-i", "aevalsrc=0.95*sin(2*PI*46*t)*exp(-3.2*t):d=1.6:s=44100");
  args.push("-f", "lavfi", "-i", "anoisesrc=d=0.9:c=brown:a=0.8:r=44100");
  const filters = [];
  roars.forEach((_, i) => {
    const ms = Math.round((T0 + i * PER) * 1000);
    filters.push(`[${i + 1}:a]aformat=channel_layouts=stereo,afade=t=in:d=0.05,afade=t=out:st=1.55:d=0.45,volume=0.9,adelay=${ms}|${ms}[r${i}]`);
  });
  filters.push(`[7:a]aformat=channel_layouts=stereo,afade=t=in:d=2.5,afade=t=out:st=${(duration - 2.5).toFixed(2)}:d=2.5[drone]`);
  filters.push(`[8:a]aformat=channel_layouts=stereo,adelay=11450|11450[boom]`);
  filters.push(`[9:a]aformat=channel_layouts=stereo,lowpass=f=900,afade=t=out:d=0.9,volume=0.5,adelay=11450|11450[crack]`);
  const inputs = [...roars.map((_, i) => `[r${i}]`), "[drone]", "[boom]", "[crack]"];
  filters.push(`${inputs.join("")}amix=inputs=${inputs.length}:normalize=0,alimiter=limit=0.92[aout]`);
  args.push("-filter_complex", filters.join(";"), "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", D, path.join(OUT, "trailer.mp4"));
  const r = spawnSync(ffmpegPath, args, { stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg (audio) falló");
  fs.rmSync(silent);
}

await browser.close();
server.close();
console.log("Listo →", OUT);
