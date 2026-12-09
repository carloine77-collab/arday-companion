(()=>{
'use strict';
const EPS=1e-4, MIN_SPAN=.6, GRID=.3, FLOOR_MODULE_GRID=GRID*4, MAX_FLOORS=8;
const clone=value=>JSON.parse(JSON.stringify(value));
const finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const snapToModule=(value,origin=0)=>origin+Math.round((finite(value)-origin)/FLOOR_MODULE_GRID)*FLOOR_MODULE_GRID;
const id=(prefix)=>prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
const sides=['back','front','left','right'];
const findFloor=(house,floorId)=>house?.floors?.find(f=>f.id===floorId);
const findRoom=(house,roomId)=>{for(const floor of house?.floors||[]){const room=floor.rooms?.find(r=>r.id===roomId);if(room)return {floor,room}}return null};
function roomRect(room){
 const polygons=Array.isArray(room?.topologyPolygons)&&room.topologyPolygons.length?room.topologyPolygons:[room?.topologyPolygon].filter(polygon=>Array.isArray(polygon)&&polygon.length>=3),points=polygons.flat();
 if(points.length>=3){const xs=points.map(point=>finite(point[0])),zs=points.map(point=>finite(point[1]));return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)}}
 const o=room.origin||[0,0,0],w=finite(room.footprint?.width,7.2),d=finite(room.footprint?.depth,7.2);
 return {minX:finite(o[0])-w/2,maxX:finite(o[0])+w/2,minZ:finite(o[2])-d/2,maxZ:finite(o[2])+d/2};
}
function gridTileCount(bounds,module=FLOOR_MODULE_GRID){
 const step=Math.max(.05,finite(module,FLOOR_MODULE_GRID)),width=Math.max(0,Math.round((finite(bounds?.maxX)-finite(bounds?.minX))/step)),depth=Math.max(0,Math.round((finite(bounds?.maxZ)-finite(bounds?.minZ))/step));
 return width*depth;
}
function countAddedGridTiles(before,after,module=FLOOR_MODULE_GRID){return Math.max(0,gridTileCount(after,module)-gridTileCount(before,module))}
function countBillableAddedGridTiles(before,after,freeTiles=36,module=FLOOR_MODULE_GRID){
 const free=Math.max(0,Math.floor(finite(freeTiles,36))),beforeTiles=gridTileCount(before,module),afterTiles=gridTileCount(after,module);
 return Math.max(0,afterTiles-free)-Math.max(0,beforeTiles-free);
}
function polygonArea(polygon){
 if(!Array.isArray(polygon)||polygon.length<3||polygon.some(point=>!Array.isArray(point)||!Number.isFinite(Number(point[0]))||!Number.isFinite(Number(point[1]))))return null;
 let area=0;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length];area+=Number(a[0])*Number(b[1])-Number(b[0])*Number(a[1])}
 return Math.abs(area/2);
}
function countAddedFloorModules(beforePolygon,afterPolygon,module=FLOOR_MODULE_GRID){
 const beforeArea=polygonArea(beforePolygon),afterArea=polygonArea(afterPolygon);
 if(beforeArea==null||afterArea==null)return 0;
 const addedArea=afterArea-beforeArea,unit=Math.max(.05,finite(module,FLOOR_MODULE_GRID));
 return addedArea>1e-5?Math.ceil((addedArea-1e-5)/(unit*unit)):0;
}
function countBillableAddedFloorModules(beforePolygon,afterPolygon,freeTiles=36,module=FLOOR_MODULE_GRID){
 const beforeArea=polygonArea(beforePolygon),afterArea=polygonArea(afterPolygon);
 if(beforeArea==null||afterArea==null)return 0;
 const unit=Math.max(.05,finite(module,FLOOR_MODULE_GRID)),free=Math.max(0,Math.floor(finite(freeTiles,36)));
 const occupiedTiles=area=>Math.max(0,Math.ceil((area-1e-5)/(unit*unit)));
 return Math.max(0,occupiedTiles(afterArea)-free)-Math.max(0,occupiedTiles(beforeArea)-free);
}
function expansionCost(tileCount){
 let remaining=Math.max(0,Math.floor(finite(tileCount))),total=0;
 for(const tier of [{limit:6,price:100},{limit:6,price:150},{limit:6,price:220},{limit:12,price:300},{limit:Infinity,price:400}]){
  const count=Math.min(remaining,tier.limit);total+=count*tier.price;remaining-=count;if(remaining<=0)break;
 }
 return total;
}
function gridSegments(polygons,step=GRID){
 const valid=(polygons||[]).filter(poly=>Array.isArray(poly)&&poly.length>=3&&poly.every(p=>Array.isArray(p)&&Number.isFinite(Number(p[0]))&&Number.isFinite(Number(p[1]))));
 const segments=[],seen=new Set(),spacing=Math.max(.05,finite(step,GRID));
 for(const polygon of valid){
  const xs=polygon.map(p=>finite(p[0])),zs=polygon.map(p=>finite(p[1])),bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
  const add=(a,b)=>{if(Math.hypot(b[0]-a[0],b[1]-a[1])<.015)return;const p=a.map(v=>Number(v.toFixed(4))),q=b.map(v=>Number(v.toFixed(4))),key=[p.join(','),q.join(',')].sort().join('|');if(seen.has(key))return;seen.add(key);segments.push([p,q])};
  const vertical=x=>{
   const hits=[];
   for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],ax=finite(a[0]),bx=finite(b[0]);if((ax<=x&&bx>x)||(bx<=x&&ax>x)){const t=(x-ax)/(bx-ax);hits.push(finite(a[1])+(finite(b[1])-finite(a[1]))*t)}}
   hits.sort((a,b)=>a-b);for(let i=0;i+1<hits.length;i+=2)add([x,hits[i]],[x,hits[i+1]]);
  };
  const horizontal=z=>{
   const hits=[];
   for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],az=finite(a[1]),bz=finite(b[1]);if((az<=z&&bz>z)||(bz<=z&&az>z)){const t=(z-az)/(bz-az);hits.push(finite(a[0])+(finite(b[0])-finite(a[0]))*t)}}
   hits.sort((a,b)=>a-b);for(let i=0;i+1<hits.length;i+=2)add([hits[i],z],[hits[i+1],z]);
  };
  for(let x=bounds.minX;x<=bounds.maxX+1e-7;x+=spacing)vertical(x);
  for(let z=bounds.minZ;z<=bounds.maxZ+1e-7;z+=spacing)horizontal(z);
 }
 return segments;
}

function rebuildRoomGeometry(floor,room){
 const bounds=roomRect(room),height=finite(floor.wallHeight,4.8),specs={back:[[bounds.minX,bounds.minZ],[bounds.maxX,bounds.minZ]],front:[[bounds.minX,bounds.maxZ],[bounds.maxX,bounds.maxZ]],left:[[bounds.minX,bounds.minZ],[bounds.minX,bounds.maxZ]],right:[[bounds.maxX,bounds.minZ],[bounds.maxX,bounds.maxZ]]};
 room.bounds={minX:bounds.minX-finite(room.origin?.[0]),maxX:bounds.maxX-finite(room.origin?.[0]),minZ:bounds.minZ-finite(room.origin?.[2]),maxZ:bounds.maxZ-finite(room.origin?.[2])};
 floor.wallSegments=Array.isArray(floor.wallSegments)?floor.wallSegments:[];floor.wallSegmentsVersion=1;floor.floorSurfaces=Array.isArray(floor.floorSurfaces)?floor.floorSurfaces:[];floor.floorSurfacesVersion=1;
 for(const side of sides){
  const wallId=room.id+'-wall-'+side,previous=floor.wallSegments.find(segment=>segment.roomId===room.id&&segment.legacySide===side&&segment.kind==='generated'),[start,end]=specs[side],segmentId=previous?.sourceSegmentId||previous?.id||wallId+'-segment-0';
  floor.wallSegments=floor.wallSegments.filter(segment=>!(segment.roomId===room.id&&segment.legacySide===side&&segment.kind==='generated'));
  floor.wallSegments.push({id:segmentId,sourceSegmentId:segmentId,sourceT0:0,sourceT1:1,floorId:floor.id,start:start.slice(),end:end.slice(),startNodeId:null,endNodeId:null,sourceWallId:wallId,roomId:room.id,legacySide:side,segmentMode:'generated',kind:'generated',height,thickness:.2,material:previous?.material||null,suppressedBySharedBoundary:false});
  room.wallIds=Array.isArray(room.wallIds)?room.wallIds:[];if(!room.wallIds.includes(wallId))room.wallIds.push(wallId);
 }
 const polygons=Array.isArray(room.topologyPolygons)&&room.topologyPolygons.length?room.topologyPolygons.filter(poly=>Array.isArray(poly)&&poly.length>=3):Array.isArray(room.topologyPolygon)&&room.topologyPolygon.length>=3?[room.topologyPolygon]:[[[bounds.minX,bounds.minZ],[bounds.maxX,bounds.minZ],[bounds.maxX,bounds.maxZ],[bounds.minX,bounds.maxZ]]];
 const matches=floor.floorSurfaces.filter(item=>item.roomId===room.id||item.sourceSlabId===room.floorSlabId),nextSurfaces=polygons.map((polygon,index)=>{
  const prior=matches.find(item=>item.topologyFaceIndex===index)||matches[index]||{},sourceSlabId=index===0?room.floorSlabId:(prior.sourceSlabId||room.floorSlabId+'-face-'+index);
  return {...prior,id:prior.id||'surface-'+sourceSlabId,sourceSlabId,floorId:floor.id,roomId:room.id,topologyFaceIndex:index,polygon:polygon.map(point=>[finite(point[0]),finite(point[1])]),elevation:-.14,thickness:.28,structuralRole:'inter-floor-slab',openings:Array.isArray(prior.openings)?prior.openings:[],geometryEdited:true};
 });
 floor.floorSurfaces=[...floor.floorSurfaces.filter(item=>item.roomId!==room.id&&item.sourceSlabId!==room.floorSlabId),...nextSurfaces];
 const ceiling=floor.ceilings?.find(item=>item.id===room.ceilingId||item.roomId===room.id);
 if(ceiling){ceiling.center=[(bounds.minX+bounds.maxX)/2,height-.02,(bounds.minZ+bounds.maxZ)/2];ceiling.size=[bounds.maxX-bounds.minX,.12,bounds.maxZ-bounds.minZ]}
}
function floorStairsForRoom(floor,roomId){return (floor?.stairs||[]).filter(stair=>stair.lowerRoomId===roomId||stair.upperRoomId===roomId)}
 function canonicalWallSegments(floor,roomId,side){return (floor?.wallSegments||[]).filter(segment=>segment.roomId===roomId&&segment.legacySide===side&&!segment.suppressedByUser&&!segment.suppressedBySharedBoundary)}
 function openingWallSide(floor,opening){return (floor?.wallSegments||[]).find(segment=>segment.sourceWallId===opening?.wallId||segment.id===opening?.wallId)?.legacySide||'back'}
 function canonicalWallSpan(floor,roomId,side){const segments=canonicalWallSegments(floor,roomId,side);if(!segments.length)return null;const axis=side==='back'||side==='front'?0:1,values=segments.flatMap(segment=>[segment.start,segment.end]).filter(Boolean).map(point=>finite(point[axis]));if(!values.length)return null;const min=Math.min(...values),max=Math.max(...values);return {id:segments[0].sourceWallId||segments[0].id,span:max-min,min,max,center:(min+max)/2}}
function segmentIntersectsBounds(x1,z1,x2,z2,b){
 const dx=x2-x1,dz=z2-z1,p=[-dx,dx,-dz,dz],q=[x1-b.minX,b.maxX-x1,z1-b.minZ,b.maxZ-z1];let lo=0,hi=1;
 for(let i=0;i<4;i++){if(Math.abs(p[i])<EPS){if(q[i]<0)return false;continue}const t=q[i]/p[i];if(p[i]<0){if(t>hi)return false;if(t>lo)lo=t}else{if(t<lo)return false;if(t<hi)hi=t}}
 return lo<=hi;
}
function pointSegmentDistance(px,pz,x1,z1,x2,z2){
 const dx=x2-x1,dz=z2-z1,len=dx*dx+dz*dz,t=len?Math.max(0,Math.min(1,((px-x1)*dx+(pz-z1)*dz)/len)):0;
 return Math.hypot(px-(x1+t*dx),pz-(z1+t*dz));
}
function pointInRoomPolygon(point,polygon){
 if(!Array.isArray(polygon)||polygon.length<3)return false;
 const [x,z]=point;let inside=false;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[i],b=polygon[j],ax=finite(a[0]),az=finite(a[1]),bx=finite(b[0]),bz=finite(b[1]),cross=(x-ax)*(bz-az)-(z-az)*(bx-ax),dot=(x-ax)*(x-bx)+(z-az)*(z-bz);
  if(Math.abs(cross)<=EPS&&dot<=EPS)return true;
  if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
 }
 return inside;
}
function segmentInsideRoom(room,start,end,floor){
 const bounds=roomRect(room),surfaces=(floor?.floorSurfaces||[]).filter(surface=>surface.roomId===room.id&&!surface.suppressedByUser&&Array.isArray(surface.polygon)&&surface.polygon.length>=3).map(surface=>surface.polygon),polygons=surfaces.length?surfaces:(Array.isArray(room?.topologyPolygons)&&room.topologyPolygons.length?room.topologyPolygons:[room?.topologyPolygon].filter(polygon=>Array.isArray(polygon)&&polygon.length>=3));
 const areas=polygons.length?polygons:[[[bounds.minX,bounds.minZ],[bounds.maxX,bounds.minZ],[bounds.maxX,bounds.maxZ],[bounds.minX,bounds.maxZ]]];
 const length=Math.hypot(end[0]-start[0],end[1]-start[1]),steps=Math.max(2,Math.ceil(length/.15));
 for(let i=0;i<=steps;i++){const t=i/steps,point=[start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t];if(!areas.some(polygon=>pointInRoomPolygon(point,polygon)))return false}
 return true;
}
function validateRoom(room){
 const w=finite(room.footprint?.width),d=finite(room.footprint?.depth);
 if(w<MIN_SPAN||d<MIN_SPAN)return '房间宽度和深度必须至少为 '+MIN_SPAN;
 if(w>60||d>60)return '房间尺寸超过当前建筑上限';
 return null;
}
function transact(target,operation){
 const draft=clone(target),result=operation(draft);
 if(result!==true)return {ok:false,reason:typeof result==='string'?result:'操作未完成'};
 Object.keys(target).forEach(k=>delete target[k]);Object.assign(target,draft);
 return {ok:true};
}
function createRoomRecord(floor,name,origin,width,depth,template={}){
 const roomId=id('room'),room={id:roomId,name:name||'新房间',floorId:floor.id,roomStackId:template.roomStackId||id('room-stack'),layoutMode:'rectilinear',origin:[finite(origin?.[0]),0,finite(origin?.[2])],footprint:{width,depth},bounds:{minX:-width/2,maxX:width/2,minZ:-depth/2,maxZ:depth/2},wallColor:template.wallColor??0xd5d1c9,floorColor:template.floorColor??0xc4a783,wallIds:[],openingIds:[],objectIds:[],floorSlabId:roomId+'-floor',ceilingId:roomId+'-ceiling'};
 floor.rooms.push(room);seedCanonicalRoomGeometry(floor,room,roomRect(room));
 floor.ceilings=Array.isArray(floor.ceilings)?floor.ceilings:[];floor.ceilings.push({id:room.ceilingId,roomId,center:[0,finite(floor.wallHeight,4.8)-.02,0],size:[width,.12,depth],displayMode:'controlled-by-active-floor'});
 return room;
}
function seedCanonicalRoomGeometry(floor,room,bounds,skipSide=null){
 floor.wallSegments=Array.isArray(floor.wallSegments)?floor.wallSegments:[];floor.wallSegmentsVersion=1;
 floor.floorSurfaces=Array.isArray(floor.floorSurfaces)?floor.floorSurfaces:[];floor.floorSurfacesVersion=1;
 const h=finite(floor.wallHeight,4.8),specs={back:[[bounds.minX,bounds.minZ],[bounds.maxX,bounds.minZ]],front:[[bounds.minX,bounds.maxZ],[bounds.maxX,bounds.maxZ]],left:[[bounds.minX,bounds.minZ],[bounds.minX,bounds.maxZ]],right:[[bounds.maxX,bounds.minZ],[bounds.maxX,bounds.maxZ]]};
 room.wallIds=[];
 for(const side of sides){const wallId=room.id+'-wall-'+side;room.wallIds.push(wallId);const [start,end]=specs[side],segmentId=wallId+'-segment-0';floor.wallSegments.push({id:segmentId,sourceSegmentId:segmentId,sourceT0:0,sourceT1:1,floorId:floor.id,start:start.slice(),end:end.slice(),startNodeId:null,endNodeId:null,sourceWallId:wallId,roomId:room.id,legacySide:side,segmentMode:'generated',kind:'generated',height:h,thickness:.2,material:null,suppressedBySharedBoundary:side===skipSide})}
 const surfaceId='surface-'+room.floorSlabId;floor.floorSurfaces=floor.floorSurfaces.filter(surface=>surface.roomId!==room.id&&surface.sourceSlabId!==room.floorSlabId);
 floor.floorSurfaces.push({id:surfaceId,sourceSlabId:room.floorSlabId,floorId:floor.id,roomId:room.id,polygon:[[bounds.minX,bounds.minZ],[bounds.maxX,bounds.minZ],[bounds.maxX,bounds.maxZ],[bounds.minX,bounds.maxZ]],elevation:-.14,thickness:.28,structuralRole:'inter-floor-slab',openings:[],geometryEdited:true});
}
function create(house,placed=[],onCommit=()=>{}){
 const history=[],future=[];let restoring=false,groupStart=null;
 const applySnapshot=snapshot=>{Object.keys(house).forEach(k=>delete house[k]);Object.assign(house,clone(snapshot.house));placed.splice(0,placed.length,...clone(snapshot.placed));onCommit({house,placed,label:'history'})};
 const commit=(label,mutator,affectedRoomIds=[])=>{
  const before={house:clone(house),placed:clone(placed)};
  const nextHouse=clone(house),nextPlaced=clone(placed);
  let result;
  try{
   result=mutator(nextHouse,nextPlaced);
   if(result!==true)return {ok:false,reason:typeof result==='string'?result:'操作无效'};
   window.ArdayHouseTopology?.syncHouse(nextHouse);
  }catch(error){
   return {ok:false,reason:error?.message||'建筑操作失败'};
  }
  Object.keys(house).forEach(k=>delete house[k]);Object.assign(house,nextHouse);
  placed.splice(0,placed.length,...nextPlaced);
  if(!restoring){if(!groupStart)history.push(before);if(history.length>50)history.shift();future.length=0}
  if(groupStart){groupStart.lastLabel=label;groupStart.affectedRoomIds=[...new Set([...(groupStart.affectedRoomIds||[]),...affectedRoomIds])]}
  onCommit({house,placed,label,preview:!!groupStart,affectedRoomIds,operationLabel:label});
  return {ok:true};
 };
 function updateCanonicalRoomBoundary(floor,room,oldBounds,nextBounds,side){
  const axis=side==='left'||side==='right'?0:1,oldValue=side==='back'?oldBounds.minZ:side==='front'?oldBounds.maxZ:side==='left'?oldBounds.minX:oldBounds.maxX,newValue=side==='back'?nextBounds.minZ:side==='front'?nextBounds.maxZ:side==='left'?nextBounds.minX:nextBounds.maxX;
  // roomRect() reads topologyPolygons before legacy origin/footprint. Keep that
  // canonical source in sync or every subsequent drag frame measures from the
  // original edge and the pointer-up billing sees no increase in bounds.
  const topologyPolygons=[...(Array.isArray(room.topologyPolygons)?room.topologyPolygons:[]),...(Array.isArray(room.topologyPolygon)?[room.topologyPolygon]:[])];
  for(const polygon of topologyPolygons)for(const point of polygon||[])if(Array.isArray(point)&&Math.abs(finite(point[axis])-oldValue)<EPS)point[axis]=newValue;
  const movedNodes=new Map(),movedPoints=[];
  for(const segment of floor.wallSegments||[])if(segment.roomId===room.id)for(const key of ['start','end']){
   const point=segment[key];if(!Array.isArray(point)||Math.abs(finite(point[axis])-oldValue)>=EPS)continue;
   const oldPoint=point.slice(),nodeId=segment[key+'NodeId'];point[axis]=newValue;movedPoints.push(oldPoint);
   if(nodeId)movedNodes.set(nodeId,oldPoint);
  }
  // Shared topology nodes can be referenced by walls owned by adjacent rooms.
  // Move all segments attached to a changed node before topology is rebuilt.
  const originalMovedPoints=movedPoints.slice();
  for(const segment of floor.wallSegments||[])for(const key of ['start','end']){
   const point=segment[key];if(!Array.isArray(point))continue;
   const linkedNode=movedNodes.has(segment[key+'NodeId']);
   const linkedCoordinate=originalMovedPoints.some(oldPoint=>Math.hypot(finite(point[0])-finite(oldPoint[0]),finite(point[1])-finite(oldPoint[1]))<EPS);
   if(!linkedNode&&!linkedCoordinate)continue;
   movedPoints.push(point.slice());point[axis]=newValue;
  }
  for(const surface of floor.floorSurfaces||[])if(Array.isArray(surface.polygon)&&surface.polygon.length>=3){
   const ownSurface=surface.roomId===room.id,values=ownSurface?surface.polygon.map(point=>finite(point[axis])):[],surfaceEdge=ownSurface?(side==='back'||side==='left'?Math.min(...values):Math.max(...values)):NaN;
   let changed=false;
   for(const point of surface.polygon){
    const onOwnBoundary=ownSurface&&Math.abs(surfaceEdge-oldValue)<=FLOOR_MODULE_GRID*.75&&Math.abs(finite(point[axis])-surfaceEdge)<EPS;
    const onSharedNode=movedPoints.some(oldPoint=>Math.hypot(finite(point[0])-finite(oldPoint[0]),finite(point[1])-finite(oldPoint[1]))<EPS);
    if(onOwnBoundary||onSharedNode){point[axis]=newValue;changed=true}
   }
   if(changed)surface.geometryEdited=true;
  }
 }
 function ensureClosedRoomPerimeter(floor,room,bounds){
  const height=finite(floor.wallHeight,4.8),wallThickness=.2;
  const edges={back:{fixedAxis:1,fixed:bounds.minZ,alongAxis:0,min:bounds.minX,max:bounds.maxX},front:{fixedAxis:1,fixed:bounds.maxZ,alongAxis:0,min:bounds.minX,max:bounds.maxX},left:{fixedAxis:0,fixed:bounds.minX,alongAxis:1,min:bounds.minZ,max:bounds.maxZ},right:{fixedAxis:0,fixed:bounds.maxX,alongAxis:1,min:bounds.minZ,max:bounds.maxZ}};
  floor.wallSegments=Array.isArray(floor.wallSegments)?floor.wallSegments:[];
  room.wallIds=Array.isArray(room.wallIds)?room.wallIds:[];
  for(const side of sides){
   const edge=edges[side],wallId=room.id+'-wall-'+side;
   const intervals=floor.wallSegments.filter(segment=>segment.roomId===room.id&&segment.legacySide===side&&segment.kind!=='custom'&&!segment.suppressedByUser&&Array.isArray(segment.start)&&Array.isArray(segment.end))
    .filter(segment=>Math.abs(finite(segment.start[edge.fixedAxis])-edge.fixed)<.04&&Math.abs(finite(segment.end[edge.fixedAxis])-edge.fixed)<.04)
    .map(segment=>[Math.max(edge.min,Math.min(finite(segment.start[edge.alongAxis]),finite(segment.end[edge.alongAxis]))),Math.min(edge.max,Math.max(finite(segment.start[edge.alongAxis]),finite(segment.end[edge.alongAxis])))])
    .filter(range=>range[1]-range[0]>EPS).sort((a,b)=>a[0]-b[0]);
   const merged=[];for(const range of intervals){const last=merged[merged.length-1];if(last&&range[0]<=last[1]+.025)last[1]=Math.max(last[1],range[1]);else merged.push(range.slice())}
   const gaps=[];let cursor=edge.min;for(const range of merged){if(range[0]>cursor+.025)gaps.push([cursor,range[0]]);cursor=Math.max(cursor,range[1])}if(cursor<edge.max-.025)gaps.push([cursor,edge.max]);
   for(const [from,to] of gaps){
    const start=edge.fixedAxis===1?[from,edge.fixed]:[edge.fixed,from],end=edge.fixedAxis===1?[to,edge.fixed]:[edge.fixed,to],segmentId=id('wall-seal');
    floor.wallSegments.push({id:segmentId,sourceSegmentId:segmentId,sourceT0:0,sourceT1:1,floorId:floor.id,start,end,startNodeId:null,endNodeId:null,sourceWallId:wallId,roomId:room.id,legacySide:side,segmentMode:'generated',kind:'generated',height,thickness:wallThickness,material:null,suppressedBySharedBoundary:false});
   }
   if(!room.wallIds.includes(wallId))room.wallIds.push(wallId);
  }
 }
 function resizeEdge(roomId,side,delta){
  if(!sides.includes(side))return {ok:false,reason:'未知墙面'};
  return commit('resize-room-edge',(h,p)=>{
   const found=findRoom(h,roomId);if(!found)return '找不到房间';
   const {floor,room}=found,b=roomRect(room),step=Math.round(finite(delta)/FLOOR_MODULE_GRID)*FLOOR_MODULE_GRID;
   if(Math.abs(step)<EPS)return '移动距离太小';
   if(side==='back')b.minZ+=step;if(side==='front')b.maxZ+=step;if(side==='left')b.minX+=step;if(side==='right')b.maxX+=step;
   const width=b.maxX-b.minX,depth=b.maxZ-b.minZ;
   for(const stair of (h.stairs||[]).filter(stair=>stair.lowerRoomId===roomId||stair.upperRoomId===roomId)){
    const rotated=[90,270].includes(Number(stair.direction)),hx=(rotated?finite(stair.run,3.6):finite(stair.width,1.2))/2+.15,hz=(rotated?finite(stair.width,1.2):finite(stair.run,3.6))/2+.15,p0=stair.origin||[0,0,0];
    if(finite(p0[0])-hx<b.minX+EPS||finite(p0[0])+hx>b.maxX-EPS||finite(p0[2])-hz<b.minZ+EPS||finite(p0[2])+hz>b.maxZ-EPS)return '墙体移动会挤压楼梯，请先调整楼梯';
   }
   for(const other of floor.rooms||[]){
    if(other.id===room.id||other.layoutMode==='rectilinear'||room.layoutMode==='rectilinear')continue;
    const a=roomRect(other);if(b.minX<a.maxX-EPS&&b.maxX>a.minX+EPS&&b.minZ<a.maxZ-EPS&&b.maxZ>a.minZ+EPS)return '墙体移动会与相邻房间重叠';
   }
   for(const stair of (h.stairs||[]).filter(stair=>stair.lowerRoomId===roomId||stair.upperRoomId===roomId)){
    const rotated=[90,270].includes(Number(stair.direction)),hx=(rotated?finite(stair.run,3.6):finite(stair.width,1.2))/2+.15,hz=(rotated?finite(stair.width,1.2):finite(stair.run,3.6))/2,p0=stair.origin||[0,0,0];
    if(finite(p0[0])-hx<b.minX+EPS||finite(p0[0])+hx>b.maxX-EPS||finite(p0[2])-hz<b.minZ+EPS||finite(p0[2])+hz>b.maxZ-EPS)return '墙体移动会挤压楼梯，请先调整楼梯';
   }
   for(const item of p.filter(x=>x.room===roomId&&!x.wallSide)){
    const x=finite(item.x),z=finite(item.z),halfW=Math.max(.12,finite(item.width,.3)/2),halfD=Math.max(.12,finite(item.depth,.3)/2),angle=finite(item.rotation),extentX=Math.abs(Math.cos(angle))*halfW+Math.abs(Math.sin(angle))*halfD,extentZ=Math.abs(Math.sin(angle))*halfW+Math.abs(Math.cos(angle))*halfD;
    if(x-extentX<b.minX+.26||x+extentX>b.maxX-.26||z-extentZ<b.minZ+.28||z+extentZ>b.maxZ-.28)return '墙体移动会挤压家具，请先移动家具';
   }
   for(const segment of floor.wallSegments||[])if(segment.roomId===roomId&&segment.kind==='custom'){
    const a=segment.start,d=segment.end;
    if(!a||!d||[a[0],d[0]].some(x=>x<b.minX-EPS||x>b.maxX+EPS)||[a[1],d[1]].some(z=>z<b.minZ-EPS||z>b.maxZ+EPS))return '墙体移动会使自定义墙段超出房间范围，请先调整墙段';
   }
   const previousBounds=roomRect(room);room.origin=[(b.minX+b.maxX)/2,0,(b.minZ+b.maxZ)/2];room.footprint={width,depth};
   const invalid=validateRoom(room);if(invalid)return invalid;updateCanonicalRoomBoundary(floor,room,previousBounds,b,side);ensureClosedRoomPerimeter(floor,room,b);
   const wall=canonicalWallSpan(floor,roomId,side);
   for(const opening of floor.openings.filter(o=>o.wallId===wall?.id)){
    const half=(side==='back'||side==='front'?width:depth)/2;
    opening.offset=Math.max(-half+finite(opening.width)/2,Math.min(half-finite(opening.width)/2,finite(opening.offset)));
   }
   p.filter(x=>x.room===roomId&&x.wallSide).forEach(item=>{
    const opening=floor.openings.find(entry=>entry.sourceObjectId===item.id),isX=item.wallSide==='back'||item.wallSide==='front',half=(isX?width:depth)/2,objectWidth=opening?finite(opening.width,item.isDoor?1.24:2.1):item.isDoor||item.destination||/门/.test(String(item.name||''))?1.24:item.id?.includes('window')||/窗/.test(String(item.name||''))?2.1:Math.max(.1,finite(item.width,.3));
    const limit=Math.max(0,half-objectWidth/2-.02),off=Math.max(-limit,Math.min(limit,finite(opening?.offset,finite(item.wallOffset,isX?item.x-room.origin[0]:item.z-room.origin[2]))));
    item.wallOffset=off;if(opening)opening.offset=off;if(isX)item.x=room.origin[0]+off;else item.z=room.origin[2]+off;
    if(item.wallSide==='back')item.z=b.minZ+.31;if(item.wallSide==='front')item.z=b.maxZ-.31;
    if(item.wallSide==='left')item.x=b.minX+.24;if(item.wallSide==='right')item.x=b.maxX-.24;
   });
   return true;
  },[roomId]);
 }
 function moveWall(roomId,side,worldCoordinate){
  const found=findRoom(house,roomId);if(!found)return {ok:false,reason:'找不到房间'};
  const b=roomRect(found.room),current=side==='back'?b.minZ:side==='front'?b.maxZ:side==='left'?b.minX:b.maxX;
  return resizeEdge(roomId,side,finite(worldCoordinate)-current);
 }
 function addWallSegment(roomId,start,end,height=4.8,thickness=.2){
  const wallId=id('wall');const result=commit('add-wall-segment',(h,p)=>{
   const found=findRoom(h,roomId);if(!found)return '找不到墙体所属房间';
   const {floor,room}=found,b=roomRect(room),raw=[start?.[0],start?.[1],end?.[0],end?.[1]];
   if(raw.some(value=>value==null||String(value).trim()===''||!Number.isFinite(Number(value))))return '墙段起止点必须是有效数字';
   const [x1,z1,x2,z2]=raw.map(Number),dx=x2-x1,dz=z2-z1,length=Math.hypot(dx,dz),wallHeight=Math.max(1,Math.min(finite(floor.wallHeight,4.8),finite(height,4.8))),wallThickness=Math.max(.08,Math.min(.4,finite(thickness,.2)));
   if(length<.3)return '墙段长度至少为 0.3';
   if([x1,z1,x2,z2].some(v=>!Number.isFinite(v))||[x1,x2].some(x=>x<b.minX-EPS||x>b.maxX+EPS)||[z1,z2].some(z=>z<b.minZ-EPS||z>b.maxZ+EPS))return '墙段起止点必须位于当前房间范围内';
   if(!segmentInsideRoom(room,[x1,z1],[x2,z2],floor))return '墙段必须完全位于房间内部';
   for(const item of p.filter(item=>item.room===roomId)){
    if(item.wallSide){if(pointSegmentDistance(finite(item.x),finite(item.z),x1,z1,x2,z2)<Math.max(.28,finite(item.width,.5)/2+wallThickness/2))return '墙段与门窗或墙面物件发生碰撞';continue}
    const halfW=Math.max(.12,finite(item.width,.5)/2),halfD=Math.max(.12,finite(item.depth,.5)/2),angle=finite(item.rotation),extentX=Math.abs(Math.cos(angle))*halfW+Math.abs(Math.sin(angle))*halfD,extentZ=Math.abs(Math.sin(angle))*halfW+Math.abs(Math.cos(angle))*halfD;
    if(segmentIntersectsBounds(x1,z1,x2,z2,{minX:finite(item.x)-extentX-wallThickness/2,maxX:finite(item.x)+extentX+wallThickness/2,minZ:finite(item.z)-extentZ-wallThickness/2,maxZ:finite(item.z)+extentZ+wallThickness/2}))return '墙段与家具发生碰撞，请先移动家具';
   }
   for(const stair of (h.stairs||[]).filter(stair=>stair.lowerRoomId===roomId||stair.upperRoomId===roomId)){
    const rotated=[90,270].includes(Number(stair.direction)),hx=(rotated?finite(stair.run,3.6):finite(stair.width,1.2))/2+.15,hz=(rotated?finite(stair.width,1.2):finite(stair.run,3.6))/2+.15,p0=stair.origin||[0,0,0];
    if(segmentIntersectsBounds(x1,z1,x2,z2,{minX:finite(p0[0])-hx,maxX:finite(p0[0])+hx,minZ:finite(p0[2])-hz,maxZ:finite(p0[2])+hz}))return '墙段与楼梯结构发生碰撞';
   }
   const result=window.ArdayHouseTopology?.addWallSegment(h,floor.id,[x1,z1],[x2,z2],{id:wallId+'-segment-0',sourceWallId:wallId,roomId,kind:'custom',legacySide:'custom',height:wallHeight,thickness:wallThickness});
   if(!result?.ok)return result?.reason||'墙段创建失败';
   room.wallIds=Array.isArray(room.wallIds)?room.wallIds:[];room.wallIds.push(wallId);return true;
  });return result.ok?{...result,wallId}:result;
 }
 function updateWallSegment(wallId,start,end){
  return commit('update-wall-segment',(h,p)=>{
   let floor=null,room=null;for(const candidate of h.floors||[]){const segment=(candidate.wallSegments||[]).find(item=>item.sourceWallId===wallId||item.id===wallId||item.sourceSegmentId===wallId);if(segment){floor=candidate;room=candidate.rooms?.find(item=>item.id===segment.roomId)||null;break}}
   if(!floor)return '找不到自定义墙段';const values=[start?.[0],start?.[1],end?.[0],end?.[1]];if(values.some(value=>value==null||String(value).trim()===''||!Number.isFinite(Number(value))))return '墙段起止点必须是有效数字';
   const [x1,z1,x2,z2]=values.map(Number);if(Math.hypot(x2-x1,z2-z1)<.3)return '墙段长度至少为 0.3';
   if(room){const bounds=roomRect(room);if([x1,x2].some(x=>x<bounds.minX-EPS||x>bounds.maxX+EPS)||[z1,z2].some(z=>z<bounds.minZ-EPS||z>bounds.maxZ+EPS))return '墙段起止点必须位于房间范围内'}
   const members=(floor.wallSegments||[]).filter(item=>item.sourceWallId===wallId||item.sourceSegmentId===wallId||item.id===wallId);if(!members.length)return '墙段几何数据不存在';
   const original=members[0],thickness=finite(original.thickness,.2),halfThickness=thickness/2;
   for(const item of p.filter(item=>item.room===original.roomId)){
    if(item.wallSide){if(pointSegmentDistance(finite(item.x),finite(item.z),x1,z1,x2,z2)<Math.max(.28,finite(item.width,.5)/2+halfThickness))return '墙段与门窗或墙面物件发生碰撞';continue}
    const halfW=Math.max(.12,finite(item.width,.5)/2),halfD=Math.max(.12,finite(item.depth,.5)/2),angle=finite(item.rotation),extentX=Math.abs(Math.cos(angle))*halfW+Math.abs(Math.sin(angle))*halfD,extentZ=Math.abs(Math.sin(angle))*halfW+Math.abs(Math.cos(angle))*halfD;
    if(segmentIntersectsBounds(x1,z1,x2,z2,{minX:finite(item.x)-extentX-halfThickness,maxX:finite(item.x)+extentX+halfThickness,minZ:finite(item.z)-extentZ-halfThickness,maxZ:finite(item.z)+extentZ+halfThickness}))return '墙段与家具发生碰撞，请先移动家具';
   }
   for(const stair of (h.stairs||[]).filter(stair=>stair.lowerRoomId===original.roomId||stair.upperRoomId===original.roomId)){
    const rotated=[90,270].includes(Number(stair.direction)),hx=(rotated?finite(stair.run,3.6):finite(stair.width,1.2))/2+.15+halfThickness,hz=(rotated?finite(stair.width,1.2):finite(stair.run,3.6))/2+.15+halfThickness,p0=stair.origin||[0,0,0];
    if(segmentIntersectsBounds(x1,z1,x2,z2,{minX:finite(p0[0])-hx,maxX:finite(p0[0])+hx,minZ:finite(p0[2])-hz,maxZ:finite(p0[2])+hz}))return '墙段与楼梯结构发生碰撞';
   }
   const cross=(ax,az,bx,bz,cx,cz)=>(bx-ax)*(cz-az)-(bz-az)*(cx-ax),intersects=(a,b,c,d)=>{const o1=cross(...a,...b,...c),o2=cross(...a,...b,...d),o3=cross(...c,...d,...a),o4=cross(...c,...d,...b);return o1*o2<-EPS&&o3*o4<-EPS};
   for(const other of floor.wallSegments||[])if(other.roomId===original.roomId&&!members.some(member=>member.id===other.id||member.sourceSegmentId===other.sourceSegmentId)){
    const a=other.start,d=other.end;if(!a||!d)continue;const shares=[[x1,z1],[x2,z2]].some(point=>[a,d].some(q=>Math.hypot(point[0]-q[0],point[1]-q[1])<.08));
    if(!shares&&intersects([x1,z1],[x2,z2],a,d))return '墙段不能交叉；请让墙角端点准确连接';
   }
   const first=members[0],rootId=first.sourceSegmentId||first.id;
   const ordered=members.slice().sort((a,b)=>finite(a.sourceT0)-finite(b.sourceT0)),oldStart=ordered[0].start?.slice(),oldEnd=ordered[ordered.length-1].end?.slice();
   if(room&&oldStart&&oldEnd){
    for(const segment of floor.wallSegments||[]){
     if(members.includes(segment)||segment.roomId!==room.id)continue;
     for(const key of ['start','end']){
      const point=segment[key];if(!Array.isArray(point))continue;
      if(Math.hypot(finite(point[0])-finite(oldStart[0]),finite(point[1])-finite(oldStart[1]))<.24)segment[key]=[x1,z1];
      else if(Math.hypot(finite(point[0])-finite(oldEnd[0]),finite(point[1])-finite(oldEnd[1]))<.24)segment[key]=[x2,z2];
     }
    }
    for(const surface of floor.floorSurfaces||[]){
     if(surface.roomId!==room.id||!Array.isArray(surface.polygon))continue;
     const polygon=surface.polygon.map(point=>point.slice());let changed=false;
     for(const point of polygon){
      if(Math.hypot(finite(point[0])-finite(oldStart[0]),finite(point[1])-finite(oldStart[1]))<.24){point[0]=x1;point[1]=z1;changed=true}
      else if(Math.hypot(finite(point[0])-finite(oldEnd[0]),finite(point[1])-finite(oldEnd[1]))<.24){point[0]=x2;point[1]=z2;changed=true}
     }
     if(changed){const result=window.ArdayHouseTopology?.updateFloorSurface(floor,surface.id,polygon);if(!result?.ok)return result?.reason||'墙体与地板边界无法同步'}
    }
   }
   floor.wallSegments=floor.wallSegments.filter(item=>!(item.sourceWallId===wallId||item.sourceSegmentId===rootId||item.id===rootId));
   floor.wallSegments.push({...first,id:rootId,sourceSegmentId:rootId,sourceT0:0,sourceT1:1,start:[x1,z1],end:[x2,z2],startNodeId:null,endNodeId:null,sourceWallId:first.sourceWallId||wallId});return true;
  });
 }
 function deleteWallSegment(wallId){
  return commit('delete-wall-segment',(h,p)=>{
   for(const floor of h.floors||[]){const members=(floor.wallSegments||[]).filter(item=>item.sourceWallId===wallId||item.id===wallId||item.sourceSegmentId===wallId||item.id.startsWith(wallId+'@'));if(!members.length)continue;
    const sourceWallIds=new Set(members.map(item=>item.sourceWallId).filter(Boolean)),roomIds=new Set(members.map(item=>item.roomId).filter(Boolean));
    floor.wallSegments=floor.wallSegments.filter(item=>!members.includes(item));
    for(const room of floor.rooms||[])room.wallIds=(room.wallIds||[]).filter(id=>id!==wallId&&!sourceWallIds.has(id));
    const attached=(floor.openings||[]).filter(item=>sourceWallIds.has(item.wallId)||item.wallId===wallId),objectIds=new Set(attached.map(item=>item.sourceObjectId).filter(Boolean));floor.openings=(floor.openings||[]).filter(item=>!attached.includes(item));
    for(let i=p.length-1;i>=0;i--)if(roomIds.has(p[i]?.room)&&(objectIds.has(p[i].id)||p[i].wallSide&&members.some(segment=>segment.legacySide===p[i].wallSide&&segment.roomId===p[i].room)))p.splice(i,1);return true;
   }return '找不到墙段';
  });
 }
 function deleteFloorSlab(roomId,surfaceId=null){
  return commit('delete-floor-slab',(h)=>{const found=findRoom(h,roomId);if(!found)return '找不到地板所属房间';const surface=found.floor.floorSurfaces?.find(item=>surfaceId?item.id===surfaceId:(item.roomId===roomId||item.sourceSlabId===found.room.floorSlabId));if(!surface)return '找不到地板';if(surface.suppressedByUser)return '地板已经拆除';surface.suppressedByUser=true;return true},[roomId]);
 }
 function restoreFloorSlab(roomId){
  return commit('restore-floor-slab',(h)=>{const found=findRoom(h,roomId);if(!found)return '找不到地板所属房间';const surface=found.floor.floorSurfaces?.find(item=>item.roomId===roomId||item.sourceSlabId===found.room.floorSlabId);if(!surface)return '找不到地板';surface.suppressedByUser=false;return true});
 }
 function setFloorSlabEdge(roomId,side,worldCoordinate){
  if(!sides.includes(side))return {ok:false,reason:'未知地板边界'};
  return commit('resize-floor-slab-edge',(h)=>{
   const found=findRoom(h,roomId);if(!found)return '找不到地板所属房间';const surface=found.floor.floorSurfaces?.find(item=>item.roomId===roomId||item.sourceSlabId===found.room.floorSlabId);
   if(!surface||surface.suppressedByUser)return '当前地板不存在';
   const polygon=surface.polygon.map(point=>point.slice()),axis=side==='left'||side==='right'?0:1,min=side==='left'||side==='back',coords=polygon.map(point=>point[axis]),edge=min?Math.min(...coords):Math.max(...coords),target=Math.round(finite(worldCoordinate)/GRID)*GRID,delta=target-edge;
   if(Math.abs(delta)<EPS)return '移动距离太小';const next=polygon.map(point=>{if(Math.abs(point[axis]-edge)<EPS)point[axis]+=delta;return point});
   const result=window.ArdayHouseTopology?.updateFloorSurface(found.floor,surface.id,next);return result?.ok?true:(result?.reason||'地板边界更新失败');
  });
 }
 function moveFloorVertex(roomId,surfaceId,vertexIndex,worldPoint){
  return commit('move-floor-vertex',(h)=>{
   const found=findRoom(h,roomId);if(!found)return '找不到地板所属房间';
   const surface=found.floor.floorSurfaces?.find(item=>item.id===surfaceId&&!item.suppressedByUser);if(!surface)return '找不到地板区域';
   const polygon=surface.polygon?.map(point=>point.slice());if(!polygon||!Number.isInteger(vertexIndex)||vertexIndex<0||vertexIndex>=polygon.length)return '地板顶点无效';
   if(!Array.isArray(worldPoint)||!Number.isFinite(Number(worldPoint[0]))||!Number.isFinite(Number(worldPoint[1])))return '地板顶点坐标无效';
   const step=FLOOR_MODULE_GRID,origin={minX:Math.min(...polygon.map(point=>finite(point[0]))),minZ:Math.min(...polygon.map(point=>finite(point[1])))},old=polygon[vertexIndex],next=[snapToModule(worldPoint[0],origin.minX),snapToModule(worldPoint[1],origin.minZ)];
   if(Math.hypot(next[0]-old[0],next[1]-old[1])<EPS)return '移动距离太小';
   const previous=polygon[(vertexIndex+polygon.length-1)%polygon.length],following=polygon[(vertexIndex+1)%polygon.length];
   if(Math.hypot(next[0]-previous[0],next[1]-previous[1])<MIN_SPAN||Math.hypot(next[0]-following[0],next[1]-following[1])<MIN_SPAN)return '地板边长不能小于 '+MIN_SPAN;
   let linked=0;const delta=[next[0]-old[0],next[1]-old[1]],linkTolerance=.24;
   for(const segment of found.floor.wallSegments||[]){
    for(const key of ['start','end']){
     const point=segment[key];if(Array.isArray(point)&&Math.hypot(finite(point[0])-old[0],finite(point[1])-old[1])<=linkTolerance){segment[key]=[finite(point[0])+delta[0],finite(point[1])+delta[1]];linked++}
    }
   }
   // Standalone floor surfaces may have no attached wall endpoint; move their polygon independently.

   polygon[vertexIndex]=next;
   const updated=window.ArdayHouseTopology?.updateFloorSurface(found.floor,surfaceId,polygon);
   return updated?.ok?true:(updated?.reason||'地板边界更新失败');
  },[roomId]);
 }
 function setCeilingEdge(roomId,side,worldCoordinate){
  if(!sides.includes(side))return {ok:false,reason:'未知天花板边界'};
  return commit('resize-ceiling-edge',(h)=>{
   const found=findRoom(h,roomId);if(!found)return '找不到天花板所属房间';
   const ceiling=found.floor.ceilings?.find(item=>item.id===found.room.ceilingId||item.roomId===roomId);
   if(!ceiling||ceiling.suppressedByUser)return '当前天花板不存在';
   const center=ceiling.center||[0,4.78,0],size=ceiling.size||[7.2,.12,7.2],axis=side==='left'||side==='right'?0:2,min=side==='left'||side==='back',half=size[axis]/2,current=center[axis]+(min?-half:half),delta=Math.round((finite(worldCoordinate)-current)/GRID)*GRID,nextSize=size[axis]+(min?-delta:delta);
   if(nextSize<MIN_SPAN)return '天花板边长不能小于 '+MIN_SPAN;
   ceiling.center=center.slice();ceiling.center[axis]+=delta/2;ceiling.size=size.slice();ceiling.size[axis]=nextSize;return true;
  });
 }

 function createRoom(floorId,name,origin,width=6,depth=6,template={}){
  return commit('create-room',(h)=>{
   const floor=findFloor(h,floorId);if(!floor)return '找不到楼层';
   if(!Number.isFinite(width)||!Number.isFinite(depth)||width<MIN_SPAN||depth<MIN_SPAN||width>60||depth>60)return '房间尺寸无效';
   const room=createRoomRecord(floor,name,origin,width,depth,template);
   const b=roomRect(room);
   const collision=floor.rooms.some(other=>{if(other.id===room.id||other.layoutMode==='rectilinear')return false;const a=roomRect(other);return b.minX<a.maxX-EPS&&b.maxX>a.minX+EPS&&b.minZ<a.maxZ-EPS&&b.maxZ>a.minZ+EPS});
   if(collision)return '新房间与现有房间重叠';
   return true;
  });
 }
 function splitRoom(roomId,axis,at){
  return commit('split-room',(h,p)=>{
   const found=findRoom(h,roomId);if(!found)return '找不到房间';if(!['x','z'].includes(axis))return '拆分方向无效';
   const {floor,room}=found;if((floor.wallSegments||[]).some(segment=>segment.roomId===room.id&&segment.kind==='custom'))return '请先处理房间内的自定义墙段，再拆分房间；当前不会自动删除墙体';
   const polygons=Array.isArray(room.topologyPolygons)&&room.topologyPolygons.length?room.topologyPolygons:[room.topologyPolygon].filter(polygon=>Array.isArray(polygon)&&polygon.length>=3);
   if(polygons.length>1)return '当前房间包含多个独立地板面，暂不支持自动分割';
   if(polygons.length===1){const polygon=polygons[0],xs=polygon.map(point=>finite(point[0])),zs=polygon.map(point=>finite(point[1])),bounds=roomRect(room),area=Math.abs(polygon.reduce((sum,point,index)=>{const next=polygon[(index+1)%polygon.length];return sum+finite(point[0])*finite(next[1])-finite(next[0])*finite(point[1])},0))/2,rectangleArea=(bounds.maxX-bounds.minX)*(bounds.maxZ-bounds.minZ);if(Math.abs(area-rectangleArea)>EPS)return '当前房间不是完整矩形，暂不支持自动分割'}
   const b=roomRect(room),cut=finite(at),low=axis==='x'?b.minX:b.minZ,high=axis==='x'?b.maxX:b.maxZ;if(cut-low<MIN_SPAN||high-cut<MIN_SPAN)return '拆分后每个房间至少保留 '+MIN_SPAN+' 的宽度';
   const oldId=room.id,openingSides=new Map(floor.openings.filter(o=>o.roomId===oldId).map(o=>[o.id,openingWallSide(floor,o)])),second=clone(room);second.id=id('room');second.name=room.name+' 2';second.wallIds=[];second.openingIds=[];second.objectIds=[];second.floorSlabId=second.id+'-floor';second.ceilingId=second.id+'-ceiling';
   if(axis==='x'){room.footprint.width=cut-b.minX;room.origin[0]=(b.minX+cut)/2;second.footprint.width=b.maxX-cut;second.origin[0]=(cut+b.maxX)/2}
   else{room.footprint.depth=cut-b.minZ;room.origin[2]=(b.minZ+cut)/2;second.footprint.depth=b.maxZ-cut;second.origin[2]=(cut+b.maxZ)/2}
   room.layoutMode='rectilinear';second.layoutMode='rectilinear';delete room.topologyPolygon;delete room.topologyPolygons;delete second.topologyPolygon;delete second.topologyPolygons;
   floor.wallSegments=(floor.wallSegments||[]).filter(segment=>segment.roomId!==oldId);floor.floorSurfaces=(floor.floorSurfaces||[]).filter(surface=>surface.roomId!==oldId);floor.ceilings=(floor.ceilings||[]).filter(item=>item.roomId!==oldId);
   room.floorSlabId=oldId+'-floor';room.ceilingId=oldId+'-ceiling';floor.rooms.push(second);
   seedCanonicalRoomGeometry(floor,room,roomRect(room));seedCanonicalRoomGeometry(floor,second,roomRect(second),axis==='x'?'left':'back');
   for(const target of [room,second])floor.ceilings.push({id:target.ceilingId,roomId:target.id,center:[target.origin[0],finite(floor.wallHeight,4.8)-.02,target.origin[2]],size:[target.footprint.width,.12,target.footprint.depth],displayMode:'controlled-by-active-floor'});
   floor.openings.filter(o=>o.roomId===oldId).forEach(o=>{const item=p.find(x=>x.id===o.sourceObjectId),coord=item?(axis==='x'?item.x:item.z):cut;o.roomId=coord<cut?oldId:second.id;o.wallId=o.roomId+'-wall-'+(openingSides.get(o.id)||'back');const target=o.roomId===oldId?room:second,side=openingSides.get(o.id)||'back';if(item)o.offset=(side==='back'||side==='front'?item.x-target.origin[0]:item.z-target.origin[2]);target.openingIds.push(o.id)});
   p.filter(x=>x.room===oldId).forEach(item=>{const coord=axis==='x'?item.x:item.z;if(coord>=cut)item.room=second.id;if(item.wallSide){const owner=item.room===oldId?room:second;item.wallOffset=item.wallSide==='back'||item.wallSide==='front'?finite(item.x)-owner.origin[0]:finite(item.z)-owner.origin[2]}});
   room.objectIds=p.filter(x=>x.room===oldId).map(x=>x.id);second.objectIds=p.filter(x=>x.room===second.id).map(x=>x.id);return true;
  });
 }
function mergeRooms(roomAId,roomBId){
  return commit('merge-rooms',(h,p)=>{
   const a=findRoom(h,roomAId),b=findRoom(h,roomBId);if(!a||!b||a.floor.id!==b.floor.id)return '只能合并同一楼层的房间';
   const A=roomRect(a.room),B=roomRect(b.room),sameZ=Math.abs(A.minZ-B.minZ)<EPS&&Math.abs(A.maxZ-B.maxZ)<EPS,sameX=Math.abs(A.minX-B.minX)<EPS&&Math.abs(A.maxX-B.maxX)<EPS;let rect;
   if(sameZ&&(Math.abs(A.maxX-B.minX)<EPS||Math.abs(B.maxX-A.minX)<EPS))rect={minX:Math.min(A.minX,B.minX),maxX:Math.max(A.maxX,B.maxX),minZ:A.minZ,maxZ:A.maxZ};
   else if(sameX&&(Math.abs(A.maxZ-B.minZ)<EPS||Math.abs(B.maxZ-A.minZ)<EPS))rect={minX:A.minX,maxX:A.maxX,minZ:Math.min(A.minZ,B.minZ),maxZ:Math.max(A.maxZ,B.maxZ)};else return '只有完整共边且边界对齐的两个房间可以合并';
   const floor=a.floor,keep=a.room,remove=b.room,customSegments=(floor.wallSegments||[]).filter(segment=>(segment.roomId===keep.id||segment.roomId===remove.id)&&segment.kind==='custom'),openingSides=new Map(floor.openings.filter(o=>o.roomId===keep.id||o.roomId===remove.id).map(o=>[o.id,openingWallSide(floor,o)]));
   keep.origin=[(rect.minX+rect.maxX)/2,0,(rect.minZ+rect.maxZ)/2];keep.footprint={width:rect.maxX-rect.minX,depth:rect.maxZ-rect.minZ};keep.layoutMode='rectilinear';
   floor.rooms=floor.rooms.filter(r=>r.id!==remove.id);floor.wallSegments=(floor.wallSegments||[]).filter(segment=>segment.roomId!==keep.id&&segment.roomId!==remove.id);floor.floorSurfaces=(floor.floorSurfaces||[]).filter(surface=>surface.roomId!==keep.id&&surface.roomId!==remove.id);floor.ceilings=(floor.ceilings||[]).filter(item=>item.roomId!==keep.id&&item.roomId!==remove.id);
   keep.openingIds=[];floor.openings.filter(o=>o.roomId===remove.id).forEach(o=>{o.roomId=keep.id;o.wallId=keep.id+'-wall-'+(openingSides.get(o.id)||'back')});
   p.filter(x=>x.room===remove.id).forEach(x=>{x.room=keep.id});p.filter(x=>x.room===keep.id&&x.wallSide).forEach(item=>{item.wallOffset=item.wallSide==='back'||item.wallSide==='front'?finite(item.x)-keep.origin[0]:finite(item.z)-keep.origin[2]});
   floor.openings.filter(o=>o.roomId===keep.id).forEach(o=>{const item=p.find(x=>x.id===o.sourceObjectId),side=openingSides.get(o.id)||'back';o.wallId=keep.id+'-wall-'+side;if(item)o.offset=item.wallOffset??(side==='back'||side==='front'?item.x-keep.origin[0]:item.z-keep.origin[2]);if(!keep.openingIds.includes(o.id))keep.openingIds.push(o.id)});
   keep.objectIds=p.filter(x=>x.room===keep.id).map(x=>x.id);seedCanonicalRoomGeometry(floor,keep,rect);
   for(const segment of customSegments){segment.roomId=keep.id;if(segment.sourceWallId&&!keep.wallIds.includes(segment.sourceWallId))keep.wallIds.push(segment.sourceWallId);floor.wallSegments.push(segment)}
   floor.ceilings.push({id:keep.ceilingId,roomId:keep.id,center:[keep.origin[0],finite(floor.wallHeight,4.8)-.02,keep.origin[2]],size:[keep.footprint.width,.12,keep.footprint.depth],displayMode:'controlled-by-active-floor'});
   return true;
  });
 }
 function moveOpening(openingId,side,offset,sillHeight){
  if(!sides.includes(side))return {ok:false,reason:'未知墙面'};
  return commit('move-opening',(h,p)=>{
   let owner=null,opening=null;
   for(const floor of h.floors||[]){const found=(floor.openings||[]).find(x=>x.id===openingId);if(found){owner=floor;opening=found;break}}
   if(!opening)return '找不到门窗记录';
   const room=owner.rooms.find(x=>x.id===opening.roomId);if(!room)return '门窗所属房间不存在';
   const wall=canonicalWallSpan(owner,room.id,side);if(!wall)return '目标墙体不存在';
   const half=wall.span/2,w=Math.max(.1,finite(opening.width,1)),hgt=Math.max(.1,finite(opening.height,2)),next=finite(offset);
   if(Math.abs(next)+w/2>half-EPS)return '门窗宽度超出墙体边界';
   const sill=Math.max(0,finite(sillHeight,opening.sillHeight||0));
   if(sill+hgt>finite(owner.wallHeight,4.8)+EPS)return '门窗高度超出墙体';
   opening.wallId=wall.id;opening.offset=next;opening.sillHeight=sill;
   const item=p.find(x=>x.id===opening.sourceObjectId);
   if(item){
    item.wallSide=side;item.wallOffset=next;
    if(side==='back'){item.x=wall.center+next;item.z=roomRect(room).minZ+.31}
    if(side==='front'){item.x=wall.center+next;item.z=roomRect(room).maxZ-.31}
    if(side==='left'){item.x=roomRect(room).minX+.24;item.z=wall.center+next}
    if(side==='right'){item.x=roomRect(room).maxX-.24;item.z=wall.center+next}
    item.y=Math.max(0,sill-(Number.isFinite(Number(item.openingSillOffset))?Number(item.openingSillOffset):0));
   }
   return true;
  });
 }
 function moveObject(objectId,transform={}){
  const affectedRoomId=placed.find(item=>item.id===objectId)?.room;
  return commit('move-object',(h,p)=>{
   const item=p.find(x=>x.id===objectId);if(!item)return '找不到家具记录';
   const found=findRoom(h,item.room);if(!found)return '家具所属房间不存在';
   const {room}=found,b=roomRect(room);
   if(item.wallSide||transform.wallSegmentId){
    const opening=found.floor.openings?.find(x=>x.sourceObjectId===objectId),isDoor=item.isDoor||opening?.kind==='door'||item.destination||/门/.test(String(item.name||'')),objectWidth=opening?finite(opening.width,isDoor?1.24:2.1):isDoor?1.24:item.id?.includes('window')||/窗/.test(String(item.name||''))?2.1:Math.max(.1,finite(item.width,.3)),openingSillOffset=Number(item.openingSillOffset),openingHeight=finite(item.openingHeight,finite(opening?.height,isDoor?2.42:1.85)),hasOpeningSillOffset=Number.isFinite(openingSillOffset),maxObjectY=finite(found.floor.wallHeight,4.8)-(hasOpeningSillOffset?openingSillOffset:0)-openingHeight;
    const customKey=transform.wallSegmentId||((transform.wallSide||item.wallSide)==='custom'?item.wallSegmentId:null);let custom=(found.floor.wallSegments||[]).find(segment=>segment.kind==='custom'&&(segment.sourceWallId===customKey||segment.id===customKey||segment.sourceSegmentId===customKey));if(!custom&&(transform.wallSide||item.wallSide)==='custom'){const px=finite(transform.x,item.x),pz=finite(transform.z,item.z);let nearest=null;for(const segment of found.floor.wallSegments||[]){if(segment.kind!=='custom'||segment.roomId!==room.id||segment.suppressedByUser||!Array.isArray(segment.start)||!Array.isArray(segment.end))continue;const a=segment.start,b=segment.end,dx=b[0]-a[0],dz=b[1]-a[1],length2=dx*dx+dz*dz;if(length2<EPS)continue;const t=Math.max(0,Math.min(1,((px-a[0])*dx+(pz-a[1])*dz)/length2)),qx=a[0]+t*dx,qz=a[1]+t*dz,distance=Math.hypot(px-qx,pz-qz);if(!nearest||distance<nearest.distance)nearest={segment,distance,offset:(t-.5)*Math.sqrt(length2)}}if(nearest&&nearest.distance<=Math.max(.75,finite(nearest.segment.thickness,.2)+.35)){custom=nearest.segment;item.wallSegmentId=custom.sourceWallId||custom.id;if(!Number.isFinite(Number(transform.wallOffset)))item.wallOffset=nearest.offset}}
    if(custom){
     const a=custom.start,d=custom.end,dx=d[0]-a[0],dz=d[1]-a[1],length=Math.hypot(dx,dz),ux=dx/(length||1),uz=dz/(length||1),offset=finite(transform.wallOffset,finite(item.wallOffset)),half=length/2;
     if(Math.abs(offset)>half-objectWidth/2-.02)return '家具超出隔墙边界';
     const cx=(a[0]+d[0])/2,cz=(a[1]+d[1])/2,nx=-uz,nz=ux,center=[finite(room.origin?.[0]),finite(room.origin?.[2])],sign=(center[0]-cx)*nx+(center[1]-cz)*nz>=0?1:-1,normalOffset=finite(custom.thickness,.2)/2+.11;
     item.wallSide='custom';item.wallSegmentId=custom.sourceWallId||custom.id;item.wallOffset=offset;item.wallNormal=[nx*sign,nz*sign];item.y=Math.max(0,Math.min(Math.max(0,maxObjectY),finite(transform.y,item.y)));item.x=cx+ux*offset+nx*sign*normalOffset;item.z=cz+uz*offset+nz*sign*normalOffset;item.rotation=Math.atan2(nx*sign,nz*sign);
     if(opening){opening.wallId=item.wallSegmentId;opening.offset=offset;opening.height=openingHeight;opening.sillHeight=Math.max(0,finite(item.y)+(hasOpeningSillOffset?openingSillOffset:0))}
    }else{
     const side=transform.wallSide||item.wallSide;if(!sides.includes(side))return '未知墙面';const wall=canonicalWallSpan(found.floor,room.id,side);if(!wall)return '目标墙体不存在';
     const half=wall.span/2,offset=finite(transform.wallOffset,finite(item.wallOffset));if(Math.abs(offset)>half-objectWidth/2-.02)return '家具超出墙体边界';
     item.wallSide=side;item.wallSegmentId=null;item.wallNormal=null;item.wallOffset=offset;item.y=Math.max(0,Math.min(Math.max(0,maxObjectY),finite(transform.y,item.y)));
     if(side==='back'){item.x=wall.center+offset;item.z=b.minZ+.31}if(side==='front'){item.x=wall.center+offset;item.z=b.maxZ-.31}if(side==='left'){item.x=b.minX+.24;item.z=wall.center+offset}if(side==='right'){item.x=b.maxX-.24;item.z=wall.center+offset}
     if(opening){opening.wallId=wall.id;opening.offset=offset;opening.height=openingHeight;opening.sillHeight=Math.max(0,finite(item.y)+(hasOpeningSillOffset?openingSillOffset:0))}
    }
   }else{
    const x=finite(transform.x,item.x),z=finite(transform.z,item.z);
    if(x<b.minX+.26||x>b.maxX-.26||z<b.minZ+.28||z>b.maxZ-.28)return '家具位置超出房间范围';
    const angle=finite(transform.rotation,item.rotation),halfW=Math.max(.12,finite(item.width,.5)/2),halfD=Math.max(.12,finite(item.depth,.5)/2),extentX=Math.abs(Math.cos(angle))*halfW+Math.abs(Math.sin(angle))*halfD,extentZ=Math.abs(Math.sin(angle))*halfW+Math.abs(Math.cos(angle))*halfD;
    for(const stair of (h.stairs||[]).filter(stair=>stair.lowerRoomId===room.id||stair.upperRoomId===room.id)){
     const rotated=[90,270].includes(Number(stair.direction)),hx=(rotated?finite(stair.run,3.6):finite(stair.width,1.2))/2+.15,hz=(rotated?finite(stair.width,1.2):finite(stair.run,3.6))/2+.15,p0=stair.origin||[0,0,0];
     if(x+extentX>finite(p0[0])-hx&&x-extentX<finite(p0[0])+hx&&z+extentZ>finite(p0[2])-hz&&z-extentZ<finite(p0[2])+hz)return '家具与楼梯结构发生碰撞';
    }
    for(const segment of found.floor.wallSegments||[])if(segment.roomId===room.id&&segment.kind==='custom'&&segmentIntersectsBounds(segment.start[0],segment.start[1],segment.end[0],segment.end[1],{minX:x-extentX,maxX:x+extentX,minZ:z-extentZ,maxZ:z+extentZ}))return '家具与自定义墙段发生碰撞';
    item.x=x;item.z=z;item.y=Math.max(0,finite(transform.y,item.y));if(Number.isFinite(Number(transform.rotation)))item.rotation=Number(transform.rotation);
   }
   return true;
  },affectedRoomId?[affectedRoomId]:[]);
 }
 function createFloor(sourceFloorId=null,name=null){
  return commit('create-floor',(h)=>{
   const floors=Array.isArray(h.floors)?h.floors:[];
   if(floors.length>=MAX_FLOORS)return '当前最多支持八层';
   const source=findFloor(h,sourceFloorId)||floors.slice().sort((a,b)=>finite(b.elevation)-finite(a.elevation))[0];
   if(!source)return '找不到可复制的楼层';
   const top=floors.slice().sort((a,b)=>finite(b.elevation)-finite(a.elevation))[0],height=finite(top.wallHeight,4.8);
   const floorId=id('floor'),step=window.ArdayHouseData?.floorStep?.(top)||height+.2,floor={id:floorId,name:name||((floors.length+1)+'层'),elevation:finite(top.elevation)+step,wallHeight:height,rooms:[],walls:[],floorSlabs:[],ceilings:[],openings:[],objects:[]};
   floors.push(floor);
   source.rooms.forEach(old=>{
    const room=createRoomRecord(floor,old.name,[finite(old.origin?.[0]),0,finite(old.origin?.[2])],finite(old.footprint?.width,7.2),finite(old.footprint?.depth,7.2),{roomStackId:old.roomStackId||old.id,wallColor:old.wallColor,floorColor:old.floorColor});
    room.layoutMode=old.layoutMode==='rectilinear'?'rectilinear':'rectilinear';
   });
   h.floors=floors;window.ArdayHouseData?.linkCeilingSurfaces?.(h);return true;
  });
 }
 function deleteFloor(floorId){
  return commit('delete-floor',(h,p)=>{
   const floors=Array.isArray(h.floors)?h.floors:[],target=findFloor(h,floorId);
   if(floors.length<=1)return '住宅至少保留一层';
   if(!target)return '找不到要拆除的楼层';
   const top=floors.slice().sort((a,b)=>finite(b.elevation)-finite(a.elevation))[0];
   if(top?.id!==floorId)return '请从最高楼层开始拆除，避免改变其他楼层的高度关系';
   const roomIds=new Set((target.rooms||[]).map(room=>room.id));
   if(p.some(item=>roomIds.has(item.room)))return '请先移走或回收本层家具';
   if((h.stairs||[]).some(stair=>stair.lowerFloorId===floorId||stair.upperFloorId===floorId))return '请先拆除连接本层的楼梯';
   h.floors=floors.filter(floor=>floor.id!==floorId);
   h.objects=Array.isArray(h.objects)?h.objects.filter(item=>!roomIds.has(item.roomId)):[];
   window.ArdayHouseData?.linkCeilingSurfaces?.(h);
   return true;
  });
 }
 function createStaircase(lowerFloorId,lowerRoomId,origin,width=1.2,run=3.6,direction=0){
  return commit('create-staircase',(h)=>{
   const lower=findFloor(h,lowerFloorId);if(!lower)return '找不到楼梯所在楼层';
   const upper=h.floors.filter(f=>finite(f.elevation)>finite(lower.elevation)).sort((a,b)=>finite(a.elevation)-finite(b.elevation))[0];
   if(!upper)return '请先增建上层';
   const room=lower.rooms.find(r=>r.id===lowerRoomId);if(!room)return '楼梯必须连接到当前房间';
   const x=finite(origin?.[0]),z=finite(origin?.[2]),w=Math.max(.9,Math.min(2.4,finite(width,1.2))),length=Math.max(2.4,Math.min(5.4,finite(run,3.6))),dir=[0,90,180,270].includes(Number(direction))?Number(direction):0,rotated=dir===90||dir===270,halfX=(rotated?length:w)/2,halfZ=(rotated?w:length)/2,b=roomRect(room);
   if(x-halfX<b.minX+.3||x+halfX>b.maxX-.3||z-halfZ<b.minZ+.3||z+halfZ>b.maxZ-.3)return '楼梯及其平台必须完整位于房间内';
   const upperRoom=upper.rooms.find(r=>(r.roomStackId||r.id)===(room.roomStackId||room.id))||upper.rooms.find(r=>{const a=roomRect(r);return x>=a.minX&&x<=a.maxX&&z>=a.minZ&&z<=a.maxZ});
   if(!upperRoom)return '上层没有与楼梯位置对应的房间，无法开设楼板洞口';
   const upperBounds=roomRect(upperRoom),holeRun=Math.min(length*.58,2.25),holeWidth=rotated?holeRun:w+.28,holeDepth=rotated?w+.28:holeRun,angle=dir*Math.PI/180,holeCenterX=x-Math.sin(angle)*length*.22,holeCenterZ=z-Math.cos(angle)*length*.22;
   if(holeCenterX-holeWidth/2<upperBounds.minX+.02||holeCenterX+holeWidth/2>upperBounds.maxX-.02||holeCenterZ-holeDepth/2<upperBounds.minZ+.02||holeCenterZ+holeDepth/2>upperBounds.maxZ-.02)return '楼梯洞口超出上层楼板范围，请调整楼梯位置';
   const overlaps=(a,b)=>a.minX<b.maxX-EPS&&a.maxX>b.minX+EPS&&a.minZ<b.maxZ-EPS&&a.maxZ>b.minZ+EPS;
   const stairBounds={minX:x-halfX-.14,maxX:x+halfX+.14,minZ:z-halfZ-.14,maxZ:z+halfZ+.14};
   if((h.stairs||[]).some(item=>{
    const p=item.origin||[0,0,0],rotated=[90,270].includes(Number(item.direction)),iw=rotated?finite(item.run,3.6):finite(item.width,1.2),ir=rotated?finite(item.width,1.2):finite(item.run,3.6);
    return item.lowerFloorId===lower.id&&overlaps(stairBounds,{minX:finite(p[0])-iw/2-.14,maxX:finite(p[0])+iw/2+.14,minZ:finite(p[2])-ir/2-.14,maxZ:finite(p[2])+ir/2+.14});
   }))return '楼梯与本层已有楼梯发生重叠';
   if((h.stairs||[]).some(item=>item.upperRoomId===upperRoom.id))return '该房间已经有楼梯洞口，请先调整现有楼梯';
   const stairId=id('stair'),stair={id:stairId,lowerFloorId:lower.id,upperFloorId:upper.id,lowerRoomId:room.id,upperRoomId:upperRoom.id,origin:[x,0,z],width:w,run:length,direction:dir,rise:finite(upper.elevation)-finite(lower.elevation),steps:Math.max(6,Math.min(24,Math.round((finite(upper.elevation)-finite(lower.elevation))/.18))),opening:{width:holeWidth,depth:holeDepth,center:[holeCenterX,holeCenterZ]}};
   h.stairs=Array.isArray(h.stairs)?h.stairs:[];h.stairs.push(stair);
   const surface=upper.floorSurfaces?.find(item=>item.roomId===upperRoom.id||item.sourceSlabId===upperRoom.floorSlabId);
   if(!surface)return '上层房间缺少楼板，无法创建楼梯洞口';
   surface.openings=Array.isArray(surface.openings)?surface.openings:[];surface.openings.push({stairId,center:stair.opening.center.slice(),size:[stair.opening.width,stair.opening.depth]});
   window.ArdayHouseData?.linkCeilingSurfaces?.(h);return true;
  });
 }
 function updateStaircase(stairId,changes={}){
  return commit('update-staircase',(h)=>{
   const stair=(h.stairs||[]).find(item=>item.id===stairId);if(!stair)return '找不到楼梯';
   const lower=findFloor(h,stair.lowerFloorId),upper=findFloor(h,stair.upperFloorId);
   const room=lower?.rooms?.find(item=>item.id===stair.lowerRoomId),upperRoom=upper?.rooms?.find(item=>item.id===stair.upperRoomId);
   if(!lower||!upper||!room||!upperRoom)return '楼梯连接数据不完整';
   const width=Math.max(.9,Math.min(2.4,finite(changes.width,stair.width))),run=Math.max(2.4,Math.min(5.4,finite(changes.run,stair.run)));
   const direction=[0,90,180,270].includes(Number(changes.direction))?Number(changes.direction):([0,90,180,270].includes(Number(stair.direction))?Number(stair.direction):0);
   const origin=Array.isArray(changes.origin)?[finite(changes.origin[0]),0,finite(changes.origin[2])]:stair.origin.slice();
   const rotated=direction===90||direction===270,halfX=(rotated?run:width)/2,halfZ=(rotated?width:run)/2,b=roomRect(room);
   if(origin[0]-halfX<b.minX+.3||origin[0]+halfX>b.maxX-.3||origin[2]-halfZ<b.minZ+.3||origin[2]+halfZ>b.maxZ-.3)return '调整后的楼梯超出下层房间边界';
   const holeRun=Math.min(run*.58,2.25),holeWidth=rotated?holeRun:width+.28,holeDepth=rotated?width+.28:holeRun,angle=direction*Math.PI/180,holeCenter=[origin[0]-Math.sin(angle)*run*.22,origin[2]-Math.cos(angle)*run*.22];
   const ub=roomRect(upperRoom);
   if(holeCenter[0]-holeWidth/2<ub.minX+.02||holeCenter[0]+holeWidth/2>ub.maxX-.02||holeCenter[1]-holeDepth/2<ub.minZ+.02||holeCenter[1]+holeDepth/2>ub.maxZ-.02)return '调整后的楼梯洞口超出上层楼板范围';
   const surface=upper.floorSurfaces?.find(item=>item.roomId===upperRoom.id||item.sourceSlabId===upperRoom.floorSlabId);if(!surface)return '上层楼板不存在';
   const openings=Array.isArray(surface.openings)?surface.openings:[],opening=openings.find(item=>item.stairId===stairId);
   if(!opening)return '楼梯对应的楼板洞口不存在';
   stair.width=width;stair.run=run;stair.direction=direction;stair.origin=origin;stair.opening={width:holeWidth,depth:holeDepth,center:holeCenter};
   opening.center=holeCenter.slice();opening.size=[holeWidth,holeDepth];return true;
  });
 }
 function deleteStaircase(stairId){
  return commit('delete-staircase',(h)=>{
   const index=(h.stairs||[]).findIndex(item=>item.id===stairId);if(index<0)return '找不到楼梯';
   const stair=h.stairs[index],upper=findFloor(h,stair.upperFloorId),surface=upper?.floorSurfaces?.find(item=>item.roomId===stair.upperRoomId);
   if(surface)surface.openings=(surface.openings||[]).filter(item=>item.stairId!==stairId);
   h.stairs.splice(index,1);return true;
  });
 }
 function traverseStair(stairId,direction='up'){
  const stair=(house.stairs||[]).find(item=>item.id===stairId);if(!stair)return {ok:false,reason:'找不到楼梯'};
  const up=direction!=='down',fromFloor=findFloor(house,up?stair.lowerFloorId:stair.upperFloorId),floor=findFloor(house,up?stair.upperFloorId:stair.lowerFloorId);
  if(!floor||!fromFloor)return {ok:false,reason:'楼梯连接的楼层不存在'};
  const angle=(finite(stair.direction)/180)*Math.PI,dx=-Math.sin(angle),dz=-Math.cos(angle),sign=up?1:-1,half=finite(stair.run,3.6)/2;
  const start=[finite(stair.origin[0])-dx*sign*half,finite(fromFloor.elevation),finite(stair.origin[2])-dz*sign*half];
  const target=[finite(stair.origin[0])+dx*sign*half,finite(floor.elevation),finite(stair.origin[2])+dz*sign*half];
  return {ok:true,floorId:floor.id,start,target,stair};
 }
 function validate(){
  const errors=[],ids=new Set();
  for(const floor of house.floors||[])for(const room of floor.rooms||[]){
   if(ids.has(room.id))errors.push('重复房间ID：'+room.id);ids.add(room.id);
   const invalid=validateRoom(room);if(invalid)errors.push(room.name+'：'+invalid);
   for(const side of sides)if(!(floor.wallSegments||[]).some(segment=>segment.roomId===room.id&&segment.legacySide===side))errors.push(room.name+'缺少'+side+'墙');
   if(!(floor.floorSurfaces||[]).some(surface=>surface.roomId===room.id||surface.sourceSlabId===room.floorSlabId))errors.push(room.name+'缺少楼板');
  }
  for(const floor of house.floors||[])for(const segment of floor.wallSegments||[])if(segment.kind==='custom'){
   const room=floor.rooms?.find(item=>item.id===segment.roomId),bounds=room&&roomRect(room),a=segment.start,b=segment.end,length=a&&b?Math.hypot(Number(b[0])-Number(a[0]),Number(b[1])-Number(a[1])):0;
   if(!room){errors.push('自定义墙段 '+segment.id+' 缺少所属房间');continue}
   if(length<.3)errors.push('自定义墙段 '+segment.id+' 的端点或长度无效');
   if(a&&b&&([a[0],b[0]].some(x=>x<bounds.minX-EPS||x>bounds.maxX+EPS)||[a[1],b[1]].some(z=>z<bounds.minZ-EPS||z>bounds.maxZ+EPS)))errors.push('自定义墙段 '+segment.id+' 超出房间边界');
   if(!(Number(segment.height)>0&&Number(segment.thickness)>0))errors.push('自定义墙段 '+segment.id+' 的墙体尺寸无效');
  }
  const stairIds=new Set();
  for(const stair of house.stairs||[]){
   if(stairIds.has(stair.id))errors.push('重复楼梯ID：'+stair.id);stairIds.add(stair.id);
   const lower=findFloor(house,stair.lowerFloorId),upper=findFloor(house,stair.upperFloorId);
   if(!lower||!upper){errors.push('楼梯 '+stair.id+' 的楼层连接无效');continue}
   if(!(finite(upper.elevation)>finite(lower.elevation)))errors.push('楼梯 '+stair.id+' 必须连接到更高楼层');
   if(!(Number(stair.width)>=.9&&Number(stair.width)<=2.4&&Number(stair.run)>=2.4&&Number(stair.run)<=5.4))errors.push('楼梯 '+stair.id+' 的尺寸超出允许范围');
   const lowerRoom=lower.rooms.find(r=>r.id===stair.lowerRoomId),upperRoom=upper.rooms.find(r=>r.id===stair.upperRoomId);
   if(!lowerRoom||!upperRoom){errors.push('楼梯 '+stair.id+' 的端点房间不存在');continue}
   const p=stair.origin||[0,0,0],rotated=[90,270].includes(Number(stair.direction)),halfW=(rotated?finite(stair.run,3.6):finite(stair.width,1.2))/2,halfD=(rotated?finite(stair.width,1.2):finite(stair.run,3.6))/2,lb=roomRect(lowerRoom),hole=stair.opening||{},center=hole.center||[finite(p[0]),finite(p[2])-finite(stair.run,3.6)*.22],hw=finite(hole.width,finite(stair.width,1.2)+.28)/2,hd=finite(hole.depth,2.1)/2,ub=roomRect(upperRoom);
   if(finite(p[0])-halfW<lb.minX+.3||finite(p[0])+halfW>lb.maxX-.3||finite(p[2])-halfD<lb.minZ+.3||finite(p[2])+halfD>lb.maxZ-.3)errors.push('楼梯 '+stair.id+' 超出下层房间边界');
   if(finite(center[0])-hw<ub.minX+.02||finite(center[0])+hw>ub.maxX-.02||finite(center[1])-hd<ub.minZ+.02||finite(center[1])+hd>ub.maxZ-.02)errors.push('楼梯 '+stair.id+' 的楼板洞口超出上层房间');
   const surface=upper.floorSurfaces?.find(item=>item.roomId===upperRoom.id||item.sourceSlabId===upperRoom.floorSlabId);
   if(!surface||!(surface.openings||[]).some(x=>x.stairId===stair.id))errors.push('楼梯 '+stair.id+' 缺少对应的楼板洞口');
  }
  return {ok:errors.length===0,errors};
 }
 function beginGroup(){if(!groupStart)groupStart={house:clone(house),placed:clone(placed),affectedRoomIds:[],lastLabel:null};return true}
 function endGroup(){if(groupStart){const snapshot=groupStart;groupStart=null;const changed=JSON.stringify(snapshot.house)!==JSON.stringify(house)||JSON.stringify(snapshot.placed)!==JSON.stringify(placed);if(changed){history.push(snapshot);if(history.length>50)history.shift();onCommit({house,placed,label:'group-commit',preview:false,affectedRoomIds:snapshot.affectedRoomIds||[],operationLabel:snapshot.lastLabel})}}return true}
 function cancelGroup(){if(!groupStart)return {ok:false};const snapshot=groupStart;groupStart=null;restoring=true;applySnapshot(snapshot);restoring=false;return {ok:true}}
 function undo(){if(!history.length)return {ok:false,reason:'没有可撤销的操作'};const current={house:clone(house),placed:clone(placed)},previous=history.pop();future.push(current);restoring=true;applySnapshot(previous);restoring=false;return {ok:true}}
 function redo(){if(!future.length)return {ok:false,reason:'没有可重做的操作'};const current={house:clone(house),placed:clone(placed)},next=future.pop();history.push(current);restoring=true;applySnapshot(next);restoring=false;return {ok:true}}
 return {resizeEdge,moveWall,moveOpening,moveObject,gridSegments,addWallSegment,updateWallSegment,deleteWallSegment,deleteFloorSlab,restoreFloorSlab,setFloorSlabEdge,moveFloorVertex,setCeilingEdge,createRoom,createFloor,deleteFloor,createStaircase,updateStaircase,deleteStaircase,traverseStair,splitRoom,mergeRooms,validate,undo,redo,beginGroup,endGroup,cancelGroup,canUndo:()=>history.length>0,canRedo:()=>future.length>0};
}
window.ArdayHouseEditor={create,roomRect,rebuildRoomGeometry,gridSegments,grid:GRID,floorModuleGrid:FLOOR_MODULE_GRID,gridTileCount,countAddedGridTiles,countBillableAddedGridTiles,countAddedFloorModules,countBillableAddedFloorModules,expansionCost};
})();