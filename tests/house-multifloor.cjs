const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const context = { console, Date, Math, JSON };
context.window = context;
vm.createContext(context);
for (const file of ["assets/js/house-topology.js", "assets/js/house-data.js", "assets/js/house-editor.js", "assets/js/furniture-placement.js", "assets/js/inventory-system.js"]) {
  const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
  vm.runInContext(source, context, { filename: file });
}

function createFreshState() {
  return {
    placed: [
      { id: "legacy-sofa", name: "沙发", room: "living", x: -2.5, y: 0, z: 0.3 },
      { id: "legacy-window", name: "窗户", room: "living", x: -2.7, y: 1.8, z: -3.9, wallSide: "back", wallOffset: -2.7 },
      { id: "obsolete-bedroom-sofa", name: "沙发", room: "bedroom", x: -2.5, y: 0, z: 0.3 }
    ],
    house: { schemaVersion: 6, floors: [{ id: "floor-1", rooms: ["living", "bedroom", "kitchen", "bathroom"].map(id => ({ id, roomStackId: id, origin: [0, 0, 0], footprint: { width: 10.8, depth: 8.4 } })) }] }
  };
}

test("new save namespace does not read or write the retired save key", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  assert.match(source, /arday-save-v3/);
  assert.doesNotMatch(source, /arday-save-v2/);
});

test("service worker shell remains valid JavaScript", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "service-worker.js"), "utf8");
  assert.doesNotThrow(() => new vm.Script(source));
});

test("fresh house initialization creates one canonical room and discards old parallel-room records", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  assert.equal(house.schemaVersion, 7);
  assert.equal(house.floors.length, 1);
  assert.deepEqual(Array.from(house.floors[0].rooms, room => room.id), ["living"]);
  assert.equal(house.floors[0].rooms[0].roomStackId, "living");
  assert.equal(house.floors[0].rooms[0].footprint.width, 7.2);
  assert.equal(house.floors[0].rooms[0].footprint.depth, 7.2);
  assert.equal(house.floors[0].rooms.some(room => room.layoutMode === "isolated-overlay"), false);
  assert.equal(house.objects.some(item => item.id === "legacy-sofa" && item.roomId === "living"), true);
  assert.equal(state.placed.length, 2);
  assert.equal(state.placed.some(item => item.id === 'obsolete-bedroom-sofa'), false);
});

test("missing room geometry uses the six-by-six build-grid default", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const room = house.floors[0].rooms[0];
  room.footprint = undefined;
  context.ArdayHouseData.migrate(state);
  assert.equal(room.footprint.width, 7.2);
  assert.equal(room.footprint.depth, 7.2);
  room.footprint = undefined;
  room.topologyPolygons = [];
  room.topologyPolygon = null;
  const bounds = context.ArdayHouseEditor.roomRect(room);
  assert.equal(bounds.minX, -3.6);
  assert.equal(bounds.maxX, 3.6);
  assert.equal(bounds.minZ, -3.6);
  assert.equal(bounds.maxZ, 3.6);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  const upper = house.floors.find(floor => floor.name === "2层");
  assert.equal(upper.rooms[0].footprint.width, 7.2);
  assert.equal(upper.rooms[0].footprint.depth, 7.2);
});

test("starter expansion pricing counts new 1.2m floor modules and uses marginal tiers", () => {
  const before={minX:-3.6,maxX:3.6,minZ:-3.6,maxZ:3.6};
  const after={minX:-4.8,maxX:3.6,minZ:-3.6,maxZ:3.6};
  assert.equal(context.ArdayHouseEditor.gridTileCount(before),36);
  assert.equal(context.ArdayHouseEditor.countAddedGridTiles(before,after),6);
  assert.equal(context.ArdayHouseEditor.countBillableAddedGridTiles(before,before),0,
    "the original 6x6 starter room is entirely free");
  assert.equal(context.ArdayHouseEditor.countBillableAddedGridTiles(before,after),6,
    "the first expansion beyond 6x6 must be billed");
  const legacyLarger={minX:-4.8,maxX:4.8,minZ:-4.8,maxZ:4.8};
  const legacyLargerAfter={minX:-6,maxX:4.8,minZ:-4.8,maxZ:4.8};
  assert.equal(context.ArdayHouseEditor.countBillableAddedGridTiles(legacyLarger,legacyLargerAfter),8,
    "only the newly added area beyond the 6x6 free allowance is billed on a larger legacy room");
  assert.equal(context.ArdayHouseEditor.expansionCost(6),600);
  assert.equal(context.ArdayHouseEditor.expansionCost(12),1500);
  assert.equal(context.ArdayHouseEditor.expansionCost(18),2820);
});

test("wall and floor expansion expose real polygon-area growth for billing", () => {
  const polygon = (minX, maxX, minZ, maxZ) => [[minX,minZ],[maxX,minZ],[maxX,maxZ],[minX,maxZ]];
  assert.equal(context.ArdayHouseEditor.countAddedFloorModules(
    polygon(-3.6,3.6,-3.6,3.6),
    polygon(-4.8,3.6,-3.6,3.6)
  ), 6);
  assert.equal(context.ArdayHouseEditor.countBillableAddedFloorModules(
    polygon(-3.6,3.6,-3.6,3.6),
    polygon(-3.6,3.6,-3.6,3.6)
  ), 0, "the starter polygon has no billable area");
  assert.equal(context.ArdayHouseEditor.countBillableAddedFloorModules(
    polygon(-3.6,3.6,-3.6,3.6),
    polygon(-4.8,3.6,-3.6,3.6)
  ), 6, "polygon expansion beyond the starter area is billed");
  const sameBoundsBefore = [[0,0],[2.4,0],[1.2,1.2],[0,2.4]];
  const sameBoundsAfter = [[0,0],[2.4,0],[2.4,2.4],[0,2.4]];
  const sameBounds = {minX:0,maxX:2.4,minZ:0,maxZ:2.4};
  assert.equal(context.ArdayHouseEditor.countAddedGridTiles(sameBounds,sameBounds), 0);
  assert.equal(context.ArdayHouseEditor.countAddedFloorModules(sameBoundsBefore,sameBoundsAfter), 2);

  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  let floor = house.floors[0];
  let room = floor.rooms.find(item => item.id === "living");
  let surface = floor.floorSurfaces.find(item => item.roomId === room.id);
  const beforeWallPolygon = surface.polygon.map(point => point.slice());
  const beforeWallBounds = context.ArdayHouseEditor.roomRect(room);
  editor.beginGroup();
  const wallResult = editor.moveWall(room.id, "right", beforeWallBounds.maxX + 1.2);
  assert.equal(wallResult.ok, true, wallResult.reason);
  floor = house.floors[0];
  room = floor.rooms.find(item => item.id === "living");
  surface = floor.floorSurfaces.find(item => item.roomId === room.id);
  assert.equal(context.ArdayHouseEditor.countAddedFloorModules(beforeWallPolygon, surface.polygon), 6);
  editor.cancelGroup();

  floor = house.floors[0];
  room = floor.rooms.find(item => item.id === "living");
  surface = floor.floorSurfaces.find(item => item.roomId === room.id);
  const beforeFloorPolygon = surface.polygon.map(point => point.slice());
  const edge = Math.max(...beforeFloorPolygon.map(point => point[0]));
  const floorResult = editor.setFloorSlabEdge(room.id, "right", edge + 1.2);
  assert.equal(floorResult.ok, true, floorResult.reason);
  floor = house.floors[0];
  room = floor.rooms.find(item => item.id === "living");
  surface = floor.floorSurfaces.find(item => item.roomId === room.id);
  assert.equal(context.ArdayHouseEditor.countAddedFloorModules(beforeFloorPolygon, surface.polygon), 6);
});

test("second, third and additional floors are generated with linked rooms and valid elevations", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  const second = house.floors.find(floor => floor.name === "2层");
  assert.ok(second);
  assert.equal(second.rooms.length, 1);
  assert.ok(second.elevation > house.floors[0].elevation);

  assert.equal(editor.createFloor(second.id).ok, true);
  const third = house.floors.find(floor => floor.name === "3层");
  assert.ok(third);
  assert.equal(third.rooms.length, 1);
  assert.ok(third.elevation > second.elevation);
  assert.equal(editor.createFloor(third.id).ok, true);
  const fourth = house.floors.find(floor => floor.name === "4层");
  assert.ok(fourth);
  assert.equal(fourth.rooms.length, 1);
  assert.ok(fourth.elevation > third.elevation);
  assert.equal(editor.validate().ok, true);
});

test("stair creation cuts the upper slab and exposes reciprocal traversal routes", () => {
  const state = createFreshState();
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
  const upperRoom = currentSecond.rooms.find(room => room.roomStackId === "living");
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
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const original = house.floors[0].rooms.find(room => room.id === "living");
  const bounds = context.ArdayHouseEditor.roomRect(original);
  const result = editor.splitRoom("living", "x", -1.5);
  assert.equal(result.ok, true);
  const rooms = house.floors[0].rooms.filter(room => room.roomStackId === "living");
  assert.equal(rooms.length, 2);
  const widths = rooms.map(room => room.footprint.width).sort((a, b) => a - b);
  const expected = [-1.5 - bounds.minX, bounds.maxX + 1.5].sort((a, b) => a - b);
  assert.ok(Math.abs(widths[0] - expected[0]) < 0.001);
  assert.ok(Math.abs(widths[1] - expected[1]) < 0.001);
  assert.equal(editor.validate().ok, true);
});

test("stair placement rejects overlapping stair footprints in the canonical room", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  const collision = editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6);
  assert.equal(collision.ok, false);
  assert.match(collision.reason, /重叠/);
  assert.equal(house.stairs.length, 1);
  assert.equal(editor.validate().ok, true);
});


test("stair direction and dimensions update the opening and traversal route", () => {
  const state = createFreshState();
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
  const state = createFreshState();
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
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const room = house.floors[0].rooms.find(item => item.id === "living");
  const added = editor.addWallSegment(room.id, [0, -3.2], [0, 3.2]);
  assert.equal(added.ok, true);
  const custom = house.floors[0].walls.find(wall => wall.roomId === room.id && wall.side === "custom");
  assert.ok(custom);
  assert.deepEqual(Array.from(custom.segments[0].start), [0, -3.2]);
  assert.deepEqual(Array.from(custom.segments[0].end), [0, 3.2]);
  const crossing = editor.addWallSegment(room.id, [-2, 0], [2, 0]);
  assert.equal(crossing.ok, true, crossing.reason);
  assert.equal(house.floors[0].walls.filter(wall => wall.roomId === room.id && wall.side === "custom").length, 2);
  assert.ok(house.floors[0].topology.nodes.some(node => Math.abs(node.x)<.001&&Math.abs(node.z)<.001),"intersections must become shared topology nodes");
  assert.equal(editor.undo().ok, true);
  assert.equal(house.floors[0].walls.filter(wall => wall.roomId === room.id && wall.side === "custom").length, 1);
  assert.equal(editor.redo().ok, true);
  assert.equal(house.floors[0].walls.filter(wall => wall.roomId === room.id && wall.side === "custom").length, 2);
});


test("custom wall segments can be edited and removed with history support", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const room = house.floors[0].rooms.find(item => item.id === "living");
  assert.equal(editor.addWallSegment(room.id, [0, -3.2], [0, 3.2]).ok, true);
  const wall = house.floors[0].walls.find(item => item.roomId === room.id && item.side === "custom");
  const wallId = wall.id;
  assert.equal(editor.updateWallSegment(wallId, [1, -3.2], [1, 3.2]).ok, true);
  const updatedWall = house.floors[0].walls.find(item => item.id === wallId);
  assert.equal(updatedWall.segments[0].center[0], 1);
  assert.equal(editor.deleteWallSegment(wallId).ok, true);
  assert.equal(house.floors[0].walls.some(item => item.id === wallId), false);
  assert.equal(editor.undo().ok, true);
  assert.equal(house.floors[0].walls.some(item => item.id === wallId), true);
  assert.equal(editor.validate().ok, true);
});


test("generated room walls can be removed, disappear from topology, and be restored by undo", () => {
  const state = createFreshState();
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
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const result = editor.addWallSegment("living", [-2.5, -1], [-2.5, 1]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /家具/);
  assert.equal(house.floors[0].walls.some(wall => wall.side === "custom"), false);
});


test("room split refuses to discard custom wall geometry", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.addWallSegment("living", [1, -2], [1, 2]).ok, true);
  const result = editor.splitRoom("living", "x", 0);
  assert.equal(result.ok, false);
  assert.match(result.reason, /自定义墙段/);
  assert.equal(house.floors[0].walls.filter(wall => wall.roomId === "living" && wall.side === "custom").length, 1);
});

test("room merge preserves custom walls from both adjacent rooms", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const first = house.floors[0].rooms.find(room => room.id === "living");
  assert.equal(editor.createRoom("floor-1", "乙室", [6.5, 0, 0], 6, 7.0).ok, true);
  const second = house.floors[0].rooms.find(room => room.name === "乙室");
  assert.equal(editor.addWallSegment(second.id, [4.1, -2], [4.1, 2]).ok, true);
  const merged = editor.mergeRooms(first.id, second.id);
  assert.equal(merged.ok, true, merged.reason);
  const preserved = house.floors[0].walls.find(wall => wall.side === "custom" && wall.roomId === first.id);
  assert.ok(preserved);
  assert.deepEqual(Array.from(preserved.segments[0].start), [4.1, -2]);
  assert.equal(editor.validate().ok, true);
});

test("resizing a room cannot strand a custom wall outside its new bounds", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.addWallSegment("living", [3, -2], [3, 2]).ok, true);
  const result = editor.resizeEdge("living", "right", -1.2);
  assert.equal(result.ok, false);
  assert.match(result.reason, /自定义墙段/);
  assert.equal(editor.validate().ok, true);
});

test("freehand interior walls accept arbitrary angles, return a stable source ID, and can be demolished",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),editor=context.ArdayHouseEditor.create(house,state.placed);
 const added=editor.addWallSegment("living",[0,-2.4],[2.4,0]);
 assert.equal(added.ok,true,added.reason);
 assert.ok(added.wallId);
 const wall=house.floors[0].walls.find(item=>item.id===added.wallId);
 assert.ok(wall);
 assert.deepEqual(Array.from(wall.segments[0].start),[0,-2.4]);
 assert.deepEqual(Array.from(wall.segments[0].end),[2.4,0]);
 assert.equal(editor.deleteWallSegment(added.wallId).ok,true);
 assert.equal(house.floors[0].walls.some(item=>item.id===added.wallId),false);
 assert.equal(editor.undo().ok,true);
 assert.equal(house.floors[0].walls.some(item=>item.id===added.wallId),true);
 assert.equal(editor.validate().ok,true);
});

test("freehand walls cannot leave an irregular room polygon even when still inside its bounding box",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),room=house.floors[0].rooms.find(item=>item.id==="living"),editor=context.ArdayHouseEditor.create(house,state.placed);
 const concave=[[-3,-3],[3,-3],[3,-1],[-1,-1],[-1,3],[-3,3]];
 room.topologyPolygons=[concave];room.topologyPolygon=null;
 const surface=house.floors[0].floorSurfaces.find(item=>item.roomId===room.id);surface.polygon=concave.map(point=>point.slice());
 const result=editor.addWallSegment(room.id,[1,1],[2,2]);
 assert.equal(result.ok,false);
 assert.match(result.reason,/房间内部/);
 assert.equal(house.floors[0].walls.some(item=>item.side==="custom"),false);
});

test("wall endpoint inputs reject blank numeric values instead of coercing them to zero", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const result = editor.addWallSegment("living", ["", "0"], ["1", "2"]);
  assert.equal(result.ok, false);
  assert.match(result.reason, /有效数字/);
  assert.equal(house.floors[0].walls.some(wall => wall.side === "custom"), false);
});


test("floor deletion is top-down, guarded, and undoable", () => {
  const state = createFreshState();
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
  const state = createFreshState();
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
  const state = createFreshState();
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
  const state = createFreshState();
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
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const editor = context.ArdayHouseEditor.create(house, state.placed);
  assert.equal(editor.createFloor("floor-1").ok, true);
  assert.equal(editor.createStaircase("floor-1", "living", [0, 0, 0], 1.2, 3.6).ok, true);
  assert.equal(editor.addWallSegment("living", [3, -2], [3, 2]).ok, true);
  const restoredState = JSON.parse(JSON.stringify(state));
  const restoredHouse = context.ArdayHouseData.migrate(restoredState);
  assert.equal(restoredHouse.schemaVersion, 7);
  assert.equal(restoredHouse.stairs.length, 1);
  const upper = restoredHouse.floors.find(floor => floor.id === restoredHouse.stairs[0].upperFloorId);
  const slab = upper.floorSlabs.find(item => item.roomId === restoredHouse.stairs[0].upperRoomId);
  assert.ok(slab.openings.some(opening => opening.stairId === restoredHouse.stairs[0].id));
  assert.equal(upper.walls.filter(wall => wall.side === "custom").length, 0);
  assert.equal(restoredHouse.floors[0].walls.filter(wall => wall.side === "custom").length, 1);
  assert.equal(context.ArdayHouseEditor.create(restoredHouse, restoredState.placed).validate().ok, true);
});


test("grouped wall drags report only the affected room for incremental rendering", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const events = [];
  const editor = context.ArdayHouseEditor.create(house, state.placed, event => events.push(event));
  editor.beginGroup();
  assert.equal(editor.moveWall("living", "right", 6.6).ok, true);
  assert.equal(events.at(-1).preview, true);
  assert.deepEqual(Array.from(events.at(-1).affectedRoomIds), ["living"]);
  editor.endGroup();
  assert.equal(events.at(-1).label, "group-commit");
  assert.equal(events.at(-1).operationLabel, "resize-room-edge");
  assert.deepEqual(Array.from(events.at(-1).affectedRoomIds), ["living"]);
});


test("room resizing cannot shrink through a stair footprint", () => {
  const state = createFreshState();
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
  const state = createFreshState();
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
test("house migration and every editor transaction keep topology and navigation synchronized",()=>{const state=createFreshState(),house=context.ArdayHouseData.migrate(state);assert.ok(house.floors[0].topology);assert.equal(house.navigation.nodes.length,1);const editor=context.ArdayHouseEditor.create(house,state.placed);assert.equal(editor.createFloor("floor-1").ok,true);assert.equal(house.floors.every(f=>context.ArdayHouseTopology.validate(f.topology).ok),true);assert.equal(house.navigation.nodes.length,2)});


test("closed custom wall loops are extracted as room faces",()=>{const walls=[[[0,0],[4,0]],[[4,0],[4,3]],[[4,3],[0,3]],[[0,3],[0,0]]].map((pair,i)=>({id:"w"+i,roomId:"polygon-room",side:"custom",segments:[{start:pair[0],end:pair[1]}]}));const graph=context.ArdayHouseTopology.build({walls});assert.equal(graph.faces.length,1);assert.equal(graph.faces[0].roomIds[0],"polygon-room");assert.equal(Math.abs(graph.faces[0].area),12)});

test("legacy migration creates canonical node-wall-surface data",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0];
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
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0];
 const wall=floor.wallSegments[0],surface=floor.floorSurfaces[0],wallStart=wall.start.slice(),polygon=surface.polygon.map(point=>point.slice());
 floor.walls[0].center=[999,999,999];floor.floorSlabs[0].center=[888,888,888];
 context.ArdayHouseTopology.syncHouse(house);
 assert.deepEqual(Array.from(floor.wallSegments[0].start),Array.from(wallStart));
 assert.equal(JSON.stringify(floor.floorSurfaces[0].polygon),JSON.stringify(polygon));
 assert.notDeepEqual(Array.from(floor.walls[0].center),[999,999,999]);
 assert.notDeepEqual(Array.from(floor.floorSlabs[0].center),[888,888,888]);
});
test("canonical floor polygons and wall coordinates survive JSON save-load",()=>{
 const state=createFreshState();context.ArdayHouseData.migrate(state);const floor=state.house.floors[0],surface=floor.floorSurfaces[0],polygon=[[0,0],[4,0],[4,1],[1,1],[1,4],[0,4]];
 surface.polygon=polygon.map(p=>p.slice());surface.geometryEdited=true;const walls=Array.from(floor.wallSegments,s=>[s.id,Array.from(s.start),Array.from(s.end)]);floor.rooms[0].footprint.width=22;
 const loaded=JSON.parse(JSON.stringify(state));context.ArdayHouseData.migrate(loaded);const restored=loaded.house.floors[0];
 assert.deepEqual(Array.from(restored.floorSurfaces[0].polygon,p=>Array.from(p)),polygon);assert.deepEqual(Array.from(restored.wallSegments,s=>[s.id,Array.from(s.start),Array.from(s.end)]),walls);
 assert.equal(restored.rooms[0].footprint.width,22);assert.ok(Math.abs(context.ArdayHouseTopology.surfaceArea(restored.floorSurfaces[0])-7)<.001);
});
test("canonical floor geometry undo redo and save-load use the same polygon",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),editor=context.ArdayHouseEditor.create(house,state.placed);
 const surface=house.floors[0].floorSurfaces.find(item=>item.roomId==="living");
 const initial=Math.max(...surface.polygon.map(point=>point[0]));
 assert.equal(editor.setFloorSlabEdge("living","right",initial+.6).ok,true);
 const edited=Math.max(...house.floors[0].floorSurfaces.find(item=>item.id===surface.id).polygon.map(point=>point[0]));
 assert.ok(Math.abs(edited-(initial+.6))<.001);
 assert.equal(Math.max(...house.floors[0].floorSlabs.find(item=>item.roomId==="living").polygon.map(point=>point[0])),edited);
 assert.equal(editor.undo().ok,true);
 const undone=house.floors[0].floorSurfaces.find(item=>item.roomId==="living");
 assert.ok(Math.abs(Math.max(...undone.polygon.map(point=>point[0]))-initial)<.001);
 assert.equal(editor.redo().ok,true);
 const redone=house.floors[0].floorSurfaces.find(item=>item.roomId==="living");
 assert.ok(Math.abs(Math.max(...redone.polygon.map(point=>point[0]))-edited)<.001);
 const restored=JSON.parse(JSON.stringify(state));context.ArdayHouseData.migrate(restored);
 const saved=restored.house.floors[0].floorSurfaces.find(item=>item.roomId==="living");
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


test("room bounds are derived from topology polygons rather than legacy rectangles",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living");
 assert.ok(Array.isArray(room.topologyPolygon)&&room.topologyPolygon.length>=4);
 const polygon=Array.from(room.topologyPolygon,point=>Array.from(point));
 room.origin=[900,0,900];room.footprint={width:120,depth:120};
 const bounds=context.ArdayHouseEditor.roomRect(room);
 assert.equal(bounds.minX,Math.min(...polygon.map(point=>point[0])));
 assert.equal(bounds.maxX,Math.max(...polygon.map(point=>point[0])));
 assert.equal(bounds.minZ,Math.min(...polygon.map(point=>point[1])));
 assert.equal(bounds.maxZ,Math.max(...polygon.map(point=>point[1])));
});

test("moving a floor polygon vertex moves connected wall endpoints and survives save-load",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living"),surface=floor.floorSurfaces.find(item=>item.roomId==="living");
 const index=0,old=surface.polygon[index].slice(),next=[old[0]+1.2,old[1]+1.2];
 const linkedBefore=floor.wallSegments.filter(segment=>[segment.start,segment.end].some(point=>Math.hypot(point[0]-old[0],point[1]-old[1])<=.24));
 assert.ok(linkedBefore.length>=2);
 const editor=context.ArdayHouseEditor.create(house,state.placed);
 assert.equal(editor.moveFloorVertex(room.id,surface.id,index,next).ok,true);
 const currentFloor=house.floors[0],currentSurface=currentFloor.floorSurfaces.find(item=>item.id===surface.id);
 assert.ok(Math.abs(currentSurface.polygon[index][0]-next[0])<.001&&Math.abs(currentSurface.polygon[index][1]-next[1])<.001);
 const linkedAfter=currentFloor.wallSegments.filter(segment=>[segment.start,segment.end].some(point=>Math.hypot(point[0]-next[0],point[1]-next[1])<=.24));
 assert.ok(linkedAfter.length>=2);
 const restored=JSON.parse(JSON.stringify(state));context.ArdayHouseData.migrate(restored);
 const restoredSurface=restored.house.floors[0].floorSurfaces.find(item=>item.id===surface.id);
 assert.ok(Math.abs(restoredSurface.polygon[index][0]-next[0])<.001&&Math.abs(restoredSurface.polygon[index][1]-next[1])<.001);
 assert.equal(context.ArdayHouseTopology.validateHouse(restored.house).ok,true);
});


test("normal, build and furnishing pointer events use mutually exclusive handlers",()=>{
 const source=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(source,/const constructionPointerHandlers=\{play:\{beforeScene:handleNormalStairPointerDown,scene:handleNormalScenePointerDown,pointermove:handleNormalModePointerMove,pointerup:handleNormalModePointerUp\},build:\{scene:handleBuildModePointerDown,pointermove:handleBuildModePointerMove,pointerup:handleBuildModePointerUp\},decorate:\{scene:handleFurnishingModePointerDown,pointermove:handleFurnishingModePointerMove,pointerup:handleFurnishingModePointerUp\}\}/);
 assert.match(source,/function handleBuildModePointerDown\(e\)/);
 assert.match(source,/function handleFurnishingModePointerDown\(e\)/);
 assert.match(source,/function handleNormalScenePointerDown\(e,hits,activeRoom\)/);
 assert.match(source,/pointermove:handleNormalModePointerMove/);
 assert.match(source,/pointermove:handleBuildModePointerMove/);
 assert.match(source,/pointermove:handleFurnishingModePointerMove/);
 assert.match(source,/pointerup:handleBuildModePointerUp/);
 assert.match(source,/pointerup:handleFurnishingModePointerUp/);
 assert.match(source,/gestureSurface\.addEventListener\('lostpointercapture',endPointer\)/);
 assert.match(source,/const owned=wallDrag\?\.pointerId===e\.pointerId/);
  assert.match(source,/if\(hitFurniture&&!wallMesh&&!pendingStairPlacement\)\{e\.preventDefault\(\);return true\}/);
 assert.match(source,/\['floor-slab','floor-surface'\]\.includes\(node\.userData\?\.architecturalRole\)/);
 assert.match(source,/function handleFurnishingModePointerDown\(e\)\{if\(constructionMode!=='decorate'\)return false/);
 const pointerdown=source.slice(source.indexOf("gestureSurface.addEventListener('pointerdown'"),source.indexOf("gestureSurface.addEventListener('pointermove'"));
 assert.equal((pointerdown.match(/constructionPointerHandlers\[constructionMode\]\?\.scene/g)||[]).length,1);
});

test("build mode exposes polygon vertex handles and routes edits through the house editor",()=>{
 const source=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(source,/className='house-floor-vertex-handle'/);
 assert.match(source,/moveFloorVertex\?\.\(floorVertexDrag\.roomId,floorVertexDrag\.surfaceId,floorVertexDrag\.vertexIndex/);
 assert.match(source,/floorVertexHandles\.forEach\(\(button,index\)=>\{const vertex=polygon\[index\]/);
 assert.match(source,/if\(building\)return;if\(decorating\)\{selectFurniture\(item\)/);
 assert.doesNotMatch(source,/house-build-header/);
});


test("editor deletes the selected floor surface by canonical surface ID",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living"),source=floor.floorSurfaces.find(item=>item.roomId==="living");
 const extra=context.ArdayHouseTopology.createFloorSurface(floor,source.polygon,{id:"living-extra-surface",roomId:room.id});
 assert.equal(extra.ok,true);
 const editor=context.ArdayHouseEditor.create(house,state.placed);
 assert.equal(editor.deleteFloorSlab(room.id,extra.surface.id).ok,true);
 const surfaces=house.floors[0].floorSurfaces;
 assert.equal(surfaces.find(item=>item.id===extra.surface.id).suppressedByUser,true);
 assert.equal(surfaces.find(item=>item.id===source.id).suppressedByUser,false);
});


test("scene interaction permissions are enforced by the active construction mode",()=>{
 const source=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(source,/let constructionMode='play',decorating=false,building=false/);
 assert.match(source,/function setConstructionMode\(next\)\{\s*if\(next==='build'&&arday3D\?\.getSceneRoom\?\.\(\)==='hall'\)\{toast\('请先进入房间'\);return\}\s*arday3D\?\.cancelGesture\?\.\(\);arday3D\?\.clearEditSelection\?\.\(\);\s*constructionMode=next==='build'/);
 assert.match(source,/function handleBuildModePointerDown\(e\)\{if\(constructionMode!=='build'/);
 assert.match(source,/function handleFurnishingModePointerDown\(e\)\{if\(constructionMode!=='decorate'/);
 assert.match(source,/function handleNormalScenePointerDown\(e,hits,activeRoom\)\{if\(constructionMode!=='play'/);
 assert.match(source,/function handleBuildModePointerMove\(e\)\{if\(constructionMode!=='build'/);
 assert.match(source,/function handleFurnishingModePointerMove\(e\)\{if\(constructionMode!=='decorate'/);
 assert.match(source,/function handleBuildModePointerUp\(e\)\{if\(constructionMode!=='build'/);
 assert.match(source,/function handleFurnishingModePointerUp\(e\)\{if\(constructionMode!=='decorate'/);
 const dispatcher=source.slice(source.indexOf("const constructionPointerHandlers="),source.indexOf("gestureSurface.addEventListener('pointerdown'"));
 assert.match(dispatcher,/play:\{beforeScene:handleNormalStairPointerDown,scene:handleNormalScenePointerDown,pointermove:handleNormalModePointerMove,pointerup:handleNormalModePointerUp\}/);
 assert.match(dispatcher,/build:\{scene:handleBuildModePointerDown,pointermove:handleBuildModePointerMove,pointerup:handleBuildModePointerUp\}/);
 assert.match(dispatcher,/decorate:\{scene:handleFurnishingModePointerDown,pointermove:handleFurnishingModePointerMove,pointerup:handleFurnishingModePointerUp\}/);
});

test("build mode exposes floor-level controls, a persistent floor selector and an explicit room divider",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/const buildActionTools=document\.createElement\('nav'\)/);
 assert.match(game,/buildActionTools\.append\(buildFloorSwitch\)/);
 assert.match(game,/floorDisplayButton\.onclick=\(\)=>\{setFloorDisplayMode\(floorDisplayMode==='overview'\?'play':'overview'\)/);
 assert.match(game,/createFloorButton\.onclick=\(\)=>\{/);
 assert.match(game,/setActiveFloor\(top\.id,'overview'\)/);
 assert.doesNotMatch(game,/createRoomButton|splitRoomButton|mergeRoomButton|createStairButton|drawWallButton|wallDrawMode|绘制墙段|新建房间|拆分房间|合并房间|建造楼梯/);
 assert.match(game,/furnitureContextTools\.append\(rotateFurnitureButton,removeFurnitureButton\)/);
 assert.match(game,/decorateTools\.replaceChildren\(furnitureContextTools\)/);
 assert.match(game,/stage\.appendChild\(pendingPlacementTools\)/);
 assert.match(game,/background:'transparent'/);
 assert.match(game,/buildActionTools\.hidden=!visible/);
 assert.match(game,/floorDisplayButton\.hidden=false/);
 assert.match(game,/createFloorButton\.hidden=constructionMode!=='build'/);
 assert.match(game,/wallCreationButton/);
 assert.match(game,/wallCreationButton\.onclick=\(\)=>\{wallCreationToolActive=!wallCreationToolActive/);
 assert.match(game,/houseEditor\?\.addWallSegment\?\.\(state\.roomId,line\.start,line\.end\)/);
 assert.match(game,/houseEditor\?\.splitRoom\?\.\(state\.roomId,divider\.axis,divider\.coordinate\)/);
 assert.match(game,/refreshHouseFloorSurface\(affectedRoomIds\?\.\[0\]\|\|selectedFloorRoomId\)/);
 assert.match(game,/wallCreationDrag/);
 assert.match(game,/drawWallCreationPreview/);
 assert.match(game,/houseEditor\?\.addWallSegment\?\.\(state\.roomId,line\.start,line\.end\)/);
 assert.match(game,/roomFloorPolygons=\(floor\?\.floorSurfaces\|\|\[\]\)/);
});

test("floor picking resolves nearest semantic hit and reveals handles immediately",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/for\(const hit of architecturalHits\)/);
 assert.match(game,/\['floor-slab','floor-surface'\]\.includes\(node\.userData\?\.architecturalRole\)/);
  assert.match(game,/if\(floorHit&&floorRoot&&\(!wallMesh\|\|pendingStairPlacement\)\)/);
  assert.match(game,/if\(furnitureNode\)\{hitFurniture=true;continue\}/);
  assert.match(game,/if\(hitFurniture&&!wallMesh&&!pendingStairPlacement\)/);
 assert.match(game,/selectedFloorSlabSelected=true;[\s\S]{0,120}updateResizeHandles\(\);advanceEditTutorial\('build-floor-selected'\)/);
});

test("all four room walls return to their original boundaries after expansion and retraction",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),roomId="living",editor=context.ArdayHouseEditor.create(house,state.placed);
 const sides=["back","front","left","right"];
 // Older saves could carry stale shared-boundary flags on two original walls.
 house.floors[0].wallSegments.filter(segment=>segment.roomId===roomId&&["back","left"].includes(segment.legacySide)).forEach(segment=>segment.suppressedBySharedBoundary=true);
 const edgeValue=(bounds,side)=>side==="back"?bounds.minZ:side==="front"?bounds.maxZ:side==="left"?bounds.minX:bounds.maxX;
 for(const side of sides){
  const before=context.ArdayHouseEditor.roomRect(house.floors[0].rooms.find(item=>item.id===roomId)),original=edgeValue(before,side),delta=side==="back"||side==="left"?-1.2:1.2;
  assert.equal(editor.moveWall(roomId,side,original+delta).ok,true,"wall should expand: "+side);
  let floor=house.floors[0],room=floor.rooms.find(item=>item.id===roomId),expanded=context.ArdayHouseEditor.roomRect(room);
  assert.ok(Math.abs(edgeValue(expanded,side)-(original+delta))<.001,"expanded boundary should move: "+side);
  assert.equal(editor.moveWall(roomId,side,original).ok,true,"wall should retract: "+side);
  floor=house.floors[0];room=floor.rooms.find(item=>item.id===roomId);
  const restored=context.ArdayHouseEditor.roomRect(room),axis=side==="back"||side==="front"?1:0;
  assert.ok(Math.abs(edgeValue(restored,side)-original)<.001,"room bounds should restore: "+side);
  const generated=floor.wallSegments.filter(segment=>segment.roomId===roomId&&segment.legacySide===side&&!segment.suppressedByUser&&!segment.suppressedBySharedBoundary);
  assert.ok(generated.length>0,"generated wall should remain at restored boundary: "+side);
  assert.ok(generated.every(segment=>[segment.start,segment.end].every(point=>Math.abs(point[axis]-original)<.001)),"all wall pieces should align to restored boundary: "+side);
 }
});

test("floor module is four base cells and wall resizing moves the attached floor boundary",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living"),surface=floor.floorSurfaces.find(item=>item.roomId===room.id);
 const editor=context.ArdayHouseEditor.create(house,state.placed);
 assert.equal(context.ArdayHouseEditor.grid,.3);
 assert.equal(context.ArdayHouseEditor.floorModuleGrid,1.2);
 const before=context.ArdayHouseEditor.roomRect(room),oldMinZ=before.minZ;
 assert.equal(editor.moveWall(room.id,"back",oldMinZ-1.2).ok,true);
 const currentFloor=house.floors[0],currentRoom=currentFloor.rooms.find(item=>item.id===room.id),currentSurface=currentFloor.floorSurfaces.find(item=>item.id===surface.id);
 const after=context.ArdayHouseEditor.roomRect(currentRoom);
 assert.ok(Math.abs(after.minZ-(oldMinZ-1.2))<.001);
 assert.ok(currentSurface.polygon.some(point=>Math.abs(point[1]-(oldMinZ-1.2))<.001));
 assert.ok(currentFloor.wallSegments.some(segment=>[segment.start,segment.end].some(point=>Math.abs(point[1]-(oldMinZ-1.2))<.001)));
 const restored=JSON.parse(JSON.stringify(state));context.ArdayHouseData.migrate(restored);
 const restoredRoom=restored.house.floors[0].rooms.find(item=>item.id===room.id);
 assert.ok(Math.abs(context.ArdayHouseEditor.roomRect(restoredRoom).minZ-(oldMinZ-1.2))<.001);
});

test("new upper floors retain lower and upper geometry in overview mode",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),editor=context.ArdayHouseEditor.create(house,state.placed);
 assert.equal(editor.createFloor("floor-1").ok,true);
 const upper=house.floors.find(item=>item.name==="2层");
 assert.ok(upper.floorSurfaces.length>0);
 assert.ok(upper.wallSegments.length>0);
 assert.equal(context.ArdayHouseData.isFloorVisible("floor-1",upper.id,"overview"),true);
 assert.equal(context.ArdayHouseData.isFloorVisible(upper.id,upper.id,"overview"),true);
 assert.equal(context.ArdayHouseData.isFloorVisible("floor-1",upper.id,"play"),false);
});

test("staircase is offered as building furniture and placed through the architectural editor",()=>{
 const config=fs.readFileSync(path.join(process.cwd(),"assets/js/game-config.js"),"utf8");
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(config,/"楼梯":\s*\[\s*\["室内楼梯","↗","buy-furniture-staircase"/);
 assert.match(game,/entity\.itemId==='buy-furniture-staircase'/);
 assert.match(game,/entity\.name==='室内楼梯'\|\|entity\.itemId==='室内楼梯'/);
 const inventory=fs.readFileSync(path.join(process.cwd(),"assets/js/inventory-system.js"),"utf8");
 assert.match(inventory,/if\(id==='buy-furniture-staircase'\)acquired\.itemId=id/);
 assert.match(game,/houseEditor\?\.createStaircase/);
 assert.match(game,/pendingStairPlacement=\{entity\}/);
 assert.match(game,/constructionGridCenterPoint\(floorRoot\.userData\.houseRoomId,\[floorHit\.point\.x,floorHit\.point\.z\]\)/);
});

test("standalone floor surfaces can be edited without changing room wall geometry",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living");
 const created=context.ArdayHouseTopology.createFloorSurface(floor,[[0,0],[2.4,0],[2.4,2.4],[0,2.4]],{id:"independent-living-platform",roomId:room.id});
 assert.equal(created.ok,true);
 const editor=context.ArdayHouseEditor.create(house,state.placed);
 const wallSnapshot=JSON.stringify(house.floors[0].wallSegments.map(segment=>[segment.id,segment.start,segment.end]));
 assert.equal(editor.moveFloorVertex(room.id,created.surface.id,0,[1.2,1.2]).ok,true);
 const updated=house.floors[0].floorSurfaces.find(item=>item.id===created.surface.id);
 assert.ok(Math.abs(updated.polygon[0][0]-1.2)<.001&&Math.abs(updated.polygon[0][1]-1.2)<.001);
 assert.equal(JSON.stringify(house.floors[0].wallSegments.map(segment=>[segment.id,segment.start,segment.end])),wallSnapshot);
});


test("legacy room render geometry is projected directly from topologyRooms",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0];
 for(const room of floor.rooms){
  const sourceRooms=floor.topologyRooms.filter(item=>(item.roomIds||[]).includes(room.id));
  assert.equal(JSON.stringify(Array.from(room.topologyRoomIds||[])),JSON.stringify(Array.from(sourceRooms,item=>String(item.id))));
  assert.equal(JSON.stringify(Array.from(room.topologyPolygons||[],polygon=>Array.from(polygon,point=>Array.from(point)))),JSON.stringify(Array.from(sourceRooms,item=>Array.from(item.polygon,point=>Array.from(point)))));
  assert.equal(room.geometrySource,sourceRooms.length?"wall-topology":"no-topology");
 }
});


test("camera-side culling applies only to perimeter walls; internal walls remain visible from both sides",()=>{
  const data=context.ArdayHouseData;
  const perimeter=[
   [{side:"back",center:[0,2.4,-4]},[0,2,0],[0,2,-8]],
   [{side:"front",center:[0,2.4,4]},[0,2,0],[0,2,8]],
   [{side:"left",center:[-5,2.4,0]},[0,2,0],[-8,2,0]],
   [{side:"right",center:[5,2.4,0]},[0,2,0],[8,2,0]]
  ];
  for(const [wall,inside,outside] of perimeter){
   assert.equal(data.shouldShowWall(wall,inside,.04),true,"far perimeter wall remains visible from the room interior: "+wall.side);
   assert.equal(data.shouldShowWall(wall,outside,.04),false,"near perimeter wall is hidden for the cutaway view: "+wall.side);
  }
  const internal={side:"custom",center:[0,2.4,0],normal:[0,0,1]};
  assert.equal(data.shouldShowWall(internal,[0,2,8],.04),true,"internal wall remains visible from its positive side");
  assert.equal(data.shouldShowWall(internal,[0,2,-8],.04),true,"internal wall remains visible from its negative side");
});

test("floor switching resolves the matching room stack on every floor",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/floor\.rooms\?\.find\(room=>\(room\.roomStackId\|\|room\.id\)===roomMode\)/);
});

test("room, furniture and build visibility follow the selected room stack on the active floor",()=>{
 const source=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(source,/function getActiveHouseRoomRecord\(/);
 assert.match(source,/function syncHouseRoomVisibility\(/);
 assert.match(source,/sameRoomType&&owner\?\.id===activeFloorId/);
 assert.match(source,/activeFloorRoomIds\.has\(entry\.room\)/);
 assert.match(source,/syncHouseRoomVisibility\(\)/);
 assert.match(source,/refreshHouseArchitecture\(\);stage\.classList\.add\('three-ready'\)/);
});


test("build grid segments stay inside a concave room polygon",()=>{
 const polygon=[[0,0],[6,0],[6,2],[2,2],[2,6],[0,6]];
 const segments=context.ArdayHouseEditor.gridSegments([polygon],1);
 assert.ok(segments.length>0);
 const inside=(point,poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit};
 for(const [a,b] of segments){assert.equal(inside([(a[0]+b[0])/2,(a[1]+b[1])/2],polygon),true,"grid segment must not cross the concave cut-out");}
 assert.equal(segments.some(([a,b])=>a[0]>2&&b[0]>2&&a[1]>2&&b[1]>2),false);
});

test("room geometry rebuild preserves multiple topology faces instead of filling their bounding box",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(x=>x.id==="living");
 room.topologyPolygons=[[[0,0],[6,0],[6,2],[2,2],[2,6],[0,6]],[[8,0],[10,0],[10,2],[8,2]]];
 context.ArdayHouseEditor.rebuildRoomGeometry(floor,room);
 const surfaces=floor.floorSurfaces.filter(x=>x.roomId===room.id);
 assert.equal(surfaces.length,2);
 assert.deepEqual(Array.from(surfaces[0].polygon,p=>Array.from(p)),room.topologyPolygons[0]);
 assert.deepEqual(Array.from(surfaces[1].polygon,p=>Array.from(p)),room.topologyPolygons[1]);
});

test("split-room refuses irregular topology without changing its source geometry",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living");
 room.topologyPolygons=[[[0,0],[6,0],[6,2],[2,2],[2,6],[0,6]]];
 context.ArdayHouseEditor.rebuildRoomGeometry(floor,room);
 const before=JSON.stringify(room.topologyPolygons),editor=context.ArdayHouseEditor.create(house,state.placed),result=editor.splitRoom(room.id,"x",3);
 assert.equal(result.ok,false);
 assert.match(result.reason,/不是完整矩形/);
 assert.equal(JSON.stringify(house.floors[0].rooms.find(item=>item.id==="living").topologyPolygons),before);
});
test("split-room operation creates two independently editable room footprints and floor surfaces",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living");
 const bounds=context.ArdayHouseEditor.roomRect(room),cut=(bounds.minX+bounds.maxX)/2,editor=context.ArdayHouseEditor.create(house,state.placed);
 const result=editor.splitRoom(room.id,"x",cut);
 assert.equal(result.ok,true,result.reason);
 const updatedFloor=house.floors.find(item=>item.id===floor.id),splitRooms=updatedFloor.rooms.filter(item=>item.roomStackId===room.roomStackId);
 assert.equal(splitRooms.length,2);
 for(const item of splitRooms){
  assert.ok((updatedFloor.floorSurfaces||[]).some(surface=>surface.roomId===item.id&&surface.polygon?.length>=3));
  assert.ok((updatedFloor.ceilings||[]).some(ceiling=>ceiling.roomId===item.id));
  const b=context.ArdayHouseEditor.roomRect(item);
  assert.ok(Math.abs((b.maxX-b.minX)-item.footprint.width)<.001);
 }
});
test("build tools provide freehand interior walls and a neighboring demolition tool",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 const html=fs.readFileSync(path.join(process.cwd(),"index.html"),"utf8");
 assert.match(game,/const wallCreationButton=document\.createElement\('button'\)/);
 assert.match(game,/const wallDeletionButton=document\.createElement\('button'\)/);
 assert.match(game,/wallDeletionButton\.textContent='删'/);
 assert.match(game,/buildFloorSwitch\.append\(floorDisplayButton,wallCreationButton,wallDeletionButton,createFloorButton\)/);
 assert.match(game,/wallDeletionButton\.hidden=constructionMode!=='build'/);
 assert.match(game,/getCustomWallLine\(state,point\)/);
 assert.match(game,/houseEditor\?\.addWallSegment\?\.\(state\.roomId,line\.start,line\.end\)/);
 assert.match(game,/houseEditor\?\.deleteWallSegment\?\.\(wallRecord\.id\)/);
 assert.match(game,/getFullRoomDivider\(state\.roomId,line\)/);
 assert.match(game,/houseEditor\?\.splitRoom\?\.\(state\.roomId,divider\.axis,divider\.coordinate\)/);
 assert.match(game,/const visible=roomMode!=='hall'&&!drawerOpen&&!calendarOpen;/);
 assert.doesNotMatch(game,/doorDestination|openDoorWheel|updateDoorDestinationLabel/);
 assert.doesNotMatch(html,/id="roomLabel"|class="room-label"/);
 assert.match(game,/getFurnitureParent:roomId=>roomSceneRoots\.has\(roomId\)\?scene:null/);
 assert.match(game,/buildRoomCeilingSurface\(root,floor,room,surfaceRecords,ceilingMaterial\)/);
 assert.match(game,/upperSurface\?\.openings\?\.length\?upperSurface\.openings/);
 assert.match(game,/item\.group\.position\.y\+\(a\[2\]\|\|1\.05\)/);
 assert.match(game,/sameRoomType&&owner\?\.id===activeFloorId/);
 assert.match(game,/activeBuildRoomId=floorRoot\.userData\.houseRoomId/);
});
test("bottom edit button cycles decorate, build, then play without a top mode bar",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.doesNotMatch(game,/edit-mode-switch|editModeBar/);
 assert.match(game,/constructionMode==='play'\?'decorate':constructionMode==='decorate'\?'build':'play'/);
 assert.match(game,/\$\('decorate'\)\.onclick=\(\)=>setConstructionMode/);
 assert.match(game,/function startEditTutorial\(mode\)/);
 assert.match(game,/function advanceEditTutorial\(action\)/);
 for(const action of ["build-wall-selected","build-wall-resized","build-floor-selected","build-floor-resized","decorate-furniture-selected","decorate-furniture-moved"]){
  assert.ok(game.includes("advanceEditTutorial('"+action+"')"),"tutorial action must be connected to a real edit: "+action);
 }
 assert.match(game,/if\(wallDrag\|\|furnitureDrag\|\|floorVertexDrag\|\|wallCreationDrag\)/);
});


test("coincident wall spans merge into one renderable wall",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0];
 const source=floor.wallSegments.find(segment=>segment.roomId==="living"&&segment.legacySide==="back");
 const duplicate={...source,id:"duplicate-back-segment",sourceSegmentId:"duplicate-back-segment",sourceWallId:"duplicate-back-wall",startNodeId:null,endNodeId:null,start:source.start.slice(),end:source.end.slice()};
 floor.wallSegments.push(duplicate);
 context.ArdayHouseTopology.syncHouse(house);
 const a=source.start,b=source.end,key=points=>points.map(point=>point.join(",")).sort().join("|");
 const matches=floor.wallSegments.filter(segment=>key([segment.start,segment.end])===key([a,b]));
 assert.equal(matches.filter(segment=>!segment.suppressedByUser&&!segment.suppressedBySharedBoundary).length,1);
 assert.equal(matches.filter(segment=>segment.suppressedBySharedBoundary).length,1);
 assert.ok(matches.find(segment=>segment.suppressedBySharedBoundary)?.mergedIntoSegmentId);
});

test("indoor staircase placement succeeds between matching lower and upper room stacks",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),editor=context.ArdayHouseEditor.create(house,state.placed);
 assert.equal(editor.createFloor("floor-1").ok,true);
 const lower=house.floors.find(floor=>floor.id==="floor-1"),upper=house.floors.find(floor=>floor.id!=="floor-1");
 const room=lower.rooms.find(item=>item.id==="living");
 const result=editor.createStaircase(lower.id,room.id,[0,0,0],1.2,3.6,0);
 assert.equal(result.ok,true,result.reason);
 assert.equal(house.stairs.length,1);
 const upperRoom=upper.rooms.find(item=>(item.roomStackId||item.id)===(room.roomStackId||room.id));
 const updatedUpper=house.floors.find(floor=>floor.id===upper.id),slab=updatedUpper.floorSurfaces.find(item=>item.roomId===upperRoom.id);
 assert.ok(slab.openings.some(opening=>opening.stairId===house.stairs[0].id));
});

test("built-in wall windows have canonical placed records before the editor can move them",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 const registration=game.match(/function registerWallObject\([\s\S]*?\n   \}/)?.[0]||"";
 assert.match(registration,/if\(!saved\)/);
 assert.match(registration,/id,name,room,kind:'scene'/);
 assert.match(registration,/wallOffset:initialOffset/);
 assert.match(registration,/s\.placed\.push\(saved\)/);
});
test("starter door and built-in windows create full-height canonical wall openings",()=>{
 const state=createFreshState();
 state.placed.push({id:"default-door-living",name:"默认室内木门",room:"living",x:3.36,y:0,z:.45,isDoor:true,destination:"hall",wallSide:"right",wallOffset:.45});
 const house=context.ArdayHouseData.migrate(state),floor=house.floors[0];
 const door=floor.openings.find(item=>item.sourceObjectId==="default-door-living");
 const windowOpening=floor.openings.find(item=>item.sourceObjectId==="legacy-window");
 assert.ok(door);assert.equal(door.kind,"door");assert.equal(door.cutsWall,true);assert.equal(door.height,2.42);
 assert.ok(windowOpening);assert.equal(windowOpening.kind,"window");assert.equal(windowOpening.cutsWall,true);assert.equal(windowOpening.sillHeight,1.675);
});
test("stair placement closes the inventory drawer and can ray-pick a floor behind a wall hit",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/if\(isStair\)\{save\(\);\$\('drawer'\)\.classList\.remove\('open'\);return\}/);
 assert.match(game,/cancelPendingStairPlacement/);
 assert.doesNotMatch(game.match(/function setConstructionMode\(next\)\{([\\s\\S]*?)\\n \}/)?.[1]||"",/pendingStairPlacement/);
 assert.match(game,/if\(record&&wallNode\.visible!==false&&ownerRoot\?\.userData\?\.wallVisibilityRecords\?\.some\(entry=>entry\.meshes\?\.includes\(wallNode\)\)\)\{wallMesh=wallNode;wallRecord=record;wallHit=hit;wallDragRoomId=ownerRoot\?\.userData\.houseRoomId;break\}/);
 assert.match(game,/if\(floorHit&&floorRoot&&\(!wallMesh\|\|pendingStairPlacement\)\)/);
});

test("architectural walls do not cast hard shadow-map polygons and static sun shadows are invalidated on change",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/mesh\.castShadow=false;mesh\.receiveShadow=role!=='ceiling-surface'/);
 assert.match(game,/if\(\['wall-segment','floor-surface','ceiling-surface'\]\.includes\(architecturalRole\)\)\{o\.castShadow=false/);
 assert.match(game,/else if\(shadowMapDirty\)\{renderer\.shadowMap\.needsUpdate=true;shadowMapDirty=false\}/);
 assert.doesNotMatch(game,/if\(sun\.castShadow\|\|lampShadow\.castShadow\)renderer\.shadowMap\.needsUpdate=true/);
});

test("floor controls remain in the lower-left strip with wall tool before the add-floor control",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 const css=fs.readFileSync(path.join(process.cwd(),"assets/css/game-panels.css"),"utf8");
 const layout=fs.readFileSync(path.join(process.cwd(),"assets/css/layout-system.css"),"utf8");
 const sw=fs.readFileSync(path.join(process.cwd(),"service-worker.js"),"utf8");
 const html=fs.readFileSync(path.join(process.cwd(),"index.html"),"utf8");
 assert.match(game,/buildFloorSwitch\.append\(floorDisplayButton,wallCreationButton,wallDeletionButton,createFloorButton\)/);
 assert.match(css,/\.house-build-action-tools\{position:absolute!important;left:12px!important;right:auto!important;top:auto!important;bottom:12px!important;/);
 assert.match(game,/stage\.appendChild\(buildActionTools\)/);
 assert.ok(game.includes('function finishPaidFloorExpansion'));
 assert.ok(game.includes('showHousePaymentDialog({title,detail:'));
 assert.ok(game.includes('finishPaidFloorExpansion({beforeBounds:state.startBounds,afterBounds'));
 assert.ok(game.includes('freeStarterTiles=36'), 'the 6x6 starter footprint must be the explicit free construction allowance');
 assert.ok(game.includes('countBillableAddedGridTiles(beforeBounds,afterBounds,freeStarterTiles)'), 'wall expansion must bill only area beyond the 6x6 starter allowance');
 assert.ok(game.includes('countBillableAddedFloorModules(beforePolygon,afterPolygon,freeStarterTiles)'), 'floor polygon edits must use the same 6x6 free allowance');
 assert.ok(game.includes("measure:state.floorResize?'polygon':'bounds'"), 'wall dragging must bill from the resized room bounds, not a potentially stale floor-surface polygon');
assert.ok(game.includes('wallDrag.lastTarget=target'), 'successful wall-edge moves must retain the actual committed edge coordinate for billing');
assert.ok(game.includes('Number.isFinite(state.lastTarget)?{...state.startBounds,[edgeKey]:state.lastTarget}:actualAfterBounds'), 'wall expansion billing must use the successfully applied edge coordinate even if topology bounds lag');
assert.match(css,/\.house-payment-dialog:before/);
 assert.ok(game.includes("if(e.type==='pointerup'&&!state.custom&&!state.floorResize)"), 'wall billing must flush the final pointerup coordinate instead of relying only on throttled pointermove events');
 assert.ok(game.includes("document.body.appendChild(overlay)"), 'payment dialog must escape the stage stacking and clipping context');
 assert.match(css,/position:fixed!important/);
 assert.match(html,/game-panels\.css\?v=[^"]+/);
 assert.match(html,/layout-system\.css\?v=20261205-payment-modal-fix1/);
 assert.match(sw,/arday-shell-v\d+-[a-z0-9-]+/);
 assert.match(sw,/layout-system\.css\?v=20261205-payment-modal-fix1/);
 assert.match(layout,/body > \.house-payment-backdrop\s*\{[\s\S]*z-index: 2147483647 !important/);
 assert.match(layout,/footer\.bottom\s*\{\s*z-index: 2147483000 !important/);
 assert.match(layout,/body > \.house-payment-backdrop > \.house-payment-dialog\s*\{[\s\S]*background: linear-gradient/);
 assert.ok(game.includes("kicker.textContent='建筑施工结算'"), 'payment dialog labels must match the Chinese game UI');

 assert.ok(game.includes("measure='polygon'"), 'floor-vertex edits retain polygon-area billing');
 assert.ok(game.includes('startBounds:{...bounds}'));
 assert.ok(game.includes('startPolygon:houseFloorSurfacePolygon(room.id)'), 'scene wall dragging must snapshot the actual floor polygon for billing');
 assert.ok(game.includes('pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});wallDrag={pointerId:e.pointerId,roomId:room.id,side'), 'direct scene wall drags must register the pointer so window-level pointerup reaches billing');
 assert.ok(game.includes('floorResize?houseFloorSlabBounds(state.roomId)'));
 assert.ok(game.includes('startPolygon:surface.polygon.map(point=>point.slice())'));
 assert.ok(game.includes("finishPaidFloorExpansion({beforeBounds,afterBounds,beforePolygon:state.startPolygon,afterPolygon:surface?.polygon,title:'地板扩建'})"));
 assert.match(game,/floorCosts=\[50000,100000,180000/);
 assert.match(game,/if\(!saved\)\{[\s\S]*?id,name,room,kind:'scene',[\s\S]*?wallOffset:initialOffset/);
 assert.doesNotMatch(html,/id="roomLabel"|class="room-label"/);
});

 
test("starter living-room door keeps a direct route to the public hall",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/destination:'hall',wallSide:'right',wallOffset:\.45,x:3\.36/);
 assert.match(game,/enterRoomFromDoor\(item\.destination\|\|\(stack==='living'\?'hall':'living'\)\)/);
 assert.match(game,/if\(item\.isDoor&&item\.destination\)saved\.destination=item\.destination/);
 assert.ok(game.includes('settingsClickCount===1'));
 assert.ok(game.includes('settingsClickCount=0;s.money=(Number(s.money)||0)+100000'));
 assert.ok(game.includes('测试功能：双击设置按钮'));
});

test("legacy initial room walls are trimmed to perpendicular wall centerlines",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms.find(item=>item.id==="living"),bounds=context.ArdayHouseEditor.roomRect(room);
 for(const side of ["back","front"]){
  const segments=floor.wallSegments.filter(segment=>segment.roomId===room.id&&segment.legacySide===side);
  assert.ok(segments.length>0);
  for(const segment of segments)for(const point of [segment.start,segment.end]){
   assert.ok(point[0]>=bounds.minX-.001&&point[0]<=bounds.maxX+.001,"horizontal wall end must meet side-wall centerlines: "+side+" "+point);
  }
 }
 for(const side of ["left","right"]){
  const segments=floor.wallSegments.filter(segment=>segment.roomId===room.id&&segment.legacySide===side);
  assert.ok(segments.length>0);
  for(const segment of segments)for(const point of [segment.start,segment.end]){
   assert.ok(point[1]>=bounds.minZ-.001&&point[1]<=bounds.maxZ+.001,"side wall end must meet front/back centerlines: "+side+" "+point);
  }
 }
});

test("construction mode cancels stair placement through the scene bridge and restores saved room finishes",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 const mode=game.match(/function setConstructionMode\(next\)\{([\s\S]*?)\n \}/)?.[1]||"";
 assert.match(mode,/cancelPendingStairPlacement/);
 assert.doesNotMatch(mode,/pendingStairPlacement/);
 assert.match(game,/cancelPendingStairPlacement:\(\)=>\{/);
 assert.match(game,/function applySavedRoomFinishesToRoot\(root,room\)/);
 assert.match(game,/applySavedRoomFinishesToRoot\(root,room\)/);
 assert.match(game,/function setFloorDisplayMode\(mode='play'\)\{[^}]*invalidateShadowMap\(\)/);
});


test("all room floor finishes use large-scale, matte material textures", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  const worker = fs.readFileSync(path.join(process.cwd(), "service-worker.js"), "utf8");
  const html = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
  assert.match(source, /texture\.repeat\.set\(type==='floor'\?\.72:2\.5,type==='floor'\?\.72:1\)/);
  assert.match(source, /bumpMap:type==='floor'\?texture:null,bumpScale:type==='floor'\?\.0018:0/);
  assert.match(source, /roughness:type==='floor'\?\.98:\.96,metalness:0/);
  assert.match(source, /starter architectural floor uses broad, hand-finished oak boards/);
  assert.match(source, /if\(id==='buy-floor-oak-plank'\|\|id==='buy-floor-herringbone'\)/);
  assert.match(source, /else if\(id==='buy-floor-parquet'\)/);
  assert.match(source, /else if\(id==='buy-floor-marble'\)/);
  assert.match(source, /else if\(id==='buy-floor-slate'\)/);
  assert.match(source, /else if\(id==='buy-floor-checker'\)/);
  assert.match(source, /else if\(id==='buy-floor-concrete'\)/);
  assert.match(source, /else if\(id==='buy-floor-terrazzo'\)/);
  assert.match(worker, /arday-shell-v\d+-[a-z0-9-]+/);
  assert.match(html, /game\.js\?v=[^"]+/);
});



test("resize handles only target visible wall faces and separate projected hit areas",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/if\(floorSelected\|\|!isWallFaceVisible\(activeRoot,side\)\)\{button\.style\.display='none';continue\}/);
 assert.match(game,/edgeLines=\{back:\[\[b\.minX,y,b\.minZ\],\[b\.maxX,y,b\.minZ\]\]/);
 assert.match(game,/candidates=\[\.25,\.5,\.75\]/);
 assert.match(game,/placedHandlePoints\.map\(other=>Math\.hypot\(screen\[0\]-other\[0\],screen\[1\]-other\[1\]\)\)/);
});
test("build picking ignores cutaway-hidden wall meshes and wall furniture drags only target rendered wall faces",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/function isRaycastHitVisible\(hit\)\{[^}]*node\.visible===false/);
 assert.match(game,/architecturalHits=raycaster\.intersectObjects\(buildRoots,true\)\.filter\(isRaycastHitVisible\)/);
 assert.match(game,/function isWallFaceVisible\(roomGroup,side\)/);
 for(const side of ["back","front","left","right"])assert.ok(game.includes("visible:()=>isWallFaceVisible(roomGroup,'"+side+"')"),"wall drag must exclude cutaway-hidden "+side+" face");
});

test("completed wall-mounted furniture drags rebuild wall geometry before the final save", () => {
 const game = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
 assert.ok(game.includes("else if(label==='group-commit'&&operation==='move-object')refreshHouseArchitecture(affectedRoomIds)"));
 assert.ok(game.includes("if(!preview)save()"));
});

test("windows can move onto an internal custom wall and preserve a real wall opening after migration",()=>{
  const state=createFreshState(),house=context.ArdayHouseData.migrate(state),editor=context.ArdayHouseEditor.create(house,state.placed);
  const added=editor.addWallSegment("living",[0,-2.4],[0,2.4]);assert.equal(added.ok,true,added.reason);
  const windowRecord=state.placed.find(item=>item.id==="legacy-window");assert.ok(windowRecord);
  const moved=editor.moveObject(windowRecord.id,{wallSide:"custom",wallSegmentId:added.wallId,wallOffset:.35,y:1.675});
  assert.equal(moved.ok,true,moved.reason);
  const currentWindow=state.placed.find(item=>item.id===windowRecord.id),currentFloor=house.floors[0];
  assert.equal(currentWindow.wallSide,"custom");assert.equal(currentWindow.wallSegmentId,added.wallId);
  const opening=currentFloor.openings.find(item=>item.sourceObjectId===windowRecord.id);assert.ok(opening);assert.equal(opening.wallId,added.wallId);assert.ok(Math.abs(opening.offset-.35)<.001);
  const segment=currentFloor.wallSegments.find(item=>item.sourceWallId===added.wallId);const parts=context.ArdayHouseData.getWallSegmentsForSegment(segment,currentFloor.wallSegments,currentFloor.openings);
  assert.ok(parts.length>1,"custom wall must be geometrically split around the window opening");
  assert.ok(parts.every(part=>Math.abs(part.rotationY-Math.atan2(-2.4,0))<.001),"opening geometry must retain the diagonal/vertical custom wall orientation");
  context.ArdayHouseData.migrate(state);const restored=state.placed.find(item=>item.id===windowRecord.id),restoredOpening=state.house.floors[0].openings.find(item=>item.sourceObjectId===windowRecord.id);
  assert.equal(restored.wallSegmentId,added.wallId);assert.equal(restoredOpening.wallId,added.wallId);assert.ok(context.ArdayHouseData.getWallSegmentsForSegment(state.house.floors[0].wallSegments.find(item=>item.sourceWallId===added.wallId),state.house.floors[0].wallSegments,state.house.floors[0].openings).length>1);
});
test("custom wall opening resolves the nearest target wall when a legacy segment ID is missing",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],editor=context.ArdayHouseEditor.create(house,state.placed);
 const added=editor.addWallSegment("living",[0,-2.4],[0,2.4]);assert.equal(added.ok,true,added.reason);
 const windowRecord=state.placed.find(item=>item.id==="legacy-window");
 const moved=editor.moveObject(windowRecord.id,{wallSide:"custom",x:0,z:0,y:1.675});
 assert.equal(moved.ok,true,moved.reason);
 const restoredWindow=state.placed.find(item=>item.id==="legacy-window"),currentFloor=house.floors[0];
 assert.equal(restoredWindow.wallSide,"custom");assert.equal(restoredWindow.wallSegmentId,added.wallId);
 const opening=currentFloor.openings.find(item=>item.sourceObjectId===windowRecord.id);assert.ok(opening);assert.equal(opening.wallId,added.wallId);
});
test("moving a wall-mounted opening in an editor group survives the group commit and migration", () => {
 const state = createFreshState();
 const house = context.ArdayHouseData.migrate(state);
 const events = [];
 const editor = context.ArdayHouseEditor.create(house, state.placed, event => events.push(event));
 editor.beginGroup();
 const moved = editor.moveObject("legacy-window", { wallSide: "front", wallOffset: 1.2, y: 1.675 });
 assert.equal(moved.ok, true, moved.reason);
 assert.equal(events.at(-1).preview, true);
 editor.endGroup();
 assert.equal(events.at(-1).label, "group-commit");
 assert.equal(events.at(-1).operationLabel, "move-object");
 assert.deepEqual(Array.from(events.at(-1).affectedRoomIds), ["living"]);
 context.ArdayHouseData.sync(state);
 const record = state.placed.find(item => item.id === "legacy-window");
 const floor = state.house.floors[0];
 const opening = floor.openings.find(item => item.sourceObjectId === "legacy-window");
 assert.equal(record.wallSide, "front");
 assert.ok(Math.abs(record.wallOffset - 1.2) < .001);
 assert.equal(opening.wallId, "living-wall-front");
 assert.ok(Math.abs(opening.offset - 1.2) < .001);
 const front = floor.walls.find(item => item.id === "living-wall-front");
 const back = floor.walls.find(item => item.id === "living-wall-back");
 assert.ok(context.ArdayHouseData.getWallSegments(front, floor.openings).length > 1);
 assert.equal(context.ArdayHouseData.getWallSegments(back, floor.openings).length, 1);
});

test("raised built-in windows keep the wall opening aligned with the rendered frame and persist it", () => {
 const state=createFreshState();
 state.placed.push({id:"living-window",name:"客厅窗户",room:"living",kind:"scene",wallSide:"back",wallOffset:0,x:0,y:0,z:-3.19,width:2.2,depth:.2,openingSillOffset:1.625,openingHeight:1.95});
 const house=context.ArdayHouseData.migrate(state),events=[];
 const editor=context.ArdayHouseEditor.create(house,state.placed,event=>events.push(event));
 const moved=editor.moveObject("living-window",{wallOffset:1.1,y:.6});
 assert.equal(moved.ok,true,moved.reason);
 const floor=house.floors[0],opening=floor.openings.find(item=>item.sourceObjectId==="living-window"),record=state.placed.find(item=>item.id==="living-window");
 assert.ok(Math.abs(opening.sillHeight-2.225)<.001,"opening sill must equal group Y plus the frame's local lower edge");
 assert.ok(Math.abs(opening.height-1.95)<.001);
 assert.ok(Math.abs(opening.sillHeight-(record.y+1.625))<.001);
 context.ArdayHouseData.sync(state);
 const restored=state.house.floors[0].openings.find(item=>item.sourceObjectId==="living-window");
 assert.ok(Math.abs(restored.sillHeight-2.225)<.001,"migration must not reset the opening to its old fixed sill");
 assert.ok(Math.abs(restored.height-1.95)<.001);
 assert.ok(restored.sillHeight>=record.y+1.625-.001);
});

test("floor finish textures use distinct large-scale material patterns", () => {
  const game = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  for (const id of [
    "buy-floor-oak-plank", "buy-floor-herringbone", "buy-floor-parquet",
    "buy-floor-marble", "buy-floor-slate", "buy-floor-checker",
    "buy-floor-concrete", "buy-floor-terrazzo"
  ]) assert.ok(game.includes(id), "floor texture branch missing: " + id);
  assert.match(game, /texture\.repeat\.set\(type==='floor'\?\.72:2\.5,type==='floor'\?\.72:1\)/);
  assert.match(game, /bumpScale:type==='floor'\?\.0018:0/);
  assert.match(game, /roughness:type==='floor'\?\.98:\.96/);
  assert.match(game, /starter architectural floor uses broad, hand-finished oak boards/);
});

test("first floor purchase unlocks permanently and later room replacements are free", () => {
  const state = { money: 10000, roomFinishes: {}, inventory: [] };
  let activeRoom = "living";
  const calls = [];
  const system = context.ArdayInventorySystem.create({
    state, recipes: {}, shopCatalog: { "食物食材": [], furnitureCategories: {} },
    ingredientNames: {}, furnitureNameById: {}, getShopFurnitureGroup: () => "建筑类",
    getScene: () => ({ applyRoomFinish(id) { state.roomFinishes[activeRoom] = { ...(state.roomFinishes[activeRoom] || {}), floor: id }; return activeRoom; } }),
    pantryCount: () => 0, addEvent: (...args) => calls.push(["event", ...args]),
    toast: message => calls.push(["toast", message]), save: () => true,
    render: () => {}, openTab: () => {}, remember: () => {}, saySystem: () => {},
    moneyRecord: () => {}, $: () => null, feedback: null
  });
  system.purchase("buy-floor-concrete", "浅灰水泥地", 1300);
  assert.equal(state.money, 8700, "first acquisition is charged once");
  assert.ok(state.unlockedFloorFinishes.includes("buy-floor-concrete"));
  activeRoom = "bedroom";
  system.purchase("buy-floor-concrete", "浅灰水泥地", 1300);
  assert.equal(state.money, 8700, "same floor is free in another room");
  assert.equal(state.roomFinishes.bedroom.floor, "buy-floor-concrete");
  system.purchase("buy-floor-marble", "奶油石砖", 3250);
  assert.equal(state.money, 5450, "a different floor is charged on its first purchase");
  system.purchase("buy-floor-marble", "奶油石砖", 3250);
  assert.equal(state.money, 5450, "the newly unlocked floor is free on subsequent changes");
});

test("floor finishes already present in legacy room saves are treated as unlocked", () => {
  const state = { money: 5000, roomFinishes: { living: { floor: "buy-floor-oak-plank" } }, inventory: [] };
  const system = context.ArdayInventorySystem.create({
    state, recipes: {}, shopCatalog: { "食物食材": [], furnitureCategories: {} },
    ingredientNames: {}, furnitureNameById: {}, getShopFurnitureGroup: () => "建筑类",
    getScene: () => ({ applyRoomFinish: () => "living" }),
    pantryCount: () => 0, addEvent: () => {}, toast: () => {}, save: () => true,
    render: () => {}, openTab: () => {}, remember: () => {}, saySystem: () => {},
    moneyRecord: () => {}, $: () => null, feedback: null
  });
  system.purchase("buy-floor-oak-plank", "白橡木地板", 2020);
  assert.equal(state.money, 5000, "legacy-used floors must not be charged again");
  assert.ok(state.unlockedFloorFinishes.includes("buy-floor-oak-plank"));
});


test("moved wall openings stay attached to the canonical wall center after save migration",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),editor=context.ArdayHouseEditor.create(house,state.placed);
 const resized=editor.moveWall("living","right",4.8);
 assert.equal(resized.ok,true,resized.reason);
 const moved=editor.moveObject("legacy-window",{wallSide:"front",wallOffset:1.2,y:1.675});
 assert.equal(moved.ok,true,moved.reason);
 const room=house.floors[0].rooms.find(item=>item.id==="living"),bounds=context.ArdayHouseEditor.roomRect(room),record=state.placed.find(item=>item.id==="legacy-window");
 assert.ok(Math.abs(record.x-1.8)<.001,"the window must use the shifted wall center plus its local offset");
 const opening=house.floors[0].openings.find(item=>item.sourceObjectId==="legacy-window");
 assert.ok(opening);assert.equal(opening.wallId,"living-wall-front");assert.ok(Math.abs(opening.offset-1.2)<.001);assert.ok(Math.abs(opening.sillHeight-1.675)<.001);
 context.ArdayHouseData.migrate(state);
 const restored=state.placed.find(item=>item.id==="legacy-window"),restoredOpening=state.house.floors[0].openings.find(item=>item.sourceObjectId==="legacy-window");
 assert.ok(Math.abs(restored.x-1.8)<.001);assert.ok(Math.abs(restored.wallOffset-1.2)<.001);
 assert.equal(restoredOpening.wallId,"living-wall-front");assert.ok(Math.abs(restoredOpening.offset-1.2)<.001);assert.ok(Math.abs(restoredOpening.sillHeight-1.675)<.001);
 const restoredFloor=state.house.floors[0],frontWall=restoredFloor.walls.find(item=>item.roomId==="living"&&item.side==="front"),backWall=restoredFloor.walls.find(item=>item.roomId==="living"&&item.side==="back");
 assert.ok(context.ArdayHouseData.getWallSegments(frontWall,restoredFloor.openings).length>1,"the destination wall must retain the window cut");
 assert.equal(context.ArdayHouseData.getWallSegments(backWall,restoredFloor.openings).length,1,"the source wall must be rebuilt without the old cut");
 assert.ok(bounds.maxX>bounds.minX);
});

test("floor furniture search uses the owning room bounds rather than world origin",()=>{
 const placement=context.ArdayFurniturePlacement,item={width:.6,depth:.6,group:{position:{x:0,z:0},rotation:{y:0}}},bounds={minX:10,maxX:14,minZ:-4,maxZ:2};
 const result=placement.scanFloorPositions(item,[],bounds,(candidate,x,z)=>x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ,0);
 assert.ok(result);
 assert.ok(result.x>=bounds.minX+.3&&result.x<=bounds.maxX-.3);
 assert.ok(result.z>=bounds.minZ+.3&&result.z<=bounds.maxZ-.3);
 assert.ok(Math.hypot(result.x-12,result.z+1)<.6,"search should start near the room center");
});

test("inventory furniture without a saved transform never enters the legacy restore fallback",()=>{
 const game=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(game,/if\(!placed&&record&&restoring\)/);
 assert.match(game,/scanFloorPositions\(item,furnitureRegistry,placementBounds,canPlaceFurniture,rotation\)/);
 assert.match(game,/pendingBounds=pendingRoom\?window\.ArdayHouseEditor\.roomRect\(pendingRoom\):roomBounds/);
 assert.match(game,/if\(!placed&&record&&restoring\)\s*\{[\s\S]{0,1500}const chosen=available\|\|fallbackSpots\[0\]/);
 assert.doesNotMatch(game,/if\(!placed&&record\)\s*\{/);
});


test("door movement respects the canonical opening width instead of a missing legacy furniture width",()=>{
 const state=createFreshState();
 state.placed.push({id:"test-door",name:"默认室内木门",room:"living",kind:"furniture",destination:"hall",wallSide:"back",wallOffset:0,x:0,y:0,z:-3.29});
 const house=context.ArdayHouseData.migrate(state),editor=context.ArdayHouseEditor.create(house,state.placed),opening=house.floors[0].openings.find(item=>item.sourceObjectId==="test-door");
 assert.ok(opening);assert.equal(opening.kind,"door");assert.equal(opening.width,1.24);
 const result=editor.moveObject("test-door",{wallSide:"back",wallOffset:3.2,y:0});
 assert.equal(result.ok,false);assert.match(result.reason,/超出墙体边界/);
});


test("persisted wall offset remains authoritative when legacy world coordinates are stale",()=>{
 const state=createFreshState();
 const house=context.ArdayHouseData.migrate(state),record=state.placed.find(item=>item.id==="legacy-window");
 record.wallOffset=1.2;record.x=-2.7;
 context.ArdayHouseData.migrate(state);
 const restored=state.placed.find(item=>item.id==="legacy-window"),opening=state.house.floors[0].openings.find(item=>item.sourceObjectId==="legacy-window");
 assert.ok(Math.abs(restored.wallOffset-1.2)<.001);
 assert.ok(Math.abs(restored.x-1.2)<.001,"world X must be projected from the canonical wall offset");
 assert.ok(Math.abs(opening.offset-1.2)<.001);
});

test("legacy built-in window width is repaired instead of persisting the zero-width registry fallback",()=>{
 const state=createFreshState();
 state.placed.push({id:"living-window",name:"客厅窗户",room:"living",kind:"scene",wallSide:"back",wallOffset:.4,x:.4,y:0,z:-3.29,width:.3,depth:.2});
 const house=context.ArdayHouseData.migrate(state),opening=house.floors[0].openings.find(item=>item.sourceObjectId==="living-window");
 assert.ok(opening);
 assert.equal(opening.width,2.2);
});

test("opening offset is converted from source-wall center to each split topology segment",()=>{
 const segments=[
  {id:"wall-left",sourceWallId:"wall-back",roomId:"living",legacySide:"back",start:[-3,-3],end:[-1,-3],height:4.8,thickness:.2},
  {id:"wall-right",sourceWallId:"wall-back",roomId:"living",legacySide:"back",start:[-1,-3],end:[3,-3],height:4.8,thickness:.2}
 ];
 const opening={id:"window-opening",wallId:"wall-back",offset:1.5,width:2.2,height:1.85,sillHeight:1.675,cutsWall:true};
 const parts=context.ArdayHouseData.getWallSegmentsForSegment(segments[1],segments,[opening]);
 const pointCovered=parts.some(part=>{
  const [x,y,z]=part.center,[w,h]=[part.size[0],part.size[1]];
  return 1.5>=x-w/2-.001&&1.5<=x+w/2+.001&&2.5>=y-h/2-.001&&2.5<=y+h/2+.001&&Math.abs(z+3)<.001;
 });
 assert.equal(pointCovered,false,"the center of the window opening must remain empty on the split wall segment");
});


test("house migration removes orphaned openings after legacy window aliases are retired",()=>{
 const state=createFreshState(),house=context.ArdayHouseData.migrate(state),floor=house.floors[0],room=floor.rooms[0];
 floor.openings.push({id:"opening-retired-window",sourceObjectId:"retired-window",roomId:"living",wallId:"living-wall-back",kind:"window",width:2.2,height:1.85,offset:-1.4,sillHeight:1.675,cutsWall:true});
 room.openingIds.push("opening-retired-window");
 context.ArdayHouseData.migrate(state);
 assert.equal(floor.openings.some(opening=>opening.id==="opening-retired-window"),false);
 assert.equal(room.openingIds.includes("opening-retired-window"),false);
});

test("wall expansion repairs missing perimeter spans and restores a closed room boundary", () => {
  const state = createFreshState();
  const house = context.ArdayHouseData.migrate(state);
  const floor = house.floors[0];
  const room = floor.rooms.find(item => item.id === "living");
  const bounds = context.ArdayHouseEditor.roomRect(room);
  const back = floor.wallSegments.find(segment => segment.roomId === room.id && segment.legacySide === "back");
  assert.ok(back);
  floor.wallSegments = floor.wallSegments.filter(segment => segment !== back);
  const middle = (bounds.minX + bounds.maxX) / 2;
  floor.wallSegments.push(
    { ...back, id: "back-left-gap-test", sourceSegmentId: "back-left-gap-test", start: [bounds.minX, bounds.minZ], end: [middle - 0.6, bounds.minZ], startNodeId: null, endNodeId: null },
    { ...back, id: "back-right-gap-test", sourceSegmentId: "back-right-gap-test", start: [middle + 0.6, bounds.minZ], end: [bounds.maxX, bounds.minZ], startNodeId: null, endNodeId: null }
  );

  const editor = context.ArdayHouseEditor.create(house, state.placed);
  const expanded = editor.moveWall(room.id, "right", bounds.maxX + 1.2);
  assert.equal(expanded.ok, true, expanded.reason);

  const currentFloor = house.floors[0];
  const currentRoom = currentFloor.rooms.find(item => item.id === room.id);
  const currentBounds = context.ArdayHouseEditor.roomRect(currentRoom);
  for (const side of ["back", "front", "left", "right"]) {
    const edge = side === "back" ? { axis: 1, fixed: currentBounds.minZ, min: currentBounds.minX, max: currentBounds.maxX }
      : side === "front" ? { axis: 1, fixed: currentBounds.maxZ, min: currentBounds.minX, max: currentBounds.maxX }
      : side === "left" ? { axis: 0, fixed: currentBounds.minX, min: currentBounds.minZ, max: currentBounds.maxZ }
      : { axis: 0, fixed: currentBounds.maxX, min: currentBounds.minZ, max: currentBounds.maxZ };
    const ranges = currentFloor.wallSegments
      .filter(segment => segment.roomId === currentRoom.id && segment.legacySide === side && segment.kind !== "custom" && !segment.suppressedByUser)
      .filter(segment => Math.abs(segment.start[edge.axis] - edge.fixed) < 0.04 && Math.abs(segment.end[edge.axis] - edge.fixed) < 0.04)
      .map(segment => [Math.min(segment.start[1 - edge.axis], segment.end[1 - edge.axis]), Math.max(segment.start[1 - edge.axis], segment.end[1 - edge.axis])])
      .sort((a, b) => a[0] - b[0]);
    assert.ok(ranges.length, side + " perimeter wall must exist");
    assert.ok(Math.abs(ranges[0][0] - edge.min) < 0.04, side + " perimeter must begin at the room corner");
    let covered = ranges[0][1];
    for (const range of ranges.slice(1)) {
      assert.ok(range[0] <= covered + 0.04, side + " perimeter must not contain a gap");
      covered = Math.max(covered, range[1]);
    }
    assert.ok(Math.abs(covered - edge.max) < 0.04, side + " perimeter must end at the room corner");
  }
  assert.equal(currentFloor.topology.faces.some(face => face.roomIds.includes(currentRoom.id)), true);
  assert.equal(editor.validate().ok, true);
});

test("wall drawing can begin on an existing wall and the wall/delete tools remain adjacent", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  assert.match(source, /wallCreationToolActive&&\(wallHit\|\|floorHit\)/);
  assert.match(source, /wallHit=hit/);
  assert.match(source, /buildFloorSwitch\.append\(floorDisplayButton,wallCreationButton,wallDeletionButton,createFloorButton\)/);
  assert.match(source, /wallDeletionButton\.textContent='删'/);
});


test("dream motes fill each room footprint and drift vertically and across the room",()=>{
 const source=fs.readFileSync(path.join(process.cwd(),"assets/js/game.js"),"utf8");
 assert.match(source,/function createRoomAmbientMotes\(parent,room,bounds,ceiling\)/);
 assert.match(source,/Math\.max\(28,Math\.min\(isTouchDevice\?34:44/);
 assert.match(source,/gl_PointSize=clamp\(\(2\.6\+aSize\*1\.5\+pulse\*\.8\)\*\(34\.0\/max\(1\.0,-mvPosition\.z\)\),4\.8,7\.2\)/);
 assert.match(source,/p\.x\+=sin\(uTime\*\.2\+aPhase\)\*\.18/);
 assert.match(source,/mod\(position\.y\+uTime\*\.105,uCeiling-\.48\)/);
 assert.match(source,/const palette=\[0xffa93d,0x38cfff,0xa879ff,0xff65b7\]/);
 assert.match(source,/gl_FragColor=vec4\(vColor\*1\.85,alpha\)/);
 assert.doesNotMatch(source,/const moteCount=22/);
 assert.doesNotMatch(source,/const moteCount=22/);
 assert.doesNotMatch(source,/const moteCount=22/);
});

test("career, faction application, and teammate recruitment have independent daily quotas", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  assert.match(source, /function dailyJobApplicationCount\(at=Date\.now\(\)\)/);
  assert.match(source, /function dailyFactionApplicationCount\(at=Date\.now\(\)\)/);
  assert.match(source, /function dailyTeammateRecruitmentCount\(at=Date\.now\(\)\)/);
  assert.match(source, /dailyChanceLocked=!canMakeDailyJobApplication\(\)/);
  assert.match(source, /chanceLocked=!canMakeDailyFactionApplication\(\)/);
  assert.match(source, /consumeDailyJobApplication\(\)/);
  assert.match(source, /consumeDailyFactionApplication\(now\)/);
  assert.match(source, /consumeDailyTeammateRecruitment\('个人队友招募',sentAt\)/);
  assert.match(source, /function dailyGuildReferralCount\(at=Date\.now\(\)\)\{return dailyTeammateRecruitmentCount\(at\)\}/);
  assert.match(source, /今日申请 '\+dailyJobApplicationCount\(\)\+'\/2/);
  assert.match(source, /今日申请 '\+dailyFactionApplicationCount\(\)\+'\/2/);
  assert.match(source, /今日招募 '\+dailyTeammateRecruitmentCount\(\)\+'\/2/);
});

test("moving a window to a custom wall preserves the exact wall identity through game drag and save", () => {
  const game = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  assert.match(game, /wallSegmentId:item\.wallSide==='custom'\?item\.wallSegmentId:undefined/);
  assert.match(game, /saved\.wallSegmentId=item\.wallSide==='custom'\?item\.wallSegmentId:null/);
  assert.match(game, /saved\.wallNormal=item\.wallSide==='custom'&&Array\.isArray\(item\.wallNormal\)/);
  assert.match(game, /if\(side==='custom'&&!customSegment\)return false/);
});

test("Arday scheduled activity letters have expanded, varied flirtation pools", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "assets/js/letter-copy.js"), "utf8");
  const overrides = fs.readFileSync(path.join(process.cwd(), "assets/js/letter-copy-overrides.js"), "utf8");
  const sandbox = { Math, window: {} };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: "letter-copy.js" });
  vm.runInContext(overrides, sandbox, { filename: "letter-copy-overrides.js" });
  const triggers = ["read","laundry","music","walk","tidy","exercise","playPiano","listenRecords","purchase","computerPlay","watchTV","browseWeb","program","write","chat","rest","cook","meal"];
  for (const trigger of triggers) {
    const seen = new Set();
    for (let n = 0; n < 5; n++) {
      const letter = sandbox.window.ArdayLetterCopy.generate({state:{ardayLetterHistory:[...seen]},trigger,random:()=>0.99});
      assert.ok(letter && letter.id && letter.title && letter.detail, trigger + " returns a complete letter");
      assert.ok(!seen.has(letter.id), trigger + " does not repeat before its pool is exhausted");
      seen.add(letter.id);
    }
    assert.ok(seen.size >= 5, trigger + " has at least five selectable letters");
  }
  assert.match(overrides, /别只看书，看看我/);
  assert.match(sandbox.window.ArdayLetterCopy.generate({state:{},trigger:"read",random:()=>0.99}).detail, /我喜欢你这样对我说话/);
  assert.match(overrides, /这一口给你/);
});

test("anomaly bureau admission requires elite combat, rapport, progression, clear record and S rating", () => {
  const career = fs.readFileSync(path.join(process.cwd(), "assets/js/game-data/career-data.js"), "utf8");
  const game = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  assert.match(career, /id:'anomaly-bureau'[^}]*joinRequirements:\{combat:90,friend:75,tier:'A',clears:5,bestRating:'S'\}/);
  assert.match(game, /successful\.length<Number\(req\.clears\|\|0\)/);
  assert.match(game, /successful\.some\(result=>dungeonTierIndex\(result\.tier\)>=dungeonTierIndex\(req\.tier\)\)/);
  assert.match(game, /!\['SS','S'\]\.includes\(best\)/);
  assert.match(game, /Math\.max\(\.04,Math\.min\(\.18,\.07\+/);
  assert.match(game, /isBureau\?\{cooldownUntil:now\+14\*86400000\}/);
  assert.match(game, /累计成功 '\+bureauClears\+'\//);
});


test("profile challenge and reading records use compact divider-free layouts and shop masthead keeps its English cover text", () => {
  const game = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  const styles = fs.readFileSync(path.join(process.cwd(), "assets/css/game-interactions.css"), "utf8");
  assert.match(game, /shop-cover-season">THE ART OF<br>EVERYDAY LIVING/);
  assert.match(game, /shop-cover-title">Objects<br><i>with a story\.<\/i>/);
  assert.match(game, /shop-cover-stamp">A HOME<br>IN THE<br>MAKING/);
  assert.match(game, /dossier-record-section/);
  assert.match(game, /dossier-tier-grid/);
  assert.match(game, /<details class="dossier-record-section dossier-dungeon-section" open>/);
  assert.match(game, /<details class="dossier-record-section dossier-reading-section" open>/);
  assert.match(game, /dossier-record-chevron/);
  assert.match(game, /dossier-record-content/);
  assert.match(styles, /dossier-record-heading:focus-visible/);
  assert.match(styles, /background:linear-gradient\(135deg,#a45b55,#914b49\)!important/);
  assert.match(styles, /background:#f1dfd2!important;color:#98514a!important/);
  assert.match(styles, /grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,205px\),1fr\)\)/);
  assert.match(game, /dossier-reading-track/);
  assert.doesNotMatch(game, /暂无阅读记录/);
  assert.match(styles, /\.drawer \.dossier-hero\{border:0!important\}/);
  assert.match(styles, /\.drawer \.dossier-tier-card\{[^}]*border:0!important/);
  assert.match(styles, /\.drawer \.dossier-reading-row\{[^}]*border:0!important/);
});


test("character tap feedback uses star particles instead of faceted square-like solids", () => {
  const game = fs.readFileSync(path.join(process.cwd(), "assets/js/game.js"), "utf8");
  const start = game.indexOf("function showCharacterTap()");
  const end = game.indexOf("function updateFeedbackEffects", start);
  assert.ok(start >= 0 && end > start, "character tap feedback function exists");
  const effect = game.slice(start, end);
  assert.match(effect, /new T\.Shape\(\)/);
  assert.match(effect, /new T\.ShapeGeometry\(starShape\)/);
  assert.match(effect, /const palette=\[0xffe4a6,0xf4c987,0xd98d68/);
  assert.match(effect, /radius=\.055\+\(i%2\)\*\.025/);
  assert.match(effect, /i%3===0\?\.022:\.016/);
  assert.match(effect, /Math\.sin\(angle\)\*\(\.07\+\(i%3\)\*\.012\),\.04\+\(i%3\)\*\.01/);
  assert.match(effect, /star\.userData\.baseScale=star\.scale\.x/);
  assert.match(effect, /child\.scale\.setScalar\(child\.userData\.baseScale\*\(\.88\+Math\.sin\(progress\*Math\.PI\)\*\.12\)\)/);
  assert.doesNotMatch(effect, /child\.scale\.setScalar\(\.82\+Math\.sin/);
  assert.doesNotMatch(effect, /OctahedronGeometry|BoxGeometry|Box3/);
});
