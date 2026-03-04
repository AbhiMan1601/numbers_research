const { chromium } = require("playwright");

const SITE_URL = "https://numberresearch.xyz/";
const startNumber = BigInt(process.env.START_NUMBER ?? "100000000000000000001234");
const delayMs = Number(process.env.DELAY_MS ?? "0");
const headless = process.env.HEADLESS === "true";

async function main() {
  const browser = await chromium.launch({ headless });
  const page = await browser.newPage();

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    await browser.close();
  };

  process.on("SIGINT", async () => {
    await shutdown();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    await shutdown();
    process.exit(0);
  });

  await page.goto(SITE_URL, { waitUntil: "domcontentloaded" });

  const input = page.getByRole("textbox", { name: "enter a number" });
  await input.waitFor();

  let current = startNumber;

  while (true) {
    const value = current.toString();

    await input.fill(value);

    const [response] = await Promise.all([
      page.waitForResponse((res) => {
        return res.url().endsWith("/api/check") && res.request().method() === "POST";
      }),
      input.press("Enter"),
    ]);

    const result = await response.json();
    const label = result.is_new ? "NEW NUMBER FOUND" : "already exists";
    const searched = result.search_count ?? "unknown";
    const discoveredAt = result.discovered_at ?? "unknown";

    console.log(
      `[${new Date().toISOString()}] ${result.number}: ${label} | discovered_at=${discoveredAt} | search_count=${searched}`
    );

    current += 1n;

    if (delayMs > 0) {
      await page.waitForTimeout(delayMs);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
