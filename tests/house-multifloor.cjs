const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const context = { console, Date, Math, JSON };
context.window = context;
vm.createContext(context);
for (const file of ["assets/js/house-topology.js", "assets/js/house-data.js", "assets/js/house-editor.js"]) {
  const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
  vm.runInContext(source, context, { filename: file });
}

function createLegacyState() {
  return {
    placed: [
      { id: "legacy-sofa", name: "沙发", room: "living", x: -2.5, y: 0, z: 0.3 },
      { id: "legacy-window", name: "窗户", room: "living", x: -2.7, y: 1.8, z: -3.9, wallSide: "back", wallOffset: -2.7 }
    ],
    house: {}
  };
}

test("service worker shell remains valid JavaScript", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "service-worker.js"), "utf8");
  assert.doesNotThrow(() => new vm.Script(source));
});

test("legacy save migration preserves first-floor rooms and placed objects", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  assert.equal(house.schemaVersion, 6);
  assert.equal(house.floors.length, 1);
  assert.deepEqual(
    Array.from(house.floors[0].rooms, room => room.legacySceneKey).sort(),
    ["bathroom", "bedroom", "kitchen", "living"]
  );
  assert.equal(house.objects.some(item => item.id === "legacy-sofa" && item.roomId === "living"), true);
  assert.equal(state.placed.length, 2);
});

test("second, third and additional floors are generated with linked rooms and valid elevations", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  const second = house.floors.find(floor => floor.name === "2层");
  assert.ok(second);
  assert.equal(second.rooms.length, 4);
  assert.ok(second.elevation > house.floors[0].elevation);

  assert.equal(editor.createFloor(second.id).ok, true);
  const third = house.floors.find(floor => floor.name === "3层");
  assert.ok(third);
  assert.equal(third.rooms.length, 4);
  assert.ok(third.elevation > second.elevation);
  assert.equal(editor.createFloor(third.id).ok, true);
  const fourth = house.floors.find(floor => floor.name === "4层");
  assert.ok(fourth);
  assert.equal(fourth.rooms.length, 4);
  assert.ok(fourth.elevation > third.elevation);
  assert.equal(editor.validate().ok, true);
});

test("stair creation cuts the upper slab and exposes reciprocal traversal routes", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  const second = house.floors.find(floor => floor.name === "2层");
  const result = editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6);
  assert.equal(result.ok, true);

  const stair = house.stairs[0];
  assert.ok(stair);
  // Editor commits replace nested house records with cloned snapshots.
  // Resolve the upper floor again after the commit instead of retaining a stale room reference.
  const currentSecond = house.floors.find(floor => floor.id === second.id);
  const upperRoom = currentSecond.rooms.find(room => room.legacySceneKey === "living");
  const upperSlab = currentSecond.floorSlabs.find(slab => slab.roomId === upperRoom.id);
  assert.equal(upperSlab.openings.some(opening => opening.stairId === stair.id), true);

  const up = editor.traverseStair(stair.id, "up");
  const down = editor.traverseStair(stair.id, "down");
  assert.equal(up.ok, true);
  assert.equal(up.floorId, second.id);
  assert.equal(down.ok, true);
  assert.equal(down.floorId, "floor-1");
  assert.equal(editor.validate().ok, true);
});


test("room splitting accepts an explicit off-center world coordinate", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const result = editor.splitRoom("living", "x", -1.5);
  assert.equal(result.ok, true);
  const rooms = house.floors[0].rooms.filter(room => room.legacySceneKey === "living");
  assert.equal(rooms.length, 2);
  const widths = rooms.map(room => room.footprint.width).sort((a, b) => a - b);
  assert.ok(Math.abs(widths[0] - 3.9) < 0.001);
  assert.ok(Math.abs(widths[1] - 6.9) < 0.001);
  assert.equal(editor.validate().ok, true);
});

test("stair placement rejects overlapping stair footprints across rooms on one floor", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  const collision = editor.createStaircase("floor-1", "bathroom", [0, 0, 0], 1.2, 3.6);
  assert.equal(collision.ok, false);
  assert.match(collision.reason, /重叠/);
  assert.equal(house.stairs.length, 1);
  assert.equal(editor.validate().ok, true);
});


test("stair direction and dimensions update the opening and traversal route", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  const created = editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6);
  assert.equal(created.ok, true);
  const stairId = house.stairs[0].id;
  const changed = editor.updateStaircase(stairId, { direction: 90, width: 1.5, run: 4.2 });
  assert.equal(changed.ok, true);
  const stair = house.stairs.find(item => item.id === stairId);
  assert.equal(stair.direction, 90);
  assert.equal(stair.width, 1.5);
  assert.equal(stair.run, 4.2);
  const upper = house.floors.find(floor => floor.id === stair.upperFloorId);
  const slab = upper.floorSlabs.find(item => item.roomId === stair.upperRoomId);
  const opening = slab.openings.find(item => item.stairId === stair.id);
  assert.ok(opening);
  assert.ok(Math.abs(opening.size[0] - Math.min(4.2 * 0.58, 2.25)) < 0.001);
  assert.ok(Math.abs(opening.size[1] - 1.78) < 0.001);
  const route = editor.traverseStair(stair.id, "up");
  const reverseRoute = editor.traverseStair(stair.id, "down");
  assert.ok(route.target[0] < 0);
  assert.deepEqual(Array.from(route.start), Array.from(reverseRoute.target));
  assert.deepEqual(Array.from(route.target), Array.from(reverseRoute.start));
  assert.equal(editor.validate().ok, true);
});

test("deleting a stair restores its upper floor slab and is undoable", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  const stair = house.stairs[0];
  const upper = house.floors.find(floor => floor.id === stair.upperFloorId);
  const upperRoomId = stair.upperRoomId;
  const slab = upper.floorSlabs.find(item => item.roomId === upperRoomId);
  assert.equal(slab.openings.some(item => item.stairId === stair.id), true);
  const stairId = stair.id, upperFloorId = upper.id;
  assert.equal(editor.deleteStaircase(stairId).ok, true);
  assert.equal(house.stairs.length, 0);
  let currentSlab = house.floors.find(floor => floor.id === upperFloorId).floorSlabs.find(item => item.roomId === upperRoomId);
  assert.equal(currentSlab.openings.some(item => item.stairId === stairId), false);
  assert.equal(editor.undo().ok, true);
  assert.equal(house.stairs.length, 1);
  currentSlab = house.floors.find(floor => floor.id === upperFloorId).floorSlabs.find(item => item.roomId === upperRoomId);
  assert.equal(currentSlab.openings.some(item => item.stairId === stairId), true);
  assert.equal(editor.redo().ok, true);
  assert.equal(house.stairs.length, 0);
  assert.equal(editor.validate().ok, true);
});


test("free wall segments preserve chosen endpoints and reject crossing walls", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const room = house.floors[0].rooms.find(item => item.id === "living");
  const added = editor.addWallSegment(room.id, [0, -3.8], [0, 3.8]);
  assert.equal(added.ok, true);
  const custom = house.floors[0].walls.find(wall => wall.roomId === room.id && wall.side === "custom");
  assert.ok(custom);
  assert.deepEqual(Array.from(custom.segments[0].start), [0, -3.8]);
  assert.deepEqual(Array.from(custom.segments[0].end), [0, 3.8]);
  const crossing = editor.addWallSegment(room.id, [-2, 0], [2, 0]);
  assert.equal(crossing.ok, false);
  assert.match(crossing.reason, /交叉/);
  assert.equal(house.floors[0].walls.filter(wall => wall.roomId === room.id && wall.side === "custom").length, 1);
  assert.equal(editor.undo().ok, true);
  assert.equal(house.floors[0].walls.some(wall => wall.roomId === room.id && wall.side === "custom"), false);
  assert.equal(editor.redo().ok, true);
  assert.equal(house.floors[0].walls.some(wall => wall.roomId === room.id && wall.side === "custom"), true);
});


test("custom wall segments can be edited and removed with history support", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const room = house.floors[0].rooms.find(item => item.id === "living");
  assert.equal(editor.addWallSegment(room.id, [0, -3.8], [0, 3.8]).ok, true);
  const wall = house.floors[0].walls.find(item => item.roomId === room.id && item.side === "custom");
  const wallId = wall.id;
  assert.equal(editor.updateWallSegment(wallId, [1, -3.8], [1, 3.8]).ok, true);
  const updatedWall = house.floors[0].walls.find(item => item.id === wallId);
  assert.equal(updatedWall.segments[0].center[0], 1);
  assert.equal(editor.deleteWallSegment(wallId).ok, true);
  assert.equal(house.floors[0].walls.some(item => item.id === wallId), false);
  assert.equal(editor.undo().ok, true);
  assert.equal(house.floors[0].walls.some(item => item.id === wallId), true);
  assert.equal(editor.validate().ok, true);
});


test("generated room walls can be removed, disappear from topology, and be restored by undo", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const wall = house.floors[0].walls.find(item => item.roomId === "living" && item.side === "back");
  assert.ok(wall);
  const wallId = wall.id;
  assert.equal(editor.deleteWallSegment(wallId).ok, true);
  assert.equal(state.placed.some(item => item.id === "legacy-window"), false);
  assert.equal(house.floors[0].walls.some(item => item.id === wallId), false);
  assert.equal(house.floors[0].topology.edges.some(edge => edge.wallIds.includes(wallId)), false);
  assert.equal(editor.undo().ok, true);
  assert.equal(state.placed.some(item => item.id === "legacy-window"), true);
  assert.equal(house.floors[0].walls.find(item => item.id === wallId).suppressedByUser, undefined);
  assert.equal(house.floors[0].topology.edges.some(edge => edge.wallIds.includes(wallId)), true);
});


test("free wall placement rejects intersections with placed furniture", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const result = editor.addWallSegment("living", [-2.5, -1], [-2.5, 1]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /家具/);
  assert.equal(house.floors[0].walls.some(wall => wall.side === "custom"), false);
});


test("room split refuses to discard custom wall geometry", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.addWallSegment("living", [1, -2], [1, 2]).ok, true);
  const result = editor.splitRoom("living", "x", 0);
  assert.equal(result.ok, false);
  assert.match(result.reason, /自定义墙段/);
  assert.equal(house.floors[0].walls.filter(wall => wall.roomId === "living" && wall.side === "custom").length, 1);
});

test("room merge preserves custom walls from both adjacent rooms", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createRoom("floor-1", "甲室", [0, 0, 0], 6, 6).ok, true);
  const first = house.floors[0].rooms.find(room => room.name === "甲室");
  assert.equal(editor.createRoom("floor-1", "乙室", [6, 0, 0], 6, 6).ok, true);
  const second = house.floors[0].rooms.find(room => room.name === "乙室");
  assert.equal(editor.addWallSegment(second.id, [6, -2], [6, 2]).ok, true);
  assert.equal(editor.mergeRooms(first.id, second.id).ok, true);
  const preserved = house.floors[0].walls.find(wall => wall.side === "custom" && wall.roomId === first.id);
  assert.ok(preserved);
  assert.deepEqual(Array.from(preserved.segments[0].start), [6, -2]);
  assert.equal(editor.validate().ok, true);
});

test("resizing a room cannot strand a custom wall outside its new bounds", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.addWallSegment("living", [4.8, -2], [4.8, 2]).ok, true);
  const result = editor.resizeEdge("living", "right", -1.2);
  assert.equal(result.ok, false);
  assert.match(result.reason, /自定义墙段/);
  assert.equal(editor.validate().ok, true);
});

test("wall endpoint inputs reject blank numeric values instead of coercing them to zero", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const result = editor.addWallSegment("living", ["", "0"], ["1", "2"]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /有效数字/);
  assert.equal(house.floors[0].walls.some(wall => wall.side === "custom"), false);
});


test("floor deletion is top-down, guarded, and undoable", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  const second = house.floors.find(floor => floor.name === "2层");
  assert.equal(editor.createFloor(second.id).ok, true);
  const third = house.floors.find(floor => floor.name === "3层");
  assert.equal(editor.deleteFloor(second.id).ok, false);
  assert.equal(editor.deleteFloor(third.id).ok, true);
  assert.equal(house.floors.some(floor => floor.id === third.id), false);
  assert.equal(editor.undo().ok, true);
  assert.equal(house.floors.some(floor => floor.id === third.id), true);
  assert.equal(editor.redo().ok, true);
  assert.equal(house.floors.some(floor => floor.id === third.id), false);
  assert.equal(editor.validate().ok, true);
});

test("floor deletion refuses to orphan placed furniture or connected stairs", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  const second = house.floors.find(floor => floor.name === "2层");
  state.placed.push({ id: "upper-sofa", name: "沙发", room: second.rooms[0].id, x: 7, y: 0, z: 0 });
  assert.equal(editor.deleteFloor(second.id).ok, false);
  state.placed.pop();
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  assert.equal(editor.deleteFloor(second.id).ok, false);
  const stairId = house.stairs[0].id;
  assert.equal(editor.deleteStaircase(stairId).ok, true);
  assert.equal(editor.deleteFloor(second.id).ok, true);
  assert.equal(house.floors.length, 1);
  assert.equal(editor.validate().ok, true);
});

test("house supports up to eight floors and rejects a ninth", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  let topId = "floor-1";
  for (let count = 2; count <= 8; count++) {
    assert.equal(editor.createFloor(topId).ok, true);
    topId = house.floors.find(floor => floor.name === count + "层").id;
  }
  assert.equal(house.floors.length, 8);
  assert.equal(editor.createFloor(topId).ok, false);
  assert.equal(editor.validate().ok, true);
});


test("custom wall edits cannot move a wall through a connected staircase", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  assert.equal(editor.addWallSegment("living", [3, -2], [3, 2]).ok, true);
  const wall = house.floors[0].walls.find(item => item.side === "custom");
  const result = editor.updateWallSegment(wall.id, [0, -2], [0, 2]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /楼梯结构/);
  assert.equal(editor.validate().ok, true);
});

test("serialized multi-floor house round-trip preserves stair openings and custom walls", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  assert.equal(editor.addWallSegment("living", [3, -2], [3, 2]).ok, true);
  const restoredState = JSON.parse(JSON.stringify(state));
  const restoredHouse = context.ArdayHouseData.migrate(restoredState);
  assert.equal(restoredHouse.schemaVersion, 6);
  assert.equal(restoredHouse.stairs.length, 1);
  const upper = restoredHouse.floors.find(floor => floor.id === restoredHouse.stairs[0].upperFloorId);
  const slab = upper.floorSlabs.find(item => item.roomId === restoredHouse.stairs[0].upperRoomId);
  assert.ok(slab.openings.some(opening => opening.stairId === restoredHouse.stairs[0].id));
  assert.equal(upper.walls.filter(wall => wall.side === "custom").length, 0);
  assert.equal(restoredHouse.floors[0].walls.filter(wall => wall.side === "custom").length, 1);
  assert.equal(context.ArdayHouseEditor.create(restoredHouse, restoredState.placed).validate().ok, true);
});


test("grouped wall drags report only the affected room for incremental rendering", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const events = [];
  const editor = context.ArdayHouseEditor.create(house, state.placed, event => events.push(event));
  editor.beginGroup();
  assert.equal(editor.moveWall("living", "right", 5.7).ok, true);
  assert.equal(events.at(-1).preview, true);
  assert.deepEqual(Array.from(events.at(-1).affectedRoomIds), ["living"]);
  editor.endGroup();
  assert.equal(events.at(-1).label, "group-commit");
  assert.equal(events.at(-1).operationLabel, "resize-room-edge");
  assert.deepEqual(Array.from(events.at(-1).affectedRoomIds), ["living"]);
});


test("room resizing cannot shrink through a stair footprint", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  const result = editor.resizeEdge("living", "right", -5.1);
  assert.equal(result.ok, false);
  assert.match(result.reason, /挤压楼梯/);
  assert.equal(editor.validate().ok, true);
});

test("moving furniture into a stair footprint is rejected", () => {
  const state = createLegacyState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  const item = state.placed.find(entry => entry.room === "living" && !entry.wallSide);
  assert.ok(item);
  const result = editor.moveObject(item.id, { x: 0, z: 0 });
  assert.equal(result.ok, false);
  assert.match(result.reason, /楼梯结构/);
  assert.equal(editor.validate().ok, true);
});


test("shared topology deduplicates coincident edges and maintains reciprocal adjacency",()=>{const graph=context.ArdayHouseTopology.build({walls:[{id:"a",roomId:"r1",side:"custom",segments:[{start:[0,0],end:[4,0]}]},{id:"b",roomId:"r2",side:"custom",segments:[{start:[4,0],end:[0,0]}]}]});assert.equal(graph.nodes.length,2);assert.equal(graph.edges.length,1);assert.deepEqual(Array.from(graph.edges[0].roomIds).sort(),["r1","r2"]);assert.equal(graph.adjacency.every(n=>n.neighbors.length===1),true);assert.equal(context.ArdayHouseTopology.validate(graph).ok,true)});
test("polygon primitives calculate area and containment for non-rectangular rooms",()=>{const p=[[0,0],[4,0],[3,2],[1,3]];assert.equal(context.ArdayHouseTopology.polygonArea(p),7.5);assert.equal(context.ArdayHouseTopology.pointInPolygon([2,1],p),true);assert.equal(context.ArdayHouseTopology.pointInPolygon([5,1],p),false)});
test("house migration and every editor transaction keep topology and navigation synchronized",()=>{const state=createLegacyState(),house=context.ArdayHouseData.migrate(state);assert.ok(house.floors[0].topology);assert.equal(house.navigation.nodes.length,4);const editor=context.ArdayHouseEditor.create(house,state.placed);assert.equal(editor.createFloor("floor-1").ok,true);assert.equal(house.floors.every(f=>context.ArdayHouseTopology.validate(f.topology).ok),true);assert.equal(house.navigation.nodes.length,8)});


test("closed custom wall loops are extracted as room faces",()=>{const walls=[[[0,0],[4,0]],[[4,0],[4,3]],[[4,3],[0,3]],[[0,3],[0,0]]].map((pair,i)=>({id:"w"+i,roomId:"polygon-room",side:"custom",segments:[{start:pair[0],end:pair[1]}]}));const graph=context.ArdayHouseTopology.build({walls});assert.equal(graph.faces.length,1);assert.equal(graph.faces[0].roomIds[0],"polygon-room");assert.equal(Math.abs(graph.faces[0].area),12)});

test("legacy migration creates canonical node-wall-surface data",()=>{
 const state=createLegacyState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0];
 assert.equal(house.buildingModel.version,1);assert.equal(house.buildingModel.geometryAuthority,"nodes-wall-segments-floor-surfaces");assert.ok(house.metadata.id);assert.equal(house.buildingSettings.gridSize,.3);
 assert.ok(floor.nodes.length>=4);assert.ok(floor.wallSegments.length>=4);assert.ok(floor.floorSurfaces.length>=1);assert.ok(floor.topologyRooms.length>=1);
 for(const segment of floor.wallSegments){assert.ok(floor.nodes.some(n=>n.id===segment.startNodeId));assert.ok(floor.nodes.some(n=>n.id===segment.endNodeId))}
 assert.equal(context.ArdayHouseTopology.validateHouse(house).ok,true);
});
test("crossing wall segments split at a shared node",()=>{
 const house={stairs:[],floors:[{id:"j",wallHeight:4.8,rooms:[],walls:[{id:"h",side:"custom",segments:[{id:"hs",start:[-2,0],end:[2,0],size:[4,4.8,.2]}]},{id:"v",side:"custom",segments:[{id:"vs",start:[0,-2],end:[0,2],size:[4,4.8,.2]}]}],floorSlabs:[],floorSurfaces:[],ceilings:[],openings:[]}]};
 context.ArdayHouseTopology.syncHouse(house);const floor=house.floors[0],node=floor.nodes.find(n=>Math.abs(n.x)<.001&&Math.abs(n.z)<.001);
 assert.ok(node);assert.equal(node.wallSegmentIds.length,4);assert.equal(floor.wallSegments.length,4);assert.equal(floor.topology.edges.filter(e=>e.a===node.id||e.b===node.id).length,4);
});
test("closed free wall loops create topology rooms without roomRect",()=>{
 const walls=[["n",[0,0],[4,0]],["e",[4,0],[4,4]],["s",[4,4],[0,4]],["w",[0,4],[0,0]]].map(([id,a,b])=>({id,side:"custom",segments:[{id:id+"s",start:a,end:b,size:[4,4.8,.2]}]}));
 const house={stairs:[],floors:[{id:"p",wallHeight:4.8,rooms:[],walls,floorSlabs:[],floorSurfaces:[],ceilings:[],openings:[]}]};
 context.ArdayHouseTopology.syncHouse(house);const rooms=house.floors[0].topologyRooms;
 assert.equal(rooms.length,1);assert.ok(Math.abs(rooms[0].area-16)<.001);assert.equal(rooms[0].polygon.length,4);
});
test("legacy scene geometry is a one-way projection after canonical migration",()=>{
 const state=createLegacyState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0];
 const wall=floor.wallSegments[0],surface=floor.floorSurfaces[0],wallStart=wall.start.slice(),polygon=surface.polygon.map(point=>point.slice());
 floor.walls[0].center=[999,999,999];floor.floorSlabs[0].center=[888,888,888];
 context.ArdayHouseTopology.syncHouse(house);
 assert.deepEqual(Array.from(floor.wallSegments[0].start),Array.from(wallStart));
 assert.equal(JSON.stringify(floor.floorSurfaces[0].polygon),JSON.stringify(polygon));
 assert.notDeepEqual(Array.from(floor.walls[0].center),[999,999,999]);
 assert.notDeepEqual(Array.from(floor.floorSlabs[0].center),[888,888,888]);
});
test("canonical floor polygons and wall coordinates survive JSON save-load",()=>{
 const state=createLegacyState();context.ArdayHouseData.migrate(state);const floor=state.house.floors[0],surface=floor.floorSurfaces[0],polygon=[[0,0],[4,0],[4,1],[1,1],[1,4],[0,4]];
 surface.polygon=polygon.map(p=>p.slice());surface.geometryEdited=true;const walls=Array.from(floor.wallSegments,s=>[s.id,Array.from(s.start),Array.from(s.end)]);floor.rooms[0].footprint.width=22;
 const loaded=JSON.parse(JSON.stringify(state));context.ArdayHouseData.migrate(loaded);const restored=loaded.house.floors[0];
 assert.deepEqual(Array.from(restored.floorSurfaces[0].polygon,p=>Array.from(p)),polygon);assert.deepEqual(Array.from(restored.wallSegments,s=>[s.id,Array.from(s.start),Array.from(s.end)]),walls);
 assert.equal(restored.rooms[0].footprint.width,22);assert.ok(Math.abs(context.ArdayHouseTopology.surfaceArea(restored.floorSurfaces[0])-7)<.001);
});
test("canonical floor geometry undo redo and save-load use the same polygon",()=>{
 const state=createLegacyState(),house=context.ArdayHouseData.migrate(state),editor=context.ArdayHouseEditor.create(house,state.placed);
 const surface=house.floors[0].floorSurfaces.find(item=>item.legacyRoomId==="living");
 const initial=Math.max(...surface.polygon.map(point=>point[0]));
 assert.equal(editor.setFloorSlabEdge("living","right",initial+.6).ok,true);
 const edited=Math.max(...house.floors[0].floorSurfaces.find(item=>item.id===surface.id).polygon.map(point=>point[0]));
 assert.ok(Math.abs(edited-(initial+.6))<.001);
 assert.equal(Math.max(...house.floors[0].floorSlabs.find(item=>item.roomId==="living").polygon.map(point=>point[0])),edited);
 assert.equal(editor.undo().ok,true);
 const undone=house.floors[0].floorSurfaces.find(item=>item.legacyRoomId==="living");
 assert.ok(Math.abs(Math.max(...undone.polygon.map(point=>point[0]))-initial)<.001);
 assert.equal(editor.redo().ok,true);
 const redone=house.floors[0].floorSurfaces.find(item=>item.legacyRoomId==="living");
 assert.ok(Math.abs(Math.max(...redone.polygon.map(point=>point[0]))-edited)<.001);
 const restored=JSON.parse(JSON.stringify(state));context.ArdayHouseData.migrate(restored);
 const saved=restored.house.floors[0].floorSurfaces.find(item=>item.legacyRoomId==="living");
 assert.equal(JSON.stringify(saved.polygon),JSON.stringify(redone.polygon));
});
test("floor polygon validation rejects self-crossing and degenerate geometry",()=>{
 assert.ok(context.ArdayHouseTopology.validatePolygon([[0,0],[4,4],[0,4],[4,0]]).some(x=>x.includes("自相交")));
 assert.ok(context.ArdayHouseTopology.validatePolygon([[0,0],[1,0],[2,0]]).length>0);
 assert.deepEqual(Array.from(context.ArdayHouseTopology.validatePolygon([[0,0],[4,0],[4,4],[0,4]])),[]);
});
test("independent floor surfaces support polygon create edit and delete",()=>{
 const floor={id:"sf",floorSurfaces:[]},created=context.ArdayHouseTopology.createFloorSurface(floor,[[0,0],[4,0],[4,4],[0,4]],{id:"s"});
 assert.equal(created.ok,true);assert.equal(context.ArdayHouseTopology.surfaceArea(created.surface),16);
 const updated=context.ArdayHouseTopology.updateFloorSurface(floor,"s",[[0,0],[4,0],[4,1],[1,1],[1,4],[0,4]]);
 assert.equal(updated.ok,true);assert.equal(context.ArdayHouseTopology.surfaceArea(updated.surface),7);
 assert.equal(context.ArdayHouseTopology.deleteFloorSurface(floor,"s").ok,true);assert.equal(floor.floorSurfaces[0].suppressedByUser,true);const house={stairs:[],floors:[floor]};context.ArdayHouseTopology.syncHouse(house);assert.equal(floor.floorSlabs.length,1);assert.equal(floor.floorSlabs[0].polygon.length,6);assert.equal(floor.floorSlabs[0].suppressedByUser,true);
});
test("canonical wall segment API maintains node references",()=>{
 const house={stairs:[],floors:[{id:"api",wallHeight:4.8,rooms:[],walls:[],wallSegments:[],wallSegmentsVersion:1,floorSurfaces:[],floorSurfacesVersion:1,floorSlabs:[],ceilings:[],openings:[]}]};
 const created=context.ArdayHouseTopology.addWallSegment(house,"api",[0,0],[3,0],{id:"api-wall"});
 assert.equal(created.ok,true);assert.equal(house.floors[0].wallSegments.length,1);assert.equal(house.floors[0].nodes.length,2);assert.equal(house.floors[0].walls[0].side,'custom');assert.equal(house.floors[0].walls[0].segments.length,1);
 assert.equal(context.ArdayHouseTopology.removeWallSegment(house,"api","api-wall").ok,true);assert.equal(house.floors[0].wallSegments.length,0);
});

test("wall segment endpoint coordinates are projections of authoritative nodes",()=>{
 const house={stairs:[],floors:[{id:"node-authority",wallHeight:4.8,rooms:[],walls:[],wallSegments:[],wallSegmentsVersion:1,floorSurfaces:[],floorSurfacesVersion:1,floorSlabs:[],ceilings:[],openings:[]}]};
 assert.equal(context.ArdayHouseTopology.addWallSegment(house,"node-authority",[0,0],[4,0],{id:"authority-wall"}).ok,true);
 const floor=house.floors[0],segment=floor.wallSegments[0],nodeId=segment.startNodeId,node=floor.nodes.find(item=>item.id===nodeId),expected=[node.x,node.z];
 segment.start=[99,99];
 context.ArdayHouseTopology.syncHouse(house);
 assert.deepEqual(Array.from(floor.wallSegments.find(item=>item.sourceWallId==="authority-wall").start),expected);
});
test("moving a wall node updates every incident segment and preserves node identity",()=>{
 const house={stairs:[],floors:[{id:"move-node",wallHeight:4.8,rooms:[],walls:[],wallSegments:[],wallSegmentsVersion:1,floorSurfaces:[],floorSurfacesVersion:1,floorSlabs:[],ceilings:[],openings:[]}]};
 context.ArdayHouseTopology.addWallSegment(house,"move-node",[0,0],[4,0],{id:"move-h"});
 context.ArdayHouseTopology.addWallSegment(house,"move-node",[2,-2],[2,2],{id:"move-v"});
 const floor=house.floors[0],node=floor.nodes.find(item=>Math.abs(item.x-2)<.001&&Math.abs(item.z)<.001),nodeId=node.id;
 const moved=context.ArdayHouseTopology.moveNode(house,"move-node",nodeId,[2.5,.5]);
 assert.equal(moved.ok,true);assert.equal(moved.node.id,nodeId);
 const incident=floor.wallSegments.filter(item=>item.startNodeId===nodeId||item.endNodeId===nodeId);
 assert.equal(incident.length,4);
 for(const segment of incident){const point=segment.startNodeId===nodeId?segment.start:segment.end;assert.deepEqual(Array.from(point),[2.5,.5])}
 assert.equal(context.ArdayHouseTopology.validateHouse(house).ok,true);
});
test("wall segment splitting creates one shared node and preserves source parameter ranges",()=>{
 const house={stairs:[],floors:[{id:"split-node",wallHeight:4.8,rooms:[],walls:[],wallSegments:[],wallSegmentsVersion:1,floorSurfaces:[],floorSurfacesVersion:1,floorSlabs:[],ceilings:[],openings:[]}]};
 context.ArdayHouseTopology.addWallSegment(house,"split-node",[0,0],[4,0],{id:"split-wall"});
 const result=context.ArdayHouseTopology.splitWallSegment(house,"split-node","split-wall",[2,0]);
 assert.equal(result.ok,true);
 const parts=house.floors[0].wallSegments.filter(item=>item.sourceSegmentId==="split-wall");
 assert.equal(parts.length,2);
 assert.equal(parts[0].endNodeId,parts[1].startNodeId);
 assert.ok(Math.abs(parts[0].sourceT1-.5)<.001);
 assert.ok(Math.abs(parts[1].sourceT0-.5)<.001);
});
test("merging wall nodes rewires every incident endpoint through the topology API",()=>{
 const house={stairs:[],floors:[{id:"merge-node",wallHeight:4.8,rooms:[],walls:[],wallSegments:[],wallSegmentsVersion:1,floorSurfaces:[],floorSurfacesVersion:1,floorSlabs:[],ceilings:[],openings:[]}]};
 context.ArdayHouseTopology.addWallSegment(house,"merge-node",[0,0],[1,0],{id:"merge-a"});
 context.ArdayHouseTopology.addWallSegment(house,"merge-node",[1.1,0],[2,0],{id:"merge-b"});
 const floor=house.floors[0],source=floor.nodes.find(node=>Math.abs(node.x-1.1)<.001),target=floor.nodes.find(node=>Math.abs(node.x-1)<.001);
 const result=context.ArdayHouseTopology.mergeNodes(house,"merge-node",source.id,target.id);
 assert.equal(result.ok,true);
 const joined=floor.wallSegments.filter(segment=>segment.startNodeId===target.id||segment.endNodeId===target.id);
 assert.equal(joined.length,2);
 assert.equal(context.ArdayHouseTopology.validateHouse(house).ok,true);
});
test("floor elevation and ceiling links derive from canonical floor surfaces, not legacy slabs",()=>{
 const floor={id:"base",elevation:0,wallHeight:4.8,rooms:[{id:"base-room",legacySceneKey:"living",floorSlabId:"legacy-base"}],floorSurfaces:[{id:"base-surface",legacyRoomId:"base-room",thickness:.6}],floorSlabs:[{id:"legacy-base",roomId:"base-room",size:[10,9,10]}],ceilings:[{roomId:"base-room",size:[10,.2,10]}]};
 assert.ok(Math.abs(context.ArdayHouseData.floorStep(floor)-(4.8+(.6+.2)/2))<.001);
 const upper={id:"upper",elevation:5.2,wallHeight:4.8,rooms:[{id:"upper-room",legacySceneKey:"living",floorSlabId:"legacy-upper"}],floorSurfaces:[{id:"upper-surface",legacyRoomId:"upper-room",sourceSlabId:"legacy-upper",thickness:.28}],floorSlabs:[{id:"legacy-upper",roomId:"upper-room",size:[10,9,10]}],ceilings:[]};
 context.ArdayHouseData.linkCeilingSurfaces({floors:[floor,upper]});
 assert.equal(floor.ceilings[0].sourceSurfaceId,"upper-surface");
 assert.equal(floor.ceilings[0].sourceSlabId,"legacy-upper");
});

test("new floors clone canonical room polygons instead of reconstructing from Room footprint",()=>{
 const state=createLegacyState(),house=context.ArdayHouseData.migrate(state),source=house.floors[0],room=source.rooms.find(item=>item.id==="living"),surface=source.floorSurfaces.find(item=>item.legacyRoomId==="living");
 const polygon=[[0,0],[4,0],[4,1],[1,1],[1,4],[0,4]];
 surface.polygon=polygon.map(point=>point.slice());surface.geometryEdited=true;room.footprint={width:99,depth:99};
 const editor=context.ArdayHouseEditor.create(house,state.placed);
 assert.equal(editor.createFloor(source.id).ok,true);
 const upper=house.floors.find(item=>item.id!==source.id),upperRoom=upper.rooms.find(item=>item.legacySceneKey==="living"),upperSurface=upper.floorSurfaces.find(item=>item.legacyRoomId===upperRoom.id);
 assert.deepEqual(Array.from(upperSurface.polygon,point=>Array.from(point)),polygon);
 assert.equal(upperSurface.openings.length,0);
 assert.equal(editor.validate().ok,true);
});
test("editor room bounds and validation are derived from Floor Surface polygons",()=>{
 const state=createLegacyState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living"),surface=floor.floorSurfaces.find(item=>item.legacyRoomId==="living");
 room.footprint={width:40,depth:40};
 const editor=context.ArdayHouseEditor.create(house,state.placed);
 assert.equal(editor.validate().ok,true);
 assert.equal(editor.resizeEdge(room.id,"right",.3).ok,true);
 const currentFloor=house.floors.find(item=>item.id==="floor-1"),updated=currentFloor.floorSurfaces.find(item=>item.legacyRoomId==="living");
 assert.equal(Math.max(...updated.polygon.map(point=>point[0])),5.7);
});

test("deleting a connected wall node requires explicit cascade and removes orphaned segments",()=>{
 const house={stairs:[],floors:[{id:"delete-node",wallHeight:4.8,rooms:[],walls:[],wallSegments:[],wallSegmentsVersion:1,floorSurfaces:[],floorSurfacesVersion:1,floorSlabs:[],ceilings:[],openings:[]}]};
 context.ArdayHouseTopology.addWallSegment(house,"delete-node",[0,0],[4,0],{id:"delete-wall"});
 const floor=house.floors[0],nodeId=floor.nodes[0].id;
 assert.equal(context.ArdayHouseTopology.deleteNode(house,"delete-node",nodeId).ok,false);
 const result=context.ArdayHouseTopology.deleteNode(house,"delete-node",nodeId,{cascade:true});
 assert.equal(result.ok,true);assert.equal(result.removedSegments,1);
 assert.equal(floor.wallSegments.length,0);assert.equal(floor.nodes.length,0);
});


test("arbitrary line splits convex floor polygons into valid non-overlapping faces",()=>{
 const polygon=[[0,0],[6,0],[6,4],[0,4]];
 const result=context.ArdayHouseTopology.splitPolygonByLine(polygon,[1,-1],[5,5]);
 assert.equal(result.ok,true,result.reason);
 assert.equal(result.polygons.length,2);
 for(const face of result.polygons)assert.deepEqual(Array.from(context.ArdayHouseTopology.validatePolygon(face)),[]);
 const total=result.polygons.reduce((sum,face)=>sum+Math.abs(context.ArdayHouseTopology.polygonArea(face)),0);
 assert.ok(Math.abs(total-24)<.01);
});

test("arbitrary line splits a concave floor polygon without rectangular bounds",()=>{
 const polygon=[[0,0],[5,0],[5,1],[1,1],[1,5],[0,5]];
 const result=context.ArdayHouseTopology.splitPolygonByLine(polygon,[-1,2],[6,2]);
 assert.equal(result.ok,true,result.reason);
 assert.ok(result.polygons.length>=2);
 for(const face of result.polygons)assert.deepEqual(Array.from(context.ArdayHouseTopology.validatePolygon(face)),[]);
 const total=result.polygons.reduce((sum,face)=>sum+Math.abs(context.ArdayHouseTopology.polygonArea(face)),0);
 assert.ok(Math.abs(total-Math.abs(context.ArdayHouseTopology.polygonArea(polygon)))<.01);
});
