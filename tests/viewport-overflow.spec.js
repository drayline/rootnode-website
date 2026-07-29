// Horizontal-overflow regression test.
//
// Loads index.html from disk (file://) at mobile viewport widths and asserts
// document.documentElement.scrollWidth <= clientWidth. On failure it reports
// every element whose bounding rect crosses the viewport edges, plus the
// computed overflow-x/-y values on <html> and <body> — the latter is a direct
// check for the case where `overflow-x: hidden` on body computes overflow-y
// to `auto`, breaking clip propagation to the viewport (a subtle failure mode
// this test exists to prevent).

const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');

const indexUrl = pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;

const VIEWPORTS = [
  { width: 320, height: 568, label: '320px (iPhone SE)' },
  { width: 375, height: 667, label: '375px (iPhone 8)' },
  { width: 414, height: 736, label: '414px (iPhone Plus)' },
];

for (const vp of VIEWPORTS) {
  test(`no horizontal overflow at ${vp.label}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(indexUrl);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(200);

    const report = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const scrollWidth = document.documentElement.scrollWidth;
      const bodyStyle = getComputedStyle(document.body);
      const htmlStyle = getComputedStyle(document.documentElement);
      const offenders = [];
      const scrollers = [];
      for (const el of document.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.right > vw + 1 || r.left < -1) {
          offenders.push({
            tag: el.tagName.toLowerCase(),
            classes: [...el.classList].join('.'),
            id: el.id || '',
            left: Math.round(r.left),
            right: Math.round(r.right),
            width: Math.round(r.width),
            overshoot: Math.round(r.right - vw),
          });
        }
        if (el.scrollWidth > el.clientWidth + 1) {
          scrollers.push({
            tag: el.tagName.toLowerCase(),
            classes: [...el.classList].join('.'),
            id: el.id || '',
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          });
        }
      }
      offenders.sort((a, b) => b.right - a.right);
      scrollers.sort((a, b) => b.scrollWidth - a.scrollWidth);
      return {
        scrollWidth,
        clientWidth: vw,
        bodyOverflowX: bodyStyle.overflowX,
        bodyOverflowY: bodyStyle.overflowY,
        htmlOverflowX: htmlStyle.overflowX,
        htmlOverflowY: htmlStyle.overflowY,
        offenders: offenders.slice(0, 30),
        scrollers: scrollers.slice(0, 20),
      };
    });

    if (report.scrollWidth > report.clientWidth) {
      // Diagnostic dump — only fires on failure.
      console.log(`\n=== ${vp.label} ===`);
      console.log(`scrollWidth=${report.scrollWidth} clientWidth=${report.clientWidth} diff=${report.scrollWidth - report.clientWidth}`);
      console.log(`html: overflow-x=${report.htmlOverflowX} overflow-y=${report.htmlOverflowY}`);
      console.log(`body: overflow-x=${report.bodyOverflowX} overflow-y=${report.bodyOverflowY}`);
      if (report.offenders.length) {
        console.log('offenders (bounding rect crosses viewport, top 30 by right edge):');
        for (const o of report.offenders) {
          const cls = o.classes ? `.${o.classes}` : '';
          const id = o.id ? `#${o.id}` : '';
          console.log(`  right=${o.right} (+${o.overshoot}) left=${o.left} w=${o.width} ${o.tag}${id}${cls}`);
        }
      }
      if (report.scrollers.length) {
        console.log('elements with scrollWidth > clientWidth (top 20) — chain from these up to <html>:');
        for (const s of report.scrollers) {
          const cls = s.classes ? `.${s.classes}` : '';
          const id = s.id ? `#${s.id}` : '';
          console.log(`  sw=${s.scrollWidth} cw=${s.clientWidth} ${s.tag}${id}${cls}`);
        }
      }
    }

    expect(report.scrollWidth, `Horizontal overflow at ${vp.label}: scrollWidth=${report.scrollWidth}, clientWidth=${report.clientWidth}`).toBeLessThanOrEqual(report.clientWidth);
  });
}
