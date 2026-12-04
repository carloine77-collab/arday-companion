const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const game = fs.readFileSync("assets/js/game.js", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const serviceWorker = fs.readFileSync("service-worker.js", "utf8");

test("deselecting furniture is null-safe", () => {
  assert.match(game, /function selectFurniture\(item\)\{[^}]*rotateFurnitureButton\.disabled=!item\|\|!!item\.wallAxis;removeFurnitureButton\.disabled=!item\?\.owned;/);
});

test("build mode uses one direct interaction panel instead of four tool tabs", () => {
  assert.doesNotMatch(game, /house-build-tabs|buildPanelTitles|const buildPanels=/);
  assert.match(game, /buildPanel\.append\(roomEditSelect,createRoomButton,floorTools,createFloorButton/);
  assert.match(game, /wall extension is performed by dragging the wall itself/);
});

test("daylight beam intensity is reduced to avoid a blown-out floor patch", () => {
  assert.match(game, /sunStrength\*\.055/);
});

test("service worker parses and is explicitly cache-busted on registration", () => {
  assert.doesNotThrow(() => new vm.Script(serviceWorker, { filename: "service-worker.js" }));
  assert.match(index, /serviceWorker\.register\("\.\/service-worker\.js\?v=20261204-build-mode-direct1"/);
});
