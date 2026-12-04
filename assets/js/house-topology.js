(()=>{
'use strict';
const EPS=1e-4,SNAP=1e-3;
const finite=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;
const keyPoint=p=>Math.round(p[0]/SNAP)+':'+Math.round(p[1]/SNAP);
const edgeKey=(a,b)=>a<b?a+'|'+b:b+'|'+a;
function segmentOf(wall,segment){
 if(Array.isArray(segment?.start)&&Array.isArray(segment?.end))return {start:[finite(segment.start[0]),finite(segment.start[1])],end:[finite(segment.end[0]),finite(segment.end[1])]};
 const c=wall.center||[0,0,0],s=wall.size||[0,0,0];
 if(wall.side==='back'||wall.side==='front')return {start:[c[0]-s[0]/2,c[2]],end:[c[0]+s[0]/2,c[2]]};
 if(wall.side==='left'||wall.side==='right')return {start:[c[0],c[2]-s[2]/2],end:[c[0],c[2]+s[2]/2]};
 return null;
}
function build(floor){
 const sources=[];
 for(const wall of floor?.walls||[]){
  if(wall.suppressedBySharedBoundary||wall.suppressedByUser)continue;
  const list=Array.isArray(wall.segments)&&wall.segments.length?wall.segments:[wall];
  for(const segment of list){const line=segmentOf(wall,segment);if(line&&Math.hypot(line.end[0]-line.start[0],line.end[1]-line.start[1])>SNAP)sources.push({wall,segment,line,breaks:[0,1]})}
 }
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 const parameter=(p,line)=>{const d=sub(line.end,line.start),den=d[0]*d[0]+d[1]*d[1];return den?((p[0]-line.start[0])*d[0]+(p[1]-line.start[1])*d[1])/den:0};
 const onSegment=(p,line)=>{const t=parameter(p,line),q=[line.start[0]+(line.end[0]-line.start[0])*t,line.start[1]+(line.end[1]-line.start[1])*t];return t>SNAP&&t<1-SNAP&&Math.hypot(q[0]-p[0],q[1]-p[1])<SNAP*2};
 for(let i=0;i<sources.length;i++)for(let j=i+1;j<sources.length;j++){
  const A=sources[i].line,B=sources[j].line,r=sub(A.end,A.start),s=sub(B.end,B.start),den=cross(r,s),q=sub(B.start,A.start);
  if(Math.abs(den)>SNAP*SNAP){
   const t=cross(q,s)/den,u=cross(q,r)/den;
   if(t>SNAP&&t<1-SNAP&&u>-SNAP&&u<1+SNAP)sources[i].breaks.push(t);
   if(u>SNAP&&u<1-SNAP&&t>-SNAP&&t<1+SNAP)sources[j].breaks.push(u);
  }else{
   for(const p of [A.start,A.end])if(onSegment(p,B))sources[j].breaks.push(parameter(p,B));
   for(const p of [B.start,B.end])if(onSegment(p,A))sources[i].breaks.push(parameter(p,A));
  }
 }
 const points=new Map(),edges=new Map(),roomEdges=new Map();
 const nodeFor=p=>{const x=Math.round(p[0]/SNAP)*SNAP,z=Math.round(p[1]/SNAP)*SNAP,k=keyPoint([x,z]);if(!points.has(k))points.set(k,{id:'node-'+k.replace(':','-'),x,z,edgeIds:[]});return points.get(k)};
 for(const source of sources){
  const values=[...new Set(source.breaks.map(t=>Math.max(0,Math.min(1,t))).sort((x,y)=>x-y))];
  for(let i=0;i<values.length-1;i++){
   const t0=values[i],t1=values[i+1],line=source.line,at=t=>[line.start[0]+(line.end[0]-line.start[0])*t,line.start[1]+(line.end[1]-line.start[1])*t],a=nodeFor(at(t0)),b=nodeFor(at(t1));
   if(a.id===b.id)continue;
   const k=edgeKey(a.id,b.id);let edge=edges.get(k);
   if(!edge){edge={id:'edge-'+k.replaceAll('|','--'),a:a.id,b:b.id,wallIds:[],roomIds:[],sourceKinds:[],sourceSegments:[]};edges.set(k,edge);a.edgeIds.push(edge.id);b.edgeIds.push(edge.id)}
   if(!edge.wallIds.includes(source.wall.id))edge.wallIds.push(source.wall.id);
   if(source.wall.roomId&&!edge.roomIds.includes(source.wall.roomId))edge.roomIds.push(source.wall.roomId);
   const kind=source.wall.side==='custom'?'custom':'generated';if(!edge.sourceKinds.includes(kind))edge.sourceKinds.push(kind);
   edge.sourceSegments.push({wallId:source.wall.id,segmentId:source.segment.id||null,t0,t1});
   if(source.wall.roomId){if(!roomEdges.has(source.wall.roomId))roomEdges.set(source.wall.roomId,[]);roomEdges.get(source.wall.roomId).push(edge.id)}
  }
 }
 const nodes=[...points.values()].sort((a,b)=>a.x-b.x||a.z-b.z),edgeList=[...edges.values()].sort((a,b)=>a.id.localeCompare(b.id)),byEdge=new Map(edgeList.map(edge=>[edge.id,edge]));
 const adjacency=nodes.map(node=>({nodeId:node.id,edgeIds:node.edgeIds.slice().sort(),neighbors:node.edgeIds.map(edgeId=>{const edge=byEdge.get(edgeId);return edge?(edge.a===node.id?edge.b:edge.a):null}).filter(Boolean).sort()}));
 const topology={version:2,coordinateSystem:'world-xz',snap:SNAP,nodes,edges:edgeList,adjacency,roomBoundaries:[...roomEdges.entries()].map(([roomId,edgeIds])=>({roomId,edgeIds:[...new Set(edgeIds)].sort()}))};
 topology.faces=extractFaces(topology);
 topology.roomFaces=Object.fromEntries((floor?.rooms||[]).map(room=>[room.id,topology.faces.filter(face=>face.roomIds.includes(room.id)).map(face=>face.id)]));
 return topology;
}
function extractFaces(topology){
 const nodes=new Map((topology?.nodes||[]).map(n=>[n.id,n])),edges=new Map((topology?.edges||[]).map(e=>[e.id,e])),outgoing=new Map();
 for(const n of nodes.values())outgoing.set(n.id,[]);
 for(const e of edges.values()){const a=nodes.get(e.a),b=nodes.get(e.b);if(!a||!b)continue;outgoing.get(e.a).push({to:e.b,edge:e.id,angle:Math.atan2(b.z-a.z,b.x-a.x)});outgoing.get(e.b).push({to:e.a,edge:e.id,angle:Math.atan2(a.z-b.z,a.x-b.x)})}
 for(const list of outgoing.values())list.sort((a,b)=>a.angle-b.angle);
 const visited=new Set(),faces=[];
 for(const e of edges.values())for(const start of [[e.a,e.b],[e.b,e.a]]){const startKey=start[0]+'>'+start[1];if(visited.has(startKey))continue;let from=start[0],to=start[1],points=[],boundary=[],guard=0;
  while(guard++<edges.size*2+2){const directed=from+'>'+to;if(visited.has(directed))break;visited.add(directed);const node=nodes.get(from);if(!node)break;points.push([node.x,node.z]);const edge=[...edges.values()].find(x=>(x.a===from&&x.b===to)||(x.a===to&&x.b===from));if(!edge)break;boundary.push(edge);const choices=outgoing.get(to)||[],reverse=choices.findIndex(x=>x.to===from);if(reverse<0||!choices.length)break;const next=choices[(reverse-1+choices.length)%choices.length];from=to;to=next.to;if(from===start[0]&&to===start[1])break;
  }
  if(points.length>=3&&from===start[0]&&to===start[1]){const area=polygonArea(points);if(area>SNAP*SNAP){let common=new Set(boundary[0]?.roomIds||[]);for(const edge of boundary.slice(1))common=new Set([...common].filter(id=>edge.roomIds.includes(id)));faces.push({id:'face-'+faces.length,polygon:points,area,roomIds:[...common].sort(),edgeIds:[...new Set(boundary.map(x=>x.id))]})}}
 }
 return faces;
}
function validate(topology){const errors=[],nodes=new Set((topology?.nodes||[]).map(n=>n.id)),edges=new Set();for(const e of topology?.edges||[]){if(edges.has(e.id))errors.push('重复墙段 '+e.id);edges.add(e.id);if(!nodes.has(e.a)||!nodes.has(e.b))errors.push('墙段端点缺失 '+e.id);if(e.a===e.b)errors.push('墙段两端重合 '+e.id)}for(const n of topology?.nodes||[])for(const id of n.edgeIds||[])if(!edges.has(id))errors.push('节点引用不存在的墙段 '+id);return {ok:!errors.length,errors}}
function pointInPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function polygonArea(poly){let area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1]}return area/2}
function wallVisibility(edge,topology,camera,margin=.04){const a=topology.nodes.find(n=>n.id===edge.a),b=topology.nodes.find(n=>n.id===edge.b);if(!a||!b)return false;const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;return (finite(camera?.x)-mx)*nx+(finite(camera?.z)-mz)*nz>margin}
function navigationGraph(house){const nodes=[],edges=[];for(const f of house?.floors||[])for(const r of f.rooms||[])nodes.push({id:f.id+'::'+r.id,floorId:f.id,roomId:r.id,elevation:finite(f.elevation)});for(const s of house?.stairs||[]){const from=s.lowerFloorId+'::'+s.lowerRoomId,to=s.upperFloorId+'::'+s.upperRoomId;if(nodes.some(n=>n.id===from)&&nodes.some(n=>n.id===to))edges.push({id:'nav-'+s.id,from,to,kind:'stair',stairId:s.id,bidirectional:true})}return {version:1,nodes,edges}}
function syncHouse(house){for(const floor of house?.floors||[]){floor.topology=build(floor);const result=validate(floor.topology);if(!result.ok)throw new Error('House topology invalid: '+result.errors.join('; '));const boundaries=new Map((floor.topology.roomBoundaries||[]).map(item=>[item.roomId,item.edgeIds]));for(const room of floor.rooms||[]){room.topologyBoundaryEdgeIds=(boundaries.get(room.id)||[]).slice();room.topologyFaceIds=(floor.topology.roomFaces?.[room.id]||[]).slice()}floor.topologyVersion=2}house.navigation=navigationGraph(house);return house}
window.ArdayHouseTopology={version:1,build,validate,extractFaces,pointInPolygon,polygonArea,wallVisibility,navigationGraph,syncHouse};
})();
