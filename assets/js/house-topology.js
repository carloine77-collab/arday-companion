(()=> {
'use strict';
const EPS=1e-4,SNAP=1e-3;
const finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const keyPoint=p=>Math.round(finite(p?.[0])/SNAP)+':'+Math.round(finite(p?.[1])/SNAP);
const edgeKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
function segmentOf(wall,segment){
 if(Array.isArray(segment?.start)&&Array.isArray(segment?.end))return {start:[finite(segment.start[0]),finite(segment.start[1])],end:[finite(segment.end[0]),finite(segment.end[1])]};
 const c=wall?.center||[0,0,0],s=wall?.size||[0,0,0];
 if(wall?.side==='back'||wall?.side==='front')return {start:[finite(c[0])-finite(s[0])/2,finite(c[2])],end:[finite(c[0])+finite(s[0])/2,finite(c[2])]};
 if(wall?.side==='left'||wall?.side==='right')return {start:[finite(c[0]),finite(c[2])-finite(s[2])/2],end:[finite(c[0]),finite(c[2])+finite(s[2])/2]};
 return null;
}
function build(floor){
 const points=new Map(),edges=new Map(),roomEdges=new Map();
 const nodeFor=p=>{const k=keyPoint(p);if(!points.has(k))points.set(k,{id:'node-'+k.replace(':','-'),x:Math.round(finite(p[0])/SNAP)*SNAP,z:Math.round(finite(p[1])/SNAP)*SNAP,edgeIds:[]});return points.get(k)};
 for(const wall of floor?.walls||[]){
  const custom=wall.side==='custom'&&Array.isArray(wall.segments)&&wall.segments.length;
  const list=custom?wall.segments:[wall];
  list.forEach((segment,index)=>{
   const line=segmentOf(wall,segment);if(!line)return;
   const a=nodeFor(line.start),b=nodeFor(line.end);if(a.id===b.id)return;
   const k=edgeKey(a.id,b.id);let edge=edges.get(k);
   if(!edge){edge={id:'edge-'+k.replaceAll('|','--'),a:a.id,b:b.id,wallIds:[],roomIds:[],sourceKinds:[],segmentRefs:[]};edges.set(k,edge);a.edgeIds.push(edge.id);b.edgeIds.push(edge.id)}
   if(!edge.wallIds.includes(wall.id))edge.wallIds.push(wall.id);
   if(wall.roomId&&!edge.roomIds.includes(wall.roomId))edge.roomIds.push(wall.roomId);
   const source=custom?'custom':'generated';if(!edge.sourceKinds.includes(source))edge.sourceKinds.push(source);
   const segmentId=custom?(segment.id||wall.id+'-segment-'+index):wall.id+'-segment-0';
   if(!edge.segmentRefs.some(ref=>ref.wallId===wall.id&&ref.segmentId===segmentId))edge.segmentRefs.push({wallId:wall.id,segmentId,segmentIndex:index});
   if(wall.roomId){if(!roomEdges.has(wall.roomId))roomEdges.set(wall.roomId,[]);roomEdges.get(wall.roomId).push(edge.id)}
  });
 }
 const nodes=[...points.values()].sort((a,b)=>a.x-b.x||a.z-b.z),edgeList=[...edges.values()].sort((a,b)=>a.id.localeCompare(b.id)),byEdge=new Map(edgeList.map(e=>[e.id,e]));
 const adjacency=nodes.map(n=>({nodeId:n.id,edgeIds:n.edgeIds.slice().sort(),neighbors:n.edgeIds.map(eid=>{const e=byEdge.get(eid);return e?(e.a===n.id?e.b:e.a):null}).filter(Boolean).sort()}));
 const topology={version:2,coordinateSystem:'world-xz',snap:SNAP,nodes,edges:edgeList,adjacency,roomBoundaries:[...roomEdges.entries()].map(([roomId,edgeIds])=>({roomId,edgeIds:[...new Set(edgeIds)].sort()}))};
 topology.faces=extractFaces(topology);return topology;
}
function extractFaces(topology){
 const nodes=new Map((topology?.nodes||[]).map(n=>[n.id,n])),edges=new Map((topology?.edges||[]).map(e=>[e.id,e])),outgoing=new Map();
 for(const n of nodes.values())outgoing.set(n.id,[]);
 for(const e of edges.values()){const a=nodes.get(e.a),b=nodes.get(e.b);if(!a||!b)continue;outgoing.get(e.a).push({to:e.b,edge:e.id,angle:Math.atan2(b.z-a.z,b.x-a.x)});outgoing.get(e.b).push({to:e.a,edge:e.id,angle:Math.atan2(a.z-b.z,a.x-b.x)})}
 for(const list of outgoing.values())list.sort((a,b)=>a.angle-b.angle);
 const visited=new Set(),faces=[];
 for(const e of edges.values())for(const start of [[e.a,e.b],[e.b,e.a]]){
  const startKey=start[0]+'>'+start[1];if(visited.has(startKey))continue;
  let from=start[0],to=start[1],points=[],boundary=[],guard=0;
  while(guard++<edges.size*2+2){
   const directed=from+'>'+to;if(visited.has(directed))break;visited.add(directed);
   const node=nodes.get(from);if(!node)break;points.push([node.x,node.z]);
   const edge=[...edges.values()].find(x=>(x.a===from&&x.b===to)||(x.a===to&&x.b===from));if(!edge)break;boundary.push(edge);
   const choices=outgoing.get(to)||[],reverse=choices.findIndex(x=>x.to===from);if(reverse<0||!choices.length)break;
   const next=choices[(reverse-1+choices.length)%choices.length];from=to;to=next.to;if(from===start[0]&&to===start[1])break;
  }
  if(points.length>=3&&from===start[0]&&to===start[1]){
   const area=polygonArea(points);
   if(area>SNAP*SNAP){let common=new Set(boundary[0]?.roomIds||[]);for(const edge of boundary.slice(1))common=new Set([...common].filter(id=>edge.roomIds.includes(id)));faces.push({id:'face-'+faces.length,polygon:points,area,roomIds:[...common].sort(),edgeIds:[...new Set(boundary.map(x=>x.id))]})}
  }
 }
 return faces;
}
function validate(topology){
 const errors=[],nodes=new Set((topology?.nodes||[]).map(n=>n.id)),edges=new Set();
 for(const e of topology?.edges||[]){if(edges.has(e.id))errors.push('重复墙段 '+e.id);edges.add(e.id);if(!nodes.has(e.a)||!nodes.has(e.b))errors.push('墙段端点缺失 '+e.id);if(e.a===e.b)errors.push('墙段两端重合 '+e.id);for(const ref of e.segmentRefs||[])if(!ref.wallId||!ref.segmentId)errors.push('墙段来源引用不完整 '+e.id)}
 for(const n of topology?.nodes||[])for(const id of n.edgeIds||[])if(!edges.has(id))errors.push('节点引用不存在的墙段 '+id);
 return {ok:!errors.length,errors};
}
function pointInPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function polygonArea(poly){let area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1]}return area/2}
function wallVisibility(edge,topology,camera,margin=.04){const a=topology.nodes.find(n=>n.id===edge.a),b=topology.nodes.find(n=>n.id===edge.b);if(!a||!b)return false;const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;return (finite(camera?.x)-mx)*nx+(finite(camera?.z)-mz)*nz>margin}
function navigationGraph(house){const nodes=[],edges=[];for(const f of house?.floors||[])for(const r of f.rooms||[])nodes.push({id:f.id+'::'+r.id,floorId:f.id,roomId:r.id,elevation:finite(f.elevation)});for(const s of house?.stairs||[]){const from=s.lowerFloorId+'::'+s.lowerRoomId,to=s.upperFloorId+'::'+s.upperRoomId;if(nodes.some(n=>n.id===from)&&nodes.some(n=>n.id===to))edges.push({id:'nav-'+s.id,from,to,kind:'stair',stairId:s.id,bidirectional:true})}return {version:1,nodes,edges}}
function syncOpeningBindings(floor,placed=[]){
 const records=Array.isArray(floor?.openings)?floor.openings:[];
 for(const opening of records){
  if(!opening)continue;
  let wall=(floor.walls||[]).find(item=>item.id===opening.wallId);
  if(!wall&&opening.roomId&&opening.legacySide)wall=(floor.walls||[]).find(item=>item.roomId===opening.roomId&&item.side===opening.legacySide);
  if(!wall)continue;
  const custom=wall.side==='custom'&&Array.isArray(wall.segments)&&wall.segments.length;
  const segment=custom?(wall.segments.find(item=>item.id===opening.segmentId)||wall.segments[0]):wall;
  const line=segmentOf(wall,segment);if(!line)continue;
  const dx=line.end[0]-line.start[0],dz=line.end[1]-line.start[1],length=Math.hypot(dx,dz);if(length<EPS)continue;
  const item=placed.find(entry=>entry.id===opening.sourceObjectId);
  let t=Number(opening.anchorT);
  if(!Number.isFinite(t)){
   let offset=Number(opening.offset);
   if(!Number.isFinite(offset)&&item)offset=((item.x??0)-(line.start[0]+line.end[0])/2)*(Math.abs(dx)>=Math.abs(dz)?Math.sign(dx||1):0)+((item.z??0)-(line.start[1]+line.end[1])/2)*(Math.abs(dz)>Math.abs(dx)?Math.sign(dz||1):0);
   t=.5+(Number.isFinite(offset)?offset:0)/length;
  }
  t=Math.max(0,Math.min(1,t));opening.wallId=wall.id;opening.segmentId=custom?(segment.id||wall.id+'-segment-0'):wall.id+'-segment-0';opening.anchorT=t;opening.offset=(t-.5)*length;
  if(item&&custom){
   const px=line.start[0]+dx*t,pz=line.start[1]+dz*t,nx=-dz/length,nz=dx/length,thickness=finite(segment.size?.[2],.2),side=finite(opening.normalSide,1);
   item.x=px+nx*(thickness/2+.11)*side;item.z=pz+nz*(thickness/2+.11)*side;item.wallId=wall.id;item.wallSegmentId=opening.segmentId;item.wallAnchorT=t;item.wallOffset=opening.offset;item.wallSide='custom';item.wallRotationY=finite(segment.rotationY,Math.atan2(-dz,dx));
  }
 }
}
function syncHouse(house,placed=[]){
 for(const floor of house?.floors||[]){
  floor.topology=build(floor);const result=validate(floor.topology);if(!result.ok)throw new Error('House topology invalid: '+result.errors.join('; '));
  floor.nodes=floor.topology.nodes.map(node=>({id:node.id,x:node.x,z:node.z,edgeIds:node.edgeIds.slice()}));
  for(const wall of floor.walls||[]){
   const custom=wall.side==='custom'&&Array.isArray(wall.segments)&&wall.segments.length;
   const list=custom?wall.segments:[wall];
   list.forEach((segment,index)=>{
    const line=segmentOf(wall,segment);if(!line)return;
    const a=floor.nodes.find(node=>node.id==='node-'+keyPoint(line.start).replace(':','-')),b=floor.nodes.find(node=>node.id==='node-'+keyPoint(line.end).replace(':','-'));
    if(!a||!b)return;
    if(custom){segment.startNodeId=a.id;segment.endNodeId=b.id}else{wall.startNodeId=a.id;wall.endNodeId=b.id}
   });
  }
  for(const room of floor.rooms||[]){
   const faces=floor.topology.faces.filter(face=>face.roomIds.includes(room.id));
   room.boundaryPolygons=faces.map(face=>face.polygon.map(point=>point.slice()));
   room.boundaryFaceIds=faces.map(face=>face.id);
   room.boundaryArea=faces.reduce((sum,face)=>sum+Math.abs(face.area),0);
   room.boundaryStatus=faces.length?'closed':'open';
   room.boundarySource='wall-topology-v2';
  }
  syncOpeningBindings(floor,placed);
 }
 house.navigation=navigationGraph(house);return house;
}
window.ArdayHouseTopology={version:2,build,validate,extractFaces,pointInPolygon,polygonArea,wallVisibility,navigationGraph,syncOpeningBindings,syncHouse};
})();
