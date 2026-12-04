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
 const points=new Map(),edges=new Map(),roomEdges=new Map();
 const nodeFor=p=>{const k=keyPoint(p);if(!points.has(k))points.set(k,{id:'node-'+k.replace(':','-'),x:Math.round(p[0]/SNAP)*SNAP,z:Math.round(p[1]/SNAP)*SNAP,edgeIds:[]});return points.get(k)};
 for(const wall of floor?.walls||[]){const list=Array.isArray(wall.segments)&&wall.segments.length?wall.segments:[wall];for(const segment of list){const line=segmentOf(wall,segment);if(!line)continue;const a=nodeFor(line.start),b=nodeFor(line.end);if(a.id===b.id)continue;const k=edgeKey(a.id,b.id);let edge=edges.get(k);if(!edge){edge={id:'edge-'+k.replaceAll('|','--'),a:a.id,b:b.id,wallIds:[],roomIds:[],sourceKinds:[]};edges.set(k,edge);a.edgeIds.push(edge.id);b.edgeIds.push(edge.id)}if(!edge.wallIds.includes(wall.id))edge.wallIds.push(wall.id);if(wall.roomId&&!edge.roomIds.includes(wall.roomId))edge.roomIds.push(wall.roomId);const source=wall.side==='custom'?'custom':'generated';if(!edge.sourceKinds.includes(source))edge.sourceKinds.push(source);if(wall.roomId){if(!roomEdges.has(wall.roomId))roomEdges.set(wall.roomId,[]);roomEdges.get(wall.roomId).push(edge.id)}}}
 const nodes=[...points.values()].sort((a,b)=>a.x-b.x||a.z-b.z),edgeList=[...edges.values()].sort((a,b)=>a.id.localeCompare(b.id)),byEdge=new Map(edgeList.map(e=>[e.id,e]));
 const adjacency=nodes.map(n=>({nodeId:n.id,edgeIds:n.edgeIds.slice().sort(),neighbors:n.edgeIds.map(eid=>{const e=byEdge.get(eid);return e?(e.a===n.id?e.b:e.a):null}).filter(Boolean).sort()}));
 return {version:1,coordinateSystem:'world-xz',snap:SNAP,nodes,edges:edgeList,adjacency,roomBoundaries:[...roomEdges.entries()].map(([roomId,edgeIds])=>({roomId,edgeIds:[...new Set(edgeIds)].sort()}))};
}
function validate(topology){const errors=[],nodes=new Set((topology?.nodes||[]).map(n=>n.id)),edges=new Set();for(const e of topology?.edges||[]){if(edges.has(e.id))errors.push('重复墙段 '+e.id);edges.add(e.id);if(!nodes.has(e.a)||!nodes.has(e.b))errors.push('墙段端点缺失 '+e.id);if(e.a===e.b)errors.push('墙段两端重合 '+e.id)}for(const n of topology?.nodes||[])for(const id of n.edgeIds||[])if(!edges.has(id))errors.push('节点引用不存在的墙段 '+id);return {ok:!errors.length,errors}}
function pointInPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function polygonArea(poly){let area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1]}return area/2}
function wallVisibility(edge,topology,camera,margin=.04){const a=topology.nodes.find(n=>n.id===edge.a),b=topology.nodes.find(n=>n.id===edge.b);if(!a||!b)return false;const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2,dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,nx=-dz/len,nz=dx/len;return (finite(camera?.x)-mx)*nx+(finite(camera?.z)-mz)*nz>margin}
function navigationGraph(house){const nodes=[],edges=[];for(const f of house?.floors||[])for(const r of f.rooms||[])nodes.push({id:f.id+'::'+r.id,floorId:f.id,roomId:r.id,elevation:finite(f.elevation)});for(const s of house?.stairs||[]){const from=s.lowerFloorId+'::'+s.lowerRoomId,to=s.upperFloorId+'::'+s.upperRoomId;if(nodes.some(n=>n.id===from)&&nodes.some(n=>n.id===to))edges.push({id:'nav-'+s.id,from,to,kind:'stair',stairId:s.id,bidirectional:true})}return {version:1,nodes,edges}}
function syncHouse(house){for(const floor of house?.floors||[]){floor.topology=build(floor);const result=validate(floor.topology);if(!result.ok)throw new Error('House topology invalid: '+result.errors.join('; '))}house.navigation=navigationGraph(house);return house}
window.ArdayHouseTopology={version:1,build,validate,pointInPolygon,polygonArea,wallVisibility,navigationGraph,syncHouse};
})();
