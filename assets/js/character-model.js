(()=>{
  const create=(T,scene,stylizeCharacterMaterial)=>{
    let person=null;
    const madeGeometries=new Set(),madeMaterials=new Set();
    try{
      const mat=(color,roughness=.84)=>{const m=stylizeCharacterMaterial(new T.MeshStandardMaterial({color,roughness,metalness:0,flatShading:false}));madeMaterials.add(m);return m};
      const skin=mat(0xe8b99d,.9),hair=mat(0xb7864e,.82),hairLight=mat(0xd2aa72,.78),shirt=mat(0xffffff,.94),pants=mat(0xffffff,.96),shoe=mat(0x806348,.88),sole=mat(0x40372f,.9),shoeDetail=mat(0x9a7958,.84),shoeDark=mat(0x514235,.9),eyeWhite=mat(0xfff8ef,.7),iris=mat(0x806d61,.55),pupil=mat(0x302827,.5),blush=mat(0xd99c87,.9);
      person=new T.Group();person.name="ArdayChibiCharacter";person.scale.set(1,.96,1);scene.add(person);
      const rig=new T.Group();rig.name="character-rig";person.add(rig);
      const body=new T.Group();body.name="character-body";rig.add(body);
      const boneRoot=new T.Bone();boneRoot.name="pelvis-root";boneRoot.position.y=.70;body.add(boneRoot);
      const bones=[],bonePoints=[];
      const addBone=(name,parent,local,world)=>{const b=new T.Bone();b.name=name;b.position.set(...local);parent.add(b);bones.push(b);bonePoints.push({bone:b,point:new T.Vector3(...world)});return b};
      const pelvis=boneRoot;
      bones.push(pelvis);bonePoints.push({bone:pelvis,point:new T.Vector3(0,.70,0)});
      const spine=addBone("spine",pelvis,[0,.27,0],[0,.97,0]);
      const spineUpper=addBone("spine.upper",spine,[0,.13,0],[0,1.10,0]);
      const neck=addBone("neck",spineUpper,[0,.135,0],[0,1.235,0]);
      const head=addBone("head",neck,[0,.19,0],[0,1.425,0]);
      const arms=[],legs=[];
      for(const side of [-1,1]){
        const shoulder=addBone(side<0?"shoulder.L":"shoulder.R",spineUpper,[side*.24,-.01,0],[side*.24,1.09,0]);
        const elbow=addBone(side<0?"elbow.L":"elbow.R",[shoulder][0],[side*.12,-.25,0],[side*.36,.84,0]);
        const wrist=addBone(side<0?"wrist.L":"wrist.R",elbow,[side*.035,-.22,0],[side*.395,.62,0]);
        const palm=addBone(side<0?"palm.L":"palm.R",wrist,[side*.019,-.045,.025],[side*.414,.575,.025]);
        const fingers=[];
        for(let fingerIndex=0;fingerIndex<4;fingerIndex++){
          const x=(fingerIndex-1.5)*.015,base=addBone((side<0?"finger.L.":"finger.R.")+fingerIndex+".1",palm,[x,-.025,.018],[side*.414+x,.55,.043]);
          const tip=addBone((side<0?"finger.L.":"finger.R.")+fingerIndex+".2",base,[0,-.022,0],[side*.414+x,.528,.043]);fingers.push({base,tip});
        }
        const thumbBase=addBone(side<0?"thumb.L.1":"thumb.R.1",palm,[side*.04,-.006,.005],[side*.454,.569,.03]);
        const thumbTip=addBone(side<0?"thumb.L.2":"thumb.R.2",thumbBase,[side*.012,-.018,.018],[side*.466,.551,.048]);fingers.push({base:thumbBase,tip:thumbTip});
        arms.push({shoulder,elbow,wrist,palm,fingers,side});
        // Rest joints follow the visible leg silhouette: hip .68, knee .405, ankle .27.
        const hip=addBone(side<0?"hip.L":"hip.R",pelvis,[side*.15,-.02,0],[side*.15,.68,0]);
        const knee=addBone(side<0?"knee.L":"knee.R",hip,[0,-.275,0],[side*.15,.405,0]);
        const ankle=addBone(side<0?"ankle.L":"ankle.R",knee,[0,-.135,0],[side*.15,.27,0]);
        // Extend the skinning chain through the ankle into the shoe volume.
        // The lower-leg vertices previously had to blend between knee and a
        // terminal ankle joint while the shoe was rigidly parented to ankle.
        // A short foot bone gives those vertices a matching deformation span.
        const foot=addBone(side<0?"foot.L":"foot.R",ankle,[0,-.12,.04],[side*.15,.15,.04]);
        const toe=addBone(side<0?"toe.L":"toe.R",foot,[0,0,.085],[side*.15,.15,.125]);
        legs.push({hip,knee,ankle,foot,toe,side});
      }
      const smoothMin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
      const ellipsoidSdf=(x,y,z,cx,cy,cz,rx,ry,rz)=>{
        const qx=(x-cx)/rx,qy=(y-cy)/ry,qz=(z-cz)/rz;
        const k0=Math.hypot(qx,qy,qz),k1=Math.hypot(qx/(rx/Math.min(rx,ry,rz)),qy/(ry/Math.min(rx,ry,rz)),qz/(rz/Math.min(rx,ry,rz)));
        return k0*(k0-1)/(Math.max(k1,1e-5))*Math.min(rx,ry,rz);
      };
      const taperedLimbSdf=(x,y,z,a,b,rA,rB,depth=.88)=>{
        const vx=b[0]-a[0],vy=b[1]-a[1],vz=b[2]-a[2],lengthSq=vx*vx+vy*vy+vz*vz;
        const t=Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy+(z-a[2])*vz)/Math.max(lengthSq,1e-8)));
        const dx=x-a[0]-vx*t,dy=y-a[1]-vy*t,dz=(z-a[2]-vz*t)/depth;
        return Math.hypot(dx,dy,dz)-(rA+(rB-rA)*t);
      };
      // One lofted SDF trunk gives the chest, waist and pelvis a continuous silhouette.
      // The torso, visible neck and shaped head are designed as one continuous silhouette.
      // A tapered chin keeps the neck readable instead of letting an ellipsoid head swallow it.
      const loftSdf=(profile,x,y,z)=>{
        let i=0;
        if(y<=profile[0][0])i=0;
        else if(y>=profile[profile.length-1][0])i=profile.length-2;
        else for(let q=0;q<profile.length-1;q++)if(y>=profile[q][0]&&y<=profile[q+1][0]){i=q;break}
        const a=profile[i],b=profile[i+1],span=Math.max(1e-5,b[0]-a[0]),t=Math.max(0,Math.min(1,(y-a[0])/span)),t2=t*t,t3=t2*t;
        const interpolate=axis=>a[axis]+(b[axis]-a[axis])*t;
        const rx=interpolate(1),rz=interpolate(2),radial=(Math.hypot(x/rx,z/rz)-1)*Math.min(rx,rz);
        const vertical=Math.max(profile[0][0]-y,y-profile[profile.length-1][0]);
        return Math.hypot(Math.max(radial,0),Math.max(vertical,0))+Math.min(Math.max(radial,vertical),0);
      };
      // Approved body-study A: matte clay surface with B's slanted shoulder,
      // narrowed waist and expanded pelvis silhouette.
      const torsoProfile=[
        [.48,.205,.15],[.55,.245,.17],[.66,.285,.18],
        [.79,.295,.175],[.91,.265,.15],[1.02,.235,.135],
        [1.12,.225,.13],[1.205,.17,.105],[1.265,.09,.08],
        [1.33,.078,.07],[1.375,.072,.064],[1.425,.052,.048],[1.45,.028,.026]
      ];
      const torsoSdf=(x,y,z)=>loftSdf(torsoProfile,x,y,z);
      // Each arm and leg is one tapered, continuous volume. This avoids the
      // separate biceps/forearm and thigh/calf bulges that read as muscle segments.
      const limbs=[];
      for(const side of [-1,1]){
        limbs.push({a:[side*.245,1.075,0],b:[side*.405,.585,.015],rA:.086,rB:.064,blend:.105});
        // Separate thigh and calf volumes around the knee so skinning has a visible hinge.
        limbs.push({a:[side*.145,.675,0],b:[side*.15,.405,.015],rA:.105,rB:.085,blend:.055});
        limbs.push({a:[side*.15,.405,.015],b:[side*.15,.205,.015],rA:.085,rB:.09,blend:.055});
      }
      const hands=[[-.414,.575,.025],[.414,.575,.025]];
      const field=(x,y,z)=>{
        let d=torsoSdf(x,y,z);
        for(const limb of limbs)d=smoothMin(d,taperedLimbSdf(x,y,z,limb.a,limb.b,limb.rA,limb.rB),limb.blend);
        for(const side of [-1,1]){
          d=smoothMin(d,ellipsoidSdf(x,y,z,side*.15,.405,.018,.087,.074,.086),.035);
          d=smoothMin(d,ellipsoidSdf(x,y,z,side*.15,.535,.012,.104,.112,.098),.045);
          // Footwear is part of the same skinned SDF surface as the lower leg.
          // This removes the detached shoe objects and lets ankle/foot/toe bones deform one continuous mesh.
          // Keep the left and right shoes distinct while blending each shoe into its own leg.
          d=smoothMin(d,ellipsoidSdf(x,y,z,side*.15,.115,.075,.106,.105,.205),.025);
          
        }
        for(const hand of hands)d=smoothMin(d,ellipsoidSdf(x,y,z,...hand,.046,.052,.043),.045);
        return d;
      };
      const dx=.015,dy=dx,dz=dx,nx=Math.ceil(1.16/dx),ny=Math.ceil(1.43/dy),nz=Math.ceil(.72/dz),x0=-nx*dx/2,y0=.015,z0=-nz*dz/2;
      const values=new Float32Array((nx+1)*(ny+1)*(nz+1));
      const index=(i,j,k)=>(i*(ny+1)+j)*(nz+1)+k;
      for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)for(let k=0;k<=nz;k++)values[index(i,j,k)]=field(x0+i*dx,y0+j*dy,z0+k*dz);
      const positions=[],skinIndices=[],skinWeights=[],triangles=[[],[],[],[]],vertexMap=new Map();
      const corner=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
      const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
      const edgePairs=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
      const boneIndexByObject=new Map(bones.map((bone,index)=>[bone,index]));
      const bonePointByObject=new Map(bonePoints.map(entry=>[entry.bone,entry.point]));
      const boneSegments=bones.slice(1).map(bone=>({a:bonePointByObject.get(bone.parent),b:bonePointByObject.get(bone),parentIndex:boneIndexByObject.get(bone.parent),childIndex:boneIndexByObject.get(bone)})).filter(segment=>segment.a&&segment.b);
      const interp=(a,b,va,vb)=>{const t=Math.max(0,Math.min(1,va/(va-vb)));return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
      const vertexId=p=>{
        const key=p.map(v=>v.toFixed(5)).join(",");
        if(vertexMap.has(key))return vertexMap.get(key);
        const id=positions.length/3;vertexMap.set(key,id);positions.push(...p);
        const v=new T.Vector3(...p),influences=new Map();
        for(const segment of boneSegments){
          const axis=new T.Vector3().subVectors(segment.b,segment.a),offset=new T.Vector3().subVectors(v,segment.a);
          const t=Math.max(0,Math.min(1,offset.dot(axis)/Math.max(axis.lengthSq(),1e-8)));
          const nearest=segment.a.clone().addScaledVector(axis,t),distanceSq=v.distanceToSquared(nearest),weight=1/Math.pow(distanceSq+.009,1.0);
          influences.set(segment.parentIndex,(influences.get(segment.parentIndex)||0)+weight*(1-t));
          influences.set(segment.childIndex,(influences.get(segment.childIndex)||0)+weight*t);
        }
        for(const leg of legs){const kneeIndex=boneIndexByObject.get(leg.knee),kneePoint=bonePointByObject.get(leg.knee);if(v.distanceToSquared(kneePoint)<.018)influences.set(kneeIndex,(influences.get(kneeIndex)||0)*1.42)}
        const near=[...influences.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=near.reduce((total,item)=>total+item[1],0);
        for(let q=0;q<4;q++){const influence=near[q];skinIndices.push(influence?influence[0]:0);skinWeights.push(influence?influence[1]/sum:0)}
        return id;
      };
      const emit=(polygon)=>{
        const center=[polygon.reduce((sum,p)=>sum+p[0],0)/polygon.length,polygon.reduce((sum,p)=>sum+p[1],0)/polygon.length,polygon.reduce((sum,p)=>sum+p[2],0)/polygon.length],eps=.002;
        const grad=new T.Vector3(field(center[0]+eps,center[1],center[2])-field(center[0]-eps,center[1],center[2]),field(center[0],center[1]+eps,center[2])-field(center[0],center[1]-eps,center[2]),field(center[0],center[1],center[2]+eps)-field(center[0],center[1],center[2]-eps)).normalize();
        const reference=Math.abs(grad.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0);
        const u=new T.Vector3().crossVectors(reference,grad).normalize(),v=new T.Vector3().crossVectors(grad,u).normalize();
        polygon.sort((a,b)=>{
          const ax=a[0]-center[0],ay=a[1]-center[1],az=a[2]-center[2],bx=b[0]-center[0],by=b[1]-center[1],bz=b[2]-center[2];
          return Math.atan2(ax*v.x+ay*v.y+az*v.z,ax*u.x+ay*u.y+az*u.z)-Math.atan2(bx*v.x+by*v.y+bz*v.z,bx*u.x+by*u.y+bz*u.z);
        });
        const normal=new T.Vector3().crossVectors(new T.Vector3(polygon[1][0]-polygon[0][0],polygon[1][1]-polygon[0][1],polygon[1][2]-polygon[0][2]),new T.Vector3(polygon[2][0]-polygon[0][0],polygon[2][1]-polygon[0][1],polygon[2][2]-polygon[0][2]));
        if(normal.dot(grad)<0)polygon.reverse();
        const ax=Math.abs(center[0]);const group=center[1]<.225?3:ax>.29&&center[1]>.60?1:center[1]<.70?2:center[1]<1.24?1:0,root=polygon[0];
        for(let i=1;i<polygon.length-1;i++)triangles[group].push(vertexId(root),vertexId(polygon[i]),vertexId(polygon[i+1]));
      };
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
        const cp=corner.map(([a,b,c])=>[x0+(i+a)*dx,y0+(j+b)*dy,z0+(k+c)*dz]);
        const cv=corner.map(([a,b,c])=>values[index(i+a,j+b,k+c)]);
        if(cv.every(v=>v>0)||cv.every(v=>v<=0))continue;
        for(const tet of tetra){
          const points=tet.map(n=>cp[n]),vals=tet.map(n=>cv[n]),cross=[];
          for(const [a,b] of edgePairs)if((vals[a]<0)!==(vals[b]<0))cross.push(interp(points[a],points[b],vals[a],vals[b]));
          if(cross.length>=3)emit(cross);
        }
      }
      const geo=new T.BufferGeometry();madeGeometries.add(geo);
      geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      geo.setAttribute("skinIndex",new T.Uint16BufferAttribute(skinIndices,4));
      geo.setAttribute("skinWeight",new T.Float32BufferAttribute(skinWeights,4));
      let offset=0;for(let m=0;m<4;m++){geo.addGroup(offset,triangles[m].length,m);offset+=triangles[m].length}
      geo.setIndex(triangles.flat());geo.computeVertexNormals();geo.computeBoundingSphere();
      const bodyMaterials=[skin,shirt,pants,shoe];bodyMaterials.forEach(material=>{material.transparent=false;material.opacity=1;material.depthWrite=true;material.wireframe=false;material.side=T.FrontSide;material.flatShading=false;material.needsUpdate=true});
      const bodyMesh=new T.SkinnedMesh(geo,bodyMaterials);bodyMesh.name="unified-skinned-body";bodyMesh.userData.characterSurface=true;bodyMesh.castShadow=true;bodyMesh.receiveShadow=false;body.add(bodyMesh);
      body.updateMatrixWorld(true);const skeleton=new T.Skeleton(bones);bodyMesh.bind(skeleton,bodyMesh.matrixWorld);bodyMesh.normalizeSkinWeights();
      // Build a thin garment shell from the exact body-surface triangles.
      // It copies the same skin indices/weights, so sleeves, torso and trousers
      // deform identically to the body instead of intersecting it as rigid props.
      const garmentPositions=geo.attributes.position.array,garmentNormals=geo.attributes.normal.array;
      const garmentSkinIndices=geo.attributes.skinIndex.array,garmentSkinWeights=geo.attributes.skinWeight.array;
      const shellPositions=new Float32Array(garmentPositions.length);
      for(let i=0;i<garmentPositions.length;i+=3){
        shellPositions[i]=garmentPositions[i]+garmentNormals[i]*.0045;
        shellPositions[i+1]=garmentPositions[i+1]+garmentNormals[i+1]*.0045;
        shellPositions[i+2]=garmentPositions[i+2]+garmentNormals[i+2]*.0045;
      }
      const garmentIndices=[...triangles[1],...triangles[2]];
      const garmentGeometry=new T.BufferGeometry();madeGeometries.add(garmentGeometry);
      garmentGeometry.setAttribute("position",new T.BufferAttribute(shellPositions,3));
      garmentGeometry.setAttribute("skinIndex",new T.BufferAttribute(new Uint16Array(garmentSkinIndices),4));
      garmentGeometry.setAttribute("skinWeight",new T.BufferAttribute(new Float32Array(garmentSkinWeights),4));
      // Tailoring is painted into the garment surface itself: vertex colors keep
      // every seam and panel on the same skinned topology, with no rigid overlays.
      const garmentColors=new Float32Array(garmentPositions.length);
      // The surface grid is sampled at 0.015 units. All garment marks below are
      // deliberately wider than one sample so they survive vertex interpolation.
      // Outfit palette: moss/forest overshirt, warm ecru inner placket,
      // tobacco-taupe chinos and restrained cognac details. No white/black split.
      const shirtBase=new T.Color(0x52665a),shirtPanel=new T.Color(0x64786a);
      const shirtYoke=new T.Color(0x3f5549),shirtTrim=new T.Color(0x34483e);
      const shirtShadow=new T.Color(0x405448),shirtAccent=new T.Color(0xc4b18f);
      const trouserBase=new T.Color(0x8b7864),trouserPanel=new T.Color(0xa08c75);
      const trouserInset=new T.Color(0x695747),trouserTrim=new T.Color(0xb59a75);
      const trouserHighlight=new T.Color(0xb5a18a);
      const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
      const band=(distance,width,soft=.006)=>1-smooth(width,width+soft,Math.abs(distance));
      const mix=(base,target,amount)=>base.clone().lerp(target,Math.max(0,Math.min(1,amount)));
      for(let i=0;i<garmentPositions.length;i+=3){
        const x=garmentPositions[i],y=garmentPositions[i+1],z=garmentPositions[i+2];
        const ax=Math.abs(x),front=smooth(.015,.075,z),back=smooth(.015,.075,-z);
        const visibleFace=Math.max(front,back);
        let color;
        if((y>=.70&&y<1.24)||(ax>.29&&y>.60&&y<1.24)){
          const torso=y>=.70&&y<1.24;
          const sidePanel=smooth(.19,.22,ax)*(1-smooth(.29,.32,ax));
          const yokeLine=band(y-(1.105-.16*ax),.014)*visibleFace*smooth(.29,.36,ax);
          const collarLine=band(y-(1.205-.34*ax),.018)*front*(1-smooth(.18,.24,ax));
          const placket=band(x,.018)*front*smooth(.80,.86,y)*(1-smooth(1.13,1.18,y));
          const pocketX=band(ax-.135,.018),pocketTop=band(y-.985,.014),pocketBottom=band(y-.915,.014);
          const pocketSide=band(ax-.164,.014);
          const pocket=Math.max(Math.min(pocketX,pocketTop),Math.min(pocketX,pocketBottom),Math.min(pocketSide,smooth(.91,.94,y)*(1-smooth(.99,1.02,y))))*front;
          const sleeveCuff=band(y-.735,.018)*visibleFace*(1-smooth(.29,.34,ax));
          color=mix(shirtBase,shirtPanel,sidePanel*.78);
          color.lerp(shirtYoke,Math.max(yokeLine*.9,smooth(1.055,1.075,y)*(1-smooth(1.13,1.15,y))*.48));
          color.lerp(shirtShadow,Math.max(placket*.62,pocket*.45));
          color.lerp(shirtTrim,Math.max(collarLine*.95,yokeLine*.52,sleeveCuff*.65));
          color.lerp(shirtAccent,pocket*.42);
          if(!torso)color.lerp(shirtPanel,smooth(.70,.75,y)*.18);
        }else{
          const waistband=band(y-.665,.025)*smooth(.20,.25,y);
          const fly=band(x-.018,.018)*front*smooth(.43,.47,y)*(1-smooth(.63,.67,y));
          const outerSeam=band(ax-.245,.018)*smooth(.27,.32,y)*(1-smooth(.62,.66,y));
          const innerSeam=band(ax-.075,.018)*front*smooth(.28,.34,y)*(1-smooth(.60,.64,y));
          const pocketTop=band(y-.625,.018),pocketAngle=band(y-(.585-.28*(ax-.10)),.018);
          const pocketSide=band(ax-.175,.018);
          const pocket=Math.max(Math.min(pocketTop,pocketSide),Math.min(pocketAngle,pocketSide))*front*smooth(.09,.12,ax);
          const kneeBand=band(y-.365,.026)*visibleFace*(1-smooth(.16,.20,ax));
          const kneePanel=smooth(.09,.12,ax)*(1-smooth(.20,.24,ax))*smooth(.32,.35,y)*(1-smooth(.40,.43,y));
          const crease=band(ax-.105,.018)*front*smooth(.30,.34,y)*(1-smooth(.59,.63,y));
          color=mix(trouserBase,trouserPanel,smooth(.105,.16,ax)*(1-smooth(.24,.28,ax))*.82);
          color.lerp(trouserInset,Math.max(fly*.9,innerSeam*.72,pocket*.52));
          color.lerp(trouserTrim,Math.max(waistband*.9,outerSeam*.7,kneeBand*.72));
          color.lerp(trouserHighlight,Math.max(crease*.62,kneePanel*.46));
        }
        garmentColors[i]=color.r;garmentColors[i+1]=color.g;garmentColors[i+2]=color.b;
      }
      garmentGeometry.setAttribute("color",new T.BufferAttribute(garmentColors,3));
      garmentGeometry.setIndex(garmentIndices);
      garmentGeometry.addGroup(0,triangles[1].length,0);
      garmentGeometry.addGroup(triangles[1].length,triangles[2].length,1);
      garmentGeometry.computeVertexNormals();garmentGeometry.computeBoundingSphere();
      const garmentShirt=shirt.clone(),garmentPants=pants.clone();
      madeMaterials.add(garmentShirt);madeMaterials.add(garmentPants);
      garmentShirt.vertexColors=true;garmentPants.vertexColors=true;
      garmentShirt.needsUpdate=true;garmentPants.needsUpdate=true;
      const garmentShell=new T.SkinnedMesh(garmentGeometry,[garmentShirt,garmentPants]);
      garmentShell.name="unified-skinned-garment-shell";garmentShell.userData.characterGarment=true;
      garmentShell.castShadow=false;garmentShell.receiveShadow=false;body.add(garmentShell);
      garmentShell.bind(skeleton,bodyMesh.bindMatrix);garmentShell.normalizeSkinWeights();
      // Raised tailoring panels are real skinned surface patches, not painted lines
      // or rigid props. They reuse the source surface's exact skin weights.
      const garmentPatchMaterials={
        yoke:mat(0x40574a,.94),pocket:mat(0x607568,.9),pocketFlap:mat(0x40574a,.9),
        cuff:mat(0x40574a,.94),waist:mat(0x796650,.92),belt:mat(0x51483d,.82),
        beltBuckle:mat(0xc1a477,.72),chinoPocket:mat(0x776451,.92),
        knee:mat(0x9b866e,.95),hem:mat(0x6e5d4c,.94),inner:mat(0xcbbd9f,.96),
        shoeVamp:shoeDetail,shoeToe:shoeDark,shoeLace:mat(0xd8c8aa,.76),
        shoeQuarter:mat(0x725941,.9),shoeHeel:mat(0x5d4938,.9),
        shoeMidsole:mat(0xb8a58c,.94),shoeOutsole:mat(0x332d28,.94),
        shoeEyelet:mat(0x9a8a70,.58),shoeCollar:mat(0x594638,.94),
        button:mat(0xd0b98e,.65),stitch:mat(0xb7a17d,.88)
      };
      const makeGarmentPatch=(name,sourceTriangles,predicate,material,offset=.010)=>{
        const patchPositions=[],patchIndices=[],patchSkinIndices=[],patchSkinWeights=[];
        const sourcePosition=geo.attributes.position,sourceNormal=geo.attributes.normal;
        const sourceSkinIndex=geo.attributes.skinIndex,sourceSkinWeight=geo.attributes.skinWeight;
        for(let t=0;t<sourceTriangles.length;t+=3){
          const ia=sourceTriangles[t],ib=sourceTriangles[t+1],ic=sourceTriangles[t+2];
          const cx=(sourcePosition.getX(ia)+sourcePosition.getX(ib)+sourcePosition.getX(ic))/3;
          const cy=(sourcePosition.getY(ia)+sourcePosition.getY(ib)+sourcePosition.getY(ic))/3;
          const cz=(sourcePosition.getZ(ia)+sourcePosition.getZ(ib)+sourcePosition.getZ(ic))/3;
          if(!predicate(cx,cy,cz))continue;
          for(const sourceIndex of [ia,ib,ic]){
            const vertex=patchPositions.length/3;
            patchPositions.push(
              sourcePosition.getX(sourceIndex)+sourceNormal.getX(sourceIndex)*offset,
              sourcePosition.getY(sourceIndex)+sourceNormal.getY(sourceIndex)*offset,
              sourcePosition.getZ(sourceIndex)+sourceNormal.getZ(sourceIndex)*offset
            );
            for(let q=0;q<4;q++){
              patchSkinIndices.push(sourceSkinIndex.array[sourceIndex*4+q]);
              patchSkinWeights.push(sourceSkinWeight.array[sourceIndex*4+q]);
            }
            patchIndices.push(vertex);
          }
        }
        if(!patchIndices.length)return null;
        const patchGeometry=new T.BufferGeometry();madeGeometries.add(patchGeometry);
        patchGeometry.setAttribute("position",new T.Float32BufferAttribute(patchPositions,3));
        patchGeometry.setAttribute("skinIndex",new T.Uint16BufferAttribute(patchSkinIndices,4));
        patchGeometry.setAttribute("skinWeight",new T.Float32BufferAttribute(patchSkinWeights,4));
        patchGeometry.setIndex(patchIndices);patchGeometry.computeVertexNormals();patchGeometry.computeBoundingSphere();
        const patch=new T.SkinnedMesh(patchGeometry,material);patch.name=name;
        patch.userData.characterGarment=true;patch.userData.skinnedTailoringPanel=true;
        patch.castShadow=false;patch.receiveShadow=false;body.add(patch);
        patch.bind(skeleton,bodyMesh.bindMatrix);patch.normalizeSkinWeights();
        return patch;
      };
      const shirtSurface=triangles[1],trouserSurface=triangles[2],shoeSurface=triangles[3];
      // Casual overshirt: dark moss body, tonal shoulder yoke, broad ecru
      // inner-facing placket, paired patch pockets, stitched flaps and cuffs.
      makeGarmentPatch("overshirt-shoulder-yoke",shirtSurface,(x,y,z)=>{
        const ax=Math.abs(x);return ax<.34&&y>1.045-.10*ax&&y<1.12-.08*ax;
      },garmentPatchMaterials.yoke,.012);
      makeGarmentPatch("overshirt-inner-placket",shirtSurface,(x,y,z)=>{
        return z>.055&&Math.abs(x)<.043&&y>.79&&y<1.17;
      },garmentPatchMaterials.inner,.014);
      makeGarmentPatch("overshirt-placket-edge-left",shirtSurface,(x,y,z)=>{
        return z>.065&&Math.abs(x+.048)<.009&&y>.80&&y<1.16;
      },garmentPatchMaterials.stitch,.018);
      makeGarmentPatch("overshirt-placket-edge-right",shirtSurface,(x,y,z)=>{
        return z>.065&&Math.abs(x-.048)<.009&&y>.80&&y<1.16;
      },garmentPatchMaterials.stitch,.018);
      for(const side of [-1,1]){
        makeGarmentPatch("overshirt-chest-pocket-"+side,shirtSurface,(x,y,z)=>{
          return z>.045&&Math.abs(x-side*.14)<.052&&y>.925&&y<.995;
        },garmentPatchMaterials.pocket,.016);
        makeGarmentPatch("overshirt-pocket-flap-"+side,shirtSurface,(x,y,z)=>{
          return z>.045&&Math.abs(x-side*.14)<.054&&y>.985&&y<1.018;
        },garmentPatchMaterials.pocketFlap,.021);
        makeGarmentPatch("overshirt-cuff-"+side,shirtSurface,(x,y,z)=>{
          return Math.abs(x)>.285&&y>.685&&y<.735;
        },garmentPatchMaterials.cuff,.014);
      }
      for(const y of [.835,.895,.955,1.015,1.075]){
        makeGarmentPatch("overshirt-button-"+y,shirtSurface,(x,py,z)=>{
          return z>.075&&Math.abs(x)<.012&&Math.abs(py-y)<.009;
        },garmentPatchMaterials.button,.022);
      }
      // Straight chinos: shaped waistband, belt and loops, slanted front
      // pocket mouths, subtle knee darts and a clean turned hem.
      makeGarmentPatch("chino-waistband",trouserSurface,(x,y,z)=>{
        return y>.642&&y<.686&&Math.abs(x)<.285;
      },garmentPatchMaterials.waist,.012);
      makeGarmentPatch("chino-belt",trouserSurface,(x,y,z)=>{
        return y>.646&&y<.662&&Math.abs(x)<.29;
      },garmentPatchMaterials.belt,.018);
      makeGarmentPatch("chino-belt-buckle",trouserSurface,(x,y,z)=>{
        return z>.055&&Math.abs(x)<.025&&y>.645&&y<.675;
      },garmentPatchMaterials.beltBuckle,.024);
      for(const side of [-1,1]){
        makeGarmentPatch("chino-belt-loop-"+side,trouserSurface,(x,y,z)=>{
          return z>.055&&Math.abs(x-side*.105)<.012&&y>.65&&y<.69;
        },garmentPatchMaterials.beltBuckle,.021);
        makeGarmentPatch("chino-slanted-pocket-"+side,trouserSurface,(x,y,z)=>{
          return z>.04&&Math.abs(x-side*.19)<.018&&y>.535&&y<.625;
        },garmentPatchMaterials.chinoPocket,.015);
        makeGarmentPatch("chino-knee-dart-"+side,trouserSurface,(x,y,z)=>{
          return z>.045&&Math.abs(x-side*.105)<.012&&y>.355&&y<.39;
        },garmentPatchMaterials.knee,.013);
      }
      makeGarmentPatch("chino-turned-hem",trouserSurface,(x,y,z)=>{
        return y>.225&&y<.265&&Math.abs(x)<.245;
      },garmentPatchMaterials.hem,.012);
      // Layered casual sneaker construction: rubber outsole, wrapped midsole,
       // leather quarter panels, heel counter, padded collar and a reinforced toe.
       // Every panel is sampled from the original shoe SDF and inherits its exact
       // foot/toe skin weights, so the details follow walking and sitting poses.
       for(const side of [-1,1]){
         makeGarmentPatch("shoe-outsole-wrap-"+side,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)<.245&&y>.018&&y<.052,garmentPatchMaterials.shoeOutsole,.012);
         makeGarmentPatch("shoe-midsole-band-"+side,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)<.25&&y>.052&&y<.078,garmentPatchMaterials.shoeMidsole,.013);
         makeGarmentPatch("shoe-heel-counter-"+side,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)>.205&&y>.078&&y<.158&&z<-.055&&z>-.145,garmentPatchMaterials.shoeHeel,.016);
         makeGarmentPatch("shoe-quarter-panel-"+side,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)>.225&&y>.09&&y<.17&&z>-.055&&z<.115,garmentPatchMaterials.shoeQuarter,.014);
         makeGarmentPatch("shoe-vamp-"+side,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)<.078&&y>.112&&y<.178&&z>.105&&z<.225,garmentPatchMaterials.shoeVamp,.015);
         makeGarmentPatch("shoe-toe-cap-"+side,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)<.09&&y>.065&&y<.125&&z>.205,garmentPatchMaterials.shoeToe,.017);
         makeGarmentPatch("shoe-collar-padding-"+side,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)>.17&&y>.172&&y<.205&&z<-.045,garmentPatchMaterials.shoeCollar,.014);
         // Four crossed lace rows, rather than flat horizontal bars.
         for(const laceY of [.139,.154,.169,.184]){
           makeGarmentPatch("shoe-lace-cross-a-"+side+"-"+laceY,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)<.034&&Math.abs(y-(laceY+(x-side*.15)*.62))<.0035&&z>.158&&z<.225,garmentPatchMaterials.shoeLace,.023);
           makeGarmentPatch("shoe-lace-cross-b-"+side+"-"+laceY,shoeSurface,(x,y,z)=>Math.abs(x-side*.15)<.034&&Math.abs(y-(laceY-(x-side*.15)*.62))<.0035&&z>.158&&z<.225,garmentPatchMaterials.shoeLace,.023);
           for(const eyeletSide of [-1,1])makeGarmentPatch("shoe-eyelet-"+side+"-"+laceY+"-"+eyeletSide,shoeSurface,(x,y,z)=>Math.hypot(x-(side*.15+eyeletSide*.032),y-laceY)<.0045&&z>.16&&z<.23,garmentPatchMaterials.shoeEyelet,.025);
         }
         makeGarmentPatch("shoe-quarter-stitch-"+side,shoeSurface,(x,y,z)=>Math.abs(Math.abs(x-side*.15)-.232)<.003&&y>.105&&y<.155&&z>-.04&&z<.105,garmentPatchMaterials.stitch,.018);
       }
       const mesh=(parent,g,m,name)=>{madeGeometries.add(g);const o=new T.Mesh(g,m);o.name=name||"";o.castShadow=false;o.receiveShadow=false;parent.add(o);return o};
      const ellipsoid=(parent,x,y,z,sx,sy,sz,material,name)=>{
        const g=new T.SphereGeometry(1,24,16);const o=mesh(parent,g,material,name);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;
      };
      const lathe=(parent,profile,material,segments=32,scaleZ=1,name="")=>{
        const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(p[0],p[1])),segments);g.computeVertexNormals();const o=mesh(parent,g,material,name);o.scale.z=scaleZ;return o;
      };
      // Clothing remains part of the unified skinned surface.
      // Do not add rigid sleeve/trouser cylinders or raised trim here: those
      // overlays do not share the body mesh skin weights and intersect it
      // whenever the shoulder, elbow, hip or knee joints bend.
      // No character part contributes to, or receives, the room shadow map.
      person.traverse(object=>{if(object.isMesh){object.castShadow=false;object.receiveShadow=false}});
      // C prototype head: retain its faceted icosphere silhouette and facial spacing.
      const headGeometry=new T.IcosahedronGeometry(1,2);madeGeometries.add(headGeometry);
      const headSurface=mesh(head,headGeometry,skin,"C-faceted-head");
      headSurface.position.set(0,.35,0);headSurface.scale.set(.39,.43,.34);
      const eyeGroups=[];
      for(const side of [-1,1]){
        const eye=new T.Group();eye.position.set(side*.152,.355,.302);head.add(eye);
        ellipsoid(eye,0,0,0,.043,.058,.018,eyeWhite,"eye-white");
        ellipsoid(eye,side*.002,-.006,.016,.021,.034,.011,iris,"iris");
        ellipsoid(eye,side*.002,-.008,.025,.012,.021,.007,pupil,"pupil");
        ellipsoid(eye,side*.009,.015,.031,.007,.010,.004,eyeWhite,"eye-glint");
        eyeGroups.push(eye);
        const cheek=ellipsoid(head,side*.253,.22,.292,.052,.024,.008,blush,"cheek");
        cheek.material.transparent=true;cheek.material.opacity=.3;
      }
      ellipsoid(head,0,.245,.336,.018,.018,.012,skin,"nose");
      const mouthCurve=new T.CatmullRomCurve3([new T.Vector3(-.038,.165,.321),new T.Vector3(0,.153,.333),new T.Vector3(.038,.165,.321)]);
      mesh(head,new T.TubeGeometry(mouthCurve,10,.004,6,false),iris,"mouth");
      // A continuous crown shell covers the entire scalp circumference.
      // The previous phi-sector omitted the frontal crown, exposing a bald wedge
      // between the cap and the flat triangular fringe.
      const hairCapGeometry=new T.SphereGeometry(1,48,32,0,Math.PI*2,0,1.18);madeGeometries.add(hairCapGeometry);
      const hairCap=mesh(head,hairCapGeometry,hair,"wolfcut-continuous-crown-shell");
      hairCap.position.set(0,.49,-.035);hairCap.scale.set(.414,.385,.365);hairCap.userData.characterOutline=true;
      hairCap.material.side=T.FrontSide;
      // A rear-only scalp shell closes the exposed occipital area without covering the face.
      const rearHairGeometry=new T.SphereGeometry(1,48,32,Math.PI,Math.PI,0,1.92);madeGeometries.add(rearHairGeometry);
      const rearHair=mesh(head,rearHairGeometry,hairLight,"wolfcut-occipital-shell");
      rearHair.position.set(0,.49,-.038);rearHair.scale.set(.418,.39,.374);rearHair.material.side=T.DoubleSide;rearHair.userData.characterOutline=true;
      // Four overlapping curved fringe panels follow the forehead instead of
      // spanning it with a few flat triangles. Their root overlaps the crown.
      const makeFringePanel=(name,cx,width,tipY,material)=>{
        const columns=12,rows=8,vertices=[],indices=[];
        for(let row=0;row<=rows;row++){
          const v=row/rows;
          for(let col=0;col<=columns;col++){
            const u=col/columns,localX=(u-.5)*width*(1-.12*v);
            const x=cx+localX;
            const y=.675+(tipY-.675)*v+.012*Math.sin(Math.PI*u)*v;
            const nx=x/.414,ny=(y-.49)/.385;
            const z=.365*Math.sqrt(Math.max(.06,1-nx*nx-ny*ny))+.014+.008*Math.sin(Math.PI*u);
            vertices.push(x,y,z);
          }
        }
        for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
          const a=row*(columns+1)+col,b=a+1,c=a+columns+1,d=c+1;
          indices.push(a,c,b,b,c,d);
        }
        const geometry=new T.BufferGeometry();madeGeometries.add(geometry);
        geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
        geometry.setIndex(indices);geometry.computeVertexNormals();
        const panel=mesh(head,geometry,material,name);panel.material.side=T.DoubleSide;
        panel.userData.characterOutline=true;return panel;
      };
      makeFringePanel("wolfcut-fringe-left",-.205,.205,.525,hair);
      makeFringePanel("wolfcut-fringe-center-left",-.075,.205,.505,hairLight);
      makeFringePanel("wolfcut-fringe-center-right",.075,.205,.515,hair);
      makeFringePanel("wolfcut-fringe-right",.205,.205,.535,hairLight);
      // Tapered, gently curved locks retain the wolf-cut silhouette without
      // the sharp cone tips that made the side and nape hair look like spikes.
      const makeWolfLock=(name,x,y,z,width,length,depth,lean,material=hair)=>{
        const around=12,steps=14,vertices=[],indices=[];
        for(let row=0;row<=steps;row++){
          const t=row/steps;
          const radius=width*(t<.78?.72+.28*Math.sin((t/.78)*Math.PI/2):Math.cos(((t-.78)/.22)*Math.PI/2));
          const centerX=x+lean*length*(t-.5)*.34;
          const centerY=y+length*(.46-t);
          const centerZ=z+.018*Math.sin(Math.PI*t);
          for(let col=0;col<around;col++){
            const angle=col/around*Math.PI*2;
            vertices.push(centerX+Math.cos(angle)*radius,centerY,centerZ+Math.sin(angle)*radius*(depth/width));
          }
        }
        for(let row=0;row<steps;row++)for(let col=0;col<around;col++){
          const a=row*around+col,b=row*around+(col+1)%around,c=a+around,d=b+around;
          indices.push(a,b,c,b,d,c);
        }
        const geometry=new T.BufferGeometry();madeGeometries.add(geometry);
        geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
        geometry.setIndex(indices);geometry.computeVertexNormals();
        const lock=mesh(head,geometry,material,name);lock.material.side=T.DoubleSide;
        lock.userData.characterOutline=true;return lock;
      };
      // Layered nape strands overlap the rear shell and taper toward the neck.
      makeWolfLock("wolfcut-nape-center",0,-.055,-.315,.13,.78,.15,.015);
      makeWolfLock("wolfcut-nape-left",-.13,-.035,-.305,.112,.72,.14,-.10,hairLight);
      makeWolfLock("wolfcut-nape-right",.13,-.035,-.305,.112,.72,.14,.10,hairLight);
      // Temple and cheek-framing panels form a continuous transition at both sides.
      makeWolfLock("wolfcut-temple-left",-.315,.34,.055,.105,.52,.11,-.10);
      makeWolfLock("wolfcut-temple-right",.315,.34,.055,.105,.52,.11,.10);
      makeWolfLock("wolfcut-face-left",-.325,.22,.145,.085,.40,.09,-.13);
      makeWolfLock("wolfcut-face-right",.325,.22,.145,.085,.40,.09,.13);
      makeWolfLock("wolfcut-side-left",-.30,.43,-.055,.09,.30,.10,-.08,hairLight);
      makeWolfLock("wolfcut-side-right",.30,.43,-.055,.09,.30,.10,.08,hairLight);
      for(const arm of arms)for(const finger of arm.fingers){
        ellipsoid(finger.base,0,-.012,.002,.009,.021,.009,skin,"finger-proximal");
        ellipsoid(finger.tip,0,-.010,.002,.008,.017,.008,skin,"finger-distal");
      }
      // Shoes are generated inside the unified skinned body mesh above; no separately-parented shoe meshes remain.
      const shadow=new T.Mesh(new T.CircleGeometry(.48,32),new T.MeshBasicMaterial({color:0x40362d,transparent:true,opacity:0,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.018;shadow.visible=false;person.add(shadow);
      bodyMesh.updateMatrixWorld(true);skeleton.update();
      const weightArray=geo.attributes.skinWeight.array;let invalidWeights=0;for(let i=0;i<weightArray.length;i+=4){const total=weightArray[i]+weightArray[i+1]+weightArray[i+2]+weightArray[i+3];if(!Number.isFinite(total)||Math.abs(total-1)>.001)invalidWeights++}if(invalidWeights)throw new Error("Invalid skin weights: "+invalidWeights);
      const report={vertices:geo.attributes.position.count,triangles:geo.index.count/3,bones:bones.length,skinned:bodyMesh.isSkinnedMesh,materials:geo.groups.length};
      if(!report.skinned||report.vertices<1000||report.bones<12||report.triangles<1000)throw new Error("Unified skinned character validation failed: "+JSON.stringify(report));
      return {person,rig,body,pelvis,spine,spineUpper,head,eyeGroups,arms,legs,bones,shadow,skeleton,bodyMesh,report};
    }catch(error){
      if(person){person.parent?.remove(person);person.traverse(o=>{if(o.geometry&&!madeGeometries.has(o.geometry))o.geometry.dispose?.()})}
      madeGeometries.forEach(g=>g.dispose?.());madeMaterials.forEach(m=>m.dispose?.());
      window.ArdayCharacterModelError={message:String(error?.message||error||"Unknown character model error"),stack:String(error?.stack||"")};console.error("Arday unified chibi character build failed",error);return null;
    }
  };
  window.ArdayCharacterModel={create};
})();