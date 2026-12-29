const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [1366, 1024, 390]) {
      const p = await b.newPage({ viewport: { width, height: 800 } });
      await p.goto(process.env.MARKET_URL || "http://127.0.0.1:3000/");
      await p.waitForSelector("header");
      await p.evaluate(
        () => (document.documentElement.style.scrollBehavior = "auto"),
      );
      const results = await p.evaluate(async () => {
        const el = document.querySelector("header"),
          start = document.body.scrollHeight;
        let changes = 0;
        new MutationObserver(() => changes++).observe(el, {
          attributes: true,
          attributeFilter: ["class"],
        });
        const sample = async (top) => {
          window.scrollTo(0, top);
          await new Promise((r) => setTimeout(r, 370));
          return [
            scrollY,
            el.className,
            changes,
            document.body.scrollHeight - start,
          ];
        };
        return [
          await sample(205),
          await sample(360),
          await sample(355),
          await sample(270),
          await sample(0),
        ];
      });
      console.log(width, results);
      if (!process.env.BASELINE) {
        assert.deepEqual(
          results.map((x) => x[2]),
          [1, 1, 1, 2, 2],
        );
        assert.ok(results.every((x) => x[3] === 0));
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
