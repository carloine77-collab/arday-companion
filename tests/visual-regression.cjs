const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const baseUrl = process.env.ARDAY_BASE_URL || "http://127.0.0.1:4173/";
const outputDir = path.join(process.cwd(), "artifacts", "visual-regression");
const viewports = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "laptop-1280x720", width: 1280, height: 720 },
  { name: "tablet-landscape-1024x768", width: 1024, height: 768 },
  { name: "ipad-mini-landscape-1133x744", width: 1133, height: 744 },
  { name: "ipad-mini-portrait-768x1024", width: 768, height: 1024 },
  { name: "ipad-mini-portrait-744x1133", width: 744, height: 1133 },
  { name: "mobile-390x844", width: 390, height: 844 }
];

(async () => {
  fs.mkdirSync(outputDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const failures = [];

  try {
    for (const viewport of viewports) {
      const page = await browser.newPage({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1
      });
      const pageErrors = [];
      page.on("pageerror", error => pageErrors.push(error.message));

      const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
      if (!response || !response.ok()) {
        failures.push(`${viewport.name}: navigation failed (${response?.status() ?? "no response"})`);
        await page.close();
        continue;
      }

      await page.locator(".stage").waitFor({ state: "visible", timeout: 30000 });
      await page.waitForTimeout(2500);

      const metrics = await page.evaluate(() => {
        const footer = document.querySelector("footer.bottom");
        const nav = [...document.querySelectorAll("footer.bottom .tool")];
        const rect = footer?.getBoundingClientRect();
        return {
          viewportWidth: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          viewportHeight: window.innerHeight,
          footerTop: rect?.top ?? window.innerHeight,
          topRect: (() => { const r=document.querySelector(".top").getBoundingClientRect(); return {top:r.top,bottom:r.bottom,height:r.height}; })(),
          playRect: (() => { const r=document.querySelector(".play-area").getBoundingClientRect(); return {top:r.top,bottom:r.bottom,height:r.height}; })(),
          footerVisible: !!rect && rect.width > 0 && rect.height > 0 &&
            rect.bottom <= window.innerHeight + 2 && rect.top < window.innerHeight,
          navCount: nav.length,
          navVisible: nav.every(button => {
            const box = button.getBoundingClientRect();
            return box.width > 0 && box.height > 0 &&
              box.left >= -1 && box.right <= window.innerWidth + 1;
          }),
          stageVisible: (() => {
            const box = document.querySelector(".stage")?.getBoundingClientRect();
            return !!box && box.width > 0 && box.height > 0;
          })(),
          playAreaColumns: getComputedStyle(document.querySelector(".play-area")).gridTemplateColumns,
          statsRect: (() => { const r = document.querySelector(".stats").getBoundingClientRect(); return {left:r.left,right:r.right,width:r.width}; })(),
          stageRect: (() => { const r = document.querySelector(".stage").getBoundingClientRect(); return {left:r.left,right:r.right,width:r.width,height:r.height}; })(),
          sidebarGroups: [...document.querySelectorAll(".stats > .stat-group")].map(group => {
            const style = getComputedStyle(group);
            return {name:group.className,display:style.display,direction:style.flexDirection,width:group.getBoundingClientRect().width};
          }),
          statRows: [...document.querySelectorAll(".stats > .stat-group > .stat")].map(stat => {
            const style=getComputedStyle(stat);
            const label=stat.querySelector("label"),value=stat.querySelector("b"),meter=stat.querySelector(".meter");
            const a=label?.getBoundingClientRect(),b=value?.getBoundingClientRect(),m=meter?.getBoundingClientRect();
            return {columns:style.gridTemplateColumns,labelTop:a?.top,valueTop:b?.top,meterTop:m?.top,meterWidth:m?.width,boxWidth:stat.getBoundingClientRect().width};
          }),
          combatLayout: (() => {
            const group=document.querySelector(".combat-group");
            const attrs=document.querySelector(".combat-attributes");
            return {groupDisplay:getComputedStyle(group).display,groupDirection:getComputedStyle(group).flexDirection,attributesDisplay:getComputedStyle(attrs).display,attributesDirection:getComputedStyle(attrs).flexDirection};
          })()
        };
      });

      const problems = [];
      if (metrics.documentWidth > metrics.viewportWidth + 1 || metrics.bodyWidth > metrics.viewportWidth + 1) {
        problems.push(`horizontal overflow: document=${metrics.documentWidth}, body=${metrics.bodyWidth}, viewport=${metrics.viewportWidth}`);
      }
      if (!metrics.footerVisible) problems.push("bottom navigation is outside the visible viewport");
      if (metrics.navCount !== 6) problems.push(`expected 6 navigation entries, found ${metrics.navCount}`);
      if (!metrics.navVisible) problems.push("one or more navigation buttons are clipped");
      if (!metrics.stageVisible) problems.push("3D stage has no visible layout box");
      if (metrics.topRect.bottom > metrics.playRect.top + 1) problems.push("header overlaps the play area");
      if (metrics.stageRect.bottom > metrics.viewportHeight - 1 || metrics.stageRect.bottom > metrics.footerTop + 1) problems.push("3D stage overlaps the bottom navigation");
      if (viewport.name.startsWith("ipad-mini-portrait-")) {
        if (metrics.statsRect.left >= metrics.stageRect.left) problems.push("iPad portrait status rail is not left of the room");
        if (metrics.stageRect.width < metrics.statsRect.width * 3) problems.push("iPad portrait room is not at least three times wider than the status rail");
        if (metrics.statsRect.width < 148 || metrics.statsRect.width > 160) problems.push(`iPad portrait status rail width is outside 148–160px: ${metrics.statsRect.width}`);
        if (metrics.stageRect.height < 500) problems.push(`iPad portrait room is unexpectedly short: ${metrics.stageRect.height}px`);
        if (metrics.sidebarGroups.length !== 4) problems.push(`expected 4 sidebar groups, found ${metrics.sidebarGroups.length}`);
        for (const group of metrics.sidebarGroups) {
          if (group.display !== "flex" || group.direction !== "column") problems.push(`sidebar group ${group.name} is not a vertical section: ${group.display}/${group.direction}`);
        }
        for (const row of metrics.statRows) {
          if (row.labelTop == null || row.valueTop == null || row.meterTop == null) problems.push("a status row is missing its label, value, or meter");
          else if (Math.abs(row.labelTop - row.valueTop) > 8 || Math.abs(row.labelTop - row.meterTop) > 8) problems.push("a status row no longer keeps label, value, and horizontal meter on one line");
          if (row.meterWidth < 45) problems.push(`horizontal status meter is too narrow: ${row.meterWidth}px`);
        }
        if (metrics.combatLayout.groupDisplay !== "flex" || metrics.combatLayout.groupDirection !== "column" || metrics.combatLayout.attributesDisplay !== "flex" || metrics.combatLayout.attributesDirection !== "column") problems.push("combat section is not vertically stacked like the original sidebar");
      }
      if (viewport.name === "ipad-mini-landscape-1133x744" && metrics.stageRect.width < 600) problems.push(`iPad landscape room is too narrow: ${metrics.stageRect.width}px`);
      if (pageErrors.length) problems.push(`uncaught page errors: ${pageErrors.join(" | ")}`);

      await page.screenshot({
        path: path.join(outputDir, `${viewport.name}.png`),
        fullPage: false,
        animations: "disabled"
      });

      if (viewport.name.startsWith("ipad-mini-")) {
      // Exercise the actual build-mode UI on both iPad mini orientations.
      await page.locator("#decorate").evaluate(button => button.click());
      await page.locator(".decorate-tools").waitFor({ state: "visible", timeout: 5000 });
      const buildUi = await page.evaluate(() => {
        const root = document.querySelector(".decorate-tools");
        const tabs = [...document.querySelectorAll(".house-build-tabs [data-build-tab]")];
        const visiblePanel = [...document.querySelectorAll(".house-build-panel")].find(panel => getComputedStyle(panel).display !== "none");
        const rect = root?.getBoundingClientRect();
        return {
          tabCount: tabs.length,
          pointerEvents: root ? getComputedStyle(root).pointerEvents : "missing",
          flexDirection: root ? getComputedStyle(root).flexDirection : "missing",
          activeTab: tabs.find(tab => tab.getAttribute("aria-pressed") === "true")?.dataset.buildTab || null,
          visiblePanel: !!visiblePanel,
          panelWithinViewport: !!rect && rect.left >= -1 && rect.right <= window.innerWidth + 1 && rect.top >= -1 && rect.bottom <= window.innerHeight + 1
        };
      });
      if (buildUi.tabCount !== 4) problems.push("build UI expected 4 categories, found " + buildUi.tabCount);
      if (buildUi.pointerEvents !== "auto") problems.push("build UI is not touch-interactive: pointer-events=" + buildUi.pointerEvents);
      if (buildUi.flexDirection !== "column") problems.push("build dock must stack its header, categories and controls vertically");
      if (!buildUi.visiblePanel || !buildUi.panelWithinViewport) problems.push("build tool panel is missing or outside the viewport");
      for (const key of ["furniture", "structure", "floors", "space"]) {
        await page.locator('[data-build-tab="' + key + '"]').evaluate(button => button.click());
        const selected = await page.locator('[data-build-tab="' + key + '"]').getAttribute("aria-pressed");
        if (selected !== "true") problems.push("build category " + key + " did not activate");
      }
      await page.locator('[data-build-tab="space"]').evaluate(button => button.click());
      const newRoomButton = page.locator('button[aria-label="新房间房间"]');
      if (await newRoomButton.count()) await newRoomButton.evaluate(button => button.click());
      const roomSelect = page.locator("#houseRoomEditSelect");
      const roomCount = await roomSelect.locator("option").count();
      if (roomCount < 5) problems.push("new room was not added to the active floor selector");
      if (roomCount >= 5) {
        await roomSelect.selectOption({ index: roomCount - 1 });
        await page.locator("#houseWallStartX").fill("8.4");
        await page.locator("#houseWallStartZ").fill("-3.6");
        await page.locator("#houseWallEndX").fill("8.4");
        await page.locator("#houseWallEndZ").fill("3.6");
        await page.getByRole("button", { name: "绘制墙段" }).evaluate(button => button.click());
      }
      await page.locator('[data-build-tab="floors"]').click();
      const addFloorButton = page.getByRole("button", { name: "增建楼层" });
      if (await addFloorButton.count()) await addFloorButton.evaluate(button => button.click());
      const deleteFloorButton = page.locator("#deleteActiveFloorButton");
      if (await deleteFloorButton.count()) await deleteFloorButton.evaluate(button => button.click());
      if (await page.getByRole("button", { name: "2层" }).count()) problems.push("newly created floor was not removed by the floor deletion control");
      const fitButton = page.getByRole("button", { name: "适应房屋" });
      if (await fitButton.count()) await fitButton.evaluate(button => button.click());
      await page.screenshot({
        path: path.join(outputDir, viewport.name + "-build-mode.png"),
        fullPage: false,
        animations: "disabled"
      });
      }

      if (problems.length) failures.push(`${viewport.name}: ${problems.join("; ")}`);
      console.log(`${viewport.name}: ${problems.length ? "FAIL" : "PASS"} ${JSON.stringify(metrics)}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }

  if (failures.length) {
    console.error("\nViewport regression failures:\n" + failures.map(item => "- " + item).join("\n"));
    process.exitCode = 1;
  } else {
    console.log("\nAll viewport smoke checks passed.");
  }
})();
