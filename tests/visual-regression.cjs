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
      const pageErrors = [], consoleErrors = [];
      page.on("pageerror", error => pageErrors.push(error.message));
      page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });

      const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
      if (!response || !response.ok()) {
        failures.push(`${viewport.name}: navigation failed (${response?.status() ?? "no response"})`);
        await page.close();
        continue;
      }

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

      if (viewport.name === "desktop-1440x900") {
        const beforeReload = await page.evaluate(() => {
          const raw = localStorage.getItem("arday-save-v3");
          if (!raw) return { ok: false, reason: "main save is missing" };
          const state = JSON.parse(raw), house = state.house;
          if (!house || !Array.isArray(house.floors)) return { ok: false, reason: "house floors are missing" };
          const fingerprint = value => JSON.stringify({
            floors: (value.house.floors || []).map(floor => ({
              id: floor.id,
              elevation: floor.elevation,
              rooms: (floor.rooms || []).map(room => room.id).sort(),
              walls: (floor.wallSegments || []).map(segment => [segment.id, segment.start, segment.end]).sort((a,b) => String(a[0]).localeCompare(String(b[0]))),
              surfaces: (floor.floorSurfaces || []).map(surface => [surface.id, !!surface.suppressedByUser, surface.polygon]).sort((a,b) => String(a[0]).localeCompare(String(b[0])))
            })),
            stairs: (value.house.stairs || []).map(stair => [stair.id, stair.lowerFloorId, stair.upperFloorId, stair.lowerRoomId, stair.upperRoomId]).sort((a,b) => String(a[0]).localeCompare(String(b[0]))),
            furniture: (value.placed || []).map(item => [item.id, item.room, item.x, item.y, item.z, item.rotation, item.wallSide, item.wallOffset]).sort((a,b) => String(a[0]).localeCompare(String(b[0])))
          });
          const metadata = { id: house.metadata?.id, name: house.metadata?.name, version: house.metadata?.version };
          return { ok: true, metadata, fingerprint: fingerprint(state) };
        });
        if (!beforeReload.ok) {
          problems.push("save/reload acceptance could not read the main save: " + beforeReload.reason);
        } else {
          await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
          await page.waitForTimeout(2500);
          const afterReload = await page.evaluate(() => {
            const raw = localStorage.getItem("arday-save-v3");
            if (!raw) return { ok: false, reason: "main save disappeared after reload" };
            const state = JSON.parse(raw);
            const fingerprint = value => JSON.stringify({
              floors: (value.house?.floors || []).map(floor => ({
                id: floor.id,
                elevation: floor.elevation,
                rooms: (floor.rooms || []).map(room => room.id).sort(),
                walls: (floor.wallSegments || []).map(segment => [segment.id, segment.start, segment.end]).sort((a,b) => String(a[0]).localeCompare(String(b[0]))),
                surfaces: (floor.floorSurfaces || []).map(surface => [surface.id, !!surface.suppressedByUser, surface.polygon]).sort((a,b) => String(a[0]).localeCompare(String(b[0])))
              })),
              stairs: (value.house?.stairs || []).map(stair => [stair.id, stair.lowerFloorId, stair.upperFloorId, stair.lowerRoomId, stair.upperRoomId]).sort((a,b) => String(a[0]).localeCompare(String(b[0]))),
              furniture: (value.placed || []).map(item => [item.id, item.room, item.x, item.y, item.z, item.rotation, item.wallSide, item.wallOffset]).sort((a,b) => String(a[0]).localeCompare(String(b[0])))
            });
            return {
              ok: true,
              metadata: { id: state.house?.metadata?.id, name: state.house?.metadata?.name, version: state.house?.metadata?.version },
              fingerprint: fingerprint(state),
              floors: state.house?.floors?.length || 0
            };
          });
          if (!afterReload.ok) problems.push("save/reload acceptance failed: " + afterReload.reason);
          else {
            if (JSON.stringify(afterReload.metadata) !== JSON.stringify(beforeReload.metadata)) problems.push("house metadata identity or version changed across browser refresh");
            if (afterReload.fingerprint !== beforeReload.fingerprint) problems.push("walls, floors, rooms, stairs, floor surfaces, or furniture changed across browser refresh");
            if (!afterReload.floors) problems.push("no floors were restored after browser refresh");
          }
        }
      }

      await page.screenshot({
        path: path.join(outputDir, `${viewport.name}.png`),
        fullPage: false,
        animations: "disabled"
      });

      if (viewport.name.startsWith("ipad-mini-")) {
      // Build tools are contextual now: the room exposes resize handles in edit mode,
      // while the action dock stays hidden until a scene object is selected.
      await page.evaluate(() => document.querySelector("#decorate")?.click());
      await page.waitForTimeout(150);
      const decorateUi = await page.evaluate(() => {
        const dock = document.querySelector(".decorate-tools"), style = dock ? getComputedStyle(dock) : null;
        return {
          mode: document.querySelector("#decorate")?.dataset.mode,
          buildHandlesHidden: [...document.querySelectorAll(".house-resize-handle")].every(button => getComputedStyle(button).display === "none"),
          dockPosition: style?.position,
          dockTop: style?.top,
          dockBottom: style?.bottom,
          dockMaxHeight: style?.maxHeight,
          dockOverflowY: style?.overflowY,
          dockFlexWrap: style?.flexWrap,
          dockBackground: style?.backgroundColor,
          dockButtonCount: dock?.querySelectorAll('button').length
        };
      });
      if (decorateUi.mode !== "decorate" || !decorateUi.buildHandlesHidden) problems.push("furnishing mode must not expose architectural resize handles");
      if (decorateUi.dockPosition !== "absolute" || decorateUi.dockTop !== "auto" || decorateUi.dockBottom === "auto" || decorateUi.dockOverflowY !== "visible" || decorateUi.dockFlexWrap !== "nowrap" || decorateUi.dockButtonCount !== 2 || decorateUi.dockBackground !== "rgba(0, 0, 0, 0)") problems.push("furnishing tools must be a transparent bottom-right dock with only rotate and delete icons");

      await page.evaluate(() => document.querySelector("#decorate")?.click());
      await page.waitForTimeout(250);
      const buildUi = await page.evaluate(() => {
        document.querySelector(".furniture-hotspot")?.click();
        const handles = [...document.querySelectorAll(".house-resize-handle")];
        const visibleHandles = handles.filter(button => getComputedStyle(button).display !== "none");
        const dock = document.querySelector(".decorate-tools");
        const structureTools = document.querySelector(".house-structure-context-tools");
        const furnitureTools = document.querySelector(".house-furniture-context-tools");
        return {
          mode: document.querySelector("#decorate")?.dataset.mode,
          resizeHandleCount: visibleHandles.length,
          dockHidden: !!dock && getComputedStyle(dock).display === "none",
          structureToolsHidden: !!structureTools && structureTools.hidden,
          furnitureToolsHidden: !!furnitureTools && furnitureTools.hidden,
          buildTitleRemoved: !document.querySelector(".house-build-header strong")
        };
      });
      if (buildUi.mode !== "build") problems.push("the second mode transition should enter build mode");
      if (buildUi.resizeHandleCount !== 4) problems.push("build mode expected four visible room-edge resize handles, found " + buildUi.resizeHandleCount);
      if (!buildUi.dockHidden) problems.push("the contextual dock should remain hidden until a structural object is selected");
      if (!buildUi.structureToolsHidden || !buildUi.furnitureToolsHidden) problems.push("context actions should remain hidden before a structural selection");
      if (!buildUi.buildTitleRemoved) problems.push("the standalone build menu title is still present");

      const stageBox = await page.locator(".stage").boundingBox();
      if (stageBox) {
        const cx = stageBox.x + stageBox.width * .52, cy = stageBox.y + stageBox.height * .52;
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        await page.mouse.move(cx + Math.min(92, stageBox.width * .12), cy + Math.min(38, stageBox.height * .08), { steps: 8 });
        await page.mouse.up();
        await page.waitForTimeout(350);
        await page.screenshot({
          path: path.join(outputDir, `${viewport.name}-build-orbit.png`),
          fullPage: false,
          animations: "disabled"
        });
      }
      const clippedGridCheck = await page.evaluate(() => {
        const polygon = [[0,0],[6,0],[6,2],[2,2],[2,6],[0,6]];
        const segments = window.ArdayHouseEditor.gridSegments([polygon], 1);
        const inside = point => {
          let hit = false;
          for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
            const a=polygon[i],b=polygon[j];
            if ((a[1]>point[1]) !== (b[1]>point[1]) &&
                point[0] < (b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]) hit=!hit;
          }
          return hit;
        };
        return segments.every(([a,b]) => inside([(a[0]+b[0])/2,(a[1]+b[1])/2]));
      });
      if (!clippedGridCheck) problems.push("build grid crossed outside a concave room boundary");
      if (pageErrors.length) problems.push(`uncaught page errors after build/orbit interaction: ${pageErrors.join(" | ")}`);
    }
      if (problems.length) failures.push(`${viewport.name}: ${problems.join("; ")}`);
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
