const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const game = fs.readFileSync("assets/js/game.js", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const serviceWorker = fs.readFileSync("service-worker.js", "utf8");

test("deselecting furniture is null-safe and contextual controls are hidden", () => {
  assert.match(game, /function selectFurniture\(item\)\{[^}]*rotateFurnitureButton\.disabled=!item\|\|!!item\.wallAxis;removeFurnitureButton\.disabled=!item\?\.owned;rotateFurnitureButton\.hidden=!item;removeFurnitureButton\.hidden=!item\?\.owned;/);
});

test("build mode uses a compact scene-first toolbar instead of four tool tabs", () => {
  assert.doesNotMatch(game, /house-build-tabs|buildPanelTitles|const buildPanels=/);
  assert.doesNotMatch(game, /activateBuildTab/, "removed tab initializer must not block 3D startup");
  assert.match(game, /buildHeader\.replaceChildren\(buildTitle,floorTools,createFloorButton,deleteFloorButton,createStairButton,buildUndoButton,buildRedoButton/);
  assert.match(game, /const floorTools=document\.createElement\('select'\)/);
  assert.doesNotMatch(game, /buildPanel\.append\(floorTools/);
  assert.doesNotMatch(game, /buildPanel\.append\([^;]*(?:createRoomButton|drawWallButton|wallStartX|splitRoomButton)/);
  assert.match(game, /if\(decorating&&stairPlacementPending&&roomMode!=='hall'\)/);
  assert.match(game, /createStaircase\(activeFloorId,room\.id,\[floorHit\.point\.x,0,floorHit\.point\.z\]\)/);
});

test("new room architecture inherits explicit legacy finishes without overriding the original floor material", () => {
  assert.match(game, /const finishKey=room\.legacySceneKey\|\|room\.id,finish=s\.roomFinishes\?\.\[finishKey\]/);
  assert.match(game, /applyFloorToRoom\(root,finish\?\.floor\|\|null\)/);
  assert.match(game, /applyWallpaperToRoom\(root,finish\?\.wallpaper\|\|'buy-wallpaper-warm-white'\)/);
  assert.match(game, /finish\.floor=typeof finish\.floor==='string'&&finish\.floor\.startsWith\('buy-floor-'\)&&finish\.floor!=='buy-floor-oak-plank'\?finish\.floor:null/);
});

test("window daylight preserves a soft low-opacity projection without the hard additive rectangle", () => {
  const start = game.indexOf("function addWindowSun(");
  const end = game.indexOf("function updateDaylight(", start);
  assert.ok(start >= 0 && end > start, "window daylight functions must exist");
  const windowLighting = game.slice(start, end);
  assert.match(windowLighting, /new T\.ShaderMaterial/);
  assert.match(windowLighting, /blending:T\.NormalBlending/);
  assert.match(windowLighting, /beam\.rotation\.x=-Math\.PI\/2/);
  assert.doesNotMatch(windowLighting, /blending:T\.AdditiveBlending/);
  assert.match(windowLighting, /radial=exp\(/);
  assert.match(game, /w\.beam\.material\.uniforms\.sunStrength\.value=strength/);
});

test("floor slab cutout pieces retain the architectural floor role", () => {
  assert.match(game, /const add=\(x,z,w,d\)=>\{if\(w>\.02&&d>\.02\)buildArchitecturalBox\(group,\{id:record\.id,center:\[x,cy,z\],size:\[w,thick,d\]\},material,role\)\}/);
});

test("floor finish is applied to slab child meshes, not the non-rendering group", () => {
  assert.match(game, /floorMesh\.traverse\(object=>\{\s*if\(!object\.isMesh\|\|object\.userData\.architecturalRole!==['"]floor-slab['"]\)return;\s*object\.material=material;/);
});

test("floor slab child meshes receive static-room shadows", () => {
  assert.match(game, /insideFloorSlab=false/);
  assert.match(game, /room\.userData\.floorMesh===node/);
  assert.match(game, /o\.receiveShadow=opaque&&insideFloorSlab/);
});

test("furniture shader and shadow setup excludes transparent and contact-shadow overlays", () => {
  assert.match(game, /if\(!opaque\|\|object\.userData\.inkOutline\|\|object\.userData\.windowScenery\)\{object\.castShadow=false;object\.receiveShadow=false;return\}/);
  assert.match(game, /object\.userData\.furnitureContactShadow/);
});

test("service worker parses and is explicitly cache-busted on registration", () => {
  assert.doesNotThrow(() => new vm.Script(serviceWorker, { filename: "service-worker.js" }));
  assert.match(index, /serviceWorker\.register\("\.\/service-worker\.js\?v=20261204-scene-build-redesign1"/);
});
