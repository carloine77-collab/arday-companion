(()=>{
'use strict';
const VERSION=1;
const ROOM_SPECS=[
 {id:'living',name:'客厅',wallColor:0xd5d1c9,floorColor:0xc4a783},
 {id:'bedroom',name:'卧室',wallColor:0xd0d1d0,floorColor:0xb99b83},
 {id:'kitchen',name:'厨房',wallColor:0xd8d5ce,floorColor:0xc0a487},
 {id:'bathroom',name:'浴室',wallColor:0xd7d8d4,floorColor:0xb8b6aa}
];
const WALLS=[
 {side:'back',center:[0,2.35,-4.08],size:[10.8,4.8,.2]},
 {side:'front',center:[0,2.35,4.08],size:[10.8,4.8,.2]},
 {side:'left',center:[-5.3,2.35,0],size:[.2,4.8,8.16]},
 {side:'right',center:[5.3,2.35,0],size:[.2,4.8,8.16]}
];
const FLOOR={center:[0,-.14,0],size:[10.8,.28,8.4],bounds:{minX:-5.14,maxX:5.14,minZ:-3.92,maxZ:3.92}};
const CEILING={center:[0,4.78,0],size:[10.8,.12,8.4]};
const validRoom=id=>ROOM_SPECS.some(room=>room.id===id);
function inferWall(item){
 if(['back','front','left','right'].includes(item.wallSide))return item.wallSide;
 const x=Number(item.x)||0,z=Number(item.z)||0;
 const distances=[['back',Math.abs(z+3.89)],['front',Math.abs(z-3.89)],['left',Math.abs(x+5.16)],['right',Math.abs(x-5.16)]].sort((a,b)=>a[1]-b[1]);
 return distances[0][1]<=.65?distances[0][0]:null;
}
function migrate(state){
 if(!state||typeof state!=='object')throw new TypeError('Arday house migration requires a save-state object');
 const placed=Array.isArray(state.placed)?state.placed:[];
 const house=state.house&&typeof state.house==='object'?state.house:{};
 const existingFloors=Array.isArray(house.floors)?house.floors:[];
 let floor=existingFloors.find(item=>item&&item.id==='floor-1');
 if(!floor){
  floor={id:'floor-1',name:'一层',elevation:0,wallHeight:4.8,rooms:[],walls:[],floorSlabs:[],ceilings:[],openings:[],objects:[]};
  existingFloors.unshift(floor);
 }
 floor.elevation=Number.isFinite(Number(floor.elevation))?Number(floor.elevation):0;
 floor.wallHeight=Number.isFinite(Number(floor.wallHeight))?Number(floor.wallHeight):4.8;
 floor.rooms=Array.isArray(floor.rooms)?floor.rooms:[];
 floor.walls=Array.isArray(floor.walls)?floor.walls:[];
 floor.floorSlabs=Array.isArray(floor.floorSlabs)?floor.floorSlabs:[];
 floor.ceilings=Array.isArray(floor.ceilings)?floor.ceilings:[];
 floor.openings=Array.isArray(floor.openings)?floor.openings:[];
 floor.objects=Array.isArray(floor.objects)?floor.objects:[];
 floor.openings=floor.openings.filter(item=>item&&item.representation!=='legacy-wall-mounted-entity');
 for(const spec of ROOM_SPECS){
  let room=floor.rooms.find(item=>item&&item.id===spec.id);
  if(!room){
   room={id:spec.id,name:spec.name,floorId:'floor-1',legacySceneKey:spec.id,layoutMode:'isolated-overlay',origin:[0,0,0],footprint:{width:10.8,depth:8.4},bounds:{...FLOOR.bounds},wallColor:spec.wallColor,floorColor:spec.floorColor,wallIds:[],floorSlabId:spec.id+'-floor',ceilingId:spec.id+'-ceiling',openingIds:[],objectIds:[]};
   floor.rooms.push(room);
  }
  room.floorId='floor-1';
  room.legacySceneKey=room.legacySceneKey||spec.id;
  room.layoutMode=room.layoutMode||'isolated-overlay';
  room.origin=Array.isArray(room.origin)?room.origin.slice(0,3):[0,0,0];
  room.footprint=room.footprint&&typeof room.footprint==='object'?room.footprint:{width:10.8,depth:8.4};
  room.bounds=room.bounds&&typeof room.bounds==='object'?room.bounds:{...FLOOR.bounds};
  room.wallIds=Array.isArray(room.wallIds)?room.wallIds:[];
  room.openingIds=[];
  room.objectIds=Array.isArray(room.objectIds)?room.objectIds:[];
  room.wallColor=room.wallColor??spec.wallColor;room.floorColor=room.floorColor??spec.floorColor;
  const slabId=room.floorSlabId||spec.id+'-floor';room.floorSlabId=slabId;
  if(!floor.floorSlabs.some(item=>item&&item.id===slabId))floor.floorSlabs.push({id:slabId,roomId:spec.id,center:FLOOR.center.slice(),size:FLOOR.size.slice(),bounds:{...FLOOR.bounds},finishRoomKey:spec.id});
  const ceilingId=room.ceilingId||spec.id+'-ceiling';room.ceilingId=ceilingId;
  if(!floor.ceilings.some(item=>item&&item.id===ceilingId))floor.ceilings.push({id:ceilingId,roomId:spec.id,center:CEILING.center.slice(),size:CEILING.size.slice(),displayMode:'controlled-by-active-floor'});
  for(const wallSpec of WALLS){
   const wallId=spec.id+'-wall-'+wallSpec.side;
   if(!floor.walls.some(item=>item&&item.id===wallId))floor.walls.push({id:wallId,roomId:spec.id,side:wallSpec.side,center:wallSpec.center.slice(),size:wallSpec.size.slice(),segments:[]});
   if(!room.wallIds.includes(wallId))room.wallIds.push(wallId);
  }
  const roomObjects=placed.filter(item=>item&&item.room===spec.id&&typeof item.id==='string');
  room.objectIds=roomObjects.map(item=>item.id);
  const openingObjects=roomObjects.filter(item=>item.kind==='scene'||item.isDoor||/门|窗/.test(String(item.name||'')));
  for(const item of openingObjects){
   const side=inferWall(item);if(!side)continue;
   const openingId='opening-'+item.id;
   if(!floor.openings.some(opening=>opening&&opening.id===openingId)){
    floor.openings.push({id:openingId,roomId:spec.id,wallId:spec.id+'-wall-'+side,sourceObjectId:item.id,kind:/门/.test(String(item.name||''))||item.isDoor?'door':'window',representation:'legacy-wall-mounted-entity',cutsWall:false});
   }
   if(!room.openingIds.includes(openingId))room.openingIds.push(openingId);
  }
 }
 for(const room of floor.rooms)room.openingIds=floor.openings.filter(opening=>opening&&opening.roomId===room.id).map(opening=>opening.id);
 floor.objects=placed.filter(item=>item&&typeof item.id==='string'&&validRoom(item.room)).map(item=>({id:item.id,roomId:item.room,kind:item.kind||'furniture'}));
 house.schemaVersion=VERSION;
 house.coordinateSystem=house.coordinateSystem||'world-y-up';
 house.layoutMode=house.layoutMode||'legacy-overlaid';
 house.floors=existingFloors;
 house.migration={...(house.migration||{}),legacyRoomsImported:true,sourceSaveVersion:'arday-save-v2'};
 state.house=house;
 return house;
}
window.ArdayHouseData={version:VERSION,roomSpecs:ROOM_SPECS.map(item=>({...item})),migrate,sync:migrate};
})();