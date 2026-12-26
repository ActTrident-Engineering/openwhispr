// Smoke test for an INSTALLED Mutter build. CI only (.github/workflows/build-mutter.yml):
// it launches the packaged app, so never run it on a developer PC.
//
//   node scripts/mutter-smoke.mjs first  <app exe> <out dir> [extra app args...]
//   node scripts/mutter-smoke.mjs second <app exe> <out dir> [extra app args...]
//
// "first" expects a fresh profile: onboarding shows, five dictations (one failed) are
// saved through the app's own SQLite IPC, onboarding is marked done, and every main
// screen is captured. "second" relaunches on the same profile and checks that the
// dictations and the finished onboarding survived the restart. Talks to the renderer
// over the Chrome DevTools Protocol and quits through the main process inspector.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [phase, exe, outDir, ...extraArgs] = process.argv.slice(2);
if (!["first", "second"].includes(phase) || !exe || !outDir) {
  console.error("usage: mutter-smoke.mjs first|second <exe> <outDir> [args...]");
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

const CDP_PORT = 9333;
const INSPECT_PORT = 9339;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(`[smoke:${phase}]`, ...a);
const results = { phase, platform: process.platform, checks: [], pages: [], errors: [] };
const check = (name, ok, detail) => {
  results.checks.push({ name, ok: !!ok, detail: detail ?? null });
  log(ok ? "PASS" : "FAIL", name, detail ? `- ${String(detail).slice(0, 300)}` : "");
};

const SEED = [
  {
    text: "Can you send me the final deck by Friday? I'd like to review the numbers before the call.",
    raw: "um so can you send me the uh final deck by thursday no wait friday i'd like to review the numbers before the call",
    opts: {},
  },
  { text: "Reminder to book the train tickets for Pune and check the hotel for the 14th.", raw: null, opts: {} },
  {
    text: "मैं कल सुबह दस बजे ऑफिस पहुँच जाऊँगा, मीटिंग के लिए सारे नोट्स तैयार रखना।",
    raw: null,
    opts: {},
  },
  { text: "Grocery list: oats, bananas, coffee beans, paneer and two litres of milk.", raw: null, opts: {} },
  {
    text: "",
    raw: null,
    opts: { status: "failed", errorMessage: "Network error", errorCode: "network" },
  },
];

const app = spawn(exe, [`--remote-debugging-port=${CDP_PORT}`, `--inspect=${INSPECT_PORT}`, ...extraArgs], {
  stdio: ["ignore", "pipe", "pipe"],
});
const appLog = fs.createWriteStream(path.join(outDir, `app-${phase}.log`));
app.stdout.pipe(appLog);
app.stderr.pipe(appLog);
let exited = null;
app.on("exit", (code, signal) => {
  exited = { code, signal };
  log("app exited", code, signal);
});
app.on("error", (error) => {
  exited = { error: error.message };
  log("app failed to start", error.message);
});

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
  return res.json();
}

async function waitFor(fn, ms, label) {
  const end = Date.now() + ms;
  let lastError;
  while (Date.now() < end) {
    if (exited) throw new Error(`app exited while waiting for ${label}`);
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(1000);
  }
  throw new Error(`timed out waiting for ${label}${lastError ? ` (${lastError.message})` : ""}`);
}

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", () => reject(new Error("websocket error")), { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  const exceptions = [];
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params.exceptionDetails;
      exceptions.push(String(d.exception?.description || d.text).slice(0, 400));
    }
  });
  const send = (method, params = {}, timeout = 20000) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`${method} timed out`));
      }, timeout);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        if (msg.error) reject(new Error(`${method}: ${msg.error.message}`));
        else resolve(msg.result);
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression, timeout) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, timeout);
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    }
    return r.result.value;
  };
  return { send, evaluate, exceptions, close: () => ws.close() };
}

async function shot(session, name) {
  try {
    const r = await session.send("Page.captureScreenshot", { format: "png" }, 15000);
    fs.writeFileSync(path.join(outDir, `${name}.png`), Buffer.from(r.data, "base64"));
    log("screenshot", name);
  } catch (error) {
    results.errors.push(`screenshot ${name}: ${error.message}`);
    log("screenshot failed", name, error.message);
  }
}

function desktopShot(name) {
  const file = path.join(outDir, `${name}.png`);
  try {
    if (process.platform === "win32") {
      const ps =
        "Add-Type -AssemblyName System.Windows.Forms,System.Drawing;" +
        "$b=[System.Windows.Forms.SystemInformation]::VirtualScreen;" +
        "$bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height;" +
        "$g=[System.Drawing.Graphics]::FromImage($bmp);" +
        "$g.CopyFromScreen($b.Left,$b.Top,0,0,$bmp.Size);" +
        `$bmp.Save('${file.replace(/'/g, "''")}')`;
      execFileSync("powershell", ["-NoProfile", "-Command", ps], { timeout: 20000 });
    } else if (process.platform === "darwin") {
      execFileSync("screencapture", ["-x", file], { timeout: 20000 });
    } else {
      execFileSync("import", ["-window", "root", file], { timeout: 20000 });
    }
    log("desktop screenshot", name);
  } catch (error) {
    results.errors.push(`desktop screenshot ${name}: ${error.message}`);
  }
}

const text = (s) => s.evaluate("document.body ? document.body.innerText : ''");
const OPEN_DIALOG = `[...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter((d) => d.getBoundingClientRect().height > 0)`;
const hasOpenDialog = (s) => s.evaluate(`${OPEN_DIALOG}.length > 0`);
const dialogText = (s) => s.evaluate(`${OPEN_DIALOG}.map((d) => d.innerText.slice(0, 120)).join(" | ")`);
const hasRail = (s) => s.evaluate("!!document.querySelector('nav[aria-label=\"Main\"]')");
const clickLabel = (s, label) =>
  s.evaluate(
    `(() => { const el = document.querySelector('[aria-label=${JSON.stringify(label)}]'); if (!el) return false; el.click(); return true; })()`
  );

// The redesign's look, read from the live page rather than the source: the black
// canvas, white headline text, the one orange accent actually painted on screen,
// the Mutter motion and the bundled Geist font. Colours go through a 1-pixel canvas
// so hex, rgb(), color() and oklch() values all compare the same way.
const THEME_PROBE = `(() => {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  const px = (c) => {
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = "rgba(0,0,0,0)";
    cx.fillStyle = c;
    cx.fillRect(0, 0, 1, 1);
    return Array.from(cx.getImageData(0, 0, 1, 1).data);
  };
  const isOrange = ([r, g, b, a]) => a >= 100 && r >= 240 && g >= 90 && g <= 125 && b <= 45;
  const opaqueBg = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const c = px(getComputedStyle(n).backgroundColor);
      if (c[3] >= 250) return c;
    }
    return px(getComputedStyle(document.body).backgroundColor);
  };
  const root = getComputedStyle(document.documentElement);
  const nav = document.querySelector('nav[aria-label="Main"]');
  const points = [[0.62, 0.5], [0.97, 0.06], [0.97, 0.94], [0.5, 0.97], [0.35, 0.3]];
  const samples = points.map(([x, y]) => {
    const el = document.elementFromPoint(Math.round(innerWidth * x), Math.round(innerHeight * y));
    return el ? opaqueBg(el) : null;
  });
  const els = Array.from(document.querySelectorAll("body *"));
  let orange = 0;
  let orangeUi = 0;
  const orangeSamples = [];
  let animated = new Set();
  for (const el of els) {
    const st = getComputedStyle(el);
    if (st.animationName && st.animationName.includes("mutter-")) animated.add(st.animationName);
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || st.visibility === "hidden" || st.opacity === "0") continue;
    const hit = [st.color, st.backgroundColor, st.borderTopColor, st.borderLeftColor, st.fill, st.stroke]
      .some((c) => c && c !== "none" && isOrange(px(c)));
    if (hit) {
      orange++;
      if (!el.closest("svg")) {
        orangeUi++;
        if (orangeSamples.length < 4) orangeSamples.push(el.tagName.toLowerCase() + ":" + (el.innerText || "").trim().slice(0, 30));
      }
    }
  }
  const heads = els.filter((el) => /^H[1-3]$/.test(el.tagName) || (el.classList && el.classList.contains("mutter-title")));
  const head = heads.find((el) => el.getBoundingClientRect().height > 0) || null;
  return {
    // Painted, not compared as text: the production CSS minifier writes #000000 as #000.
    tokens: { bg: px(root.getPropertyValue("--mutter-bg").trim()), accent: px(root.getPropertyValue("--mutter-accent").trim()) },
    railBg: nav ? opaqueBg(nav.parentElement) : null,
    bgSamples: samples,
    headText: head ? { text: head.innerText.slice(0, 60), color: px(getComputedStyle(head).color) } : null,
    orange, orangeUi, orangeSamples,
    animations: Array.from(animated).slice(0, 6),
    geist: Array.from(document.fonts).some((f) => f.family.includes("Geist") && f.status === "loaded"),
    bodyFont: getComputedStyle(document.body).fontFamily.slice(0, 40),
  };
})()`;

async function checkTheme(session, where, { rail, orangeControl = false }) {
  const t = await session.evaluate(THEME_PROBE).catch((error) => ({ error: error.message }));
  results.theme = results.theme || {};
  results.theme[where] = t;
  if (t.error) {
    check(`${where}: theme probe ran`, false, t.error);
    return;
  }
  // #000 canvas up to the #1F1F1F top surface.
  const dark = (c) => !!c && c[0] <= 34 && c[1] <= 34 && c[2] <= 34;
  const same = (a, b) => !!a && a.every((v, i) => v === b[i]);
  check(
    `${where}: Mutter colour tokens (black #000000, orange #ff6b1a)`,
    same(t.tokens.bg, [0, 0, 0, 255]) && same(t.tokens.accent, [255, 107, 26, 255]),
    JSON.stringify(t.tokens)
  );
  if (rail) check(`${where}: side rail is painted black`, dark(t.railBg) && t.railBg[0] === 0, JSON.stringify(t.railBg));
  check(`${where}: page background is black/near-black`, t.bgSamples.filter(dark).length >= 3, JSON.stringify(t.bgSamples));
  check(`${where}: headline text is white`, !!t.headText && t.headText.color.slice(0, 3).every((v) => v >= 220), JSON.stringify(t.headText));
  check(`${where}: orange accent is on screen`, t.orange >= 1, `${t.orange} elements, ${t.orangeUi} outside the logo ${JSON.stringify(t.orangeSamples)}`);
  if (orangeControl) check(`${where}: main action is orange`, t.orangeUi >= 1, JSON.stringify(t.orangeSamples));
  check(`${where}: Mutter animations applied`, t.animations.length >= 1, JSON.stringify(t.animations));
  check(`${where}: bundled Geist font in use`, t.geist && /Geist/.test(t.bodyFont), t.bodyFont);
}

async function waitForPanel() {
  const target = await waitFor(
    async () =>
      (await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`)).find(
        (t) => t.type === "page" && /[?&]panel=true/.test(t.url)
      ),
    150000,
    "the control panel window"
  );
  const session = await connect(target.webSocketDebuggerUrl);
  await session.send("Runtime.enable");
  await session.send("Page.enable");
  await waitFor(async () => (await text(session)).trim().length > 20, 60000, "the control panel to render");
  await sleep(4000);
  return session;
}

async function listPages() {
  try {
    const list = await getJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
    results.pages = list.filter((t) => t.type === "page").map((t) => t.url.replace(/^.*?(\?|$)/, "?"));
    return list;
  } catch {
    return [];
  }
}

async function quitApp() {
  try {
    const list = await getJson(`http://127.0.0.1:${INSPECT_PORT}/json/list`);
    const main = await connect(list[0].webSocketDebuggerUrl);
    await main
      .send("Runtime.evaluate", { expression: "process.mainModule.require('electron').app.quit()" }, 5000)
      .catch(() => {});
    main.close();
  } catch (error) {
    log("inspector quit failed:", error.message);
  }
  const end = Date.now() + 25000;
  while (!exited && Date.now() < end) await sleep(500);
  results.quitCleanly = !!exited;
  if (!exited) {
    log("app did not quit in 25 s; killing it");
    try {
      if (process.platform === "win32") {
        execFileSync("taskkill", ["/PID", String(app.pid), "/T", "/F"]);
      } else {
        app.kill("SIGKILL");
      }
    } catch {}
    await sleep(2000);
  }
  await sleep(3000);
}

async function runFirst() {
  const panel = await waitForPanel();
  await listPages();
  await shot(panel, "01-first-launch");
  desktopShot("01-desktop-first-launch");
  const firstText = await text(panel);
  check("first launch opens onboarding (no main rail yet)", !(await hasRail(panel)), firstText.slice(0, 160));
  check("onboarding is Mutter's (\"Talk. Mutter types.\")", firstText.includes("Mutter types"), firstText.slice(0, 160));
  await checkTheme(panel, "onboarding", { rail: false, orangeControl: true });

  const saved = await panel.evaluate(`(async () => {
    const rows = ${JSON.stringify(SEED)};
    const out = [];
    for (const r of rows) {
      const res = await window.electronAPI.saveTranscription(r.text, r.raw, r.opts);
      out.push(!!(res && res.success));
    }
    return out;
  })()`);
  check("saves 5 dictations to SQLite through the app", saved.every(Boolean), JSON.stringify(saved));

  // The failed dictation keeps its raw recording (a 2 s, 16 kHz WAV stands in for it),
  // which is what lets History offer Retry on it.
  const audio = await panel.evaluate(`(async () => {
    const rows = await window.electronAPI.getTranscriptions(50);
    const failed = rows.find((r) => r.status === "failed");
    if (!failed) return { ok: false, why: "no failed row" };
    const rate = 16000, n = rate * 2, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true);
    v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 3000), true);
    const res = await window.electronAPI.saveTranscriptionAudio(failed.id, buf, { durationMs: 2000 });
    return { ok: !!(res && res.success), id: failed.id };
  })()`);
  check("keeps the raw recording of a failed dictation", audio.ok, JSON.stringify(audio));

  // What finishing Mutter's onboarding stores (MutterOnboarding finish()), minus the
  // shortcut registration: without markBundleMigrated a Mac shows the "Welcome back"
  // dialog meant for people moving from an older bundle.
  await panel.evaluate(`(async () => {
    await window.electronAPI.markBundleMigrated?.();
    localStorage.setItem("onboardingCompleted", "true");
    localStorage.setItem("authenticationSkipped", "true");
    localStorage.setItem("skipAuth", "true");
    return true;
  })()`);
  await panel.send("Page.reload");
  await sleep(2000);
  await waitFor(() => hasRail(panel), 60000, "the main rail after onboarding");
  await sleep(4000);
  await shot(panel, "02-home");
  const home = await text(panel);
  check("home lists the saved dictations", home.includes("final deck by Friday"), home.slice(0, 200));
  check("no dialog covers Home after onboarding", !(await hasOpenDialog(panel)), await dialogText(panel));
  await checkTheme(panel, "home", { rail: true });

  check("history tab opens", await clickLabel(panel, "History"));
  await sleep(3000);
  await shot(panel, "03-history");
  const history = await text(panel);
  check(
    "history shows all dictations incl. Hindi and the failed one",
    history.includes("Grocery list") && history.includes("मीटिंग") && /retry/i.test(history),
    history.slice(0, 300)
  );
  await checkTheme(panel, "history", { rail: true });

  // Retry with no speech key: the app should say what is missing, not crash or hang.
  const retried = await panel.evaluate(
    `(() => { const b = [...document.querySelectorAll("button")].find((el) => el.innerText.trim().toLowerCase() === "retry"); if (!b) return false; b.click(); return true; })()`
  );
  if (retried) {
    await sleep(5000);
    await shot(panel, "03b-history-after-retry");
    results.retryWithoutKey = (await text(panel)).slice(0, 600);
    check("app is still responsive after Retry with no key", await hasRail(panel));
  }

  if (await clickLabel(panel, "Dictionary")) {
    await sleep(2500);
    await shot(panel, "04-dictionary");
  }
  if (await clickLabel(panel, "Settings")) {
    await sleep(3000);
    await shot(panel, "05-settings");
    await panel.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await panel.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(1000);
  }
  await clickLabel(panel, "Home");
  await sleep(2500);

  const pages = await listPages();
  const pill = pages.find((t) => t.type === "page" && !/[?&](panel|agent|annotate|meeting-notification)=/.test(t.url));
  if (pill) {
    const pillSession = await connect(pill.webSocketDebuggerUrl);
    await pillSession.send("Page.enable");
    await shot(pillSession, "06-dictation-pill");
    results.errors.push(...pillSession.exceptions.map((e) => `pill: ${e}`));
    pillSession.close();
  }
  desktopShot("07-desktop-home");
  results.errors.push(...panel.exceptions.map((e) => `panel: ${e}`));
  panel.close();
  // Chromium commits localStorage a few seconds after a write.
  await sleep(8000);
}

async function runSecond() {
  const panel = await waitForPanel();
  await listPages();
  await shot(panel, "10-restart-home");
  desktopShot("10-desktop-restart");
  check("restart skips onboarding (finished state kept)", await hasRail(panel));
  check("no dialog covers Home after a restart", !(await hasOpenDialog(panel)), await dialogText(panel));
  const rows = await panel.evaluate("window.electronAPI.getTranscriptions(50)");
  const texts = (rows || []).map((r) => r.text || "");
  const failedRows = (rows || []).filter((r) => r.status === "failed");
  const failed = failedRows.length;
  check(
    "the failed dictation's recording is still there after a restart",
    failedRows.some((r) => Number(r.has_audio) === 1),
    JSON.stringify(failedRows.map((r) => ({ id: r.id, has_audio: r.has_audio, ms: r.audio_duration_ms })))
  );
  check(
    "all 5 dictations are still in SQLite after a restart",
    (rows || []).length >= 5 &&
      SEED.filter((s) => s.text).every((s) => texts.includes(s.text)) &&
      failed >= 1,
    `rows=${(rows || []).length} failed=${failed}`
  );
  await realRetry(panel);
  await realCleanup(panel);
  if (await clickLabel(panel, "History")) {
    await sleep(3000);
    await shot(panel, "11-restart-history");
  }
  results.errors.push(...panel.exceptions.map((e) => `panel: ${e}`));
  panel.close();
}

// Real speech-to-text on a saved recording, with no keys: a spoken clip made on the
// runner (SMOKE_SPEECH_WAV) is saved as a failed dictation, then retried through the
// app's own retry path on a local Whisper model, exactly as History's Retry does.
async function realRetry(panel) {
  const wavPath = process.env.SMOKE_SPEECH_WAV;
  if (!wavPath || !fs.existsSync(wavPath)) {
    log("no spoken clip on this runner; skipping the real speech-to-text check");
    return;
  }
  const wav = fs.readFileSync(wavPath);
  const byteRate = wav.readUInt32LE(28) || 32000;
  const durationMs = Math.round(((wav.length - 44) / byteRate) * 1000);
  const download = await panel.evaluate('window.electronAPI.downloadWhisperModel("base")', 600000);
  check("downloads the local Whisper model", download && download.success !== false, JSON.stringify(download).slice(0, 200));
  const out = await panel.evaluate(
    `(async () => {
      const bin = atob(${JSON.stringify(wav.toString("base64"))});
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const saved = await window.electronAPI.saveTranscription("", null, { status: "failed", errorMessage: "Network error", errorCode: "network" });
      const id = saved.transcription.id;
      await window.electronAPI.saveTranscriptionAudio(id, bytes.buffer, { durationMs: ${durationMs} });
      const res = await window.electronAPI.retryTranscription(id, {
        useLocalWhisper: true, transcriptionMode: "local", localTranscriptionProvider: "whisper",
        whisperModel: "base", preferredLanguage: "en",
      });
      const row = (await window.electronAPI.getTranscriptions(50)).find((r) => r.id === id);
      return {
        id, success: !!(res && res.success), error: res && res.error ? String(res.error) : null,
        status: row && row.status, text: row && row.text,
      };
    })()`,
    300000
  );
  results.realRetry = out;
  check(
    "retries a saved recording with real speech-to-text (local Whisper)",
    out.success && out.status === "completed" && /friday/i.test(out.text || ""),
    JSON.stringify(out)
  );
}

// Spoken corrections with no keys: the same clip ("Thursday? No wait, Friday") goes
// through the app's own local speech-to-text AND its local AI cleanup (OpenWhispr's
// cleanup prompt on OpenWhispr's tuned 2B model, the one onboarding recommends), via
// the app's loopback CLI bridge. Only the corrected day may survive.
async function realCleanup(panel) {
  const wavPath = process.env.SMOKE_SPEECH_WAV;
  if (!wavPath || !fs.existsSync(wavPath)) return;
  const model = process.env.SMOKE_CLEANUP_MODEL || "openwhispr-text-edit-2b-v1-q4_k_m";
  const download = await panel.evaluate(
    `window.electronAPI.modelDownload(${JSON.stringify(model)})`,
    900000
  );
  check("downloads the local cleanup model", download && download.success !== false, JSON.stringify(download).slice(0, 200));
  let bridge;
  try {
    bridge = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".openwhispr", "cli-bridge.json"), "utf8"));
  } catch (error) {
    check("the app's local bridge is running", false, error.message);
    return;
  }
  const started = Date.now();
  let status = 0;
  let body = null;
  try {
    const res = await fetch(`http://127.0.0.1:${bridge.port}/v1/transcribe`, {
      method: "POST",
      headers: { authorization: `Bearer ${bridge.token}`, "content-type": "application/json" },
      body: JSON.stringify({ path: wavPath, model: "base", language: "en", cleanup: true, cleanupModel: model }),
      signal: AbortSignal.timeout(600000),
    });
    status = res.status;
    body = await res.json();
  } catch (error) {
    body = { error: error.message };
  }
  const data = body && body.data;
  results.realCleanup = { status, ms: Date.now() - started, ...(data || body) };
  const cleaned = (data && data.text) || "";
  check(
    "keeps only the corrected word ('Thursday? No wait, Friday' -> Friday) with local AI cleanup",
    status === 200 && !data.warning && /friday/i.test(cleaned) && !/thursday/i.test(cleaned) && !/no,? wait/i.test(cleaned),
    JSON.stringify(results.realCleanup).slice(0, 400)
  );
}

let crashed = null;
try {
  if (phase === "first") await runFirst();
  else await runSecond();
} catch (error) {
  crashed = error.message;
  check("smoke run finished", false, error.message);
  desktopShot(`99-desktop-${phase}-failure`);
  await listPages();
}
await quitApp();
results.crashed = crashed;
fs.writeFileSync(path.join(outDir, `results-${phase}.json`), JSON.stringify(results, null, 2));
const failedChecks = results.checks.filter((c) => !c.ok);
log(`${results.checks.length - failedChecks.length}/${results.checks.length} checks passed`);
if (results.errors.length) log("notes:", results.errors.slice(0, 10).join("\n  "));
process.exit(failedChecks.length ? 1 : 0);
