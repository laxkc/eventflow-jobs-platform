// Drives Chromium through all 5 Roleup user journeys and records video.
// Output: recordings/roleup-demo-<timestamp>.webm
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const RECORDINGS = resolve(HERE, "..", "recordings");
mkdirSync(RECORDINGS, { recursive: true });

const APP = "http://localhost:3000";
const API = "http://localhost:8080";

const STAMP = new Date().toISOString().replace(/[:.]/g, "-");
const EMAIL = `demo.${Date.now()}@example.com`;
const PASSWORD = "demopass123";
const VIEWPORT = { width: 1440, height: 900 };

const TYPE_DELAY = 70;        // ms per keystroke — human-paced
const BEAT = 700;             // standard pause after a visual change
const HALF = 350;             // shorter pause
const LONG = 1400;            // dramatic pause for modals / route transitions

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function moveCursorTo(page, locator, steps = 25) {
  const box = await locator.boundingBox();
  if (!box) return;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps });
}

async function softClick(page, locator) {
  await moveCursorTo(page, locator);
  await wait(220);
  await locator.click();
}

async function softType(locator, text) {
  await locator.click();
  await wait(120);
  await locator.pressSequentially(text, { delay: TYPE_DELAY });
}

async function gentleScroll(page, deltaY, ticks = 8) {
  // Skip when there's nothing to scroll — avoids dead time on short pages.
  const overflow = await page.evaluate(() => {
    const d = document.documentElement;
    return Math.max(0, d.scrollHeight - window.innerHeight - window.scrollY);
  });
  if (deltaY > 0 && overflow < 40) return;
  if (deltaY < 0 && (await page.evaluate(() => window.scrollY)) < 40) return;
  const target = deltaY > 0 ? Math.min(deltaY, overflow) : deltaY;
  const step = Math.round(target / ticks);
  if (step === 0) return;
  for (let i = 0; i < ticks; i++) {
    await page.mouse.wheel(0, step);
    await wait(80);
  }
}

async function api(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(init.headers || {}) },
  });
  return res.json();
}

(async () => {
  const browser = await chromium.launch({ headless: false, args: ["--window-position=0,0"] });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: { dir: RECORDINGS, size: VIEWPORT },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);

  let videoPath = null;

  try {
    // ─── Scene 1: Anon landing → search ───────────────────────────────────────
    await page.goto(APP);
    await page.waitForLoadState("domcontentloaded");
    await wait(LONG);

    const heroSearch = page.getByPlaceholder("role, skill, company");
    await softType(heroSearch, "react");
    await wait(HALF);
    await softClick(page, page.getByRole("button", { name: "Find jobs" }));
    await page.waitForURL(/\/jobs/);
    await wait(LONG);

    // ─── Scene 2: Anon filter + sort ──────────────────────────────────────────
    await page.goto(`${APP}/jobs`);
    await page.waitForLoadState("domcontentloaded");
    await wait(BEAT);

    await softClick(page, page.getByLabel("Remote", { exact: true }));
    await wait(HALF);
    await softClick(page, page.getByLabel("Senior", { exact: true }));
    await wait(HALF);

    const minSalary = page.getByPlaceholder("80000");
    await softType(minSalary, "120000");
    await wait(BEAT);

    await page.getByRole("combobox").first().selectOption({ label: "Highest salary" }).catch(() => {});
    await wait(BEAT);

    // ─── Scene 3: Anon job detail → "Sign in to apply" ───────────────────────
    const firstJob = page.locator('a[href^="/jobs/"]').first();
    await softClick(page, firstJob);
    await page.waitForURL(/\/jobs\/[0-9a-f-]+/);
    await wait(LONG);
    await gentleScroll(page, 400);
    await wait(BEAT);
    await gentleScroll(page, -400);

    const signInLink = page.getByRole("link", { name: /Sign in to apply/i });
    if (await signInLink.count()) {
      await softClick(page, signInLink);
      await page.waitForURL(/\/login/);
      await wait(BEAT);
    } else {
      await page.goto(`${APP}/register`);
    }

    // ─── Scene 4: Register → auto-login → /jobs ──────────────────────────────
    await page.goto(`${APP}/register`);
    await page.waitForLoadState("domcontentloaded");
    await wait(BEAT);

    await softType(page.getByPlaceholder("email"), EMAIL);
    await wait(HALF);
    await softType(page.getByPlaceholder(/password/i), PASSWORD);
    await wait(HALF);
    await softClick(page, page.getByRole("button", { name: /Register/i }));
    await page.waitForURL(/\/jobs/, { timeout: 20000 });
    await wait(LONG);

    // ─── Scene 5: Apply with cover letter ────────────────────────────────────
    const jobCardLink = page.locator('a[href^="/jobs/"]').nth(1);
    await softClick(page, jobCardLink);
    await page.waitForURL(/\/jobs\/[0-9a-f-]+/);
    await wait(BEAT);

    await softClick(page, page.getByRole("button", { name: /Apply for this role/i }));
    await wait(LONG);

    const cover = page.getByPlaceholder(/Why this role/i);
    await softType(cover, "I love what your team is building. I'd bring deep experience shipping production systems.");
    await wait(BEAT);

    await softClick(page, page.getByRole("button", { name: /^Apply$/ }).last());
    await wait(LONG); // toast appears

    // ─── Scene 6: Save a job → /saved ────────────────────────────────────────
    await page.goto(`${APP}/jobs`);
    await wait(BEAT);
    const saveBtn = page.getByRole("button", { name: "Save job" }).first();
    await softClick(page, saveBtn);
    await wait(BEAT);

    await softClick(page, page.getByRole("link", { name: /^Saved$/ }));
    await page.waitForURL(/\/saved/);
    await wait(LONG);

    // ─── Scene 7: Profile setup ──────────────────────────────────────────────
    await softClick(page, page.getByRole("link", { name: "Profile" }));
    await page.waitForURL(/\/profile/);
    await wait(BEAT);

    await softType(page.getByPlaceholder("Alice Smith"), "Alex Rivera");
    await wait(HALF);
    await softType(page.getByPlaceholder(/Senior Backend Engineer/i), "Senior engineer · Python · Distributed systems");
    await wait(HALF);
    await softType(page.getByPlaceholder("Berlin"), "Berlin, DE");
    await wait(HALF);

    const skillInput = page.getByPlaceholder("Type a skill, press Enter");
    await skillInput.click();
    await wait(HALF);
    for (const skill of ["python", "fastapi", "kafka", "postgres"]) {
      await page.keyboard.type(skill, { delay: TYPE_DELAY });
      await page.keyboard.press("Enter");
      await wait(HALF);
    }

    await softType(page.getByPlaceholder("GitHub", { exact: true }), "GitHub");
    await wait(HALF);
    await softType(page.getByPlaceholder("https://github.com/you"), "https://github.com/alexrivera");
    await softClick(page, page.getByRole("button", { name: /^Add$/ }));
    await wait(BEAT);

    await softClick(page, page.getByRole("button", { name: /Save profile/i }));
    await wait(LONG); // toast: Profile saved

    // ─── Scene 8: Applications Kanban ────────────────────────────────────────
    await softClick(page, page.getByRole("link", { name: "Applications" }));
    await page.waitForURL(/\/applications$/);
    await wait(LONG);

    // ─── Scene 9: Application detail + timeline ──────────────────────────────
    const appCard = page.locator('a[href^="/applications/"]').first();
    const appHref = await appCard.getAttribute("href");
    const appId = appHref?.split("/").pop();
    await softClick(page, appCard);
    await page.waitForURL(/\/applications\/[0-9a-f-]+/);
    await wait(LONG);
    await gentleScroll(page, 400);
    await wait(BEAT);

    // ─── Scene 10: Live notification (off-camera trigger) ────────────────────
    if (appId) {
      await api(`/applications/${appId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "reviewing" }),
      });
    }
    await page.goBack();
    await wait(BEAT);
    // Refresh so the bell badge updates immediately (UI polls every 30s).
    await page.reload();
    await wait(LONG);

    await softClick(page, page.getByRole("link", { name: /Notifications/i }));
    await page.waitForURL(/\/notifications/);
    await wait(LONG);

    const markAll = page.getByRole("button", { name: /Mark all read/i });
    if (await markAll.count()) {
      await softClick(page, markAll);
      await wait(BEAT);
    }

    // ─── Scene 11: Companies ─────────────────────────────────────────────────
    await softClick(page, page.getByRole("link", { name: "Companies" }));
    await page.waitForURL(/\/companies/);
    await wait(LONG);

    const companyCard = page.locator('a[href^="/companies/"]').first();
    await softClick(page, companyCard);
    await page.waitForURL(/\/companies\/[a-z-]+/);
    await wait(LONG);
    await gentleScroll(page, 500);
    await wait(LONG);
  } catch (err) {
    console.error("[record-demo] error during recording:", err);
  } finally {
    const video = page.video();
    await context.close();
    await browser.close();
    if (video) {
      videoPath = await video.path();
      const finalPath = resolve(RECORDINGS, `roleup-demo-${STAMP}.webm`);
      const { renameSync } = await import("node:fs");
      try {
        renameSync(videoPath, finalPath);
        console.log(`\n✅ Recording saved: ${finalPath}`);
      } catch (e) {
        console.log(`\n✅ Recording at: ${videoPath}`);
      }
    }
    console.log(`Demo email: ${EMAIL}`);
  }
})();
