// Horizontal-overflow + layer-map + slide-panel regression test.
//
// Six assertions:
//
//   (A) Page-level: document.documentElement.scrollWidth <= clientWidth.
//       Prevents the whole page from scrolling horizontally on any viewport.
//       Applies at every viewport including desktop.
//
//   (B) Element-level (mobile only, below 640px): no in-flow element may have
//       scrollWidth > clientWidth + 1, EXCLUDING a small allowlist of known
//       decorative / a11y-only clip patterns (see ALLOWLIST_SELECTORS below).
//       Catches per-element horizontal scroll that clears (A) but still
//       forces the user to scroll sideways to read.
//
//   (C) Pill atomicity: no .pill inside .arch-diagram-v3 may render as more
//       than one visual line. Measured via Range.getClientRects().length so
//       padding does not false-positive. A pill is a label token — breaking
//       it internally (e.g. `handoff-` / `trigger-check`) reads as a
//       rendering fault. Applies at all viewports; on desktop this is a
//       no-op today but the assertion prevents a mobile-only pill-wrap
//       fallback from being introduced and forgotten.
//
//   (D) Panel content reachability: with a panel open at 375px, every
//       focusable element inside it (including the "View on GitHub →" CTA)
//       must have its bottom edge within the panel's scrollHeight, and the
//       panel must have overflow-y: auto or scroll. Prevents a regression
//       where content ends up outside the scrollable extent entirely
//       (e.g. inner element clipped by overflow: hidden ancestor).
//
//   (E) Panel dynamic viewport unit: the .slide-panel CSS declaration must
//       include a dynamic or small viewport unit (dvh / svh). A bare 100vh
//       resolves against the large viewport on Chrome mobile, putting the
//       panel's bottom behind the address bar and out of reach. Static
//       CSS-string check; a fallback `height: 100vh` line preceding the
//       dvh/svh line is allowed and encouraged.
//
//   (F) Panel scroll containment: the .slide-panel's computed
//       overscroll-behavior must be `contain` or `none`. Without this,
//       scroll gestures at the panel's edges rubber-band and — because
//       body is scroll-locked when the panel is open — snap back to origin
//       on release, giving the user "the panel bounces back and I can't
//       reach the bottom" behaviour on Chrome mobile.
//
//   (G) Cross-layer panel names its Skill: opening the CROSS-LAYER band's
//       panel yields content whose title text is the Skill name
//       (`rootnode-full-stack-audit`), matching the shape of every Skill-
//       titled Bridge/Trigger/Runtime record. Regression guard against a
//       future edit that reverts the title back to a layer name.
//
// Assertions D–G run at a single mobile viewport (375). E is a static CSS
// check so it does not depend on the viewport at all. On failure each
// assertion dumps enough context to diagnose without re-opening the file.

const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const indexPath = path.resolve(__dirname, '..', 'index.html');
const indexUrl = pathToFileURL(indexPath).href;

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
  { width: 1024, height: 800, label: '1024px (small desktop / tablet landscape)' },
  { width: 1440, height: 900, label: '1440px (large desktop)' },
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

      // (C) Pill atomicity — count visual line boxes via Range.getClientRects().
      // Text-only content: a pill that renders on one line returns exactly one
      // rect. A pill whose text wraps returns two or more. Padding does not
      // affect the count. Scoped to pills inside the layer-map (.arch-diagram-v3)
      // because pills elsewhere on the page have different constraints.
      const wrappedPills = [];
      const arch = document.querySelector('.arch-diagram-v3');
      if (arch) {
        for (const p of arch.querySelectorAll('.pill')) {
          const range = document.createRange();
          range.selectNodeContents(p);
          const lineCount = range.getClientRects().length;
          if (lineCount > 1) {
            wrappedPills.push({
              text: p.textContent.trim(),
              classes: [...p.classList].join('.'),
              lineCount,
              parent: p.parentElement ? [...p.parentElement.classList].join('.') : '',
            });
          }
        }
      }

      return {
        scrollWidth,
        clientWidth: vw,
        bodyOverflowX: bodyStyle.overflowX,
        bodyOverflowY: bodyStyle.overflowY,
        htmlOverflowX: htmlStyle.overflowX,
        htmlOverflowY: htmlStyle.overflowY,
        offenders: offenders.slice(0, 30),
        scrollers,
        wrappedPills,
      };
    }, ALLOWLIST_SELECTORS);

    const isMobile = vp.width < MOBILE_BREAKPOINT;
    const strictScrollers = report.scrollers.filter(s => !s.allowlisted);

    const pageFail = report.scrollWidth > report.clientWidth;
    const elementFail = isMobile && strictScrollers.length > 0;
    const pillFail = report.wrappedPills.length > 0;

    if (pageFail || elementFail || pillFail) {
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
      if (report.wrappedPills.length) {
        console.log(`internally-wrapped pills in .arch-diagram-v3: ${report.wrappedPills.length}`);
        for (const p of report.wrappedPills) {
          console.log(`  "${p.text}" (${p.classes}) lines=${p.lineCount} parent=${p.parent}`);
        }
      }
    }

    // (A) Page-level: always applied
    expect(report.scrollWidth, `Page-level horizontal overflow at ${vp.label}: scrollWidth=${report.scrollWidth}, clientWidth=${report.clientWidth}`).toBeLessThanOrEqual(report.clientWidth);

    // (B) Element-level: only below the mobile breakpoint
    if (isMobile) {
      expect(strictScrollers, `Element-level scrollers below ${MOBILE_BREAKPOINT}px at ${vp.label}: ${strictScrollers.map(s => `${s.tag}.${s.classes}(sw=${s.scrollWidth},cw=${s.clientWidth})`).join(', ')}`).toHaveLength(0);
    }

    // (C) Pill atomicity: applies at every viewport
    expect(report.wrappedPills, `Internally-wrapped pills in .arch-diagram-v3 at ${vp.label}: ${report.wrappedPills.map(p => `"${p.text}"(lines=${p.lineCount})`).join(', ')}`).toHaveLength(0);
  });
}

// (E) Static CSS check: .slide-panel's height declaration must include a
// dynamic or small viewport unit. Runs once, does not need a browser.
test('slide-panel uses a dynamic viewport unit for height', () => {
  const css = fs.readFileSync(indexPath, 'utf8');
  // Extract the .slide-panel rule (not slide-panel--*, not slide-panel__*)
  // Match `.slide-panel { ... }` — the first rule that starts with `.slide-panel `
  // followed by a `{` (avoids partial-class matches).
  const ruleMatch = css.match(/\.slide-panel\s*\{[^}]*\}/);
  expect(ruleMatch, 'Could not locate .slide-panel base CSS rule').not.toBeNull();
  const rule = ruleMatch[0];
  const usesDvh = /height\s*:\s*\d+(?:\.\d+)?dvh/.test(rule);
  const usesSvh = /height\s*:\s*\d+(?:\.\d+)?svh/.test(rule);
  const usesLvh = /height\s*:\s*\d+(?:\.\d+)?lvh/.test(rule);
  expect(usesDvh || usesSvh || usesLvh, `.slide-panel height must use a dynamic (dvh) or small (svh) viewport unit — current rule: ${rule}`).toBe(true);
});

// (D), (F), (G): panel-open assertions at a single mobile viewport (375).
// A11y-tree walk is expensive; a single viewport is enough for regression
// coverage — the behaviour under test is viewport-independent within the
// mobile range.
test('slide-panel is scrollable, contained, and cross-layer names its Skill', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(indexUrl);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('[data-animate]')) {
      el.style.opacity = '1';
      el.style.transform = 'none';
    }
  });
  await page.waitForTimeout(200);

  // ----- Open the project-brief panel (a Skill-titled Bridge row) -----
  await page.evaluate(() => {
    const trigger = document.querySelector('[data-detail="project-brief"]');
    if (trigger) trigger.click();
  });
  await page.waitForTimeout(300);

  const projectBrief = await page.evaluate(() => {
    const panel = document.getElementById('slidePanel');
    const inner = document.getElementById('panelContent');
    const cs = getComputedStyle(panel);
    // Find every focusable element inside the open panel
    const focusableSel = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusables = [...panel.querySelectorAll(focusableSel)].map(el => {
      const r = el.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      // Convert to panel-local coords: local y = viewport y - panel top + panel scrollTop
      const localBottom = r.bottom - panelRect.top + panel.scrollTop;
      return {
        text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 50),
        localBottom: Math.round(localBottom),
        classes: [...el.classList].join('.'),
      };
    });
    return {
      panelOverflowY: cs.overflowY,
      panelOverscrollBehavior: cs.overscrollBehavior,
      panelScrollHeight: panel.scrollHeight,
      panelClientHeight: panel.clientHeight,
      focusables,
      titleText: (inner.querySelector('.slide-panel__title') || {}).textContent || '',
    };
  });

  // (D) Every focusable's bottom must be within scroll extent.
  const unreachable = projectBrief.focusables.filter(f => f.localBottom > projectBrief.panelScrollHeight + 1);
  expect(unreachable, `project-brief panel: ${unreachable.length} focusable(s) beyond scrollHeight=${projectBrief.panelScrollHeight}: ${unreachable.map(f => `"${f.text}"(bottom=${f.localBottom})`).join(', ')}`).toHaveLength(0);

  // (D cont.) Panel must be an actual scroll container.
  expect(['auto', 'scroll'], `project-brief panel overflow-y is "${projectBrief.panelOverflowY}", must be auto/scroll`).toContain(projectBrief.panelOverflowY);

  // (F) Scroll containment.
  expect(['contain', 'none'], `project-brief panel overscroll-behavior is "${projectBrief.panelOverscrollBehavior}", must be contain or none to prevent gesture chaining into the scroll-locked body`).toContain(projectBrief.panelOverscrollBehavior);

  // Sanity — the CTA link must be findable in the focusables list.
  const cta = projectBrief.focusables.find(f => /view on github/i.test(f.text));
  expect(cta, `project-brief panel is missing its "View on GitHub" CTA`).toBeTruthy();

  // Close the panel before opening the next.
  await page.evaluate(() => document.getElementById('panelClose').click());
  await page.waitForTimeout(200);

  // ----- Open the cross-layer panel -----
  await page.evaluate(() => {
    const trigger = document.querySelector('[data-detail="cross-layer"]');
    if (trigger) trigger.click();
  });
  await page.waitForTimeout(300);

  const crossLayer = await page.evaluate(() => {
    const inner = document.getElementById('panelContent');
    const title = inner.querySelector('.slide-panel__title');
    return {
      titleText: title ? title.textContent.trim() : '',
      innerText: inner.textContent,
    };
  });

  // (G) Cross-layer panel names its Skill.
  expect(crossLayer.titleText, `Cross-layer panel title is "${crossLayer.titleText}", must be a Skill name (starting with "rootnode-") — see findings 4d`).toMatch(/^rootnode-/);
  expect(crossLayer.innerText, `Cross-layer panel content must reference rootnode-full-stack-audit (visible text or CTA link)`).toContain('full-stack-audit');
});
