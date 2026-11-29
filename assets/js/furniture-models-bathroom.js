/* Furniture model builders: furniture-models-bathroom */
window.ArdayFurnitureModelCategories = window.ArdayFurnitureModelCategories || Object.create(null);
Object.assign(window.ArdayFurnitureModelCategories, {
 "洗衣机": function(ctx) {
  const {T,group,mat,m,fabricMap,woodMap,ceramicMap,applyPainterMap,variant,modelName,name,id,room,parent,openFurnitureActions,openKitchenPanel,document,addWindowSun,addWindowView,addOpenCasementWindow,addWindowDressing,box,cyl,sphere,legs,restoring,toast}=ctx;
  let {width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action}=ctx;


    action=()=>openFurnitureActions('washingMachine',id);
    width=.92;depth=.86;height=1.28;
    const enamel=mat(0xe8e5df,.34,.18),steel=mat(0xaeb7b9,.28,.58),dark=mat(0x34434a,.18,.24),rubber=mat(0x252a2d,.88);
    box(0,.63,0,.88,1.22,.82,enamel);
    box(0,1.17,.42,.8,.18,.025,steel);
    box(0,1.18,.44,.58,.12,.012,dark);
    for(let i=0;i<3;i++){cyl(-.25+i*.25,1.18,.46,.035,.035,.025,m.metal,12);sphere(-.25+i*.25,1.18,.48,.012,.012,.012,m.gold)}
    // Deep porthole with rubber gasket, glass drum and concentric inner rings.
    const gasket=new T.Mesh(new T.TorusGeometry(.29,.055,14,40),rubber);gasket.position.set(0,.58,.43);group.add(gasket);
    const rim=new T.Mesh(new T.TorusGeometry(.255,.025,12,40),steel);rim.position.set(0,.58,.46);group.add(rim);
    const glass=new T.Mesh(new T.CircleGeometry(.225,40),dark);glass.position.set(0,.58,.445);group.add(glass);
    const drum=new T.Mesh(new T.TorusGeometry(.16,.012,8,32),steel);drum.position.set(0,.58,.46);group.add(drum);
    sphere(0,.58,.465,.11,.11,.012,mat(0x718c94,.22,.12));
    box(-.22,.98,.445,.22,.035,.018,m.cream);
    box(.25,.98,.445,.22,.035,.018,m.cream);
    for(const x of [-.34,.34])box(x,.06,.28,.1,.12,.12,rubber);
    box(0,.06,-.3,.72,.12,.12,rubber);
   
 
  Object.assign(ctx,{width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action});
  return true;
 },
 "洗手台": function(ctx) {
  const {T,group,mat,m,fabricMap,woodMap,ceramicMap,applyPainterMap,variant,modelName,name,id,room,parent,openFurnitureActions,openKitchenPanel,document,addWindowSun,addWindowView,addOpenCasementWindow,addWindowDressing,box,cyl,sphere,legs,restoring,toast}=ctx;
  let {width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action}=ctx;


    action=()=>openFurnitureActions('sink',id);width=1.28;depth=.82;height=1.72;
    const porcelain=mat(0xe8e5dc,.22),cabinet=mat(0x9b8064,.82),brass=mat(0xb18b58,.34,.58),mirror=mat(0xa9bdc0,.16,.42);
    box(0,.42,0,1.22,.82,.76,cabinet);box(0,.86,0,1.32,.12,.84,m.cream);box(0,.96,.02,1.12,.1,.66,porcelain);box(0,1.015,.04,.78,.035,.43,m.cream);
    const bowl=new T.Mesh(new T.TorusGeometry(.29,.045,10,32),porcelain);bowl.rotation.x=Math.PI/2;bowl.position.set(0,1.04,.04);group.add(bowl);
    const faucet=new T.CatmullRomCurve3([new T.Vector3(0,1.02,-.25),new T.Vector3(0,1.28,-.25),new T.Vector3(0,1.4,-.08),new T.Vector3(0,1.4,.05)]);group.add(new T.Mesh(new T.TubeGeometry(faucet,20,.024,8,false),brass));
    for(const x of [-.42,.42])cyl(x,1.04,-.22,.035,.035,.055,brass,12);
    box(0,1.58,-.37,1.12,.58,.045,m.wood);box(0,1.58,-.34,1.02,.48,.018,mirror);
    for(const x of [-.55,.55])box(x,.42,.39,.045,.7,.045,m.oak);
   
 
  Object.assign(ctx,{width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action});
  return true;
 },
 "马桶": function(ctx) {
  const {T,group,mat,m,fabricMap,woodMap,ceramicMap,applyPainterMap,variant,modelName,name,id,room,parent,openFurnitureActions,openKitchenPanel,document,addWindowSun,addWindowView,addOpenCasementWindow,addWindowDressing,box,cyl,sphere,legs,restoring,toast}=ctx;
  let {width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action}=ctx;


    action=()=>openFurnitureActions('toilet',id);width=.78;depth=1.12;height=.82;const ceramic=mat(0xe9e6de,.24),shadow=mat(0xb8b9b2,.55),seat=mat(0x59636a,.32);
    box(0,.55,-.34,.68,.72,.42,ceramic);box(0,.83,-.34,.72,.12,.46,m.cream);
    const pedestal=new T.Mesh(new T.CylinderGeometry(.27,.31,.43,28),ceramic);pedestal.position.set(0,.25,.13);group.add(pedestal);
    const bowl=new T.Mesh(new T.SphereGeometry(1,28,18),ceramic);bowl.scale.set(.38,.19,.48);bowl.position.set(0,.43,.2);group.add(bowl);
    const opening=new T.Mesh(new T.TorusGeometry(.245,.035,10,32),seat);opening.rotation.x=Math.PI/2;opening.position.set(0,.57,.2);group.add(opening);
    const inner=new T.Mesh(new T.CircleGeometry(.21,32),shadow);inner.rotation.x=-Math.PI/2;inner.position.set(0,.555,.2);group.add(inner);
    box(0,.93,-.35,.42,.035,.025,m.metal);box(.25,.97,-.34,.08,.06,.045,m.gold);
   
 
  Object.assign(ctx,{width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action});
  return true;
 },
 "淋浴间": function(ctx) {
  const {T,group,mat,m,fabricMap,woodMap,ceramicMap,applyPainterMap,variant,modelName,name,id,room,parent,openFurnitureActions,openKitchenPanel,document,addWindowSun,addWindowView,addOpenCasementWindow,addWindowDressing,box,cyl,sphere,legs,restoring,toast}=ctx;
  let {width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action}=ctx;


    action=()=>openFurnitureActions('shower',id);width=1.48;depth=1.42;height=2.32;
    const glass=mat(0xc8d9d8,.12,.08);glass.transparent=true;glass.opacity=.25;glass.depthWrite=false;const frame=mat(0x9b8064,.38,.52),stone=mat(0xc9c8c0,.42);
    box(0,.12,0,1.42,.18,1.36,stone);box(0,.22,0,1.26,.045,1.2,m.cream);
    for(const x of [-.68,.68])box(x,1.15,-.55,.045,2.1,.045,frame);
    for(const z of [-.55,.62])box(.68,1.15,z,.045,2.1,.045,frame);
    box(.68,1.15,.035,.025,2.0,1.12,glass);box(0,1.15,-.55,1.35,2.0,.025,glass);
    const pipe=new T.CatmullRomCurve3([new T.Vector3(-.5,2.05,-.45),new T.Vector3(-.5,2.18,-.45),new T.Vector3(-.5,2.2,-.22)]);group.add(new T.Mesh(new T.TubeGeometry(pipe,12,.025,8,false),m.metal));
    const head=new T.Mesh(new T.CylinderGeometry(.16,.2,.055,24),m.metal);head.rotation.x=Math.PI/2;head.position.set(-.5,2.17,-.18);group.add(head);
    cyl(-.48,1.08,-.42,.055,.055,.09,m.gold,12);box(-.48,1.2,-.42,.24,.035,.035,m.metal);
   
 
  Object.assign(ctx,{width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action});
  return true;
 },
 "浴缸": function(ctx) {
  const {T,group,mat,m,fabricMap,woodMap,ceramicMap,applyPainterMap,variant,modelName,name,id,room,parent,openFurnitureActions,openKitchenPanel,document,addWindowSun,addWindowView,addOpenCasementWindow,addWindowDressing,box,cyl,sphere,legs,restoring,toast}=ctx;
  let {width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action}=ctx;


    action=()=>openFurnitureActions('bathtub',id);
    width=2.25;depth=1.12;height=.78;surfaceType='floor';surfaceY=.04;
    const enamel=mat(0xeeeae1,.22,.16),inner=mat(0xd9e2df,.28,.12),water=mat(0x9db9b7,.18,.08),brass=mat(0xb18a55,.28,.68),shadow=mat(0x8f8b82,.72);
    const profile=[new T.Vector2(0,.08),new T.Vector2(.42,.08),new T.Vector2(.55,.12),new T.Vector2(.66,.23),new T.Vector2(.73,.46),new T.Vector2(.75,.59),new T.Vector2(.73,.66),new T.Vector2(.685,.67),new T.Vector2(.65,.59),new T.Vector2(.61,.37),new T.Vector2(.5,.25),new T.Vector2(0,.25)];
    const shell=new T.Mesh(new T.LatheGeometry(profile,72),enamel);shell.scale.set(1.42,1,.72);shell.position.y=.035;shell.material.side=T.DoubleSide;group.add(shell);
    const rim=new T.Mesh(new T.TorusGeometry(.70,.042,14,80),enamel);rim.scale.set(1.42,.72,1);rim.rotation.x=Math.PI/2;rim.position.y=.70;group.add(rim);
    const innerLip=new T.Mesh(new T.TorusGeometry(.645,.012,8,72),inner);innerLip.scale.set(1.42,.72,1);innerLip.rotation.x=Math.PI/2;innerLip.position.y=.655;group.add(innerLip);
    const bathWater=new T.Mesh(new T.CircleGeometry(.52,64),water);bathWater.rotation.x=-Math.PI/2;bathWater.scale.set(1.36,.70,1);bathWater.position.set(0,.425,0);group.add(bathWater);
    const waterRim=new T.Mesh(new T.TorusGeometry(.515,.008,6,64),inner);waterRim.rotation.x=Math.PI/2;waterRim.scale.set(1.36,.70,1);waterRim.position.y=.428;group.add(waterRim);
    const drain=new T.Mesh(new T.CylinderGeometry(.075,.075,.012,32),brass);drain.position.set(-.47,.265,.02);group.add(drain);
    const drainInset=new T.Mesh(new T.CircleGeometry(.052,24),shadow);drainInset.rotation.x=-Math.PI/2;drainInset.position.set(-.47,.273,.02);group.add(drainInset);
    const overflow=new T.Mesh(new T.TorusGeometry(.055,.009,8,28),brass);overflow.position.set(.77,.49,.02);overflow.rotation.y=Math.PI/2;group.add(overflow);
    const feetMat=mat(0x8b6b43,.34,.62);
    for(const x of [-.76,.76])for(const z of [-.31,.31]){
      const stem=new T.Mesh(new T.CylinderGeometry(.045,.075,.17,16),feetMat);stem.position.set(x,.085,z);stem.rotation.z=x*.08;group.add(stem);
      const claw=new T.Mesh(new T.SphereGeometry(.09,18,12),brass);claw.scale.set(.78,.48,.72);claw.position.set(x,.035,z);group.add(claw);
    }
    const faucetPath=new T.CatmullRomCurve3([new T.Vector3(.86,.12,-.3),new T.Vector3(.86,.55,-.3),new T.Vector3(.84,.79,-.18),new T.Vector3(.68,.82,-.06),new T.Vector3(.52,.76,-.02)]);
    group.add(new T.Mesh(new T.TubeGeometry(faucetPath,32,.026,12,false),brass));
    const spout=new T.Mesh(new T.CylinderGeometry(.032,.032,.075,16),brass);spout.rotation.z=Math.PI/2;spout.position.set(.51,.755,-.02);group.add(spout);
    const hot=new T.Mesh(new T.SphereGeometry(.045,16,12),mat(0x9b4c42,.3));hot.position.set(.86,.57,-.46);group.add(hot);
    const cold=new T.Mesh(new T.SphereGeometry(.045,16,12),mat(0x718a91,.3));cold.position.set(.86,.57,-.14);group.add(cold);
   
 
  Object.assign(ctx,{width,depth,height,surfaceType,surfaceY,supportId,wallAxis,wallSide,anchor,action});
  return true;
 }
});
