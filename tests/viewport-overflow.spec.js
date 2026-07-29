// Horizontal-overflow regression test.
//
// Two assertions:
//
//   (A) Page-level: document.documentElement.scrollWidth <= clientWidth.
//       Prevents the whole page from scrolling horizontally on any viewport.
//       Applies at every viewport including desktop.
//
//   (B) Element-level (mobile only, below 640px): no in-flow element may have
//       scrollWidth > clientWidth + 1, EXCLUDING a small allowlist of known
//       decorative / a11y-only clip patterns (see ALLOWLIST_SELECTORS below).
//       This is what catches the failure mode the previous deployed fix
//       missed — per-table `overflow-x: auto` on `.skills-subsection`, which
//       cleared assertion (A) but left individual tables scrolling on phones.
//       Above the breakpoint this assertion does not apply; desktop tables
//       may legitimately scroll.
//
// On failure the assertion dumps the offending element list, plus the
// computed overflow-x/-y on <html> and <body> for context.

const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');

const indexUrl = pathToFileURL(path.resolve(__dirname, '..', 'index.html')).href;

// Elements known-good and excluded from assertion (B). Each is a documented
// pattern, not a bug. Extending this list requires stating the reason.
//
//   .hero__bg           — decorative clip container for the .hero__glow
//                         radial-gradient (glow is 800px wide by design;
//                         hero__bg clips it visually). No content overflow.
//   .row__dest          — architecture-diagram destination label with
//                         text-ellipsis. Full text is reachable via the
//                         enclosing <button data-detail>'s slide-panel
//                         (openPanel at index.html:1388). Verified in
//                         2026-07-29 fix session.
//   thead, thead *      — sr-only clip on <thead> in the mobile skills-table
//                         card treatment. Keeps column semantics in the a11y
//                         tree while the visual table is stacked cards.
const ALLOWLIST_SELECTORS = '.hero__bg, .hero__bg *, .row__dest, thead, thead *';

const MOBILE_BREAKPOINT = 640;

const VIEWPORTS = [
  { width: 320, height: 568, label: '320px (iPhone SE)' },
  { width: 375, height: 667, label: '375px (iPhone 8)' },
  { width: 414, height: 736, label: '414px (iPhone Plus)' },
  { width: 1200, height: 800, label: '1200px (desktop)' },
];

for (const vp of VIEWPORTS) {
  test(`no horizontal overflow at ${vp.label}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(indexUrl);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(200);

    const report = await page.evaluate((allowlistSelectors) => {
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
            overflowX: getComputedStyle(el).overflowX,
            allowlisted: el.matches(allowlistSelectors),
          });
        }
      }
      offenders.sort((a, b) => b.right - a.right);
      scrollers.sort((a, b) => (b.scrollWidth - b.clientWidth) - (a.scrollWidth - a.clientWidth));
      return {
        scrollWidth,
        clientWidth: vw,
        bodyOverflowX: bodyStyle.overflowX,
        bodyOverflowY: bodyStyle.overflowY,
        htmlOverflowX: htmlStyle.overflowX,
        htmlOverflowY: htmlStyle.overflowY,
        offenders: offenders.slice(0, 30),
        scrollers,
      };
    }, ALLOWLIST_SELECTORS);

    const isMobile = vp.width < MOBILE_BREAKPOINT;
    const strictScrollers = report.scrollers.filter(s => !s.allowlisted);

    const pageFail = report.scrollWidth > report.clientWidth;
    const elementFail = isMobile && strictScrollers.length > 0;

    if (pageFail || elementFail) {
      console.log(`\n=== ${vp.label} ===`);
      console.log(`scrollWidth=${report.scrollWidth} clientWidth=${report.clientWidth} diff=${report.scrollWidth - report.clientWidth}`);
      console.log(`html: overflow-x=${report.htmlOverflowX} overflow-y=${report.htmlOverflowY}`);
      console.log(`body: overflow-x=${report.bodyOverflowX} overflow-y=${report.bodyOverflowY}`);
      if (report.offenders.length) {
        console.log('page-level offenders (bounding rect crosses viewport, top 30 by right):');
        for (const o of report.offenders) {
          const cls = o.classes ? `.${o.classes}` : '';
          const id = o.id ? `#${o.id}` : '';
          console.log(`  right=${o.right} (+${o.overshoot}) left=${o.left} w=${o.width} ${o.tag}${id}${cls}`);
        }
      }
      if (isMobile && strictScrollers.length) {
        console.log(`element-level scrollers below ${MOBILE_BREAKPOINT}px (excluding allowlisted patterns): ${strictScrollers.length}`);
        for (const s of strictScrollers) {
          const cls = s.classes ? `.${s.classes}` : '';
          const id = s.id ? `#${s.id}` : '';
          console.log(`  sw=${s.scrollWidth} cw=${s.clientWidth} (+${s.scrollWidth - s.clientWidth}) overflow-x=${s.overflowX} ${s.tag}${id}${cls}`);
        }
      }
    }

    // (A) Page-level: always applied
    expect(report.scrollWidth, `Page-level horizontal overflow at ${vp.label}: scrollWidth=${report.scrollWidth}, clientWidth=${report.clientWidth}`).toBeLessThanOrEqual(report.clientWidth);

    // (B) Element-level: only below the mobile breakpoint
    if (isMobile) {
      expect(strictScrollers, `Element-level scrollers below ${MOBILE_BREAKPOINT}px at ${vp.label}: ${strictScrollers.map(s => `${s.tag}.${s.classes}(sw=${s.scrollWidth},cw=${s.clientWidth})`).join(', ')}`).toHaveLength(0);
    }
  });
}
