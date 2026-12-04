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

      try {
        await page.waitForFunction(() => {
          const stage=document.querySelector(".stage");
          if(!stage||stage.hidden)return false;
          const rect=stage.getBoundingClientRect(),style=getComputedStyle(stage);
          return style.display!=="none"&&style.visibility!=="hidden"&&rect.width>0&&rect.height>0;
        }, null, {timeout:60000, polling:100});
      } catch (error) {
        const diagnostics = await page.evaluate(() => {
          const rect = element => { const r=element?.getBoundingClientRect(); return r ? {x:r.x,y:r.y,width:r.width,height:r.height,top:r.top,bottom:r.bottom} : null; };
          const style = element => { if(!element)return null; const s=getComputedStyle(element); return {display:s.display,visibility:s.visibility,opacity:s.opacity,position:s.position,height:s.height,minHeight:s.minHeight,overflow:s.overflow,gridTemplateRows:s.gridTemplateRows}; };
          const stage=document.querySelector('.stage'),app=document.querySelector('.app'),top=document.querySelector('.top'),footer=document.querySelector('footer.bottom');
          return {viewport:{width:innerWidth,height:innerHeight},stage:rect(stage),stageStyle:style(stage),app:rect(app),appStyle:style(app),top:rect(top),topStyle:style(top),footer:rect(footer),body:rect(document.body),html:rect(document.documentElement),classes:{body:document.body.className,stage:stage?.className,app:app?.className}};
        });
        console.error(`${viewport.name}: stage wait failed; pageErrors=${pageErrors.join(' | ')}; consoleErrors=${consoleErrors.join(' | ')}; layout=${JSON.stringify(diagnostics)}`);
        await page.screenshot({path:path.join(outputDir,viewport.name+'-stage-failure.png'),fullPage:true}).catch(()=>{});
        throw error;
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

      await page.screenshot({
        path: path.join(outputDir, `${viewport.name}.png`),
        fullPage: false,
        animations: "disabled"
      });

      if (viewport.name.startsWith("ipad-mini-")) {
      // Build tools are contextual now: the room exposes resize handles in edit mode,
      // while the action dock stays hidden until a scene object is selected.
      const decorateButton = page.locator("#decorate");
      await decorateButton.scrollIntoViewIfNeeded();
      try {
        await decorateButton.click({ timeout: 8000 });
      } catch (error) {
        const diagnostics = await page.evaluate(() => {
          const button = document.querySelector("#decorate");
          if (!button) return { missing: true, viewport: { width: innerWidth, height: innerHeight } };
          const rect = button.getBoundingClientRect(), style = getComputedStyle(button);
          const x = Math.max(0, Math.min(innerWidth - 1, rect.left + rect.width / 2));
          const y = Math.max(0, Math.min(innerHeight - 1, rect.top + rect.height / 2));
          const hit = document.elementFromPoint(x, y);
          const ancestors = [];
          for (let node = button; node && ancestors.length < 6; node = node.parentElement) {
            const s = getComputedStyle(node), r = node.getBoundingClientRect();
            ancestors.push({ tag: node.tagName, id: node.id, className: String(node.className || ""), rect: { left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height }, display:s.display, visibility:s.visibility, pointerEvents:s.pointerEvents, zIndex:s.zIndex, position:s.position });
          }
          return { viewport:{width:innerWidth,height:innerHeight}, button:{rect:{left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,width:rect.width,height:rect.height},disabled:button.disabled,display:style.display,visibility:style.visibility,pointerEvents:style.pointerEvents,position:style.position,zIndex:style.zIndex,mode:button.dataset.mode}, hit:{tag:hit?.tagName,id:hit?.id,className:String(hit?.className||"")}, ancestors, bodyClass:document.body.className, stageClass:document.querySelector(".stage")?.className };
        });
        console.error(`${viewport.name}: #decorate click failed; pageErrors=${pageErrors.join(" | ")}; consoleErrors=${consoleErrors.join(" | ")}; diagnostics=${JSON.stringify(diagnostics)}`);
        await page.screenshot({ path:path.join(outputDir, viewport.name + "-decorate-click-failure.png"), fullPage:true }).catch(()=>{});
        throw error;
      }
      const furnishingMode = await page.evaluate(() => ({
        mode: window.ArdayInteractionMode?.mode,
        canFurniture: window.ArdayInteractionMode?.can("furniture"),
        canArchitecture: window.ArdayInteractionMode?.can("architecture"),
        canGameplay: window.ArdayInteractionMode?.can("gameplay"),
        moveFurniture: window.ArdayInteractionMode?.can("moveFurniture"),
        rotateFurniture: window.ArdayInteractionMode?.can("rotateFurniture"),
        purchaseFurniture: window.ArdayInteractionMode?.can("purchaseFurniture"),
        removeFurniture: window.ArdayInteractionMode?.can("removeFurniture"),
        moveWall: window.ArdayInteractionMode?.can("moveWall"),
        createWall: window.ArdayInteractionMode?.can("createWall")
      }));
      if (furnishingMode.mode !== "furnishing" || !furnishingMode.canFurniture || furnishingMode.canArchitecture || furnishingMode.canGameplay || !furnishingMode.moveFurniture || !furnishingMode.rotateFurniture || !furnishingMode.purchaseFurniture || !furnishingMode.removeFurniture || furnishingMode.moveWall || furnishingMode.createWall) {
        problems.push("furnishing mode permissions are not exclusive: " + JSON.stringify(furnishingMode));
      }
      await decorateButton.click({ timeout: 5000 });
      const buildMode = await page.evaluate(() => ({
        mode: window.ArdayInteractionMode?.mode,
        canFurniture: window.ArdayInteractionMode?.can("furniture"),
        canArchitecture: window.ArdayInteractionMode?.can("architecture"),
        canGameplay: window.ArdayInteractionMode?.can("gameplay"),
        moveWall: window.ArdayInteractionMode?.can("moveWall"),
        createWall: window.ArdayInteractionMode?.can("createWall"),
        demolishWall: window.ArdayInteractionMode?.can("demolishWall"),
        extendFloor: window.ArdayInteractionMode?.can("extendFloor"),
        demolishFloor: window.ArdayInteractionMode?.can("demolishFloor"),
        moveFurniture: window.ArdayInteractionMode?.can("moveFurniture"),
        rotateFurniture: window.ArdayInteractionMode?.can("rotateFurniture"),
        purchaseFurniture: window.ArdayInteractionMode?.can("purchaseFurniture"),
        removeFurniture: window.ArdayInteractionMode?.can("removeFurniture")
      }));
      if (buildMode.mode !== "build" || buildMode.canFurniture || !buildMode.canArchitecture || buildMode.canGameplay || !buildMode.moveWall || !buildMode.createWall || !buildMode.demolishWall || !buildMode.extendFloor || !buildMode.demolishFloor || buildMode.moveFurniture || buildMode.rotateFurniture || buildMode.purchaseFurniture || buildMode.removeFurniture) {
        problems.push("build mode permissions are not exclusive: " + JSON.stringify(buildMode));
      }
      try {
        await page.locator(".house-resize-handle").first().waitFor({ state: "visible", timeout: 8000 });
      } catch (error) {
        const diagnostics = await page.evaluate(() => ({
          mode: window.ArdayInteractionMode?.mode,
          buttonMode: document.querySelector("#decorate")?.dataset.mode,
          stageClass: document.querySelector(".stage")?.className,
          canvas: (() => { const c=document.querySelector(".stage canvas"); if(!c)return null; const r=c.getBoundingClientRect(); return {width:c.width,height:c.height,rect:{x:r.x,y:r.y,width:r.width,height:r.height}}; })(),
          status: document.querySelector(".stage .three-status")?.textContent || null,
          handles: [...document.querySelectorAll(".house-resize-handle")].map(h=>({display:getComputedStyle(h).display,visibility:getComputedStyle(h).visibility,rect:(()=>{const r=h.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()})),
          stageRect: (()=>{const r=document.querySelector(".stage").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()
        }));
        console.error(`${viewport.name}: build handles not visible; pageErrors=${pageErrors.join(" | ")}; consoleErrors=${consoleErrors.join(" | ")}; diagnostics=${JSON.stringify(diagnostics)}`);
        throw error;
      }
      const buildUi = await page.evaluate(() => {
        const handles = [...document.querySelectorAll(".house-resize-handle")];
        const visibleHandles = handles.filter(button => getComputedStyle(button).display !== "none");
        const dock = document.querySelector(".decorate-tools");
        const structureTools = document.querySelector(".house-structure-context-tools");
        const furnitureTools = document.querySelector(".house-furniture-context-tools");
        return {
          resizeHandleCount: visibleHandles.length,
          dockHidden: !!dock && getComputedStyle(dock).display === "none",
          structureToolsHidden: !!structureTools && structureTools.hidden,
          furnitureToolsHidden: !!furnitureTools && furnitureTools.hidden,
          buildTitleRemoved: !document.querySelector(".house-build-header strong")
        };
      });
      if (buildUi.resizeHandleCount !== 4) problems.push("edit mode expected four visible room-edge resize handles, found " + buildUi.resizeHandleCount);
      if (!buildUi.dockHidden) problems.push("the standalone build dock should remain hidden until a scene object is selected");
      if (!buildUi.structureToolsHidden || !buildUi.furnitureToolsHidden) problems.push("context actions should remain hidden before a scene selection");
      if (!buildUi.buildTitleRemoved) problems.push("the standalone build menu title is still present");
      await decorateButton.click({ timeout: 5000 });
      const normalMode = await page.evaluate(() => ({
        mode: window.ArdayInteractionMode?.mode,
        canFurniture: window.ArdayInteractionMode?.can("furniture"),
        canArchitecture: window.ArdayInteractionMode?.can("architecture"),
        canGameplay: window.ArdayInteractionMode?.can("gameplay")
      }));
      if (normalMode.mode !== "normal" || normalMode.canFurniture || normalMode.canArchitecture || !normalMode.canGameplay) {
        problems.push("normal mode permissions are not exclusive: " + JSON.stringify(normalMode));
      }
    }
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
