(()=>{
'use strict';
const VERSION=6;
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

function wallNormal(side){return side==='back'?[0,0,1]:side==='front'?[0,0,-1]:side==='left'?[1,0,0]:[-1,0,0]}
function getWallSegments(wall,openings=[]){
 if(!wall)return [];
 if(wall.side==='custom'&&Array.isArray(wall.segments)){
  const out=[];
  for(const segment of wall.segments){
   const start=segment.start,end=segment.end;if(!Array.isArray(start)||!Array.isArray(end))continue;
   const dx=Number(end[0])-Number(start[0]),dz=Number(end[1])-Number(start[1]),length=Math.hypot(dx,dz);if(length<.001)continue;
   const [cx,cy,cz]=segment.center||[(Number(start[0])+Number(end[0]))/2,Number(segment.size?.[1]||4.8)/2,(Number(start[1])+Number(end[1]))/2],size=segment.size||[length,4.8,.2],halfAlong=length/2,halfHeight=Number(size[1])/2,thickness=Number(size[2])||.2;
   const cuts=openings.filter(o=>o&&o.wallId===wall.id&&(!o.segmentId||o.segmentId===(segment.id||wall.id+'-segment-0'))&&o.cutsWall===true&&Number(o.width)>0&&Number(o.height)>0).map(o=>({o,at:Number(o.offset)||0,low:(Number(o.sillHeight)||0)-halfHeight,high:(Number(o.sillHeight)||0)+Number(o.height)-halfHeight}));
   const xs=[-halfAlong,halfAlong,...cuts.flatMap(c=>[Math.max(-halfAlong,c.at-Number(c.o.width)/2),Math.min(halfAlong,c.at+Number(c.o.width)/2)])].sort((x,y)=>x-y),ys=[-halfHeight,halfHeight,...cuts.flatMap(c=>[Math.max(-halfHeight,c.low),Math.min(halfHeight,c.high)])].sort((x,y)=>x-y);
   const uniq=values=>values.filter((v,i)=>i===0||Math.abs(v-values[i-1])>.0001),ux=uniq(xs),uy=uniq(ys),rotationY=Number.isFinite(Number(segment.rotationY))?Number(segment.rotationY):Math.atan2(-dz,dx),tx=dx/length,tz=dz/length;
   for(let i=0;i<ux.length-1;i++)for(let j=0;j<uy.length-1;j++){
    const at=(ux[i]+ux[i+1])/2,y=(uy[j]+uy[j+1])/2;
    if(cuts.some(c=>Math.abs(at-c.at)<Number(c.o.width)/2&&y>c.low&&y<c.high))continue;
    const w=ux[i+1]-ux[i],h=uy[j+1]-uy[j];if(w<.001||h<.001)continue;
    out.push({id:(segment.id||wall.id+'-segment-0')+'-part-'+out.length,sourceWallId:wall.id,sourceSegmentId:segment.id||wall.id+'-segment-0',center:[cx+tx*at,cy+y,cz+tz*at],size:[w,h,thickness],rotationY});
   }
  }
  return out;
 }
 const [cx,cy,cz]=wall.center,[sx,sy,sz]=wall.size,alongX=wall.side==='back'||wall.side==='front',halfAlong=(alongX?sx:sz)/2,halfHeight=sy/2;
 const cuts=openings.filter(o=>o&&o.wallId===wall.id&&o.cutsWall===true&&Number(o.width)>0&&Number(o.height)>0).map(o=>({o,at:Number(o.offset)||0,low:(Number(o.sillHeight)||0)-halfHeight,high:(Number(o.sillHeight)||0)+Number(o.height)-halfHeight}));
 if(!cuts.length){if(wall.segmentMode==='custom'&&wall.segments?.length)return wall.segments;return [{id:wall.id+'-segment-0',center:wall.center.slice(),size:wall.size.slice(),sourceWallId:wall.id}]}
 const xs=[-halfAlong,halfAlong,...cuts.flatMap(c=>[Math.max(-halfAlong,c.at-Number(c.o.width)/2),Math.min(halfAlong,c.at+Number(c.o.width)/2)])].sort((x,y)=>x-y),ys=[-halfHeight,halfHeight,...cuts.flatMap(c=>[Math.max(-halfHeight,c.low),Math.min(halfHeight,c.high)])].sort((x,y)=>x-y);
 const uniq=values=>values.filter((v,i)=>i===0||Math.abs(v-values[i-1])>.0001),ux=uniq(xs),uy=uniq(ys),out=[];
 for(let i=0;i<ux.length-1;i++)for(let j=0;j<uy.length-1;j++){const at=(ux[i]+ux[i+1])/2,y=(uy[j]+uy[j+1])/2;if(cuts.some(c=>Math.abs(at-c.at)<Number(c.o.width)/2&&y>c.low&&y<c.high))continue;const w=ux[i+1]-ux[i],h=uy[j+1]-uy[j];if(w<.001||h<.001)continue;out.push({id:wall.id+'-segment-'+out.length,sourceWallId:wall.id,center:alongX?[cx+at,cy+y,cz]:[cx,cy+y,cz+at],size:alongX?[w,h,sz]:[sx,h,w]})}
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
 if(wall?.side==='custom'){
  const segment=wall.segment||wall.segments?.[0],start=segment?.start,end=segment?.end;if(!start||!end)return false;
  const dx=Number(end[0])-Number(start[0]),dz=Number(end[1])-Number(start[1]),length=Math.hypot(dx,dz)||1,mx=(Number(start[0])+Number(end[0]))/2,mz=(Number(start[1])+Number(end[1]))/2,nx=-dz/length,nz=dx/length;
  return (Number(cameraLocal?.[0])-mx)*nx+(Number(cameraLocal?.[2])-mz)*nz>margin;
 }
 const n=wallNormal(wall.side),d=[cameraLocal[0]-wall.center[0],cameraLocal[1]-wall.center[1],cameraLocal[2]-wall.center[2]];
 return d[0]*n[0]+d[1]*n[1]+d[2]*n[2]>margin;
}
function linkCeilingSurfaces(house){
 const floors=Array.isArray(house&&house.floors)?house.floors:[];
 for(const floor of floors)for(const ceiling of floor.ceilings||[]){
  const room=(floor.rooms||[]).find(r=>r.id===ceiling.roomId);
  const expected=Number(floor.nextFloorElevation??(Number(floor.elevation)+floorStep(floor)));
  const above=floors.find(f=>f.id!==floor.id&&Math.abs(Number(f.elevation)-expected)<.05);
  const upperRoom=above&&(above.rooms||[]).find(r=>r.id===room?.id||(r.legacySceneKey||r.id)===(room?.legacySceneKey||room?.id));
  const slab=upperRoom&&(above.floorSlabs||[]).find(s=>s.id===upperRoom.floorSlabId);
  ceiling.sourceSlabId=slab?.id||null;ceiling.sourceFloorId=slab?above.id:null;
  ceiling.renderSource=slab?'upper-floor-slab':'standalone-ceiling';
 }
}
function normalizeEditableHouse(house,placed,previousVersion=VERSION){
 const floors=Array.isArray(house.floors)?house.floors:[];
 for(const floor of floors){
  floor.wallHeight=Number.isFinite(Number(floor.wallHeight))?Number(floor.wallHeight):4.8;
  floor.rooms=Array.isArray(floor.rooms)?floor.rooms:[];
  floor.walls=Array.isArray(floor.walls)?floor.walls:[];
  floor.floorSlabs=Array.isArray(floor.floorSlabs)?floor.floorSlabs:[];
  floor.ceilings=Array.isArray(floor.ceilings)?floor.ceilings:[];
  floor.openings=Array.isArray(floor.openings)?floor.openings:[];
  for(const room of floor.rooms){
   room.floorId=room.floorId||floor.id;
   room.origin=Array.isArray(room.origin)?[Number(room.origin[0])||0,0,Number(room.origin[2])||0]:[0,0,0];
   room.footprint=room.footprint&&typeof room.footprint==='object'?room.footprint:{width:10.8,depth:8.4};
   const width=Math.max(.6,Number(room.footprint.width)||10.8),depth=Math.max(.6,Number(room.footprint.depth)||8.4),ox=room.origin[0],oz=room.origin[2],minX=ox-width/2,maxX=ox+width/2,minZ=oz-depth/2,maxZ=oz+depth/2,h=floor.wallHeight;
   room.footprint={width,depth};room.bounds={minX:-width/2,maxX:width/2,minZ:-depth/2,maxZ:depth/2};
   room.wallIds=Array.isArray(room.wallIds)?room.wallIds:[];
   room.openingIds=[];room.objectIds=[];
   const specs={back:{center:[ox,h/2,minZ+.12],size:[width,h,.2]},front:{center:[ox,h/2,maxZ-.12],size:[width,h,.2]},left:{center:[minX+.1,h/2,oz],size:[.2,h,Math.max(.1,depth-.24)]},right:{center:[maxX-.1,h/2,oz],size:[.2,h,Math.max(.1,depth-.24)]}};
   for(const side of ['back','front','left','right']){
    let wall=floor.walls.find(item=>item.roomId===room.id&&item.side===side)||floor.walls.find(item=>item.id===room.id+'-wall-'+side);
    if(!wall){wall={id:room.id+'-wall-'+side,roomId:room.id,side};floor.walls.push(wall)}
    wall.roomId=room.id;wall.side=side;wall.center=specs[side].center;wall.size=specs[side].size;wall.segmentMode='generated';wall.segments=[];
    if(!room.wallIds.includes(wall.id))room.wallIds.push(wall.id);
   }
   room.wallIds=room.wallIds.filter(id=>floor.walls.some(w=>w.id===id&&w.roomId===room.id));
   const slabId=room.floorSlabId||room.id+'-floor';room.floorSlabId=slabId;
   let slab=floor.floorSlabs.find(item=>item.id===slabId||item.roomId===room.id);
   if(!slab){slab={id:slabId,roomId:room.id};floor.floorSlabs.push(slab)}
   slab.roomId=room.id;slab.center=[ox,-.14,oz];slab.size=[width,.28,depth];slab.structuralRole='inter-floor-slab';
   const ceilingId=room.ceilingId||room.id+'-ceiling';room.ceilingId=ceilingId;
   let ceiling=floor.ceilings.find(item=>item.id===ceilingId||item.roomId===room.id);
   if(!ceiling){ceiling={id:ceilingId,roomId:room.id};floor.ceilings.push(ceiling)}
   ceiling.roomId=room.id;ceiling.center=[ox,h-.02,oz];ceiling.size=[width,.12,depth];ceiling.displayMode='controlled-by-active-floor';
   const roomItems=placed.filter(item=>item&&item.room===room.id&&typeof item.id==='string');
   if(previousVersion<3)for(const item of roomItems)if(item.wallSide&&Number.isFinite(Number(item.wallOffset)))item.wallOffset-=item.wallSide==='back'||item.wallSide==='front'?ox:oz;
   room.objectIds=roomItems.map(item=>item.id);
   for(const item of roomItems){
    if(!(item.isDoor||/门|窗/.test(String(item.name||''))))continue;
    const side=inferWall(item),openingId='opening-'+item.id;
    let opening=floor.openings.find(x=>x.id===openingId||x.sourceObjectId===item.id);
    const boundWall=opening?.wallId?floor.walls.find(w=>w.id===opening.wallId):null;
    const wall=boundWall||floor.walls.find(w=>w.roomId===room.id&&w.side===side);
    if(!wall)continue;
    if(!opening){opening={id:openingId,sourceObjectId:item.id};floor.openings.push(opening)}
    opening.roomId=room.id;opening.wallId=wall.id;opening.kind=item.isDoor||/门/.test(String(item.name||''))?'door':'window';
    opening.width=Number(opening.width)||Number(item.width)||(opening.kind==='door'?1.24:2.1);opening.height=Number(opening.height)||(opening.kind==='door'?2.1:1.85);
    if(!Number.isFinite(Number(opening.offset)))opening.offset=Number.isFinite(Number(item.wallOffset))?Number(item.wallOffset):(side==='back'||side==='front'?Number(item.x||0)-ox:Number(item.z||0)-oz);
    if(Number.isFinite(Number(item.wallAnchorT)))opening.anchorT=Number(item.wallAnchorT);
    if(wall.side==='custom')opening.segmentId=opening.segmentId||item.wallSegmentId||wall.segments?.[0]?.id||wall.id+'-segment-0';
    else opening.segmentId=opening.segmentId||wall.id+'-segment-0';
    opening.sillHeight=Math.max(0,Number(opening.sillHeight??item.y)||0);opening.cutsWall=opening.cutsWall===true;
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
 if(!state||typeof state!=='object')throw new TypeError('Arday house migration requires a save-state object');
 const placed=Array.isArray(state.placed)?state.placed:[];
 const house=state.house&&typeof state.house==='object'?state.house:{};
 const previousSchemaVersion=Number(house.schemaVersion)||1;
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
 floor.openings=floor.openings.filter(item=>item&&(item.representation!=='legacy-wall-mounted-entity'||floor.walls.some(wall=>wall.id===item.wallId&&wall.side==='custom')));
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
  const slabRecord=floor.floorSlabs.find(item=>item.id===slabId),ceilingRecord=floor.ceilings.find(item=>item.id===ceilingId);
  slabRecord.structuralRole='inter-floor-slab';slabRecord.ceilingSurfaceId=ceilingId;
  ceilingRecord.sourceSlabId=null;ceilingRecord.sourceFloorId=null;ceilingRecord.renderSource='standalone-ceiling';
  for(const wallSpec of WALLS){
   const wallId=spec.id+'-wall-'+wallSpec.side;
   let wall=floor.walls.find(item=>item&&item.id===wallId);
   if(!wall){wall={id:wallId,roomId:spec.id,side:wallSpec.side,center:wallSpec.center.slice(),size:wallSpec.size.slice(),segments:[]};floor.walls.push(wall);}
   wall.segments=Array.isArray(wall.segments)?wall.segments:[];
   wall.segmentMode=wall.segmentMode||'generated';
   if(!wall.segments.length)wall.segments.push({id:wallId+'-segment-0',center:wall.center.slice(),size:wall.size.slice(),sourceWallId:wallId});
   if(!room.wallIds.includes(wallId))room.wallIds.push(wallId);
  }
  const roomObjects=placed.filter(item=>item&&item.room===spec.id&&typeof item.id==='string');
  room.objectIds=roomObjects.map(item=>item.id);
  const openingObjects=roomObjects.filter(item=>item.kind==='scene'||item.isDoor||/门|窗/.test(String(item.name||'')));
  for(const item of openingObjects){
   const side=inferWall(item),openingId='opening-'+item.id,existing=floor.openings.find(opening=>opening&&opening.id===openingId),boundWall=existing?.wallId?floor.walls.find(wall=>wall.id===existing.wallId&&wall.roomId===spec.id):null;
   if(!side&&!boundWall)continue;
   if(!existing){
    floor.openings.push({id:openingId,roomId:spec.id,wallId:boundWall?.id||spec.id+'-wall-'+side,sourceObjectId:item.id,kind:/门/.test(String(item.name||''))||item.isDoor?'door':'window',representation:'legacy-wall-mounted-entity',cutsWall:false});
   }
   if(!room.openingIds.includes(openingId))room.openingIds.push(openingId);
  }
 }
 for(const room of floor.rooms)room.openingIds=floor.openings.filter(opening=>opening&&opening.roomId===room.id).map(opening=>opening.id);
 house.floors=existingFloors;house.stairs=Array.isArray(house.stairs)?house.stairs:[];
 normalizeEditableHouse(house,placed,previousSchemaVersion);
 house.schemaVersion=VERSION;
 house.coordinateSystem=house.coordinateSystem||'world-y-up';
 house.layoutMode=house.layoutMode||'legacy-overlaid';
 house.floors=existingFloors;
 linkCeilingSurfaces(house);
 window.ArdayHouseTopology?.syncHouse(house,placed);
 for(const stair of house.stairs||[]){const upper=house.floors.find(f=>f.id===stair.upperFloorId),slab=upper?.floorSlabs.find(x=>x.roomId===stair.upperRoomId);if(slab){slab.openings=Array.isArray(slab.openings)?slab.openings:[];if(!slab.openings.some(x=>x.stairId===stair.id))slab.openings.push({stairId:stair.id,center:stair.opening?.center?.slice?.()||[stair.origin?.[0]||0,stair.origin?.[2]||0],size:[Number(stair.opening?.width)||Number(stair.width)||1.2,Number(stair.opening?.depth)||2.1]})}}
 house.migration={...(house.migration||{}),legacyRoomsImported:true,editableHouseGeometryV5:true,sourceSaveVersion:'arday-save-v2'};
 state.house=house;
 return house;
}
window.ArdayHouseData={version:VERSION,roomSpecs:ROOM_SPECS.map(item=>({...item})),migrate,sync:migrate,getWallSegments,shouldShowWall,linkCeilingSurfaces,isFloorVisible,floorStep};
})();