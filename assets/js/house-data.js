(()=>{
'use strict';
const VERSION=7;
function inferWall(item){
 if(['back','front','left','right'].includes(item.wallSide))return item.wallSide;
 const x=Number(item.x)||0,z=Number(item.z)||0;
 const distances=[['back',Math.abs(z+3.89)],['front',Math.abs(z-3.89)],['left',Math.abs(x+5.16)],['right',Math.abs(x-5.16)]].sort((a,b)=>a[1]-b[1]);
 return distances[0][1]<=.65?distances[0][0]:null;
}

function wallNormal(side){return side==='back'?[0,0,1]:side==='front'?[0,0,-1]:side==='left'?[1,0,0]:[-1,0,0]}
function wallAxisCenter(floor,roomId,side,origin=[0,0,0]){const axis=side==='back'||side==='front'?0:1,segments=(floor.wallSegments||[]).filter(segment=>segment.roomId===roomId&&segment.legacySide===side&&!segment.suppressedByUser&&!segment.suppressedBySharedBoundary),values=segments.flatMap(segment=>[segment.start?.[axis],segment.end?.[axis]]).map(Number).filter(Number.isFinite);if(values.length)return (Math.min(...values)+Math.max(...values))/2;const wall=(floor.walls||[]).find(item=>item.roomId===roomId&&item.side===side),index=axis===0?0:2;return Number.isFinite(Number(wall?.center?.[index]))?Number(wall.center[index]):Number(origin[index])||0}
function getWallSegments(wall,openings=[]){
 if(!wall)return [];
 const [cx,cy,cz]=wall.center,[sx,sy,sz]=wall.size,alongX=wall.side==='back'||wall.side==='front';
 const halfAlong=(alongX?sx:sz)/2,halfHeight=sy/2;
 const cuts=openings.filter(o=>o&&o.wallId===wall.id&&o.cutsWall===true&&Number(o.width)>0&&Number(o.height)>0).map(o=>({o,at:Number(o.offset)||0,low:(Number(o.sillHeight)||0)-halfHeight,high:(Number(o.sillHeight)||0)+Number(o.height)-halfHeight}));
 if(!cuts.length){
  if(wall.segmentMode==='custom'&&wall.segments?.length)return wall.segments;
  return [{id:wall.id+'-segment-0',center:wall.center.slice(),size:wall.size.slice(),sourceWallId:wall.id}];
 }
 const xs=[-halfAlong,halfAlong,...cuts.flatMap(c=>[Math.max(-halfAlong,c.at-Number(c.o.width)/2),Math.min(halfAlong,c.at+Number(c.o.width)/2)])].sort((a,b)=>a-b);
 const ys=[-halfHeight,halfHeight,...cuts.flatMap(c=>[Math.max(-halfHeight,c.low),Math.min(halfHeight,c.high)])].sort((a,b)=>a-b);
 const uniq=a=>a.filter((v,i)=>i===0||Math.abs(v-a[i-1])>.0001),ux=uniq(xs),uy=uniq(ys),out=[];
 for(let i=0;i<ux.length-1;i++)for(let j=0;j<uy.length-1;j++){
  const at=(ux[i]+ux[i+1])/2,y=(uy[j]+uy[j+1])/2;
  if(cuts.some(c=>Math.abs(at-c.at)<Number(c.o.width)/2&&y>c.low&&y<c.high))continue;
  const w=ux[i+1]-ux[i],h=uy[j+1]-uy[j];if(w<.001||h<.001)continue;
  out.push({id:wall.id+'-segment-'+out.length,sourceWallId:wall.id,center:alongX?[cx+at,cy+y,cz]:[cx,cy+y,cz+at],size:alongX?[w,h,sz]:[sx,h,w]});
 }
 return out;
}
function floorStep(floor){
 const room=floor?.rooms?.[0],slab=(floor?.floorSlabs||[]).find(item=>item.roomId===room?.id)||floor?.floorSlabs?.[0];
 const ceiling=(floor?.ceilings||[]).find(item=>item.roomId===room?.id)||floor?.ceilings?.[0];
 const slabThickness=Number(slab?.size?.[1])||.28,ceilingThickness=Number(ceiling?.size?.[1])||.12;
 return Number(floor?.wallHeight||4.8)+(slabThickness+ceilingThickness)/2;
}
function isFloorVisible(floorId,activeFloorId,mode='play'){if(mode==='overview')return true;return floorId===activeFloorId}
function shouldShowWall(wall,cameraLocal,margin=.04){
 const n=Array.isArray(wall?.normal)&&wall.normal.length>=3?wall.normal:wallNormal(wall.side),d=[cameraLocal[0]-wall.center[0],cameraLocal[1]-wall.center[1],cameraLocal[2]-wall.center[2]];
 // Wall normals point into the room. A wall facing the camera is the near-side
 // boundary and must be hidden; retain the opposite wall from the room interior.
 return d[0]*n[0]+d[1]*n[1]+d[2]*n[2]>margin;
}
function linkCeilingSurfaces(house){
 const floors=Array.isArray(house&&house.floors)?house.floors:[];
 for(const floor of floors)for(const ceiling of floor.ceilings||[]){
  const room=(floor.rooms||[]).find(r=>r.id===ceiling.roomId);
  const expected=Number(floor.nextFloorElevation??(Number(floor.elevation)+floorStep(floor)));
  const above=floors.find(f=>f.id!==floor.id&&Math.abs(Number(f.elevation)-expected)<.05);
  const upperRoom=above&&(above.rooms||[]).find(r=>r.id===room?.id||(r.roomStackId||r.id)===(room?.roomStackId||room?.id));
  const slab=upperRoom&&(above.floorSlabs||[]).find(s=>s.id===upperRoom.floorSlabId);
  ceiling.sourceSlabId=slab?.id||null;ceiling.sourceFloorId=slab?above.id:null;
  ceiling.renderSource=slab?'upper-floor-slab':'standalone-ceiling';
 }
}
function normalizeEditableHouse(house,placed){
 const floors=Array.isArray(house.floors)?house.floors:[];
 for(const floor of floors){
  floor.wallHeight=Number.isFinite(Number(floor.wallHeight))?Number(floor.wallHeight):4.8;
  floor.rooms=Array.isArray(floor.rooms)?floor.rooms:[];
  floor.walls=Array.isArray(floor.walls)?floor.walls:[];
  floor.floorSlabs=Array.isArray(floor.floorSlabs)?floor.floorSlabs:[];
  floor.ceilings=Array.isArray(floor.ceilings)?floor.ceilings:[];
  floor.openings=Array.isArray(floor.openings)?floor.openings:[];
  for(const room of floor.rooms){
   room.floorId=floor.id;
   room.origin=Array.isArray(room.origin)?[Number(room.origin[0])||0,0,Number(room.origin[2])||0]:[0,0,0];
   room.footprint=room.footprint&&typeof room.footprint==='object'?room.footprint:{width:7.2,depth:7.2};
   const width=Math.max(.6,Number(room.footprint.width)||7.2),depth=Math.max(.6,Number(room.footprint.depth)||7.2),ox=room.origin[0],oz=room.origin[2];
   room.footprint={width,depth};room.bounds={minX:-width/2,maxX:width/2,minZ:-depth/2,maxZ:depth/2};
   room.wallIds=(floor.walls||[]).filter(wall=>wall.roomId===room.id).map(wall=>wall.id);
   room.floorSlabId=room.floorSlabId||room.id+'-floor';
   room.ceilingId=room.ceilingId||room.id+'-ceiling';
   const slab=floor.floorSlabs.find(item=>item.id===room.floorSlabId||item.roomId===room.id);
   const ceiling=floor.ceilings.find(item=>item.id===room.ceilingId||item.roomId===room.id);
   if(!slab)throw new Error('Canonical floor surface missing for room '+room.id);
   if(!ceiling)throw new Error('Ceiling surface missing for room '+room.id);
   slab.roomId=room.id;ceiling.roomId=room.id;
   const roomItems=placed.filter(item=>item&&item.room===room.id&&typeof item.id==='string');
   room.objectIds=roomItems.map(item=>item.id);room.openingIds=[];
   for(const item of roomItems){
    if(!(item.isDoor||/门|窗/.test(String(item.name||''))))continue;
    const side=inferWall(item);if(!side)continue;
    const openingId='opening-'+item.id,wall=floor.walls.find(w=>w.roomId===room.id&&w.side===side);
    if(!wall)continue;
    const alongX=side==='back'||side==='front',axisKey=alongX?'x':'z',center=wallAxisCenter(floor,room.id,side,room.origin),coordinate=Number(item[axisKey]);
    if(Number.isFinite(coordinate))item.wallOffset=coordinate-center;
    else if(!Number.isFinite(Number(item.wallOffset)))item.wallOffset=0;
    let opening=floor.openings.find(x=>x.id===openingId||x.sourceObjectId===item.id);
    if(!opening){opening={id:openingId,sourceObjectId:item.id};floor.openings.push(opening)}
    opening.roomId=room.id;opening.wallId=wall.id;opening.kind=item.isDoor||/门/.test(String(item.name||''))?'door':'window';
    opening.width=Number(opening.width)||Number(item.width)||(opening.kind==='door'?1.24:2.1);opening.height=Number(opening.height)||(opening.kind==='door'?2.42:1.85);
    if(opening.kind==='door'&&String(item.id||'').startsWith('default-door-'))opening.height=2.42;
    opening.offset=Number(item.wallOffset)||0;
    const savedWindowSill=Number.isFinite(Number(item.windowSillHeight))?Number(item.windowSillHeight):(Number.isFinite(Number(item.y))?Number(item.y)-opening.height/2:1.675);
    opening.sillHeight=opening.kind==='door'?Math.max(0,Number(item.y)||0):Math.max(0,savedWindowSill);
    opening.cutsWall=true;
    room.openingIds.push(opening.id);
   }
   for(const opening of floor.openings.filter(item=>item&&item.roomId===room.id))if(!room.openingIds.includes(opening.id))room.openingIds.push(opening.id);
  }
  const ids=new Set(floor.rooms.map(room=>room.id));
  floor.openings=floor.openings.filter(opening=>opening&&ids.has(opening.roomId));
  floor.objects=placed.filter(item=>item&&ids.has(item.room)&&typeof item.id==='string').map(item=>({id:item.id,roomId:item.room,kind:item.kind||'furniture'}));
 }
 house.objects=placed.filter(item=>item&&typeof item.id==='string'&&floors.some(f=>f.rooms.some(room=>room.id===item.room))).map(item=>({id:item.id,roomId:item.room,kind:item.kind||'furniture'}));
 house.stairs=Array.isArray(house.stairs)?house.stairs.filter(stair=>stair&&stair.id&&floors.some(f=>f.id===stair.lowerFloorId)&&floors.some(f=>f.id===stair.upperFloorId)&&floors.some(f=>f.id===stair.lowerFloorId&&f.rooms.some(r=>r.id===stair.lowerRoomId))&&floors.some(f=>f.id===stair.upperFloorId&&f.rooms.some(r=>r.id===stair.upperRoomId))):[];
}
function migrate(state){
 if(!state||typeof state!=='object')throw new TypeError('Arday house initialization requires a save-state object');
 const placed=Array.isArray(state.placed)?state.placed:[];
 let house=state.house&&typeof state.house==='object'?state.house:null;
 if(!house||Number(house.schemaVersion)!==VERSION||Number(house.buildingModel?.version)!==1){
  state.placed=placed.filter(item=>item&&item.room==='living');
  const room={id:'living',name:'客厅',floorId:'floor-1',roomStackId:'living',origin:[0,0,0],footprint:{width:7.2,depth:7.2},bounds:{minX:-3.6,maxX:3.6,minZ:-3.6,maxZ:3.6},wallColor:0xd5d1c9,floorColor:0xc4a783,wallIds:[],openingIds:[],objectIds:[],floorSlabId:'living-floor',ceilingId:'living-ceiling'};
  const floor={id:'floor-1',name:'一层',elevation:0,wallHeight:4.8,rooms:[room],walls:[
   {id:'living-wall-back',roomId:'living',side:'back',center:[0,2.4,-3.5],size:[7.2,4.8,.2]},
   {id:'living-wall-front',roomId:'living',side:'front',center:[0,2.4,3.5],size:[7.2,4.8,.2]},
   {id:'living-wall-left',roomId:'living',side:'left',center:[-3.5,2.4,0],size:[.2,4.8,7.0]},
   {id:'living-wall-right',roomId:'living',side:'right',center:[3.5,2.4,0],size:[.2,4.8,7.0]}
  ],floorSlabs:[{id:'living-floor',roomId:'living',center:[0,-.14,0],size:[7.2,.28,7.2],structuralRole:'floor-surface'}],ceilings:[{id:'living-ceiling',roomId:'living',center:[0,4.78,0],size:[7.2,.12,7.2]}],openings:[],objects:[]};
  house={id:'arday-house',name:'ARDAY',schemaVersion:VERSION,coordinateSystem:'world-y-up',floors:[floor],stairs:[],buildingSettings:{gridSize:.3,wallHeight:4.8,floorHeight:5}};
  window.ArdayHouseTopology.syncHouse(house);
 }else{
  house.floors=Array.isArray(house.floors)?house.floors:[];
  house.stairs=Array.isArray(house.stairs)?house.stairs:[];
 }
 normalizeEditableHouse(house,state.placed,VERSION);
 house.schemaVersion=VERSION;house.coordinateSystem='world-y-up';
 window.ArdayHouseTopology.syncHouse(house);
 linkCeilingSurfaces(house);
 house.migration={schemaVersion:VERSION,geometryAuthority:'topology-wall-segments-floor-surfaces'};
 state.house=house;
 return house;
}
window.ArdayHouseData={version:VERSION,migrate,sync:migrate,getWallSegments,shouldShowWall,linkCeilingSurfaces,isFloorVisible,floorStep};
})();