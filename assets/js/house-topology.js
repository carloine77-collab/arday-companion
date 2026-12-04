(()=>{
'use strict';
const EPS=1e-4,SNAP=1e-3;
const finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const keyPoint=p=>Math.round(p[0]/SNAP)+':'+Math.round(p[1]/SNAP);
const edgeKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
const cleanId=value=>String(value||'').replace(/[^a-zA-Z0-9_-]/g,'-');
function segmentOf(wall,segment,nodes){
 const a=nodes?.find(node=>node.id===segment?.startNodeId),b=nodes?.find(node=>node.id===segment?.endNodeId);
 if(a&&b)return {start:[finite(a.x),finite(a.z)],end:[finite(b.x),finite(b.z)]};
 if(Array.isArray(segment?.start)&&Array.isArray(segment?.end))return {start:[finite(segment.start[0]),finite(segment.start[1])],end:[finite(segment.end[0]),finite(segment.end[1])]};
 const c=wall.center||[0,0,0],s=wall.size||[0,0,0];
 if(wall.side==='back'||wall.side==='front')return {start:[c[0]-s[0]/2,c[2]],end:[c[0]+s[0]/2,c[2]]};
 if(wall.side==='left'||wall.side==='right')return {start:[c[0],c[2]-s[2]/2],end:[c[0],c[2]+s[2]/2]};
 return null;
}
function importLegacyWalls(floor){
 const nodeMap=new Map(),segments=[];
 const nodeFor=point=>{const x=Number((Math.round(point[0]/SNAP)*SNAP).toFixed(3)),z=Number((Math.round(point[1]/SNAP)*SNAP).toFixed(3)),key=keyPoint([x,z]);let node=nodeMap.get(key);if(!node){node={id:'node-'+cleanId(key),x,z,position:[x,z],wallSegmentIds:[]};nodeMap.set(key,node)}return node};
 for(const wall of floor.walls||[]){if(!wall||wall.suppressedBySharedBoundary||wall.suppressedByUser)continue;
  const list=Array.isArray(wall.segments)&&wall.segments.length?wall.segments:[wall];
  list.forEach((part,index)=>{const line=segmentOf(wall,part,floor.nodes);if(!line||Math.hypot(line.end[0]-line.start[0],line.end[1]-line.start[1])<SNAP)return;
   const a=nodeFor(line.start),b=nodeFor(line.end),segmentId=String(part.id||wall.id+'-segment-'+index);
   const record={id:segmentId,sourceSegmentId:part.sourceSegmentId||segmentId,sourceT0:finite(part.sourceT0,0),sourceT1:finite(part.sourceT1,1),floorId:floor.id,startNodeId:a.id,endNodeId:b.id,start:[a.x,a.z],end:[b.x,b.z],sourceWallId:wall.id,roomId:wall.roomId||null,legacySide:wall.side||null,segmentMode:wall.segmentMode||'generated',kind:wall.side==='custom'?'custom':'generated',height:finite(part.size?.[1],finite(wall.size?.[1],finite(floor.wallHeight,4.8))),thickness:finite(part.size?.[2],finite(wall.size?.[2],.2)),material:wall.material||null};
   segments.push(record);a.wallSegmentIds.push(segmentId);b.wallSegmentIds.push(segmentId);
  });
 }
 floor.nodes=[...nodeMap.values()].sort((a,b)=>a.x-b.x||a.z-b.z);
 floor.wallSegments=segments;floor.wallSegmentsVersion=1;
}
function rectanglePolygon(slab){const c=slab.center||[0,0,0],s=slab.size||[0,0,0],hx=finite(s[0])/2,hz=finite(s[2])/2;return [[finite(c[0])-hx,finite(c[2])-hz],[finite(c[0])+hx,finite(c[2])-hz],[finite(c[0])+hx,finite(c[2])+hz],[finite(c[0])-hx,finite(c[2])+hz]]}
function importLegacySurfaces(floor,previousFloor){
 const previousSlabs=new Map((previousFloor?.floorSlabs||[]).map(s=>[s.id,s]));
 const existing=new Map((floor.floorSurfaces||[]).map(s=>[s.sourceSlabId||s.id,s]));
 const mappedSlabIds=new Set((floor.floorSlabs||[]).map(slab=>slab.id));
 const mappedSurfaces=(floor.floorSlabs||[]).map(slab=>{
  const prior=existing.get(slab.id),before=previousSlabs.get(slab.id),geometryChanged=!before||JSON.stringify([before.center,before.size])!==JSON.stringify([slab.center,slab.size]);
  const surface=prior?{...prior}:{};
  if(!Array.isArray(surface.polygon)||(!surface.geometryEdited&&geometryChanged))surface.polygon=rectanglePolygon(slab);
  surface.id=surface.id||'surface-'+cleanId(slab.id);surface.floorId=floor.id;surface.sourceSlabId=slab.id;surface.legacyRoomId=slab.roomId||null;
  surface.elevation=finite(slab.center?.[1]);surface.thickness=finite(slab.size?.[1],.28);surface.structuralRole=slab.structuralRole||'floor-surface';
  surface.suppressedByUser=!!slab.suppressedByUser;surface.openings=Array.isArray(slab.openings)?slab.openings.map(x=>({...x})):[];
  return surface;
 });
 const independent=(floor.floorSurfaces||[]).filter(surface=>!surface.sourceSlabId||!mappedSlabIds.has(surface.sourceSlabId));
 floor.floorSurfaces=[...mappedSurfaces,...independent];floor.floorSurfacesVersion=1;
}

function projectCanonicalWalls(floor){
 const groups=new Map();for(const segment of floor.wallSegments||[]){const key=segment.sourceWallId||segment.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(segment)}
 floor.walls=[...groups.entries()].map(([wallId,items])=>{
  const first=items[0],height=finite(first.height,floor.wallHeight||4.8),thickness=finite(first.thickness,.2),segments=items.map(segment=>{const a=segment.start,b=segment.end,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);return {id:segment.id,sourceSegmentId:segment.sourceSegmentId||segment.id,sourceT0:finite(segment.sourceT0,0),sourceT1:finite(segment.sourceT1,1),sourceWallId:wallId,start:a.slice(),end:b.slice(),center:[(a[0]+b[0])/2,height/2,(a[1]+b[1])/2],size:[length,height,finite(segment.thickness,thickness)],rotationY:Math.atan2(-dz,dx)}}),xs=items.flatMap(x=>[x.start[0],x.end[0]]),zs=items.flatMap(x=>[x.start[1],x.end[1]]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),side=first.legacySide||'custom',single=items.length===1,segmentMode=single?(first.segmentMode||'generated'):'custom';
  const center=single?segments[0].center:[(minX+maxX)/2,height/2,(minZ+maxZ)/2],size=single?(Math.abs(segments[0].end[0]-segments[0].start[0])>=Math.abs(segments[0].end[1]-segments[0].start[1])?[segments[0].size[0],height,thickness]:[thickness,height,segments[0].size[0]]):[Math.max(thickness,maxX-minX),height,Math.max(thickness,maxZ-minZ)];
  return {id:wallId,roomId:first.roomId||null,side,center,size,segmentMode,segments:segmentMode==='custom'?segments:[],material:first.material||null};
 });
}
function projectCanonicalSurfaces(floor){
 floor.floorSlabs=(floor.floorSurfaces||[]).map(surface=>{
  const polygon=Array.isArray(surface.polygon)?surface.polygon:[],xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[1]),minX=xs.length?Math.min(...xs):0,maxX=xs.length?Math.max(...xs):0,minZ=zs.length?Math.min(...zs):0,maxZ=zs.length?Math.max(...zs):0;
  return {id:surface.sourceSlabId||surface.id,sourceSurfaceId:surface.id,roomId:surface.legacyRoomId||null,center:[(minX+maxX)/2,finite(surface.elevation),(minZ+maxZ)/2],size:[Math.max(0,maxX-minX),finite(surface.thickness,.28),Math.max(0,maxZ-minZ)],polygon:polygon.map(p=>p.slice()),openings:(surface.openings||[]).map(x=>({...x})),suppressedByUser:!!surface.suppressedByUser,structuralRole:surface.structuralRole||'floor-surface'};
 });
}
function build(floor){
 const sources=[];
 if(Array.isArray(floor?.wallSegments)){
  for(const segment of floor.wallSegments){if(!segment||segment.suppressedByUser)continue;const line=segmentOf({},segment,floor.nodes);if(line&&Math.hypot(line.end[0]-line.start[0],line.end[1]-line.start[1])>SNAP)sources.push({wall:{id:segment.sourceWallId||segment.id,roomId:segment.roomId,side:segment.kind==='custom'?'custom':'canonical'},segment,line,breaks:[0,1]})}
 }else for(const wall of floor?.walls||[]){
  if(wall.suppressedBySharedBoundary||wall.suppressedByUser)continue;
  const list=Array.isArray(wall.segments)&&wall.segments.length?wall.segments:[wall];
  for(const segment of list){const line=segmentOf(wall,segment);if(line&&Math.hypot(line.end[0]-line.start[0],line.end[1]-line.start[1])>SNAP)sources.push({wall,segment,line,breaks:[0,1]})}
 }
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 const parameter=(p,line)=>{const d=sub(line.end,line.start),den=d[0]*d[0]+d[1]*d[1];return den?((p[0]-line.start[0])*d[0]+(p[1]-line.start[1])*d[1])/den:0};
 const onSegment=(p,line)=>{const t=parameter(p,line),q=[line.start[0]+(line.end[0]-line.start[0])*t,line.start[1]+(line.end[1]-line.start[1])*t];return t>SNAP&&t<1-SNAP&&Math.hypot(q[0]-p[0],q[1]-p[1])<SNAP*2};
 for(let i=0;i<sources.length;i++)for(let j=i+1;j<sources.length;j++){
  const A=sources[i].line,B=sources[j].line,r=sub(A.end,A.start),s=sub(B.end,B.start),den=cross(r,s),q=sub(B.start,A.start);
  if(Math.abs(den)>SNAP*SNAP){const t=cross(q,s)/den,u=cross(q,r)/den;if(t>SNAP&&t<1-SNAP&&u>-SNAP&&u<1+SNAP)sources[i].breaks.push(t);if(u>SNAP&&u<1-SNAP&&t>-SNAP&&t<1+SNAP)sources[j].breaks.push(u)}
  else{for(const p of [A.start,A.end])if(onSegment(p,B))sources[j].breaks.push(parameter(p,B));for(const p of [B.start,B.end])if(onSegment(p,A))sources[i].breaks.push(parameter(p,A))}
 }
 const points=new Map(),edges=new Map(),priorNodeIds=new Map((floor?.nodes||[]).map(node=>[keyPoint([finite(node.x),finite(node.z)]),node.id]));
 const nodeFor=p=>{const x=Number((Math.round(p[0]/SNAP)*SNAP).toFixed(3)),z=Number((Math.round(p[1]/SNAP)*SNAP).toFixed(3)),k=keyPoint([x,z]);if(!points.has(k))points.set(k,{id:priorNodeIds.get(k)||'node-'+cleanId(k),x,z,edgeIds:[]});return points.get(k)};
 for(const source of sources){const values=[...new Set(source.breaks.map(t=>Math.max(0,Math.min(1,t))).sort((x,y)=>x-y))];for(let i=0;i<values.length-1;i++){
  const t0=values[i],t1=values[i+1],line=source.line,at=t=>[line.start[0]+(line.end[0]-line.start[0])*t,line.start[1]+(line.end[1]-line.start[1])*t],a=nodeFor(at(t0)),b=nodeFor(at(t1));if(a.id===b.id)continue;
  const key=edgeKey(a.id,b.id);let edge=edges.get(key);if(!edge){edge={id:'edge-'+cleanId(key),a:a.id,b:b.id,wallIds:[],roomIds:[],sourceKinds:[],sourceSegments:[]};edges.set(key,edge);a.edgeIds.push(edge.id);b.edgeIds.push(edge.id)}
  if(!edge.wallIds.includes(source.wall.id))edge.wallIds.push(source.wall.id);if(source.wall.roomId&&!edge.roomIds.includes(source.wall.roomId))edge.roomIds.push(source.wall.roomId);
  const kind=source.wall.side==='custom'?'custom':'generated';if(!edge.sourceKinds.includes(kind))edge.sourceKinds.push(kind);
  edge.sourceSegments.push({wallId:source.wall.id,segmentId:source.segment.id||null,t0,t1});
 }}
 const nodes=[...points.values()].sort((a,b)=>a.x-b.x||a.z-b.z),edgeList=[...edges.values()].sort((a,b)=>a.id.localeCompare(b.id)),byEdge=new Map(edgeList.map(edge=>[edge.id,edge]));
 const adjacency=nodes.map(node=>({nodeId:node.id,edgeIds:node.edgeIds.slice().sort(),neighbors:node.edgeIds.map(edgeId=>{const edge=byEdge.get(edgeId);return edge?(edge.a===node.id?edge.b:edge.a):null}).filter(Boolean).sort()}));
 const topology={version:3,coordinateSystem:'world-xz',snap:SNAP,nodes,edges:edgeList,adjacency,roomBoundaries:[]};topology.faces=extractFaces(topology);
 const roomEdges=new Map();for(const edge of edgeList)for(const roomId of edge.roomIds){if(!roomEdges.has(roomId))roomEdges.set(roomId,[]);roomEdges.get(roomId).push(edge.id)}topology.roomBoundaries=[...roomEdges.entries()].map(([roomId,edgeIds])=>({roomId,edgeIds:[...new Set(edgeIds)].sort()}));topology.roomFaces=Object.fromEntries((floor?.rooms||[]).map(room=>[room.id,topology.faces.filter(face=>face.legacyRoomIds.includes(room.id)).map(face=>face.id)]));return topology;
}
function extractFaces(topology){
 const nodes=new Map((topology?.nodes||[]).map(n=>[n.id,n])),edges=new Map((topology?.edges||[]).map(e=>[e.id,e])),outgoing=new Map();for(const n of nodes.values())outgoing.set(n.id,[]);
 for(const e of edges.values()){const a=nodes.get(e.a),b=nodes.get(e.b);if(!a||!b)continue;outgoing.get(e.a).push({to:e.b,edge:e.id,angle:Math.atan2(b.z-a.z,b.x-a.x)});outgoing.get(e.b).push({to:e.a,edge:e.id,angle:Math.atan2(a.z-b.z,a.x-b.x)})}
 for(const list of outgoing.values())list.sort((a,b)=>a.angle-b.angle);
 const visited=new Set(),faces=[];
 for(const e of edges.values())for(const start of [[e.a,e.b],[e.b,e.a]]){const startKey=start[0]+'>'+start[1];if(visited.has(startKey))continue;let from=start[0],to=start[1],points=[],nodeIds=[],boundary=[],guard=0;
  while(guard++<edges.size*2+2){const directed=from+'>'+to;if(visited.has(directed))break;visited.add(directed);const node=nodes.get(from);if(!node)break;points.push([node.x,node.z]);nodeIds.push(from);const edge=[...edges.values()].find(x=>(x.a===from&&x.b===to)||(x.a===to&&x.b===from));if(!edge)break;boundary.push(edge);const choices=outgoing.get(to)||[],reverse=choices.findIndex(x=>x.to===from);if(reverse<0||!choices.length)break;const next=choices[(reverse-1+choices.length)%choices.length];from=to;to=next.to;if(from===start[0]&&to===start[1])break;
  }
  if(points.length>=3&&from===start[0]&&to===start[1]){const area=polygonArea(points);if(area>SNAP*SNAP){const edgeIds=[...new Set(boundary.map(x=>x.id))].sort(),legacyRoomIds=[...new Set(boundary.flatMap(x=>x.roomIds||[]))].sort(),common=boundary.length?boundary[0].roomIds.filter(id=>boundary.every(edge=>edge.roomIds.includes(id))):[];faces.push({id:'face-'+edgeIds.map(cleanId).join('_'),polygon:points,nodeIds,area,roomIds:common,legacyRoomIds,edgeIds})}}
 }
 return faces;
}
function splitPolygonByLine(polygon,lineStart,lineEnd){
 const errors=validatePolygon(polygon);if(errors.length)return {ok:false,reason:errors.join('；')};
 const p=[finite(lineStart?.[0]),finite(lineStart?.[1])],d=[finite(lineEnd?.[0])-finite(lineStart?.[0]),finite(lineEnd?.[1])-finite(lineStart?.[1])];
 if(Math.hypot(d[0],d[1])<SNAP)return {ok:false,reason:'分割线长度过短'};
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],hits=[];
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],edge=[b[0]-a[0],b[1]-a[1]],offset=[a[0]-p[0],a[1]-p[1]],den=cross(d,edge);
  if(Math.abs(den)<SNAP*SNAP)continue;
  const t=cross(offset,edge)/den,u=cross(offset,d)/den;
  if(u>=-SNAP&&u<=1+SNAP){const point=[p[0]+d[0]*t,p[1]+d[1]*t];if(!hits.some(item=>Math.hypot(item.point[0]-point[0],item.point[1]-point[1])<SNAP*2))hits.push({t,point})}
 }
 hits.sort((a,b)=>a.t-b.t);
 if(hits.length<2)return {ok:false,reason:'分割线没有穿过地板边界'};
 const cuts=[];
 for(let i=0;i<hits.length-1;i++){const a=hits[i].point,b=hits[i+1].point,mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pointInPolygon(mid,polygon)&&Math.hypot(b[0]-a[0],b[1]-a[1])>=SNAP)cuts.push([a,b])}
 if(!cuts.length)return {ok:false,reason:'分割线没有在地板内部形成有效切割'};
 const segments=polygon.map((point,index)=>({id:'boundary-'+index,start:point,end:polygon[(index+1)%polygon.length]})).concat(cuts.map((cut,index)=>({id:'cut-'+index,start:cut[0],end:cut[1]})));
 const graph=build({wallSegments:segments.map(segment=>({...segment,startNodeId:null,endNodeId:null})),nodes:[]});
 const insideOrOn=point=>{if(pointInPolygon(point,polygon))return true;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dz=b[1]-a[1],length2=dx*dx+dz*dz,t=length2?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dz)/length2)):0;if(Math.hypot(point[0]-(a[0]+t*dx),point[1]-(a[1]+t*dz))<SNAP*3)return true}return false};const faces=(graph.faces||[]).filter(face=>face.area>SNAP*SNAP&&face.polygon.every(insideOrOn));
 const total=faces.reduce((sum,face)=>sum+face.area,0),expected=Math.abs(polygonArea(polygon));
 if(faces.length<2||Math.abs(total-expected)>Math.max(.02,expected*.002))return {ok:false,reason:'切割未能形成完整且无重叠的地板区域'};
 return {ok:true,polygons:faces.map(face=>face.polygon.map(point=>point.slice())),cuts:cuts.map(cut=>cut.map(point=>point.slice()))};
}
function mergePolygons(first,second){
 const errors=[...validatePolygon(first),...validatePolygon(second)];if(errors.length)return {ok:false,reason:errors.join('；')};
 const points=[...first,...second],key=point=>keyPoint(point),onSegment=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],length2=dx*dx+dz*dz,t=length2?((p[0]-a[0])*dx+(p[1]-a[1])*dz)/length2:0;return t>SNAP&&t<1-SNAP&&Math.hypot(p[0]-(a[0]+t*dx),p[1]-(a[1]+t*dz))<SNAP*2};
 const directed=new Map(),coords=new Map();
 for(const polygon of [first,second])for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dz=b[1]-a[1],length2=dx*dx+dz*dz,breaks=[{t:0,p:a},{t:1,p:b}];
  for(const point of points)if(onSegment(point,a,b)){const t=((point[0]-a[0])*dx+(point[1]-a[1])*dz)/length2;breaks.push({t,p:point})}
  breaks.sort((x,y)=>x.t-y.t);
  for(let j=0;j<breaks.length-1;j++){const p=breaks[j].p,q=breaks[j+1].p,ka=key(p),kb=key(q);if(ka===kb)continue;coords.set(ka,p.slice());coords.set(kb,q.slice());const forward=ka+'>'+kb,reverse=kb+'>'+ka;if(directed.has(reverse))directed.delete(reverse);else directed.set(forward,{from:ka,to:kb})}
 }
 const edges=[...directed.values()],outgoing=new Map();for(const edge of edges){if(!outgoing.has(edge.from))outgoing.set(edge.from,[]);outgoing.get(edge.from).push(edge)}
 const unused=new Set(edges.map(edge=>edge.from+'>'+edge.to)),loops=[];
 while(unused.size){const firstKey=[...unused][0],parts=firstKey.split('>'),start=parts[0];let edge=edges.find(item=>item.from===parts[0]&&item.to===parts[1]),current=start,loop=[],guard=0;
  while(edge&&guard++<=edges.length+2){const id=edge.from+'>'+edge.to;if(!unused.has(id))break;unused.delete(id);loop.push(coords.get(edge.from));current=edge.to;if(current===start)break;const candidates=(outgoing.get(current)||[]).filter(item=>unused.has(item.from+'>'+item.to));if(!candidates.length){edge=null;break}if(candidates.length===1){edge=candidates[0];continue}const previous=loop[loop.length-1],incoming=[coords.get(current)[0]-previous[0],coords.get(current)[1]-previous[1]];candidates.sort((a,b)=>{const pa=coords.get(a.to),pb=coords.get(b.to),aa=Math.atan2(incoming[0]*(pa[1]-coords.get(current)[1])-incoming[1]*(pa[0]-coords.get(current)[0]),incoming[0]*(pa[0]-coords.get(current)[0])+incoming[1]*(pa[1]-coords.get(current)[1])),ab=Math.atan2(incoming[0]*(pb[1]-coords.get(current)[1])-incoming[1]*(pb[0]-coords.get(current)[0]),incoming[0]*(pb[0]-coords.get(current)[0])+incoming[1]*(pb[1]-coords.get(current)[1]));return ab-aa});edge=candidates[0]}
  if(current!==start||loop.length<3)return {ok:false,reason:'两个地板区域没有形成单一、闭合的共边并集'};
  loops.push(loop);
 }
 const valid=loops.filter(loop=>validatePolygon(loop).length===0);if(valid.length!==1)return {ok:false,reason:'合并结果不是单一有效多边形'};
 const polygon=valid[0],area=Math.abs(polygonArea(polygon)),expected=Math.abs(polygonArea(first))+Math.abs(polygonArea(second));
 if(Math.abs(area-expected)>Math.max(.02,expected*.002))return {ok:false,reason:'两个地板区域存在重叠或未完整共边，不能安全合并'};
 return {ok:true,polygon};
}
function translateWallSegment(house,floorId,segmentId,delta,options={}){
 const floor=house?.floors?.find(item=>item.id===floorId),segment=floor?.wallSegments?.find(item=>item.id===segmentId||item.sourceWallId===segmentId||item.sourceSegmentId===segmentId);
 if(!floor||!segment)return {ok:false,reason:'找不到墙段'};
 if(!Array.isArray(delta)||!Number.isFinite(Number(delta[0]))||!Number.isFinite(Number(delta[1])))return {ok:false,reason:'墙段位移无效'};
 const dx=Number(delta[0]),dz=Number(delta[1]),ids=[segment.startNodeId,segment.endNodeId],updates=ids.map(nodeId=>{const node=floor.nodes?.find(item=>item.id===nodeId);return node?{id:nodeId,position:[node.x+dx,node.z+dz]}:null});
 if(updates.some(item=>!item))return {ok:false,reason:'墙段端点节点不存在'};
 return moveNodes(house,floorId,updates,options);
}
function validate(topology){const errors=[],nodes=new Set((topology?.nodes||[]).map(n=>n.id)),edges=new Set();for(const e of topology?.edges||[]){if(edges.has(e.id))errors.push('重复墙段 '+e.id);edges.add(e.id);if(!nodes.has(e.a)||!nodes.has(e.b))errors.push('墙段端点缺失 '+e.id);if(e.a===e.b)errors.push('墙段两端重合 '+e.id)}for(const n of topology?.nodes||[])for(const id of n.edgeIds||[])if(!edges.has(id))errors.push('节点引用不存在的墙段 '+id);return {ok:!errors.length,errors}}
function pointInPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function polygonArea(poly){let area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1]}return area/2}
function surfaceArea(surface){const polygon=surface?.polygon||[];return Math.abs(polygonArea(polygon))}
function validatePolygon(poly){const errors=[];if(!Array.isArray(poly)||poly.length<3)return ['地板多边形至少需要三个顶点'];if(poly.some(p=>!Array.isArray(p)||p.length<2||!Number.isFinite(Number(p[0]))||!Number.isFinite(Number(p[1]))))return ['地板多边形包含无效坐标'];if(Math.abs(polygonArea(poly))<SNAP*SNAP)errors.push('地板多边形面积不能为零');const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),intersects=(a,b,c,d)=>{const x1=cross(a,b,c),x2=cross(a,b,d),x3=cross(c,d,a),x4=cross(c,d,b);return x1*x2<-EPS&&x3*x4<-EPS};for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];if(Math.hypot(b[0]-a[0],b[1]-a[1])<SNAP)errors.push('地板边界包含零长度边');for(let j=i+1;j<poly.length;j++){if(j===i||j===(i+1)%poly.length||i===(j+1)%poly.length)continue;if(intersects(a,b,poly[j],poly[(j+1)%poly.length]))errors.push('地板多边形边界不能自相交')}}return [...new Set(errors)]}

function addWallSegment(house,floorId,start,end,properties={},options={}){const floor=house?.floors?.find(x=>x.id===floorId);if(!floor)return {ok:false,reason:'找不到楼层'};const values=[start?.[0],start?.[1],end?.[0],end?.[1]];if(values.some(v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))))return {ok:false,reason:'墙段端点必须是有效数字'};const a=values.slice(0,2).map(Number),b=values.slice(2).map(Number);if(Math.hypot(b[0]-a[0],b[1]-a[1])<SNAP)return {ok:false,reason:'墙段长度过短'};floor.wallSegments=Array.isArray(floor.wallSegments)?floor.wallSegments:[];floor.wallSegmentsVersion=1;const segmentId=properties.id||'wall-segment-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),segment={id:segmentId,sourceSegmentId:segmentId,sourceT0:0,sourceT1:1,floorId,start:a,end:b,startNodeId:'node-'+cleanId(keyPoint(a)),endNodeId:'node-'+cleanId(keyPoint(b)),sourceWallId:properties.sourceWallId||segmentId,roomId:properties.roomId||null,kind:properties.kind||'custom',legacySide:properties.legacySide||'custom',segmentMode:'custom',height:finite(properties.height,floor.wallHeight||4.8),thickness:finite(properties.thickness,.2),material:properties.material||null};if(floor.wallSegments.some(x=>x.id===segment.id))return {ok:false,reason:'墙段ID重复'};floor.wallSegments.push(segment);if(options.sync!==false)syncHouse(house);return {ok:true,segment:floor.wallSegments.find(x=>x.id===segment.id)||segment}}
function removeWallSegment(house,floorId,segmentId,options={}){const floor=house?.floors?.find(x=>x.id===floorId);if(!floor)return {ok:false,reason:'找不到楼层'};const indexes=(floor.wallSegments||[]).map((x,i)=>x.id===segmentId||x.id.startsWith(segmentId+'@')||x.sourceWallId===segmentId?i:-1).filter(i=>i>=0);if(!indexes.length)return {ok:false,reason:'找不到墙段'};for(const index of indexes.reverse())floor.wallSegments.splice(index,1);floor.wallSegmentsVersion=1;if(options.sync!==false)syncHouse(house);return {ok:true}}
function moveNodes(house,floorId,updates,options={}){
 const floor=house?.floors?.find(item=>item.id===floorId);if(!floor)return {ok:false,reason:'找不到楼层'};
 if(!Array.isArray(updates))return {ok:false,reason:'节点更新列表无效'};
 const changes=new Map();
 for(const update of updates){if(!update||typeof update.id!=='string'||!Array.isArray(update.position)||!Number.isFinite(Number(update.position[0]))||!Number.isFinite(Number(update.position[1])))return {ok:false,reason:'节点坐标无效'};changes.set(update.id,[Number(update.position[0]),Number(update.position[1])])}
 const nodeMap=new Map((floor.nodes||[]).map(node=>[node.id,node]));
 for(const nodeId of changes.keys())if(!nodeMap.has(nodeId))return {ok:false,reason:'找不到墙角节点 '+nodeId};
 for(const [nodeId,position] of changes){const node=nodeMap.get(nodeId);node.x=position[0];node.z=position[1];node.position=position.slice()}
 for(const segment of floor.wallSegments||[]){const a=changes.get(segment.startNodeId),b=changes.get(segment.endNodeId);if(a)segment.start=a.slice();if(b)segment.end=b.slice()}
 if(options.sync!==false)syncHouse(house);
 return {ok:true,nodes:floor.nodes.filter(node=>changes.has(node.id))};
}
function moveNode(house,floorId,nodeId,position,options={}){const result=moveNodes(house,floorId,[{id:nodeId,position}],options);if(!result.ok)return result;const floor=house?.floors?.find(item=>item.id===floorId);return {ok:true,node:floor?.nodes?.find(item=>item.id===nodeId)||null}}
function replaceWallSegment(house,floorId,wallId,start,end,options={}){
 const floor=house?.floors?.find(item=>item.id===floorId);if(!floor)return {ok:false,reason:'找不到楼层'};
 const values=[start?.[0],start?.[1],end?.[0],end?.[1]];if(values.some(value=>value==null||String(value).trim()===''||!Number.isFinite(Number(value))))return {ok:false,reason:'墙段端点必须是有效数字'};
 const a=values.slice(0,2).map(Number),b=values.slice(2).map(Number);if(Math.hypot(b[0]-a[0],b[1]-a[1])<SNAP)return {ok:false,reason:'墙段长度过短'};
 const members=(floor.wallSegments||[]).filter(item=>item.sourceWallId===wallId||item.sourceSegmentId===wallId||item.id===wallId||item.id.startsWith(wallId+'@'));if(!members.length)return {ok:false,reason:'找不到墙段'};
 const first=members[0],rootId=first.sourceSegmentId||first.id;
 floor.wallSegments=floor.wallSegments.filter(item=>!members.includes(item));
 const segment={...first,id:rootId,sourceSegmentId:rootId,sourceT0:0,sourceT1:1,start:a,end:b,startNodeId:'node-'+cleanId(keyPoint(a)),endNodeId:'node-'+cleanId(keyPoint(b)),sourceWallId:first.sourceWallId||wallId};
 floor.wallSegments.push(segment);if(options.sync!==false)syncHouse(house);
 return {ok:true,segment:floor.wallSegments.find(item=>item.id===rootId)||segment};
}
function mergeNodes(house,floorId,sourceNodeId,targetNodeId){
 const floor=house?.floors?.find(item=>item.id===floorId),source=floor?.nodes?.find(item=>item.id===sourceNodeId),target=floor?.nodes?.find(item=>item.id===targetNodeId);
 if(!floor||!source||!target)return {ok:false,reason:'找不到待合并节点'};
 if(sourceNodeId===targetNodeId)return {ok:true,node:target};
 for(const segment of floor.wallSegments||[]){
  const a=segment.startNodeId===sourceNodeId?targetNodeId:segment.startNodeId,b=segment.endNodeId===sourceNodeId?targetNodeId:segment.endNodeId;
  if(a===b)return {ok:false,reason:'合并节点会产生零长度墙段'};
 }
 for(const segment of floor.wallSegments||[]){
  if(segment.startNodeId===sourceNodeId){segment.startNodeId=targetNodeId;segment.start=[finite(target.x),finite(target.z)]}
  if(segment.endNodeId===sourceNodeId){segment.endNodeId=targetNodeId;segment.end=[finite(target.x),finite(target.z)]}
 }
 syncHouse(house);
 return {ok:true,node:floor.nodes.find(item=>item.id===targetNodeId)||null};
}
function splitWallSegment(house,floorId,segmentId,point){
 const floor=house?.floors?.find(item=>item.id===floorId),segment=floor?.wallSegments?.find(item=>item.id===segmentId);
 if(!floor||!segment)return {ok:false,reason:'找不到待拆分墙段'};
 if(!Array.isArray(point)||!Number.isFinite(Number(point[0]))||!Number.isFinite(Number(point[1])))return {ok:false,reason:'拆分点坐标无效'};
 const line=segmentOf({},segment,floor.nodes);if(!line)return {ok:false,reason:'墙段缺少有效端点'};
 const dx=line.end[0]-line.start[0],dz=line.end[1]-line.start[1],length2=dx*dx+dz*dz;
 if(length2<SNAP*SNAP)return {ok:false,reason:'墙段长度过短'};
 const t=((Number(point[0])-line.start[0])*dx+(Number(point[1])-line.start[1])*dz)/length2;
 if(t<=SNAP||t>=1-SNAP)return {ok:false,reason:'拆分点必须位于墙段内部'};
 const split=[line.start[0]+dx*t,line.start[1]+dz*t];
 if(Math.hypot(split[0]-Number(point[0]),split[1]-Number(point[1]))>Math.max(.08,SNAP*4))return {ok:false,reason:'拆分点不在墙段上'};
 const existing=floor.nodes.find(node=>Math.hypot(finite(node.x)-split[0],finite(node.z)-split[1])<SNAP*2);
 const nodeId=existing?.id||'node-'+cleanId(keyPoint(split)),rootId=segment.sourceSegmentId||segment.id,t0=finite(segment.sourceT0,0),t1=finite(segment.sourceT1,1),globalT=t0+(t1-t0)*t;
 const first={...segment,end:split.slice(),endNodeId:nodeId,sourceT1:globalT};
 const second={...segment,id:rootId+'@'+globalT.toFixed(4)+'-'+t1.toFixed(4),sourceSegmentId:rootId,start:split.slice(),startNodeId:nodeId,sourceT0:globalT,sourceT1:t1};
 const index=floor.wallSegments.indexOf(segment);floor.wallSegments.splice(index,1,first,second);syncHouse(house);
 return {ok:true,node:floor.nodes.find(node=>node.id===nodeId)||null,segments:floor.wallSegments.filter(item=>item.sourceSegmentId===rootId||item.id===rootId)};
}
function deleteNode(house,floorId,nodeId,options={}){
 const floor=house?.floors?.find(item=>item.id===floorId),node=floor?.nodes?.find(item=>item.id===nodeId);
 if(!floor||!node)return {ok:false,reason:'找不到墙角节点'};
 const incident=(floor.wallSegments||[]).filter(segment=>segment.startNodeId===nodeId||segment.endNodeId===nodeId);
 if(incident.length&&!options.cascade)return {ok:false,reason:'节点仍连接墙段；如需连同墙段删除，请启用级联删除'};
 if(incident.length){
  const removedWalls=new Set(incident.map(segment=>segment.sourceWallId).filter(Boolean));
  floor.wallSegments=floor.wallSegments.filter(segment=>!incident.includes(segment));
  floor.openings=(floor.openings||[]).filter(opening=>!removedWalls.has(opening.wallId));
  for(const room of floor.rooms||[])room.wallIds=(room.wallIds||[]).filter(wallId=>!removedWalls.has(wallId));
 }
 floor.nodes=floor.nodes.filter(item=>item.id!==nodeId);syncHouse(house);return {ok:true,removedSegments:incident.length};
}
function createFloorSurface(floor,polygon,properties={}){const errors=validatePolygon(polygon);if(errors.length)return {ok:false,reason:errors.join('；')};const surface={id:properties.id||'surface-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),floorId:floor.id,legacyRoomId:properties.roomId||null,polygon:polygon.map(p=>[finite(p[0]),finite(p[1])]),elevation:finite(properties.elevation),thickness:Math.max(.02,finite(properties.thickness,.28)),material:properties.material||null,finish:properties.finish||null,openings:Array.isArray(properties.openings)?properties.openings.map(x=>({...x})):[],geometryEdited:true};if((floor.floorSurfaces||[]).some(x=>x.id===surface.id))return {ok:false,reason:'地板区域ID重复'};floor.floorSurfaces=Array.isArray(floor.floorSurfaces)?floor.floorSurfaces:[];floor.floorSurfacesVersion=1;floor.floorSurfaces.push(surface);return {ok:true,surface}}
function updateFloorSurface(floor,surfaceId,polygon){const surface=(floor.floorSurfaces||[]).find(x=>x.id===surfaceId&&!x.suppressedByUser);if(!surface)return {ok:false,reason:'找不到地板区域'};const errors=validatePolygon(polygon);if(errors.length)return {ok:false,reason:errors.join('；')};for(const opening of surface.openings||[]){const c=opening.center||[0,0],size=opening.size||[0,0],hx=finite(size[0])/2,hz=finite(size[1])/2,corners=[[c[0]-hx,c[1]-hz],[c[0]+hx,c[1]-hz],[c[0]+hx,c[1]+hz],[c[0]-hx,c[1]+hz]];if(corners.some(point=>!pointInPolygon(point,polygon)))return {ok:false,reason:'地板边界不能穿过楼板开口'}}surface.polygon=polygon.map(p=>[finite(p[0]),finite(p[1])]);surface.geometryEdited=true;return {ok:true,surface}}
function deleteFloorSurface(floor,surfaceId){const surface=(floor.floorSurfaces||[]).find(x=>x.id===surfaceId&&!x.suppressedByUser);if(!surface)return {ok:false,reason:'找不到地板区域'};if((surface.openings||[]).length)return {ok:false,reason:'请先处理地板上的楼板开口'};surface.suppressedByUser=true;return {ok:true}}
function validateHouse(house){const errors=[];const ids=new Set();for(const floor of house?.floors||[]){const topology=floor.topology||build(floor),result=validate(topology);errors.push(...result.errors.map(x=>floor.id+': '+x));for(const segment of floor.wallSegments||[]){if(ids.has(segment.id))errors.push('重复墙段ID '+segment.id);ids.add(segment.id);if(!topology.nodes.some(n=>n.id===segment.startNodeId)||!topology.nodes.some(n=>n.id===segment.endNodeId))errors.push('墙段缺少节点 '+segment.id)}const surfaceIds=new Set();for(const surface of floor.floorSurfaces||[]){if(surfaceIds.has(surface.id))errors.push('重复地板ID '+surface.id);surfaceIds.add(surface.id);errors.push(...validatePolygon(surface.polygon).map(x=>floor.id+'/'+surface.id+': '+x));for(const opening of surface.openings||[]){const c=opening.center||[0,0],p=Array.isArray(c)?c:[0,0];if(!pointInPolygon([finite(p[0]),finite(p[1])],surface.polygon||[]))errors.push('楼板开口超出地板边界 '+surface.id)}}}return {ok:errors.length===0,errors}}
function wallVisibility(edge,topology,camera,margin=.04){const a=topology.nodes.find(n=>n.id===edge.a),b=topology.nodes.find(n=>n.id===edge.b);if(!a||!b)return false;const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;return (finite(camera?.x)-mx)*nx+(finite(camera?.z)-mz)*nz>margin}
function navigationGraph(house){const nodes=[],edges=[];for(const f of house?.floors||[]){for(const r of f.rooms||[])nodes.push({id:f.id+'::'+r.id,floorId:f.id,roomId:r.id,elevation:finite(f.elevation),source:'legacy-room-alias'});for(const r of f.topologyRooms||[])if(!(r.legacyRoomIds||[]).length)nodes.push({id:f.id+'::'+r.id,floorId:f.id,roomId:r.id,elevation:finite(f.elevation),source:'topology-room'})}for(const s of house?.stairs||[]){const from=s.lowerFloorId+'::'+s.lowerRoomId,to=s.upperFloorId+'::'+s.upperRoomId;if(nodes.some(n=>n.id===from)&&nodes.some(n=>n.id===to))edges.push({id:'nav-'+s.id,from,to,kind:'stair',stairId:s.id,bidirectional:true})}return {version:2,nodes,edges}}
function syncHouse(house,options={}){
 house.buildingModel={...(house.buildingModel||{}),version:1,coordinateSystem:'world-xz',geometryAuthority:'nodes-wall-segments-floor-surfaces'};house.metadata=house.metadata||{id:house.id||'arday-house',name:house.name||'ARDAY',version:1};house.metadata.id=house.metadata.id||house.id||'arday-house';house.metadata.name=house.metadata.name||house.name||'ARDAY';house.metadata.version=1;
 house.buildingSettings={gridSize:finite(house.buildingSettings?.gridSize,.3),wallHeight:finite(house.buildingSettings?.wallHeight,4.8),floorHeight:finite(house.buildingSettings?.floorHeight,5)};
 house.verticalConnections=house.verticalConnections||{};house.verticalConnections.stairs=house.stairs||[];house.verticalConnections.floorOpenings=[];
 for(const floor of house?.floors||[]){const previous=options.previousHouse?.floors?.find(x=>x.id===floor.id);if(!Array.isArray(floor.wallSegments)||floor.wallSegmentsVersion!==1)importLegacyWalls(floor);
  if(!Array.isArray(floor.floorSurfaces)||floor.floorSurfacesVersion!==1)importLegacySurfaces(floor,previous);
  const priorNodes=new Map((floor.nodes||[]).map(node=>[node.id,node])),nodeMap=new Map(),segmentIds=new Set();
  for(const segment of floor.wallSegments||[]){
   segment.floorId=floor.id;segmentIds.add(segment.id);
   for(const [key,endpoint] of [['startNodeId','start'],['endNodeId','end']]){
    const cached=Array.isArray(segment[endpoint])?segment[endpoint]:[0,0],requestedId=segment[key],requested=requestedId&&priorNodes.get(requestedId),coordinateId='node-'+cleanId(keyPoint(cached)),byCoordinate=priorNodes.get(coordinateId),source=requested||byCoordinate;
    const id=source?.id||coordinateId,point=source?[finite(source.x),finite(source.z)]:[finite(cached[0]),finite(cached[1])];
    segment[key]=id;let node=nodeMap.get(id);
    if(!node){node={id,x:point[0],z:point[1],position:point.slice(),wallSegmentIds:[]};nodeMap.set(id,node)}
    segment[endpoint]=[node.x,node.z];
    if(!node.wallSegmentIds.includes(segment.id))node.wallSegmentIds.push(segment.id);
   }
  }
  floor.nodes=[...nodeMap.values()];floor.topology=build(floor);const result=validate(floor.topology);if(!result.ok)throw new Error('House topology invalid: '+result.errors.join('; '));
  const sourceSegments=new Map((floor.wallSegments||[]).map(segment=>[segment.id,segment])),topologyNodes=new Map(floor.topology.nodes.map(node=>[node.id,node])),splitSegments=[];
  for(const edge of floor.topology.edges)for(const source of edge.sourceSegments||[]){const original=sourceSegments.get(source.segmentId);if(!original)continue;const a=topologyNodes.get(edge.a),b=topologyNodes.get(edge.b);if(!a||!b)continue;const rootId=original.sourceSegmentId||original.id,rootT0=finite(original.sourceT0,0),rootT1=finite(original.sourceT1,1),t0=rootT0+(rootT1-rootT0)*source.t0,t1=rootT0+(rootT1-rootT0)*source.t1,suffix=t0<=EPS&&t1>=1-EPS?'':'@'+t0.toFixed(4)+'-'+t1.toFixed(4);splitSegments.push({...original,id:rootId+suffix,sourceSegmentId:rootId,sourceT0:t0,sourceT1:t1,startNodeId:edge.a,endNodeId:edge.b,start:[a.x,a.z],end:[b.x,b.z]})}
  floor.wallSegments=splitSegments;const connected=new Map();for(const segment of splitSegments)for(const nodeId of [segment.startNodeId,segment.endNodeId]){if(!connected.has(nodeId))connected.set(nodeId,[]);connected.get(nodeId).push(segment.id)}
  floor.nodes=floor.topology.nodes.map(node=>({...node,position:[node.x,node.z],wallSegmentIds:[...new Set(connected.get(node.id)||[])]}));
  floor.topologyRooms=floor.topology.faces.map((face,index)=>({id:'room-'+face.id,floorId:floor.id,name:'空间 '+(index+1),polygon:face.polygon.map(p=>p.slice()),area:face.area,nodeIds:face.nodeIds.slice(),wallEdgeIds:face.edgeIds.slice(),wallSegmentIds:[...new Set(face.edgeIds.flatMap(edgeId=>{const ids=(floor.topology.edges.find(edge=>edge.id===edgeId)?.sourceSegments||[]).map(source=>source.segmentId);return floor.wallSegments.filter(segment=>ids.some(id=>segment.id===id||segment.id.startsWith(id+'@'))).map(segment=>segment.id)}))],legacyRoomIds:face.legacyRoomIds.slice(),source:'wall-topology'}));
  const boundaries=new Map((floor.topology.roomBoundaries||[]).map(item=>[item.roomId,item.edgeIds]));for(const room of floor.rooms||[]){room.topologyBoundaryEdgeIds=(boundaries.get(room.id)||[]).slice();room.topologyFaceIds=(floor.topology.roomFaces?.[room.id]||[]).slice();room.geometrySource='legacy-render-projection'}
  for(const surface of floor.floorSurfaces||[])surface.openings=Array.isArray(surface.openings)?surface.openings:[]
  projectCanonicalWalls(floor);projectCanonicalSurfaces(floor);floor.topologyVersion=3;for(const surface of floor.floorSurfaces||[])for(const opening of surface.openings||[])house.verticalConnections.floorOpenings.push({floorId:floor.id,surfaceId:surface.id,...opening});
 }
 house.navigation=navigationGraph(house);const result=validateHouse(house);if(!result.ok)throw new Error('House building model invalid: '+result.errors.join('; '));return house;
}
window.ArdayHouseTopology={version:6,build,validate,validateHouse,extractFaces,pointInPolygon,polygonArea,surfaceArea,validatePolygon,splitPolygonByLine,mergePolygons,addWallSegment,removeWallSegment,replaceWallSegment,moveNode,moveNodes,translateWallSegment,mergeNodes,splitWallSegment,deleteNode,createFloorSurface,updateFloorSurface,deleteFloorSurface,wallVisibility,navigationGraph,syncHouse,importLegacyWalls,importLegacySurfaces,projectCanonicalWalls,projectCanonicalSurfaces};
})();
