(()=>{const bind=()=>{const close=document.getElementById('drawerClose');if(close&&!close.dataset.bound){close.dataset.bound='1';close.addEventListener('click',()=>{const runtime=window.ArdayDungeonBoardRuntime;runtime?.pauseBoard?.();runtime?.save?.();document.getElementById('drawer')?.classList.remove('open');document.querySelectorAll('.tool').forEach(b=>b.classList.remove('active'))})}};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind()})();






(()=>{
const {activityMeta,activityDailyLimits,shopCatalog,recipes,ingredientNames,furnitureActivities,bookCategories}=window.ArdayGameConfig;
const characterStats=window.ArdayGameConfig.characterStats||{};
const energyConfig=characterStats.energy||{};const energyEffects=energyConfig.activityEffects||{};const needDecay=characterStats.needs||{};
const $=id=>document.getElementById(id), clamp=n=>Math.max(0,Math.min(100,Math.round(n))), pad=n=>String(n).padStart(2,'0');
// Hard-isolate the footer from all room/WebGL stacking contexts.
const bubbleNodes=document.querySelectorAll('.bubble,.dialogue-pill');bubbleNodes.forEach((node,i)=>{if(i>0)node.remove()});
const navFooter=document.querySelector('footer.bottom');
if(navFooter){
 document.body.appendChild(navFooter);
 Object.assign(navFooter.style,{position:'fixed',left:'50%',right:'auto',bottom:'0',width:'min(100%, 1100px)',transform:'translateX(-50%)',zIndex:'2147483647',display:'flex',justifyContent:'space-between',alignItems:'center',padding:'8px 14px calc(8px + env(safe-area-inset-bottom))',background:'#f3e7d2',pointerEvents:'auto',isolation:'isolate',boxSizing:'border-box'});
 navFooter.querySelectorAll('button').forEach(b=>{b.style.position='relative';b.style.zIndex='2147483001';b.style.pointerEvents='auto';b.style.touchAction='manipulation'});
}
// Bind each bottom-navigation button exactly once. Previously the same
// click was handled both on document capture and on the button itself,
// causing openTab() to run twice and immediately close the newly opened panel.
document.querySelectorAll('footer.bottom .tool').forEach(button=>button.addEventListener('click',event=>{
 event.preventDefault();
 try{openTab(button.dataset.tab)}
 catch(error){console.error('Navigation failed:',error);const stage=$('stage');if(stage){let msg=stage.querySelector('.three-status');if(!msg){msg=document.createElement('div');msg.className='three-status';stage.appendChild(msg)}msg.textContent='页面操作出错：'+(error&&error.message?error.message:String(error))}}
}));

window.addEventListener('error',event=>{const stage=$('stage');if(!stage)return;let msg=stage.querySelector('.three-status');if(!msg){msg=document.createElement('div');msg.className='three-status';stage.appendChild(msg)}msg.textContent='脚本运行错误：'+(event.message||'未知错误')});
const base={gameStartedAt:Date.now(),friend:12,bored:0,hate:0,love:0,energy:72,hunger:58,clean:72,fun:58,combat:15,money:0,items:[],furniture:['窗户'],pantry:{},preferences:{},memories:[],events:[],mealPrepMisses:0,mealMissedKeys:[],statusBuffs:{},visits:0,last:Date.now(),lastTick:Date.now(),calendar:null,room:{sofa:0,window:0,table:0},activityLog:[],lastHourKey:''};
let s={...base};
let selectedCalendarDay=0,isFreshInstall=false,skipUnloadSave=false;const forceNewGameKey='arday-force-new-game-v1';try{if(localStorage.getItem(forceNewGameKey)==='1'){localStorage.removeItem('arday-save-v3');localStorage.removeItem(forceNewGameKey);isFreshInstall=true;}else{const old=JSON.parse(localStorage.getItem('arday-save-v3')||'null');if(old){s={...base,...old};if(typeof old.money!=='number')s.money=typeof old.coins==='number'?old.coins*10:30000;if(!old.testFundsV3){s.testFundsV3=true;}}else isFreshInstall=true;}}catch(e){isFreshInstall=true} delete s.coins;
s.preferences=Object.fromEntries(Object.entries(s.preferences&&typeof s.preferences==='object'?s.preferences:{}).map(([key,value])=>[key,Math.max(0,Math.min(10,Number(value)||0))]));s.preferenceUpdatedAt=Number(s.preferenceUpdatedAt)||Date.now();delete s.personality;s.memories=s.memories||[];

// Infinite-instance progression: one currency (points) powers both ranking and exchange.
s.attributes=s.attributes&&typeof s.attributes==='object'?s.attributes:{agility:15,strength:15,intelligence:15,perception:15,willpower:15};
['agility','strength','intelligence','perception','willpower'].forEach(k=>s.attributes[k]=clamp(Number(s.attributes[k]??15)));
s.combat=Math.round((s.attributes.agility+s.attributes.strength+s.attributes.intelligence+s.attributes.perception+s.attributes.willpower)/5);
if(isFreshInstall){Object.keys(s.attributes).forEach(key=>s.attributes[key]=1);s.combat=1;s.friend=0;s.bored=0;s.hate=0;s.love=0;}
s.firstPlayedAt=Number(s.firstPlayedAt)||Date.now();
// New-game furniture allowance: choose up to two items from each first-level category.
const legacyStarterFurniture=s.starterFurnitureFreeCategories&&typeof s.starterFurnitureFreeCategories==='object'&&!Array.isArray(s.starterFurnitureFreeCategories)?s.starterFurnitureFreeCategories:null;
if(s.starterFurnitureSelections&&typeof s.starterFurnitureSelections==='object'&&!Array.isArray(s.starterFurnitureSelections)){
 s.starterFurnitureSelections=Object.fromEntries(Object.entries(s.starterFurnitureSelections).map(([group,count])=>[group,Math.max(0,Math.min(2,Math.floor(Number(count)||0)))]));
}else if(isFreshInstall){s.starterFurnitureSelections={};}
else if(legacyStarterFurniture){
 const migrated={};Object.entries(legacyStarterFurniture).forEach(([key,used])=>{if(!used)return;const group=String(key).split('::')[0];migrated[group]=Math.min(2,(migrated[group]||0)+1)});
 s.starterFurnitureSelections=migrated;
}else s.starterFurnitureSelections=null;
if(!s.absenceTrackingV1){s.lastOnlineAt=Date.now();s.absenceLetterMilestones=[];s.absenceTrackingV1=true;}else{s.lastOnlineAt=Number(s.lastOnlineAt)||Date.now();s.absenceLetterMilestones=Array.isArray(s.absenceLetterMilestones)?s.absenceLetterMilestones.filter(n=>[1,3,7,14,21,30].includes(Number(n))).map(Number):[];}
s.teamRoster=Array.isArray(s.teamRoster)?s.teamRoster:[];
const starterTeammateIds=new Set(['lin','mori','qiao']);s.teamRoster=s.teamRoster.filter(member=>!starterTeammateIds.has(member.id)||member.recruited===true);
s.teamRoster.forEach(m=>{m.combat=clamp(Number(m.combat)||0);m.malice=clamp(Number(m.malice)||0)});if(s.teamRoster.length>8)s.teamRoster=s.teamRoster.slice(0,8);
s.recruitmentInvites=s.recruitmentInvites&&typeof s.recruitmentInvites==='object'?s.recruitmentInvites:{};s.factionApplications=s.factionApplications&&typeof s.factionApplications==='object'?s.factionApplications:{};s.factionMembership=s.factionMembership||null;s.factionClues=Array.isArray(s.factionClues)?s.factionClues:[];
s.organizationApplicants=s.organizationApplicants||s.guildApplicants||null;s.organizationMaterials=s.organizationMaterials||s.guildMaterials||null;s.organizationCommission=s.organizationCommission||s.guildCommission||null;delete s.guildApplicants;delete s.guildMaterials;delete s.guildCommission;
s.points=Math.max(0,Math.floor(Number(s.points)||0));s.dungeonProtection=Math.max(0,Math.min(2,Math.floor(Number(s.dungeonProtection)||0)));s.nextDungeonChanceModifier=Math.max(-.08,Math.min(.08,Number(s.nextDungeonChanceModifier)||0));s.nextDungeonDifficultyReduction=Math.max(0,Math.min(6,Number(s.nextDungeonDifficultyReduction)||0));s.nextDungeonMaliceReduction=Math.max(0,Math.min(10,Number(s.nextDungeonMaliceReduction)||0));
if(!s.leaderboardPopulationV2)s.leaderboardPopulationV2=true;
s.activeDungeon=s.activeDungeon&&s.activeDungeon.status==='active'?s.activeDungeon:null;
if(s.activeDungeon){
 const m=s.activeDungeon;m.board=m.board&&typeof m.board==='object'?m.board:{steps:0,position:0,chanceModifier:0,fatalRisk:false,flags:{},history:[],pending:null,version:3};m.mode=m.mode==='board'?'board':'classic';
 const b=m.board,oldVersion=Number(b.version)||0;if(oldVersion<2){const oldSteps=Math.max(0,Number(b.steps)||0);b.steps=Math.min(108,oldSteps*3)}
 b.steps=Math.max(0,Math.min(108,Math.floor(Number(b.steps)||0)));b.position=b.steps%36;b.chanceModifier=Math.max(-10,Math.min(10,Number(b.chanceModifier)||0));b.version=3;b.isRolling=!!b.isRolling;b.isMoving=!!b.isMoving;
 const pendingRoll=Number(b.pendingRoll);if(!b.isRolling||!Number.isInteger(pendingRoll)||pendingRoll<1||pendingRoll>6){b.isRolling=false;delete b.pendingRoll}
 const moveTarget=Number(b.moveTarget);if(!b.isMoving||!Number.isInteger(moveTarget)||moveTarget<=b.steps||moveTarget>108){b.isMoving=false;delete b.moveTarget}
 m.snapshot=m.snapshot&&typeof m.snapshot==='object'?m.snapshot:{};if(!Number.isFinite(Number(m.snapshot.playerPower)))m.snapshot.playerPower=Number(s.combat)||0;if(!Number.isFinite(Number(m.snapshot.teamPower)))m.snapshot.teamPower=0;if(!Number.isFinite(Number(m.snapshot.teamMalice)))m.snapshot.teamMalice=0;if(!Number.isFinite(Number(m.snapshot.energy)))m.snapshot.energy=Number(s.energy)||0;if(!Number.isFinite(Number(m.snapshot.hunger)))m.snapshot.hunger=Number(s.hunger)||0;if(!Number.isFinite(Number(m.snapshot.clean)))m.snapshot.clean=Number(s.clean)||0;if(!Array.isArray(m.snapshot.selected))m.snapshot.selected=[];if(!Array.isArray(m.snapshot.matchedStrangers))m.snapshot.matchedStrangers=[];
 if(m.board.missionId&&m.board.missionId!==m.id)m.board={version:3,missionId:m.id,steps:0,position:0,chanceModifier:0,fatalRisk:false,flags:{},history:[],statGains:{},pending:null,result:null};else m.board.missionId=m.id;
 m.boardChoiceMade=m.mode==='board'||!!m.boardChoiceMade;const missionStart=Number(m.startAt)||Date.now(),fallbackDeadline=Math.floor(missionStart/3600000)*3600000+3600000,deadline=Number(m.scheduleEndAt||m.endsAt)||fallbackDeadline;m.scheduleEndAt=deadline;m.endsAt=deadline;
}
s.dungeonHistory=Array.isArray(s.dungeonHistory)?s.dungeonHistory:[];
if(!Number.isFinite(Number(s.rankPoints))){const historicPoints=s.dungeonHistory.reduce((sum,result)=>sum+Math.max(0,Number(result.points)||0),0);s.rankPoints=Math.max(s.points,historicPoints+s.points)}else s.rankPoints=Math.max(0,Math.floor(Number(s.rankPoints)||0));
s.dungeonProgress=s.dungeonProgress&&typeof s.dungeonProgress==='object'?s.dungeonProgress:{};
s.dungeonCycleStartedAt=Number(s.dungeonCycleStartedAt)||Number(s.lastDungeonAt)||Date.now();s.nextDungeonDueAt=Number(s.nextDungeonDueAt)||((Number(s.lastDungeonAt)||s.dungeonCycleStartedAt)+7*86400000);
s.dungeonUnlocks=Array.isArray(s.dungeonUnlocks)?s.dungeonUnlocks:['F'];
const {DUNGEON_TIERS,DUNGEON_CLEAR_REQUIREMENTS,DUNGEON_BASE_REWARD}=window.ArdayDungeonData;
function highestUnlockedDungeonIndex(){return Math.max(0,...(s.dungeonUnlocks||['F']).map(t=>DUNGEON_TIERS.indexOf(t)).filter(i=>i>=0))}
function highestUnlockedDungeonTier(){return DUNGEON_TIERS[highestUnlockedDungeonIndex()]}
function dungeonTierIndex(t){return Math.max(0,DUNGEON_TIERS.indexOf(t||'F'))}
s.marketRefresh=s.marketRefresh&&typeof s.marketRefresh==='object'?s.marketRefresh:{day:'',count:0};
s.recruitmentCandidates=Array.isArray(s.recruitmentCandidates)?s.recruitmentCandidates:[];s.recruitmentMarketDay=String(s.recruitmentMarketDay||'');
s.leaderboardSeasonStartAt=Number(s.leaderboardSeasonStartAt)||Date.now();
s.teamRoster.forEach(m=>{if(!DUNGEON_TIERS.includes(m.maxTier))m.maxTier=highestUnlockedDungeonTier()});

s.dungeonStats=s.dungeonStats&&typeof s.dungeonStats==='object'?s.dungeonStats:{};
if(!s.dungeonStats.migrated){
 s.dungeonStats.byTier={};
 DUNGEON_TIERS.forEach(t=>s.dungeonStats.byTier[t]={attempts:0,clears:0,ratings:{},recent:[]});
 (s.dungeonHistory||[]).forEach(r=>{const x=s.dungeonStats.byTier[r.tier];if(!x)return;x.attempts++;if(r.success)x.clears++;x.ratings[r.rating]=(x.ratings[r.rating]||0)+1;x.recent.push({rating:r.rating,success:!!r.success,at:r.at||Date.now()})});
 DUNGEON_TIERS.forEach(t=>s.dungeonStats.byTier[t].recent=s.dungeonStats.byTier[t].recent.slice(-8));
 s.dungeonStats.migrated=true;
}
function recordDungeonStat(result){
 const all=s.dungeonStats.byTier||(s.dungeonStats.byTier={});
 const x=all[result.tier]||(all[result.tier]={attempts:0,clears:0,ratings:{},recent:[]});
 x.attempts++;if(result.success)x.clears++;x.ratings[result.rating]=(x.ratings[result.rating]||0)+1;
 x.recent=Array.isArray(x.recent)?x.recent:[];x.recent.unshift({rating:result.rating,success:!!result.success,at:result.at});x.recent=x.recent.slice(0,8);
}
function dungeonUnlocked(tier){return tier==='F'||DUNGEON_TIERS.indexOf(tier)<=DUNGEON_TIERS.findIndex(x=>x==='F')||s.dungeonUnlocks.includes(tier)}
function refreshDungeonUnlocks(){
 DUNGEON_TIERS.forEach((tier,index)=>{if(index===0)return;const previous=DUNGEON_TIERS[index-1],needed=DUNGEON_CLEAR_REQUIREMENTS[tier]||0;if((Number(s.dungeonProgress[previous])||0)>=needed&&!s.dungeonUnlocks.includes(tier))s.dungeonUnlocks.push(tier)});
}
refreshDungeonUnlocks();
s.mealPrepMisses=Math.max(0,Number(s.mealPrepMisses)||0);s.mealMissedKeys=Array.isArray(s.mealMissedKeys)?s.mealMissedKeys:[];s.statusBuffs=s.statusBuffs&&typeof s.statusBuffs==='object'?s.statusBuffs:{};if(s.statusBuffs.depressed?.active&&s.statusBuffs.joyful?.active){const joyful=s.statusBuffs.joyful;s.statusBuffs.joyful={...joyful,active:false,since:0,nextEffectAt:0}}s.gameStartedAt=Number(s.gameStartedAt)||Date.now();if(s.introNarrationCompleted&&!Number(s.lastPlayerInteractionAt))s.lastPlayerInteractionAt=Date.now();if(isFreshInstall){s.energy=18;s.hunger=18;s.clean=18;s.fun=18;s.statusBuffs.fatal={active:true,since:Date.now(),nextEffectAt:Date.now()+12*3600000};s.introStage='awaiting-first-aid';}delete s.attach;delete s.roomCondition;s.events=(s.events||[]).filter(event=>event&&(['arday-letter','shared-goal-proposal','life-memory','life-evening','relationship-conflict','daily','autonomous','long','system-action'].includes(event.type)||event.category==='letter'||event.category==='system')).map(event=>({...event,category:['arday-letter','shared-goal-proposal','life-memory','life-evening'].includes(event.type)||event.category==='letter'?'letter':'system'})).filter(event=>event.title!=='新的一天');
s.events=s.events.filter(event=>!(event.type==='shared-goal-proposal'&&event.goalId==='outing'));
if(!s.windowOnlyOutingMigrationV1){
 Object.values(s.calendar?.days||{}).forEach(day=>(Array.isArray(day)?day:[]).forEach(event=>{
  if(event?.activity!=='walk')return;
  event.activity='idle';event.title='自由时间';event.kind='free';event.withPlayer=false;
  delete event.furnitureId;delete event.anchor;delete event.room;
 }));
 if(s.currentActivity==='walk'){s.currentActivity='idle';s.currentActivityAnchor=null;s.currentActivityRoom='living';s.currentActivityFurnitureId=null}
 if(s.preferences&&typeof s.preferences==='object')delete s.preferences.walk;
 s.windowOnlyOutingMigrationV1=true;
}if(s.sharedGoal?.id==='room')s.sharedGoal=null;
// Preserve legacy furniture data during schema upgrades. These version flags
// must never be used as a reason to clear player-owned or placed objects.

// One-time migration into canonical entity collections.
const legacyItems=Array.isArray(s.items)?s.items:[];
const legacyOwned=Array.isArray(s.ownedFurniture)?s.ownedFurniture:[];
const legacyPlaced=Array.isArray(s.placedFurniture)?s.placedFurniture:[];
// Remove obsolete placeholder rewards from old saves without touching narrative memories,
// valid dungeon supplies, furniture, or any other owned inventory.
const isPlaceholderDungeonItem=item=>{
 const name=String(typeof item==='string'?item:item?.name||'').trim();
 const itemId=String(item&&typeof item==='object'?item.itemId||'':'');
 return /^(?:异常结晶|记忆碎片|异常核心|记忆残片|未知结晶|未知碎片)/u.test(name)
  ||/^(?:anomaly[-_]?crystal|memory[-_]?(?:shard|fragment)|unknown[-_]?(?:crystal|fragment))$/i.test(itemId);
};
const legacyEntity=(name,kind,index)=>{const parts=name.split('·');return {id:'inv-'+kind+'-legacy-'+index,name,kind,itemId:kind==='furniture'?parts.shift().trim():name,variant:kind==='furniture'?parts.join('·').trim():''}};
const migratedInventory=[
 ...legacyItems.filter(name=>typeof name==='string'&&!isPlaceholderDungeonItem(name)&&!['一本旧书','旧书','陶杯','唱片','修理工具','点心'].includes(name)).map((name,index)=>legacyEntity(name,'food',index)),
 ...legacyOwned.filter(name=>typeof name==='string'&&!isPlaceholderDungeonItem(name)&&name!=='点心').map((name,index)=>legacyEntity(name,name.startsWith('成品食物·')?'food':'furniture',index))
];
if(!Array.isArray(s.inventory)||(!s.inventory.length&&migratedInventory.length))s.inventory=migratedInventory;
else s.inventory=s.inventory.filter(item=>item&&typeof item==='object'&&typeof item.id==='string'&&typeof item.name==='string'&&item.name!=='点心'&&!isPlaceholderDungeonItem(item));
s.inventory.forEach(item=>{if(!item||typeof item!=='object')return;const parts=item.name.split('·');if(!item.itemId)item.itemId=item.kind==='furniture'?parts.shift().trim():item.name;if(item.variant==null)item.variant=item.kind==='furniture'?parts.join('·').trim():'';if(item.name.startsWith('成品食物·')){if(!Number.isFinite(Number(item.expiresAt))){item.createdAt=Number(item.createdAt)||Date.now();item.expiresAt=item.createdAt+6*3600000}if(!item.preparedBy)item.preparedBy='player'}});
const migratedPlaced=legacyPlaced.filter(item=>item&&typeof item==='object'&&(typeof item.name==='string'||typeof item.itemId==='string'||typeof item.furnitureId==='string')&&!isPlaceholderDungeonItem(item)).map((item,index)=>{
 const kind=item.kind||(String(item.name||'').startsWith('成品食物·')?'food':'furniture');
 const baseName=String(item.name||item.itemId||item.furnitureId||'').trim();
 const name=kind==='furniture'&&item.variant&&!baseName.includes('·')?baseName+'·'+String(item.variant):baseName;
 const parts=name.split('·');
 return {...item,id:item.id||'legacy-placed-'+(item.room||'unknown')+'-'+index,name,kind,itemId:item.itemId||(kind==='furniture'?parts.shift().trim():name),variant:item.variant??(kind==='furniture'?parts.join('·').trim():'')};
});
const currentPlaced=Array.isArray(s.placed)?s.placed:[];
// Merge every legacy placed-furniture record into the canonical collection.
// The previous empty-array-only migration silently discarded legacy desks,
// tables and doors whenever even one newer placed record already existed.
const mergedPlacedById=new Map();
[...migratedPlaced,...currentPlaced].forEach((item,index)=>{
 if(!item||typeof item!=='object')return;
 const id=String(item.id||'legacy-placed-merged-'+index);
 const previous=mergedPlacedById.get(id)||{};
 mergedPlacedById.set(id,{...item,...previous,...item,id});
});
s.placed=Array.from(mergedPlacedById.values()).filter(item=>item.name!=='点心'&&!isPlaceholderDungeonItem(item));
// The old furniture list described built-in scene fixtures, not owned inventory.
const legacySceneFurniture=Array.isArray(s.furniture)?s.furniture:base.furniture.slice();
legacySceneFurniture.filter(name=>typeof name==='string'&&(name==='窗户'||name.includes('门'))).forEach((legacyName,index)=>{
 const name=legacyName.includes('门')&&!legacyName.startsWith('门')?'门·'+legacyName:legacyName;
 if(s.placed.some(item=>item?.name===name&&item.kind==='scene'))return;
 const room=['冰箱','灶台','水槽'].includes(name)?'kitchen':'living';
 s.placed.push({id:'scene-default-'+index,name,room,kind:'scene'});
});
delete s.items;delete s.ownedFurniture;delete s.placedFurniture;delete s.furniture;

s.furnitureLayout=s.furnitureLayout&&typeof s.furnitureLayout==='object'?s.furnitureLayout:{};
s.roomPositions=s.roomPositions&&typeof s.roomPositions==='object'?s.roomPositions:{};
for(const roomName of ['living','bedroom','kitchen']){
 s.furnitureLayout[roomName]=s.furnitureLayout[roomName]&&typeof s.furnitureLayout[roomName]==='object'?s.furnitureLayout[roomName]:{};
 s.roomPositions[roomName]=s.roomPositions[roomName]&&typeof s.roomPositions[roomName]==='object'?s.roomPositions[roomName]:{};
 // Import legacy transforms for static scene objects into canonical placed entities.
 for(const [id,transform] of Object.entries(s.furnitureLayout[roomName])){
  if(s.placed.some(item=>item?.id===id))continue;
  s.placed.push({id,name:id,room:roomName,kind:'scene',...(transform&&typeof transform==='object'?transform:{})});
 }
 for(const [id,position] of Object.entries(s.roomPositions[roomName])){
  if(s.placed.some(item=>item?.id===id))continue;
  if(Array.isArray(position))s.placed.push({id,name:id,room:roomName,kind:'scene',x:Number(position[0])||0,y:0,z:Number(position[1])||0,rotation:0});
 }
}
delete s.furnitureLayout;delete s.roomPositions;
s.placed.forEach((item,index)=>{
 if(!item||typeof item!=='object')return;
 if(item.name?.startsWith('成品食物·')&&!item.preparedBy)item.preparedBy='player';
 if(typeof item.name!=='string'||!item.name.trim()){
  const legacyName=String(item.itemId||item.furnitureId||'').trim();
  if(legacyName)item.name=item.kind==='furniture'&&item.variant?legacyName+'·'+String(item.variant):legacyName;
 }
 if(typeof item.name!=='string'||!item.name.trim())return;
 if(!item.id)item.id='legacy-placed-'+(item.room||'unknown')+'-'+index;
 const parts=item.name.split('·');if(!item.kind)item.kind=item.name.startsWith('成品食物·')?'food':'furniture';if(!item.itemId)item.itemId=item.kind==='furniture'?parts.shift().trim():item.name;if(item.variant==null)item.variant=item.kind==='furniture'?parts.join('·').trim():'';
 if(!['living','bedroom','kitchen','bathroom'].includes(item.room))item.room='living';
 if(!Number.isFinite(Number(item.x)))item.x=0;
 if(!Number.isFinite(Number(item.y)))item.y=0;
 if(!Number.isFinite(Number(item.z)))item.z=0;
 if(!Number.isFinite(Number(item.rotation)))item.rotation=0;if(item.name.startsWith('成品食物·')&&!Number.isFinite(Number(item.expiresAt))){item.createdAt=Number(item.createdAt)||Date.now();item.expiresAt=item.createdAt+6*3600000}
});
// Remove obsolete built-in starter props from existing saves, then install the single ceiling fixture.
s.placed=(s.placed||[]).filter(item=>!(item?.kind==='scene'&&String(item.id||'').startsWith('scene-default-')&&['茶几','植物','盆栽','冰箱','灶台','水槽','吊灯'].includes(item.name)));
if(!s.placed.some(item=>item?.id==='scene-default-ceiling-light'))s.placed.push({id:'scene-default-ceiling-light',name:'吊灯',room:'living',kind:'scene',x:0,y:4.45,z:0,rotation:0});
s.starterSceneLayoutVersion=3;
s.furnitureCatalogVersion=Math.max(2,Number(s.furnitureCatalogVersion)||0);
s.roomFurnishingMigration=Math.max(1,Number(s.roomFurnishingMigration)||0);
// Room finishes are independent per room. Migrate the former shared wallpaper
// once, preserving each room's existing floor selection.
s.roomFinishes=s.roomFinishes&&typeof s.roomFinishes==='object'?s.roomFinishes:{};
const privateRoomKeys=['bedroom','kitchen','bathroom'];
if(!s.roomUnlockMigrationV1){s.roomUnlocks=isFreshInstall?{living:true,bedroom:false,kitchen:false,bathroom:false}:{living:true,bedroom:true,kitchen:true,bathroom:true};s.roomUnlockMigrationV1=true}else{s.roomUnlocks=s.roomUnlocks&&typeof s.roomUnlocks==='object'?s.roomUnlocks:{};s.roomUnlocks.living=true;privateRoomKeys.forEach(key=>s.roomUnlocks[key]=!!s.roomUnlocks[key])}
s.roomUnlockReceipts=s.roomUnlockReceipts&&typeof s.roomUnlockReceipts==='object'?s.roomUnlockReceipts:{};
// V1 treated every legacy save as fully unlocked, which bypassed the paid-door flow.
// V2 retains rooms already furnished by the player and any recorded paid unlocks,
// while returning unused private rooms to the locked state.
if(!s.roomUnlockMigrationV2){
 const previouslyUsedRooms=new Set((s.placed||[]).filter(record=>privateRoomKeys.includes(record?.room)&&!String(record?.name||'').includes('门')&&!String(record?.id||'').startsWith('default-door-')).map(record=>record.room));
 s.roomUnlocks={living:true,bedroom:false,kitchen:false,bathroom:false};
 privateRoomKeys.forEach(key=>{s.roomUnlocks[key]=!!s.roomUnlockReceipts[key]||previouslyUsedRooms.has(key)});
 s.roomUnlockMigrationV2=true;
}
const legacySharedWallpaper=typeof s.roomFinishes.wallpaper==='string'?s.roomFinishes.wallpaper:null;
for(const roomName of ['living','bedroom','kitchen','bathroom']){
 const finish=s.roomFinishes[roomName]&&typeof s.roomFinishes[roomName]==='object'?s.roomFinishes[roomName]:{};
 finish.floor=typeof finish.floor==='string'&&finish.floor.startsWith('buy-floor-')?finish.floor:'buy-floor-oak-plank';
 finish.wallpaper=typeof finish.wallpaper==='string'&&finish.wallpaper.startsWith('buy-wallpaper-')?finish.wallpaper:(legacySharedWallpaper||'buy-wallpaper-warm-white');
 s.roomFinishes[roomName]=finish;
}
delete s.roomFinishes.wallpaper;
s.unlockedFloorFinishes=Array.isArray(s.unlockedFloorFinishes)?[...new Set(s.unlockedFloorFinishes.filter(id=>typeof id==='string'&&id.startsWith('buy-floor-')) )]:[];
Object.values(s.roomFinishes||{}).forEach(finish=>{const id=finish?.floor;if(typeof id==='string'&&id.startsWith('buy-floor-')&&!s.unlockedFloorFinishes.includes(id))s.unlockedFloorFinishes.push(id)});
 // Collapse legacy scene-window aliases into the one canonical wall object per room.
 // Keeping both records would recreate the old opening after the visible window had moved.
const builtInWindowSpecs=[
 {room:'living',id:'living-window',name:'客厅窗户'},
 {room:'bedroom',id:'bedroom-window',name:'卧室窗户'},
 {room:'kitchen',id:'kitchen-window',name:'厨房窗户'}
];
for(const spec of builtInWindowSpecs){
 const legacy=(s.placed||[]).filter(record=>record&&record.room===spec.room&&record.id!==spec.id&&(record.name==='窗户'||(record.kind==='scene'&&/窗/.test(String(record.name||'')))));
 const canonical=(s.placed||[]).find(record=>record?.id===spec.id);
 if(!canonical&&legacy.length){
  const source=legacy.find(record=>Number.isFinite(Number(record.wallOffset)))||legacy[0];
  source.id=spec.id;source.name=spec.name;source.itemId=spec.name;source.variant='';source.kind='scene';
  if(!Number.isFinite(Number(source.width))||Number(source.width)<.6)source.width=2.2;
  if(!Number.isFinite(Number(source.depth))||Number(source.depth)<.05)source.depth=.2;
 }
 const keepId=canonical?.id||spec.id;
 s.placed=(s.placed||[]).filter(record=>!legacy.includes(record)||record.id===keepId);
}
 // Canonical architectural data is migrated after legacy furniture/room normalization.
window.ArdayHouseData?.migrate(s);
s.pantry=s.pantry&&typeof s.pantry==='object'?s.pantry:{};if(isFreshInstall)s.pantry={};Object.keys(ingredientNames).forEach(key=>{if(!Number.isFinite(Number(s.pantry[key])))s.pantry[key]=0});s.unlockedRecipes=Array.isArray(s.unlockedRecipes)?s.unlockedRecipes:['eggRice','tomatoEgg','vegetableSoup'];s.readingBooks=Array.isArray(s.readingBooks)?[...new Set(s.readingBooks.filter(id=>typeof id==='string'&&id.startsWith('buy-reading-')))]:[];s.room=s.room||{sofa:0,window:0,table:0};s.activityLog=s.activityLog||[];s.revealedTraits=s.revealedTraits||[];
s.jobApplications=s.jobApplications||{};
s.interactionAttempts=s.interactionAttempts&&typeof s.interactionAttempts==='object'?s.interactionAttempts:{};
s.dailyChanceAttempts=s.dailyChanceAttempts&&typeof s.dailyChanceAttempts==='object'?s.dailyChanceAttempts:{};
s.dailyGuildReferralAttempts=s.dailyGuildReferralAttempts&&typeof s.dailyGuildReferralAttempts==='object'?s.dailyGuildReferralAttempts:{day:'',count:0};
s.activeInteraction=s.activeInteraction&&typeof s.activeInteraction==='object'?s.activeInteraction:null;
const statKeys=['friend','bored','hate','love','energy','hunger','clean','fun','combat'];
const scheduleEngine=window.ArdayScheduleEngine.create({state:s,furnitureActivities,activityMeta,activityDailyLimits,furnitureKindForPlaced,furnitureRequirementAvailable,hasCookableRecipe,eventAt,writeBlockForKey,renderCalendar,getStage:()=>$('stage'),normalizeActivity});
const {decayActivityPreferences,recordActivityPreference,activityPreferenceScore,furnitureSatisfiesRequirement,hasAutonomyFurniture,autonomousFurnitureOptions,chooseAutonomousActivity,scheduledFurnitureIsValid,resolveScheduledActivity}=scheduleEngine;
function save(){s.last=Date.now();save.lastError='';try{window.ArdayHouseData?.sync(s);if(localStorage.getItem(forceNewGameKey)==='1')return true;localStorage.setItem('arday-save-v3',JSON.stringify(s));return true}catch(e){save.lastError=e?.name==='QuotaExceededError'?'存储空间不足':'存档写入失败';console.error('Arday save failed:',e);return false}}
function dailyChanceAttemptCount(at=Date.now()){const day=keyAt(at),record=s.dailyChanceAttempts||{};return record.day===day?Math.max(0,Math.floor(Number(record.count)||0)):0}
function canMakeDailyChanceAttempt(at=Date.now()){return dailyChanceAttemptCount(at)<2}
function consumeDailyChanceAttempt(label='概率判定',at=Date.now()){if(!canMakeDailyChanceAttempt(at)){toast('今天的申请与概率判定次数已用完（每日最多 2 次）');return false}s.dailyChanceAttempts={day:keyAt(at),count:dailyChanceAttemptCount(at)+1,lastLabel:String(label),lastAt:at};save();return true}
function dailyQuotaCount(field,at=Date.now()){const day=keyAt(at),record=s[field]||{};return record.day===day?Math.max(0,Math.floor(Number(record.count)||0)):0}
function canUseDailyQuota(field,at=Date.now()){return dailyQuotaCount(field,at)<2}
function consumeDailyQuota(field,label,at=Date.now()){if(!canUseDailyQuota(field,at)){toast('今日'+label+'次数已用完（每日最多 2 次）');return false}s[field]={day:keyAt(at),count:dailyQuotaCount(field,at)+1,lastLabel:String(label),lastAt:at};save();return true}
function dailyJobApplicationCount(at=Date.now()){return dailyQuotaCount('dailyJobApplicationAttempts',at)}
function canMakeDailyJobApplication(at=Date.now()){return canUseDailyQuota('dailyJobApplicationAttempts',at)}
function consumeDailyJobApplication(at=Date.now()){return consumeDailyQuota('dailyJobApplicationAttempts','社会职业申请',at)}
function dailyFactionApplicationCount(at=Date.now()){return dailyQuotaCount('dailyFactionApplicationAttempts',at)}
function canMakeDailyFactionApplication(at=Date.now()){return canUseDailyQuota('dailyFactionApplicationAttempts',at)}
function consumeDailyFactionApplication(at=Date.now()){return consumeDailyQuota('dailyFactionApplicationAttempts','公会申请',at)}
function dailyTeammateRecruitmentCount(at=Date.now()){return dailyQuotaCount('dailyTeammateRecruitmentAttempts',at)}
function canMakeDailyTeammateRecruitment(at=Date.now()){return canUseDailyQuota('dailyTeammateRecruitmentAttempts',at)}
function consumeDailyTeammateRecruitment(label='队友招募',at=Date.now()){return consumeDailyQuota('dailyTeammateRecruitmentAttempts',label,at)}
function dailyGuildReferralCount(at=Date.now()){return dailyTeammateRecruitmentCount(at)}
function canMakeDailyGuildReferral(at=Date.now()){return canMakeDailyTeammateRecruitment(at)}
function consumeDailyGuildReferral(label='成员引荐',at=Date.now()){return consumeDailyTeammateRecruitment(label,at)}
function grantPoints(amount){const value=Math.max(0,Math.floor(Number(amount)||0));if(!value)return 0;s.points=(Number(s.points)||0)+value;s.rankPoints=(Number(s.rankPoints)||0)+value;return value}
function applyBureauDailyGrant(at=Date.now()){
 if(s.factionMembership!=='anomaly-bureau'||!s.lastDungeonResult)return 0;
 const today=keyAt(at);if(s.bureauGrantDate===today)return 0;
 const amount=Math.floor(Math.max(0,Number(s.lastDungeonResult.points)||0)*.4);
 s.bureauGrantDate=today;s.bureauGrantAmount=amount;
 if(amount>0){grantPoints(amount);addEvent('管理局每日拨款','根据上一次副本结算，管理局发放 '+amount+' 积分（结算积分的 40%）。','daily')}
 save();return amount;
}
function render(){applyDungeonDeadlinePenalty();applyBureauDailyGrant();statKeys.forEach(k=>{let v=$(k+'V'),b=$(k+'B');if(v)v.textContent=['friend','bored','hate','love'].includes(k)?Math.floor(Number(s[k])||0):Math.round(Number(s[k])||0);if(b)b.style.width=(Number(s[k])||0)+'%'});const cp=$('combatPowerV');if(cp)cp.textContent=String(Math.round(Number(s.combat)||0));const ca=$('combatAttributes');if(ca)ca.innerHTML=[['agility','敏捷'],['strength','力量'],['intelligence','智力'],['perception','感知'],['willpower','意志']].map(([k,n])=>{const value=Math.max(0,Math.min(100,Number(s.attributes[k])||0));return '<div class="stat combat-attribute"><label>'+n+'</label><b>'+Math.round(value)+'</b><div class="meter"><i style="width:'+value+'%"></i></div></div>'}).join('');updateStatusBuffs(Date.now());renderStatusTags();renderCurrentSchedulePeek();updateDungeonCountdown();let d=$('date');if(d)d.textContent=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'})+' · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});if(typeof refreshTopActions==='function')refreshTopActions();}
function renderCurrentSchedulePeek(){
 const node=$('currentSchedulePeek');if(!node)return;
 const now=new Date();ensureScheduleAt(now);
 const hourStart=new Date(now);hourStart.setMinutes(0,0,0);
 const pad=n=>String(n).padStart(2,'0');
 const esc=value=>String(value||'').replace(/[&<>\"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]));
 const rows=[0,1,2].map(offset=>{
  const time=new Date(hourStart.getTime()+offset*3600000),key=dayKey(time),hour=time.getHours(),ev=eventAt(key,hour);
  const activity=ev?.activity||(offset===0?s.currentActivity:'idle')||'idle';
  const title=ev?.title||activityLabel(activity)||'自由时间';
  const label=offset===0?'现在':('+'+offset+' 小时');
  return '<div class="current-schedule-item '+(offset===0?'is-current':'')+'"><div class="current-schedule-time"><b>'+label+'</b><small>'+pad(hour)+':00</small></div><strong>'+esc(title)+'</strong></div>';
 }).join('');
 node.innerHTML=rows;
}
function renderStatusTags(){const emotion=$('emotionStatuses'),survival=$('survivalStatuses');const tags=[];if(s.statusBuffs?.depressed?.active)tags.push({group:'emotion',label:'沮丧',kind:'depressed'});if(s.statusBuffs?.lonely?.active)tags.push({group:'emotion',label:'孤独',kind:'lonely'});if(s.statusBuffs?.insomnia?.active)tags.push({group:'emotion',label:'失眠',kind:'insomnia'});if(s.statusBuffs?.joyful?.active)tags.push({group:'emotion',label:'愉悦',kind:'joyful'});if(s.statusBuffs?.sick?.active)tags.push({group:'survival',label:'生病',kind:'sick'});if(s.statusBuffs?.starving?.active)tags.push({group:'survival',label:'饥饿',kind:'starving'});if(s.statusBuffs?.fatigued?.active)tags.push({group:'survival',label:'疲惫',kind:'fatigued'});if(s.statusBuffs?.fatal?.active)tags.push({group:'survival',label:'濒死',kind:'fatal'});const draw=(node,group)=>{if(!node)return;const items=tags.filter(tag=>tag.group===group);node.innerHTML=items.map(tag=>'<span class="status-tag '+tag.kind+'">'+tag.label+'</span>').join('')};draw(emotion,'emotion');draw(survival,'survival');}
let dialogueTimer=null;
function say(t,type='character'){const b=$('dialogue');if(!b)return;document.querySelectorAll('.bubble,.dialogue-pill').forEach(node=>{if(node!==b)node.remove()});const raw=String(t||'');const message=type==='system'?raw:type==='player'?'你：'+raw:'“'+raw+'”';b.textContent=message;Object.assign(b.style,{display:'block',position:'absolute',left:type==='player'?'auto':'50%',right:type==='player'?'12px':'auto',top:'12px',zIndex:'45',transform:type==='player'?'none':'translateX(-50%)',maxWidth:'min(72%,380px)',padding:'8px 14px',background:type==='player'?'#f0e6d8':'#fff9edee',border:'1px solid #e0ceb3',borderRadius:type==='player'?'15px 15px 5px 15px':'15px 15px 15px 5px',color:'#514334',fontSize:'12px',lineHeight:'1.55',textAlign:'center',boxShadow:'0 5px 16px #493a2926',pointerEvents:'none',opacity:'1',animation:'none'});clearTimeout(dialogueTimer);if(s.introStage&&s.introStage!=='complete'){dialogueTimer=null}else{dialogueTimer=setTimeout(()=>{if(b.textContent===message)b.style.display='none'},20000)}}
function saySystem(t){say(t,'system')}
function armIntroDialogueAdvance(callback){
 const bubble=$('dialogue');if(!bubble)return;
 bubble.classList.add('intro-advance-ready');
 bubble._introAdvance=callback;
 bubble.style.pointerEvents='auto';bubble.style.cursor='pointer';bubble.style.touchAction='manipulation';
 bubble.setAttribute('role','button');bubble.setAttribute('aria-label','点击继续');
}
document.addEventListener('click',event=>{
 const bubble=event.target?.closest?.('#dialogue');
 if(!bubble||!bubble._introAdvance)return;
 const advance=bubble._introAdvance;bubble._introAdvance=null;
 event.preventDefault();event.stopPropagation();advance();
},true);
function toast(t,tone){const node=$('toast'),message=String(t??'');const inferredTone=tone||(/(?:不足|失败|不存在|无法|不能|尚未|已满|未完成|未解锁|未满足|未通过|不支持|不够|已达上限|冷却中|暂不可|错误|重新选择|已损坏|没有合适)/.test(message)?'error':'success');node.textContent=message;node.dataset.tone=inferredTone;node.setAttribute('role',inferredTone==='error'?'alert':'status');node.setAttribute('aria-live',inferredTone==='error'?'assertive':'polite');node.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>node.classList.remove('show'),message.length>42?4200:2200)}
function remember(type,text,weight=1){s.memories.push({type,text,at:Date.now(),weight});if(s.memories.length>40)s.memories.shift()}
function change(delta){Object.entries(delta).forEach(([k,v])=>{if(k in s)s[k]=Math.max(0,Math.min(100,(Number(s[k])||0)+Number(v||0)))})}
function dayAnchor(){return dayAnchorAt(Date.now())}
function dayKey(value){const d=value instanceof Date?value:new Date(value);if(Number.isNaN(d.getTime()))throw new TypeError('dayKey expects a valid Date or timestamp');return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function plusDays(d,n){let x=new Date(d);x.setDate(x.getDate()+n);return x}
function dayLabel(d){return d.toLocaleDateString('zh-CN',{month:'numeric',day:'numeric',weekday:'short'})}
function eventAt(key,h){return (s.calendar?.days?.[key]||[]).find(e=>h>=e.start&&h<e.end)}
function has(item){const matches=name=>name===item||name.startsWith(item+'·');return s.inventory.some(x=>matches(x.name))||(s.placed||[]).some(x=>typeof x.name==='string'&&matches(x.name))}
function hasPlaced(item){const matches=name=>name===item||name.startsWith(item+'·');return (s.placed||[]).some(x=>typeof x.name==='string'&&matches(x.name))}
function eventCategory(e){if(e?.category)return e.category;const type=e?.type||'daily';if(['arday-letter','shared-goal-proposal','life-memory','life-evening','relationship-conflict'].includes(type))return 'letter';if(type==='player-action')return 'player';return 'system'}
function addEvent(title,detail,type='daily',choices=[]){const letterType=['arday-letter','shared-goal-proposal','life-memory','life-evening','relationship-conflict'].includes(type),systemType=['daily','autonomous','long','system-action'].includes(type);if(!letterType&&!systemType)return null;const e={id:Date.now()+Math.random(),title,detail,type,category:letterType?'letter':'system',choices,created:Date.now(),status:'open'};s.events.unshift(e);s.events=s.events.slice(0,30);return e}
function completeEvent(e,choice){e.status='resolved';e.choice=choice;remember('event',e.title+'：'+choice,2)}








const tabs={'物品':[],'商店':[]};

let shopCategory='食物食材';let shopBookType='菜谱';let shopDungeonType='增益类';
let inventoryCategory='全部';
let inventoryRecycleMode=false;
let inventoryGrid=null;
let shopFurnitureGroup='建筑类';
let shopFurnitureType='窗';
const bookCoverPalettes=[['#263b4a','#e8ddc9','#bf805f'],['#d9c8ae','#354653','#a75f49'],['#35433d','#e8dfca','#c5a36c'],['#d9d2c4','#26394a','#a35d45'],['#433b48','#e8d8c0','#c18a67'],['#d8c3a7','#3e4a50','#7d8b79'],['#283e49','#e8dfcf','#bd7658'],['#e2d6c2','#4b4140','#a86c51']];
const bookCoverMarkup=(id,label)=>{
 const seed=[...String(id)].reduce((sum,char)=>sum+char.charCodeAt(0),0),palette=bookCoverPalettes[seed%bookCoverPalettes.length],initials=(String(label).match(/[A-Z]/g)||[]).slice(0,3).join('')||'A',motif=seed%4;
 const art=[
  '<circle cx="94" cy="46" r="30" fill="'+palette[2]+'" opacity=".92"/><circle cx="94" cy="46" r="18" fill="none" stroke="'+palette[1]+'" stroke-width="1.2"/><path d="M18 118L118 18M18 132L132 18" stroke="'+palette[1]+'" stroke-width="1" opacity=".65"/>',
  '<path d="M18 24L132 24L75 116Z" fill="'+palette[2]+'" opacity=".9"/><path d="M18 24L75 116L132 24M18 42L132 42M32 24L32 105" fill="none" stroke="'+palette[1]+'" stroke-width="1.2"/>',
  '<rect x="18" y="25" width="112" height="78" fill="none" stroke="'+palette[1]+'" stroke-width="1.2"/><path d="M18 103L74 47L130 103M18 78L55 41L93 78" fill="none" stroke="'+palette[2]+'" stroke-width="7"/><circle cx="112" cy="43" r="8" fill="'+palette[2]+'"/>',
  '<path d="M74 18C112 18 132 42 132 70C132 100 109 119 74 119C39 119 16 100 16 70C16 42 38 18 74 18Z" fill="none" stroke="'+palette[2]+'" stroke-width="8"/><path d="M74 18V119M16 70H132" stroke="'+palette[1]+'" stroke-width="1.2"/>'
 ][motif];
 return '<span class="shop-book-cover" aria-hidden="true"><svg viewBox="0 0 148 176" focusable="false"><rect width="148" height="176" fill="'+palette[0]+'"/><path d="M8 8V168" stroke="'+palette[1]+'" stroke-width="1" opacity=".45"/>'+art+'<text x="18" y="145" fill="'+palette[1]+'" font-family="Georgia,serif" font-size="21" letter-spacing="1">'+initials+'</text><path d="M18 153H130" stroke="'+palette[2]+'" stroke-width="2"/><text x="18" y="164" fill="'+palette[1]+'" font-family="Arial,sans-serif" font-size="5" letter-spacing="1.4">ARDAY ACADEMIC</text></svg></span>';
};
const furnitureNameById={'buy-furniture-television':'电视','buy-furniture-record-player':'唱片机','buy-furniture-rug-persian':'地毯·波斯绛红','buy-furniture-rug-checker':'地毯·奶油棋盘','buy-furniture-rug-sea':'地毯·海盐蓝','buy-kitchen-stove-enamel':'灶台·复古珐琅','buy-kitchen-stove-steel':'灶台·不锈钢','buy-kitchen-stove-cream':'灶台·奶油陶瓷','buy-furniture-sofa-linen':'沙发·亚麻燕麦','buy-furniture-sofa-blue':'沙发·雾蓝绒布','buy-furniture-rug':'地毯','buy-furniture-sofa':'沙发·复古高背','buy-furniture-art':'壁画','buy-furniture-divider':'隔断','buy-furniture-palm':'棕榈树绿植','buy-furniture-bookshelf':'书架·开放格架','buy-furniture-bookshelf-glass':'书架·玻璃门书柜','buy-furniture-desk':'书桌·经典书桌','buy-furniture-desk-drawer':'书桌·抽屉工作台','buy-furniture-chair':'椅子·温莎木椅','buy-furniture-chair-rattan':'椅子·藤编餐椅','buy-furniture-computer':'电脑','buy-furniture-dining-table':'餐桌','buy-furniture-dining-table-oak':'餐桌·浅橡木长桌','buy-furniture-dining-chair':'椅子·软包扶手椅','buy-furniture-bouquet':'捧花摆件','buy-bedroom-bed':'床·胡桃木软包','buy-bedroom-bed-oak':'床·浅橡木框架','buy-bedroom-nightstand':'床头柜','buy-bedroom-lamp':'台灯·蘑菇','buy-bedroom-lamp-ceramic':'台灯·陶瓷折线','buy-bedroom-wall-lamp':'壁灯·黄铜双臂','buy-bedroom-wall-lamp-single':'壁灯·单臂','buy-bedroom-ceiling-lamp':'吊灯·乳白玻璃','buy-bedroom-ceiling-lamp-metal':'吊灯·锥形金属','buy-floor-lamp-paper':'落地灯·纸罩','buy-floor-lamp-arc':'落地灯·黄铜弧形','buy-bedroom-wardrobe':'衣柜','buy-bedroom-rug':'地毯·卧室款','buy-kitchen-cabinets':'橱柜','buy-kitchen-wall-cabinet':'吊柜','buy-kitchen-fridge':'冰箱','buy-kitchen-stove':'灶台','buy-kitchen-sink':'水槽','buy-furniture-sofa-sage':'沙发·鼠尾草绿','buy-furniture-sofa-wool':'沙发·暖灰羊毛','buy-furniture-coffee-table-walnut':'茶几·胡桃木抽屉','buy-furniture-coffee-table-round':'茶几·圆形浅橡木','buy-furniture-coffee-table-stone':'茶几·米白石材','buy-furniture-side-table-brass':'边桌·黄铜圆桌','buy-furniture-side-table-walnut':'边桌·深木方桌','buy-furniture-tv-console-oak':'电视柜·浅橡木','buy-bedroom-bed-cream':'床·奶油软包','buy-bedroom-nightstand-rattan':'床头柜·藤编抽屉','buy-furniture-dresser-walnut':'斗柜·胡桃木四抽','buy-furniture-dresser-cream':'斗柜·奶油三抽','buy-furniture-vanity':'梳妆台·复古木质','buy-furniture-full-mirror':'全身镜·黄铜拱形','buy-furniture-desk-ash':'书桌·白蜡木极简','buy-furniture-desk-walnut':'书桌·深胡桃木复古','buy-furniture-bookshelf-ash':'书架·白蜡木开放格','buy-furniture-bookshelf-walnut':'书架·深胡桃木书柜','buy-furniture-reading-chair':'阅读椅·奶油弧背','buy-furniture-office-chair':'办公椅·黑色网布','buy-furniture-sideboard-oak':'餐边柜·浅橡木','buy-furniture-lamp-amber':'台灯·琥珀玻璃','buy-furniture-floor-lamp-tripod':'落地灯·黑色三脚','buy-furniture-pendant-rattan':'吊灯·藤编圆罩','buy-furniture-vase-terracotta':'花瓶·陶土枝叶','buy-furniture-wall-clock':'挂钟·胡桃木圆钟','buy-furniture-curtain-linen':'窗帘·亚麻白','buy-furniture-rug-ivory':'地毯·羊毛米白','buy-furniture-catalog-045':'默认窗户','buy-furniture-catalog-023':'默认室内木门','buy-furniture-door-glass':'白橡木玻璃门','buy-furniture-door-cream':'奶油法式双线门','buy-furniture-door-rattan':'藤编门','buy-furniture-door-sliding':'深色格栅推拉门','buy-furniture-door-arch':'复古拱顶门'};
Object.entries(shopCatalog.furnitureCategories||{}).forEach(([,types])=>Object.values(types||{}).forEach(items=>(items||[]).forEach(([label,,id])=>{if(id&&id.startsWith('buy-furniture-'))furnitureNameById[id]=label})));

function openTab(name,force=false){
 window.ArdayDungeonBoardRuntime?.pauseBoard?.();
 $('drawer').classList.remove('settings-fullscreen','inventory-confirm-modal');$('stage').classList.remove('inventory-confirm-active');
 const active=document.querySelector('.tool.active')?.dataset.tab;
 if(!force&&active===name&&((name==='日程'&&$('stage').classList.contains('calendar-mode'))||(name!=='日程'&&$('drawer').classList.contains('open')))){if(arday3D?.cancelGesture)arday3D.cancelGesture();closeCalendar();$('drawer').classList.remove('open','profile-expanded');document.querySelectorAll('.tool').forEach(b=>b.classList.remove('active'));return}
 if(name==='日程'){openCalendar();return}
 if(name==='目标'){closeCalendar();showGoals();document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tab==='目标'));return}
 if(name==='账户'){closeCalendar();showCollection();document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tab==='账户'));return}
 if(name==='职业'){closeCalendar();showCareer();document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tab==='职业'));return}
 $('drawer').classList.remove('exchange-drawer');
 $('drawer').classList.remove('profile-expanded','furniture-drawer');
 $('drawer').querySelector('.furniture-close')?.remove();
 const displayName=name==='物品'?(inventoryRecycleMode?'背包 · 回收':'背包'):name;
 $('drawerTitle').textContent=displayName+(name==='商店'?' · ¥'+s.money:'');$('choices').innerHTML='';$('choices').className='choices';$('drawer').classList.toggle('shop-drawer',name==='商店');
 let shopGrid=null;
 if(name==='商店'){
  $('choices').classList.add('shop-content');
  const nav=document.createElement('div');nav.className='shop-categories';
  ['食物食材','家具','书籍'].forEach(category=>{const button=document.createElement('button');button.type='button';button.className='shop-category'+(shopCategory===category?' active':'');button.textContent=category;button.onclick=()=>{shopCategory=category;openTab('商店',true)};nav.appendChild(button)});
  const shopMasthead=document.createElement('section');shopMasthead.className='shop-masthead';shopMasthead.innerHTML='<div class="shop-kicker">ARDAY JOURNAL <span>HOME & LIVING</span></div><div class="shop-coverline"><span class="shop-cover-number">№ 08</span><span class="shop-cover-season">THE ART OF<br>EVERYDAY LIVING</span></div><div class="shop-cover-title">Objects<br><i>with a story.</i></div><div class="shop-cover-note"></div><div class="shop-cover-stamp">A HOME<br>IN THE<br>MAKING</div>';
  if(shopCategory!=='书籍')$('choices').appendChild(shopMasthead);
  $('choices').appendChild(nav);
  if(shopCategory==='书籍'){
   const groups=bookCategories||{};
   if(!groups[shopBookType])shopBookType=Object.keys(groups)[0]||'';
   const typeNav=document.createElement('div');typeNav.className='shop-level-two';
   Object.keys(groups).forEach(type=>{const button=document.createElement('button');button.type='button';button.className='shop-furniture-type'+(shopBookType===type?' active':'');button.textContent=type;button.onclick=()=>{shopBookType=type;openTab('商店',true)};typeNav.appendChild(button)});
   $('choices').appendChild(typeNav);
  }
  if(shopCategory==='家具'){
   const groups=shopCatalog.furnitureCategories||{};
   if(!groups[shopFurnitureGroup])shopFurnitureGroup=Object.keys(groups)[0]||'';
   const groupNav=document.createElement('div');groupNav.className='shop-level-one';
   Object.keys(groups).forEach(group=>{const button=document.createElement('button');button.type='button';button.className='shop-group'+(shopFurnitureGroup===group?' active':'');button.textContent=group;button.onclick=()=>{shopFurnitureGroup=group;shopFurnitureType=Object.keys(groups[group]||{})[0]||'';openTab('商店',true)};groupNav.appendChild(button)});
   $('choices').appendChild(groupNav);
   const types=groups[shopFurnitureGroup]||{};
   const typeAliases={'餐椅':'椅子','椅子':'椅子','壁画':'装饰画','海报':'装饰画','照片墙':'装饰画'};
   const typeGroups={};Object.entries(types).forEach(([type,items])=>{const displayType=typeAliases[type]||type;(typeGroups[displayType]||(typeGroups[displayType]=[])).push(...(items||[]))});
   shopFurnitureType=typeAliases[shopFurnitureType]||shopFurnitureType;
   if(!typeGroups[shopFurnitureType])shopFurnitureType=Object.keys(typeGroups)[0]||'';
   const typeNav=document.createElement('div');typeNav.className='shop-level-two';
   Object.keys(typeGroups).forEach(type=>{const button=document.createElement('button');button.type='button';button.className='shop-furniture-type'+(shopFurnitureType===type?' active':'');button.textContent=type;button.onclick=()=>{shopFurnitureType=type;openTab('商店',true)};typeNav.appendChild(button)});
   $('choices').appendChild(typeNav);
  }
  if(!(shopCategory==='书籍'&&shopBookType==='读物')){const search=document.createElement('input');search.type='search';search.className='shop-search';search.placeholder=shopCategory==='书籍'?'搜索菜谱或料理名称':shopCategory==='食物食材'?'搜索食材或食品':'搜索家具、类别或风格';search.setAttribute('aria-label','搜索商店商品');$('choices').appendChild(search);search.addEventListener('input',()=>{const q=search.value.trim().toLowerCase();shopGrid?.querySelectorAll('.shop-product-card').forEach(card=>{card.hidden=!!q&&!card.dataset.search.includes(q)})})}
  shopGrid=document.createElement('div');shopGrid.className='shop-product-grid';$('choices').appendChild(shopGrid);
 }
 const tabEntries=name==='商店'?(shopCategory==='家具'?[...(Object.entries(shopCatalog.furnitureCategories?.[shopFurnitureGroup]||{}).filter(([type])=>({'书架':'书柜','书柜':'书柜','餐椅':'椅子','椅子':'椅子','壁画':'装饰画','海报':'装饰画','照片墙':'装饰画'}[type]||type)===shopFurnitureType).flatMap(([,items])=>items||[]))]:shopCategory==='书籍'?[...(bookCategories?.[shopBookType]||[])]:[...(shopCatalog[shopCategory]||[])]):[...(tabs[name]||[])];
 
 if(name==='物品'){
  $('choices').className='choices inventory-view';inventoryGrid=document.createElement('div');inventoryGrid.className='inventory-items';
  const shopFoodIcons=new Map((shopCatalog['食物食材']||[]).map(([label,icon])=>[String(label).replace(/\s*×\s*1$/,''),icon]));
  const cookedFoodIcons=[['蛋炒饭','🍚'],['番茄炒蛋','🍳'],['蔬菜汤','🥣'],['牛肉面','🍜'],['奶油蘑菇饭','🍄'],['吐司','🍞'],['豆腐煲','🍲'],['土豆','🥔'],['意面','🍝'],['浓汤','🥣'],['焗','🧀'],['蒸蛋','🥚'],['烩饭','🍛'],['煎饼','🥞'],['照烧','🍗'],['松饼','🥞']];
  const inventoryFoodIcon=name=>{const clean=String(name||'').replace(/^成品食物·/,'').replace(/\s*×\s*\d+$/,'');if(shopFoodIcons.has(clean))return shopFoodIcons.get(clean);const match=cookedFoodIcons.find(([keyword])=>clean.includes(keyword));return match?match[1]:'🍽️'};
  s.inventory.forEach((entity,index)=>{const item=entity.name;if(item==='修理工具')return;const category=entity.kind==='furniture'?'家具':(entity.kind==='dungeon-item'||entity.kind==='consumable')?'副本道具':'食物';const icon=category==='食物'?inventoryFoodIcon(item):entity.kind==='dungeon-item'?(entity.icon||'✦'):entity.kind==='consumable'?'✚':'▧';tabEntries.push([item,icon,(category==='家具'?'place-owned-':'use-inventory-')+index,0,'',category,category==='食物'?'food':''])});
  Object.entries(ingredientNames).forEach(([key,label])=>{const count=pantryCount(key);if(count>0)tabEntries.push([label+' ×'+count,inventoryFoodIcon(label),'pantry-inventory-'+key,0,'','食物','food'])});
  
  const navigation=document.createElement('div');navigation.className='inventory-navigation';
  const nav=document.createElement('div');nav.className='inventory-categories';
  ['全部','食物','家具','副本道具'].forEach(category=>{const button=document.createElement('button');button.type='button';button.className='inventory-category'+(inventoryCategory===category&&!inventoryRecycleMode?' active':'');button.textContent=category;button.onclick=()=>{inventoryCategory=category;inventoryRecycleMode=false;if(category==='副本道具')commissionSystem.record('supply-review');openTab('物品',true)};nav.appendChild(button)});
  const recycleTab=document.createElement('button');recycleTab.type='button';recycleTab.className='inventory-recycle-entry'+(inventoryRecycleMode?' active':'');recycleTab.textContent='回收';recycleTab.setAttribute('aria-label','进入回收');recycleTab.onclick=()=>{inventoryRecycleMode=true;openTab('物品',true)};
  navigation.append(nav,recycleTab);$('choices').appendChild(navigation);$('choices').appendChild(inventoryGrid);$('choices').classList.toggle('is-recycling',inventoryRecycleMode);
  if(inventoryRecycleMode){tabEntries.splice(0,tabEntries.length,...tabEntries.filter(entry=>{const key=entry[2].startsWith('pantry-inventory-')?entry[2].slice('pantry-inventory-'.length):null;const entity=key?null:s.inventory[Number(entry[2].replace(/^(?:use-inventory-|place-owned-)/,''))];return (key?Number(ingredientUnitPrices[key])||0:inventoryOriginalPrice(entity))>0}))}
  if(inventoryCategory==='消耗品')inventoryCategory='副本道具';
  const filtered=tabEntries.filter(entry=>inventoryRecycleMode||inventoryCategory==='全部'||entry[5]===inventoryCategory);tabEntries.length=0;tabEntries.push(...filtered);
 }
 tabEntries.forEach(([label,emoji,id,cost,description,category,visualType])=>{
  let b=document.createElement('button');const isShop=name==='商店',isInventoryFood=name==='物品'&&visualType==='food';b.className=isShop?'choice shop-product-card':isInventoryFood?'choice inventory-food-card':'choice';const isStarterFurniture=isShop&&shopCategory==='家具'&&(id.startsWith('buy-furniture-')||id.startsWith('buy-bedroom-')||id.startsWith('buy-kitchen-')||id.startsWith('buy-floor-lamp-'));const starterFurnitureCount=Math.max(0,Number(s.starterFurnitureSelections?.[shopFurnitureGroup])||0);const starterFurnitureFree=!!(isStarterFurniture&&s.starterFurnitureSelections&&starterFurnitureCount<2);const floorUnlocked=id.startsWith('buy-floor-')&&(s.unlockedFloorFinishes||[]).includes(id);let owned=floorUnlocked||(id==='buy-player'&&has('唱片机'))||(id==='buy-desk'&&has('书桌'))||(id==='buy-shelf'&&has('书架'))||(id.startsWith('buy-recipe-')&&(s.unlockedRecipes||[]).includes(id.slice('buy-recipe-'.length)))||(id.startsWith('buy-reading-')&&(s.readingBooks||[]).includes(id));
  if(isShop){const desc=description||'';const isAcademicBook=id.startsWith('buy-reading-');if(isAcademicBook)b.classList.add('academic-book-card');const priceText=isAcademicBook?(owned?'✓':'¥'+cost):floorUnlocked?'已解锁':starterFurnitureFree||Number(cost)===0?'免费':id.startsWith('exchange-dungeon-')?cost+' 积分':'¥'+cost;const actionText=floorUnlocked?'免费更换':owned?'已收藏':id.startsWith('exchange-dungeon-')?'兑换':starterFurnitureFree?'新手福利':'购入';b.dataset.search=(label+' '+(shopFurnitureGroup||'')+' '+(shopFurnitureType||'')+' '+(shopBookType||'')).toLowerCase();b.innerHTML=isAcademicBook?bookCoverMarkup(id,label)+'<span class="shop-product-info"><strong>'+label+'</strong>'+(desc?'<small>'+desc+'</small>':'')+'</span><span class="shop-product-price">'+priceText+'</span>':'<span class="shop-product-icon">'+emoji+'</span><span class="shop-product-info"><strong>'+label+'</strong>'+(desc?'<small>'+desc+'</small>':'')+'</span><span class="shop-product-price">'+priceText+'</span><span class="shop-product-buy">'+actionText+'</span>';}
  else b.innerHTML=isInventoryFood?'<span class="inventory-food-icon">'+emoji+'</span><span class="inventory-food-name">'+label+'</span>':'<span class="emoji">'+emoji+'</span>'+label+(cost?'<small>'+(owned?'已拥有':cost+' ¥')+'</small>':'');
  b.onclick=()=>{
   if(id.startsWith('pantry-inventory-')){openKitchenPanel(false);return}
   if(id.startsWith('use-inventory-')){
    const index=Number(id.slice('use-inventory-'.length)),entity=s.inventory[index],item=entity?.name;
    if(entity?.kind==='consumable'||entity?.kind==='dungeon-item'){showInventoryUseConfirm(entity);return}
    if(!item){openTab('物品',true);return}
    if(item.startsWith('成品食物·')){
     if(!arday3D?.placeOwnedFurniture){toast('场景尚未就绪，暂时无法取出料理');return}
     s.inventory.splice(index,1);
     if(!arday3D.placeOwnedFurniture(entity)){s.inventory.splice(index,0,entity);save();toast('当前房间没有合适的位置放置料理');return}
     addEvent('你取出了一份料理',item.split('·').slice(1).join('·')+'已摆放在当前房间。','player-action');
     save();saySystem('把料理摆出来了。');toast('料理已取出');openTab('物品',true);return;
    }
    save();render();openTab('物品',true);return;
   }
   if(id.startsWith('place-owned-')){
    const index=Number(id.slice('place-owned-'.length)),entity=s.inventory[index],item=entity?.name,isStair=entity?.itemId==='buy-furniture-staircase'||entity?.id==='buy-furniture-staircase'||entity?.name==='室内楼梯'||entity?.itemId==='室内楼梯';
    if(!item){toast('这件物品已不在库存中');openTab('物品',true);return}
    s.inventory.splice(index,1);
    const placeHandler=arday3D?.placeOwnedFurniture;
    if(!placeHandler||!placeHandler(entity)){s.inventory.splice(index,0,entity);save();if(!isStair)toast('当前场景无法放置这件家具');else if(!placeHandler)toast('3D 场景尚未就绪，楼梯仍在背包中');return}
    if(isStair){save();$('drawer').classList.remove('open');return}addEvent('你摆放了一件家具',item+'已放进当前房间。','player-action');save();saySystem('把'+item+'放进房间吧。');openTab('物品',true);return;
   }
   if(id==='kitchen'){openKitchenPanel(false);return}
   if(id.startsWith('exchange-dungeon-')){toast('战斗物资不再通过商店兑换');return}
    if(id.startsWith('buy-ingredient-')){buyIngredient(id,label,+cost);return}
   if(id.startsWith('buy-')){purchase(id,label,+cost);return}
   if(id==='events'){renderEvents();return}
   if(id==='profile'){renderProfile();return}
   if(id==='chat'){perform('chat');}
   else if(id==='collection'){showCollection();return}
   else perform(id);
   save();render();$('drawerTitle').textContent=displayName+' · ¥ '+s.money;
  };
  const renderTarget=isShop?shopGrid:(name==='物品'?inventoryGrid:$('choices'));
  if(name==='物品'){
   const entry=document.createElement('div');entry.className='inventory-item-entry';entry.appendChild(b);
   if(inventoryRecycleMode){
    const pantryKey=id.startsWith('pantry-inventory-')?id.slice('pantry-inventory-'.length):null;
    const entity=pantryKey?null:s.inventory[Number(id.replace(/^(?:use-inventory-|place-owned-)/,''))];
    b.disabled=true;b.classList.add('recycle-preview');
    const recycle=document.createElement('button');recycle.type='button';recycle.className='inventory-recycle-button';recycle.textContent='回收';
    recycle.onclick=event=>{event.preventDefault();event.stopPropagation();if(pantryKey)recyclePantryIngredient(pantryKey);else recycleInventoryItem(Number(id.replace(/^(?:use-inventory-|place-owned-)/,'')))};
    entry.appendChild(recycle);
   }
   renderTarget.appendChild(entry);
  }else renderTarget.appendChild(b);
 });
 $('drawer').classList.add('open');document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));
}

function eventChoicesLegacy(e){
 $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded');$('choices').className='choices event-detail-view note-detail-view';
 $('drawerTitle').textContent=e.category==='letter'?'阿尔的来信':'系统提示';
 const date=new Date(e.created||Date.now()).toLocaleString('zh-CN',{year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const type=e.category==='letter'?'阿尔写给你':'系统提示';
 const paper=document.createElement('article');paper.className='note-paper '+(e.category==='letter'?'personal-note':'system-note')+(e.rewardBundle?' supply-letter':'');
 const meta=document.createElement('div');meta.className='note-paper-meta';meta.textContent=type+'　·　'+date;
 const heading=document.createElement('h2');heading.className='note-paper-title';heading.textContent=e.title;
 const body=document.createElement('p');body.className='note-paper-body';body.textContent=e.detail;
 const signature=document.createElement('div');signature.className='note-paper-signature';signature.textContent=e.category==='letter'?'— 阿尔':'— ARDAY SYSTEM';
 paper.append(meta,heading,body,signature);
 const actions=document.createElement('div');actions.className='note-detail-actions';
 const back=document.createElement('button');back.type='button';back.className='note-back';back.textContent='返回信箱';back.onclick=renderEvents;
 if(e.moneyGiftAttachment){
  const attachment=e.moneyGiftAttachment,amount=Math.max(0,Math.floor(Number(attachment.amount)||0));
  const gift=document.createElement('section');gift.className='mail-reward-contents';
  const caption=document.createElement('div');caption.className='mail-reward-heading';caption.textContent='A LITTLE SOMETHING · 给你的零用钱';
  const row=document.createElement('div');row.className='mail-reward-row';
  row.innerHTML='<span class="mail-reward-icon">¥</span><span><b>阿尔给你的钱</b><small>领取后存入共同账户，想吃什么就买一点</small></span><strong>¥'+amount.toLocaleString('zh-CN')+'</strong>';
  gift.append(caption,row);paper.insertBefore(gift,signature);
  if(attachment.claimed){
   const claimed=document.createElement('div');claimed.className='mail-reward-claimed';claimed.textContent='已收下这份心意';paper.appendChild(claimed);
  }else{
   const claim=document.createElement('button');claim.type='button';claim.className='note-claim';claim.textContent='收下 ¥'+amount;
   claim.onclick=()=>{
    if(attachment.claimed)return;
    attachment.claimed=true;s.money=(Number(s.money)||0)+amount;
    moneyRecord('shared','income',amount,'阿尔来信附赠');
    completeEvent(e,'收下信件附赠');save();render();eventChoicesLegacy(e);
   };
   actions.appendChild(claim);
  }
 }
 if(e.rewardBundle){
  const bundle=e.rewardBundle,rewards=document.createElement('section');rewards.className='mail-reward-contents';
  const caption=document.createElement('div');caption.className='mail-reward-heading';caption.textContent='SUPPLY DROP · 新手补给';rewards.appendChild(caption);
  const kits=document.createElement('div');kits.className='mail-reward-row';kits.innerHTML='<span class="mail-reward-icon">✚</span><span><b>急救包</b><small>领取后放入背包，用于解除 Arday 的濒死状态</small></span><strong>×'+Math.max(0,Number(bundle.firstAid)||0)+'</strong>';
  const cash=document.createElement('div');cash.className='mail-reward-row';cash.innerHTML='<span class="mail-reward-icon">¥</span><span><b>人民币</b><small>领取后存入共同账户</small></span><strong>¥'+Math.max(0,Number(bundle.money)||0).toLocaleString('zh-CN')+'</strong>';
  rewards.append(kits,cash);paper.insertBefore(rewards,signature);
  if(e.rewardClaimed){const claimed=document.createElement('div');claimed.className='mail-reward-claimed';claimed.textContent='礼包已领取';paper.appendChild(claimed)}
  else{const claim=document.createElement('button');claim.type='button';claim.className='note-claim';claim.textContent='领取新手礼包';claim.onclick=()=>{if(e.rewardClaimed)return;const count=Math.max(0,Math.min(10,Math.floor(Number(bundle.firstAid)||0)));for(let i=0;i<count;i++){const item=addInventoryItem('急救包','consumable');item.itemId='first-aid-kit'}const cashAmount=Math.max(0,Math.floor(Number(bundle.money)||0));s.money=(Number(s.money)||0)+cashAmount;if(cashAmount&&typeof moneyRecord==='function')moneyRecord('shared','income',cashAmount,'新手礼包');e.rewardClaimed=true;e.rewardClaimedAt=Date.now();save();render();eventChoicesLegacy(e)};actions.appendChild(claim)}
 }
 const ack=document.createElement('button');ack.type='button';ack.className='note-ack';ack.textContent=e.moneyGiftAttachment&&!e.moneyGiftAttachment.claimed?'暂时收起':'收好这张纸条';ack.onclick=()=>{if(e.moneyGiftAttachment&&!e.moneyGiftAttachment.claimed){renderEvents();return}completeEvent(e,'已阅');save();renderEvents()};
 actions.prepend(back);actions.appendChild(ack);$('choices').replaceChildren(paper,actions);$('drawer').classList.add('open');
}
const mailboxView=window.ArdayMailboxView.create({state:s,$,save,refreshTopActions,eventChoices,confirmGameAction,toast});
function renderEvents(){mailboxView.render()}

function closeCalendar(){window.ArdayDungeonBoardRuntime?.pauseBoard?.();if(arday3D?.cancelGesture)arday3D.cancelGesture();$('stage').classList.remove('calendar-mode');$('stage').style.touchAction='none';$('drawer').classList.remove('open');document.querySelectorAll('.tool').forEach(b=>b.classList.remove('active'))}
function slotClick(di,h){
 ensureSchedule();let d=plusDays(dayAnchor(),di),key=dayKey(d),ev=eventAt(key,h);
 $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded','furniture-drawer');$('choices').className='choices schedule-action-view';$('drawer').classList.add('open');
 if(ev&&!(ev.kind==='autonomous'&&ev.unresolved)){
  const fixed=['routine','sleep','work','dungeon'].includes(ev.kind)||ev.activity==='sleep'||ev.activity==='work';
  const movable=(ev.kind==='autonomous'||ev.kind==='free')&&!fixed;
  $('drawerTitle').textContent=pad(ev.start)+':00 · '+ev.title;
  $('choices').innerHTML='<div class="schedule-action-grid"><button type="button" class="schedule-action-button" id="join"><span>01</span><strong>问他能否一起</strong><i>↗</i></button><button type="button" class="schedule-action-button" id="move" '+(movable?'':'disabled')+'><span>02</span><strong>商量调整时间</strong><i>↗</i></button><button type="button" class="schedule-action-button" id="change" '+(movable?'':'disabled')+'><span>03</span><strong>协商更换活动</strong><i>↗</i></button><button type="button" class="schedule-action-button schedule-action-back" id="return-existing"><span>04</span><strong>返回日程</strong><i>↗</i></button></div>';
  $('join').onclick=()=>{let yes=ev.kind!=='routine'&&ev.activity!=='sleep'&&ev.kind!=='work'&&s.energy>18&&s.bored<65&&s.hate<70;if(yes){ev.withPlayer=true;remember('planned','决定一起参与：'+ev.title,1);say('好啊，一起做也不错。')}else if(ev.activity==='sleep'||ev.title.includes('睡眠'))say('现在是我的睡眠时间。我不会为了临时邀请打乱作息。我们可以约在明天醒来以后。');else if(ev.kind==='work')say('我已经答应了这份工作，不能临时把它放下。等结束以后再一起安排吧。');else if(ev.kind==='routine')say('这是我固定的生活安排。我愿意商量，但不想直接取消它。');else say('这件事我想自己完成。等我结束后，我们再一起待一会儿。');save();render();$('drawer').classList.remove('open');renderCalendar();};
  $('move').onclick=()=>{
   if(!movable)return;
   const duration=Number(ev.end)-Number(ev.start),day=s.calendar.days[key]||[];
   const targets=day.filter(item=>item!==ev&&item.kind==='autonomous'&&Number(item.end)-Number(item.start)===duration&&Number.isFinite(Number(item.start))).sort((a,b)=>a.start-b.start);
   const options=targets.map(item=>'<option value="'+Number(item.start)+'">'+pad(Number(item.start))+':00 · '+String(item.title||'自主活动')+'</option>').join('');
   $('choices').innerHTML='<div class="schedule-time-editor"><label for="scheduleTargetHour">希望调整到</label><select id="scheduleTargetHour">'+(options||'<option value="">暂无可交换的自主时段</option>')+'</select><p class="schedule-proposal-note">将与该时段的自主安排交换。固定作息、工作和副本不会被移动。</p><div class="schedule-time-actions"><button type="button" class="schedule-time-confirm" id="confirmScheduleMove" '+(targets.length?'':'disabled')+'>提出调整</button><button type="button" class="schedule-time-cancel" id="cancelScheduleMove">返回</button></div></div>';
   $('confirmScheduleMove').onclick=()=>{
    const targetStart=Number($('scheduleTargetHour').value),target=targets.find(item=>Number(item.start)===targetStart);
    if(!target||!day.includes(target)||Number(target.end)-Number(target.start)!==duration){toast('这个时段已经发生变化，请重新选择');return}
    const activity=normalizeActivity(ev.activity),hour=targetStart;
    const meta=activityMeta[activity]||{},need=meta.autonomy?.need,threshold=Number(meta.autonomy?.threshold)||0,level=Number(s[need]??50);
    let refusal='';
    if(Number(s.energy)<12&&['exercise','walk','laundry'].includes(activity))refusal='我现在精力不够，还是按原来的时间安排吧。';
    else if(activity==='wash'&&(hour<5||hour>11))refusal='洗漱还是放在上午更合适，我不想把它挪到这个时间。';
    else if(['exercise','walk'].includes(activity)&&(hour<7||hour>20))refusal='这个时间不适合外出或锻炼，还是维持原安排吧。';
    else if(need&&threshold>0&&level>=threshold+35&&activity!=='rest'&&activityPreferenceScore(activity)<1)refusal='我现在没有那么想做这件事，暂时不想调整时间。';
    else if(Number(s.hate)>=90)refusal='我现在不太想改动已经排好的安排。';
    if(refusal){say(refusal);$('drawer').classList.remove('open');return}
    const oldStart=Number(ev.start),oldEnd=Number(ev.end),targetEnd=Number(target.end);
    ev.start=targetStart;ev.end=targetEnd;target.start=oldStart;target.end=oldEnd;
    day.sort((a,b)=>a.start-b.start);save();renderCalendar();$('drawer').classList.remove('open');
    say('好，我们交换一下时间。这样安排可以。');
   };
   $('cancelScheduleMove').onclick=()=>slotClick(di,h);
  };
  $('change').onclick=()=>{
   if(!movable)return;
   const day=s.calendar.days[key]||[],counts={};
   day.forEach(item=>{if(item!==ev){const id=normalizeActivity(item.activity);if(id)counts[id]=(counts[id]||0)+1}});
   const candidates=new Map();
   autonomousFurnitureOptions().forEach(option=>{
    const id=normalizeActivity(option.activity),limit=activityDailyLimits?.[id];
    if(!id||id===normalizeActivity(ev.activity)||!activityMeta[id]?.autonomous)return;
    if(Number.isFinite(limit)&&(counts[id]||0)>=limit)return;
    if(!candidates.has(id))candidates.set(id,option);
   });
   const choices=[...candidates.entries()];
   const options=choices.map(([id,option])=>'<option value="'+id+'">'+String(activityMeta[id]?.menuLabel||activityMeta[id]?.title||id)+'</option>').join('');
   $('choices').innerHTML='<div class="schedule-time-editor"><label for="scheduleTargetActivity">希望他改做什么</label><select id="scheduleTargetActivity">'+(options||'<option value="">当前没有可安排的活动</option>')+'</select><p class="schedule-proposal-note">Arday 会根据自己的状态、偏好和当天安排决定是否接受。</p><div class="schedule-time-actions"><button type="button" class="schedule-time-confirm" id="confirmScheduleActivity" '+(choices.length?'':'disabled')+'>提出更换</button><button type="button" class="schedule-time-cancel" id="cancelScheduleActivity">返回</button></div></div>';
   $('confirmScheduleActivity').onclick=()=>{
    const activity=$('scheduleTargetActivity').value,option=choices.find(([id])=>id===activity)?.[1];
    if(!option||!day.includes(ev)){toast('这个活动目前无法安排');return}
    const meta=activityMeta[activity]||{},need=meta.autonomy?.need,threshold=Number(meta.autonomy?.threshold)||0,level=Number(s[need]??50),limit=activityDailyLimits?.[activity];
    let refusal='';
    if(Number.isFinite(limit)&&(counts[activity]||0)>=limit)refusal='今天已经做过足够多次了，我想换点别的。';
    else if(Number(s.energy)<12&&['exercise','walk','laundry','playPiano'].includes(activity))refusal='我现在实在没什么精力，今天先不做这个了。';
    else if(activity==='chat'&&Number(s.hate)>=75)refusal='我现在想一个人待会儿，暂时不想安排聊天。';
    else if(need&&threshold>0&&level>=threshold+38&&activityPreferenceScore(activity)<1)refusal='我现在对这件事兴致不高，还是按原来的安排来吧。';
    else if(Number(s.bored)>=96&&['chat','computerPlay','watchTV','listenRecords','game'].includes(activity))refusal='最近做这些有点腻了，今天不想再重复。';
    if(refusal){s.rejections=(s.rejections||0)+1;if(s.rejections>=2)s.revealedTraits=[...new Set([...(s.revealedTraits||[]),'坚持自己的节奏'])];save();say(refusal);$('drawer').classList.remove('open');return}
    const title=activityMeta[activity]?.menuLabel||activityMeta[activity]?.title||activity;
    Object.assign(ev,{title,kind:'autonomous',activity,autonomous:true,source:'player-proposal',unresolved:false,plannedAt:Date.now(),room:option.room,anchor:option.anchor,furnitureId:option.furnitureId,furnitureKind:option.furnitureKind});
    save();renderCalendar();render();$('drawer').classList.remove('open');say('好吧，这次听你的。我把这段时间改成'+title+'。');
   };
   $('cancelScheduleActivity').onclick=()=>slotClick(di,h);
  };
  $('return-existing').onclick=()=>$('drawer').classList.remove('open');return;
 }
 $('drawerTitle').textContent='自主安排 · '+dayLabel(d)+' '+pad(h)+':00';
 $('choices').innerHTML='<div class="schedule-action-grid schedule-action-grid-single"><button type="button" class="schedule-action-button schedule-action-back" id="return-empty"><span>↩</span><strong>返回日程</strong><i>↗</i></button></div>';
 $('return-empty').onclick=()=>$('drawer').classList.remove('open');
}

$('backRoom')?.remove();
// Navigation listeners are installed before simulation initialization.
$('chatForm').addEventListener('submit',e=>{e.preventDefault();let v=$('message').value.trim();if(!v)return;respondToChat(v);$('message').value='';renderChatTopics()});
const chatInput=$('message'),chatTopics=$('chatTopics');
function renderChatTopics(){if(!chatTopics)return;const stage=s.introStage;let topics=[];if(stage==='awaiting-first-contact')topics=[{label:'主动向 Arday 搭话',message:'你是谁？'}];else if(stage==='awaiting-void-explanation')topics=[{label:'解释自己从虚空中来',message:'我可能从虚空中来，是我救了你。'}];else if(stage==='awaiting-settle-in')topics=[{label:'邀请他先在这里生活',message:'虽然我们都不知道你自己是谁，但你可以在这里生活试试。走一步看一步吧。'}];chatTopics.replaceChildren();topics.forEach(topic=>{const button=document.createElement('button');button.type='button';button.className='chat-topic';button.textContent=topic.label;button.addEventListener('click',()=>{chatInput.value=topic.message;chatTopics.hidden=true;respondToChat(topic.message);chatInput.value='';renderChatTopics()});chatTopics.appendChild(button)});chatTopics.hidden=!topics.length;chatInput.placeholder=topics.length?'输入消息，或选择一个话题':'消息';}
chatInput.addEventListener('focus',renderChatTopics);chatInput.addEventListener('click',renderChatTopics);
document.addEventListener('click',event=>{if(chatTopics&&!event.target.closest('.chat,.chat-topic-popover'))chatTopics.hidden=true});
let constructionMode='play',decorating=false,building=false;
const editTutorialPanel=document.createElement('section');
editTutorialPanel.className='edit-tutorial';editTutorialPanel.hidden=true;
const editTutorialProgress=document.createElement('small');
const editTutorialTask=document.createElement('strong');
const editTutorialSkip=document.createElement('button');
editTutorialSkip.type='button';editTutorialSkip.textContent='跳过';
editTutorialPanel.append(editTutorialProgress,editTutorialTask,editTutorialSkip);
$('stage').appendChild(editTutorialPanel);
const editTutorialSteps={
 build:[
  {action:'build-wall-selected',label:'点选一面墙'},
  {action:'build-wall-resized',label:'拖动墙边箭头调整尺寸'},
  {action:'build-floor-selected',label:'点选地板'},
  {action:'build-floor-resized',label:'拖动地板顶点调整边界'}
 ],
 decorate:[
  {action:'decorate-furniture-selected',label:'点选一件家具'},
  {action:'decorate-furniture-moved',label:'拖动家具调整位置'},
 ]
};
let editTutorialState={mode:null,index:0,active:false};
function renderEditTutorial(){
 const steps=editTutorialSteps[editTutorialState.mode]||[];
 if(!editTutorialState.active||!steps.length){editTutorialPanel.hidden=true;return}
 editTutorialPanel.hidden=false;
 editTutorialProgress.textContent=(editTutorialState.index+1)+' / '+steps.length;
 editTutorialTask.textContent=steps[editTutorialState.index]?.label||'完成';
}
function startEditTutorial(mode){
 const key=mode==='build'?'buildModeTutorialCompleted':'decorateModeTutorialCompleted';
 if(mode==='play'||s[key]){editTutorialState.active=false;renderEditTutorial();return}
 editTutorialState={mode,index:0,active:true};renderEditTutorial();
}
function advanceEditTutorial(action){
 const steps=editTutorialSteps[editTutorialState.mode]||[],current=steps[editTutorialState.index];
 if(!editTutorialState.active||current?.action!==action)return;
 editTutorialState.index++;
 if(editTutorialState.index>=steps.length){
  s[editTutorialState.mode==='build'?'buildModeTutorialCompleted':'decorateModeTutorialCompleted']=true;
  editTutorialState.active=false;save();renderEditTutorial();toast(editTutorialState.mode==='build'?'建造教学完成':'装修教学完成');return;
 }
 renderEditTutorial();
}
editTutorialSkip.addEventListener('click',()=>{
 if(!editTutorialState.active)return;
 s[editTutorialState.mode==='build'?'buildModeTutorialCompleted':'decorateModeTutorialCompleted']=true;
 editTutorialState.active=false;save();renderEditTutorial();
});
$('decorate').setAttribute('aria-label','循环切换装修、建造与退出编辑');
function setConstructionMode(next){
 if(next==='build'&&arday3D?.getSceneRoom?.()==='hall'){toast('请先进入房间');return}
 arday3D?.cancelGesture?.();arday3D?.clearEditSelection?.();
 constructionMode=next==='build'?'build':next==='decorate'?'decorate':'play';
 if(constructionMode!=='build')arday3D?.cancelPendingStairPlacement?.();
 decorating=constructionMode!=='play';building=constructionMode==='build';
 $('stage').classList.toggle('editing',decorating);$('stage').classList.toggle('building-mode',building);
 arday3D?.setFloorDisplayMode?.('overview');
 arday3D?.syncRoomVisibility?.();
 $('decorate').dataset.mode=constructionMode;
 $('decorate').textContent='⌂ 装修/建造';
 $('decorate').setAttribute('aria-label',constructionMode==='play'?'当前为游玩模式，点击进入装修':'当前为'+(constructionMode==='decorate'?'装修':'建造')+'模式，点击切换');
 stage.querySelector('.house-wall-context-action')?.remove();
 arday3D?.syncEditModeUI?.();
 if(decorating){$('drawer').classList.remove('open');startEditTutorial(constructionMode)}else{editTutorialState.active=false;renderEditTutorial();say('好了。')}
}
$('decorate').onclick=()=>setConstructionMode(constructionMode==='play'?'decorate':constructionMode==='decorate'?'build':'play');
/* Initialization is deliberately deferred until all simulation constants and handlers are defined. */










function finishIntroFriendship(){
 if(s.introFriendshipAwarded)return;
 s.friend=clamp((Number(s.friend)||0)+5);s.introFriendshipAwarded=true;s.introStage='complete';
 remember('relationship','第一次结识：Arday决定暂时留在这里生活。',2);save();render();renderChatTopics();toast('友谊 +5');
}
function resumeSettleInDialogue(){
 if(s.introStage!=='settling-in')return;
 const lines=['……听起来，你也没有什么确定的答案。','不过，我现在好像也没有别的地方可去。那就先试试看吧。'];
 let index=Math.max(0,Math.min(lines.length,Math.floor(Number(s.introSettleDialogueIndex)||0)));
 const next=()=>{
  if(index>=lines.length){const bubble=$('dialogue');if(bubble){bubble._introAdvance=null;bubble.classList.remove('intro-advance-ready');bubble.style.display='none'}finishIntroFriendship();return}
  say(lines[index++]);s.introSettleDialogueIndex=index;save();armIntroDialogueAdvance(next);
 };
 next();
}
function respondToChat(text){
 const message=String(text||'').trim().slice(0,160);
 if(s.introStage==='awaiting-first-contact'){
  s.introFirstQuestion=message;s.introStage='awaiting-void-explanation';say(message,'player');save();
  setTimeout(()=>{if(s.introStage==='awaiting-void-explanation')say('我？……我叫 Arday。等等，你是谁？你刚才是从哪里冒出来的？')},850);
  renderChatTopics();return {status:'intro-replied',stage:s.introStage};
 }
 if(s.introStage==='awaiting-void-explanation'){
  s.introVoidAnswer=message;s.introStage='awaiting-settle-in';say(message,'player');save();
  setTimeout(()=>{if(s.introStage==='awaiting-settle-in')say('虚空？……我听不懂。不过，你说是你救了我。')},850);
  renderChatTopics();return {status:'intro-replied',stage:s.introStage};
 }
 if(s.introStage==='awaiting-settle-in'){
  s.introSettleInAnswer=message;s.introStage='settling-in';say(message,'player');save();resumeSettleInDialogue();renderChatTopics();
  return {status:'intro-settling-in',stage:s.introStage};
 }
 const chatSystem=window.ArdayChatSystem;
 if(!chatSystem||typeof chatSystem.respond!=='function'){
  console.error('Arday chat system failed to load.');
  busyBubble();
  return;
 }
 return chatSystem.respond(text,{
  state:s,
  isUnavailable:ardayUnavailable,
  busyBubble,
  remember,
  say,
  save,
  render
 });
}

function buildDay(key){
 const plans=s.sleepPlans||(s.sleepPlans={});
 const currentEnergy=Math.max(0,Math.min(100,Number(s.energy)||0));
 const planningEnergy=key===dayKey(new Date())?currentEnergy:100;
 const existingPlan=plans[key];
 const planNeedsRefresh=!existingPlan||Number(existingPlan.planVersion)!==3;
 if(planNeedsRefresh)plans[key]=makeSleepPlan(key,planningEnergy);
 const p=plans[key],previousDate=plusDays(new Date(key+'T12:00:00'),-1),previousKey=dayKey(previousDate);
 const previous=plans[previousKey]||{duration:0,bedtime:22,wake:22};
 const d=[];
 const add=(start,end,title,kind='routine',activity='idle')=>{if(end>start)d.push({start,end,title,kind,activity})};
 const previousSleepHours=Math.max(0,Number(previous.duration||0)-(24-Number(previous.bedtime??22)));
 if(previousSleepHours>0)add(0,previousSleepHours,'睡眠 · '+previous.duration+'小时','routine','sleep');
 add(8,9,'早餐','routine','eat');
 add(12,13,'午餐','routine','eat');
 add(18,19,'晚餐','routine','eat');
 const tonightSleepEnd=Math.min(24,Number(p.bedtime)+Number(p.duration));
 if(Number(p.duration)>0&&tonightSleepEnd>Number(p.bedtime))add(Number(p.bedtime),tonightSleepEnd,'睡眠 · '+p.duration+'小时','routine','sleep');
 const occupied=new Set();
 d.forEach(ev=>{for(let h=Math.max(0,ev.start);h<Math.min(24,ev.end);h++)occupied.add(h)});
 const recent=[];
 for(let hour=0;hour<24;hour++){
  if(occupied.has(hour)){const prior=d.find(ev=>hour-1>=ev.start&&hour-1<ev.end);if(prior?.activity&&prior.activity!=='idle'){recent.push(prior.activity);if(recent.length>5)recent.shift()}continue}
  const dayHistory=d.filter(ev=>Number(ev.start)<hour);
  const planned=createAutonomousScheduleEvent(hour,recent,dayHistory);d.push(planned);
  if(planned.activity!=='idle')recent.push(planned.activity)
 }
 return d.sort((a,b)=>a.start-b.start);
}
function createAutonomousScheduleEvent(hour,recent=[],dayHistory=null){
 const choice=chooseAutonomousActivity(recent,hour,dayHistory),activity=normalizeActivity(choice.activity),meta=activityMeta[activity]||{title:'自由时间'};
 return {start:hour,end:hour+1,title:activity==='idle'?'自由时间':(meta.menuLabel||meta.title),kind:'autonomous',activity,autonomous:true,source:'day-ahead',unresolved:false,plannedAt:Date.now(),room:choice.room,anchor:choice.anchor,furnitureId:choice.furnitureId,furnitureKind:choice.furnitureKind};
}
function makeSleepPlan(key,energy=100,bedtime=22){
 const recovery=Math.max(.01,Number(energyConfig.sleepRecoveryPerHour)||14),decay=Math.max(0,Number(energyConfig.hourlyDecay)||0),minSleep=Math.max(0,Number.isFinite(Number(energyConfig.minimumSleepHours))?Number(energyConfig.minimumSleepHours):0),maxSleep=Math.max(minSleep,Number(energyConfig.maximumSleepHours)||8),net=Math.max(.1,recovery-decay);
 const current=Math.max(0,Math.min(100,Number(energy)||0)),deficit=Math.max(0,100-current);
 const duration=Math.min(maxSleep,Math.max(minSleep,Math.ceil(deficit<=.001?minSleep:Math.max(minSleep,deficit/net))));
 const start=Math.max(18,Math.min(23,Number(bedtime)||22));
 return {bedtime:start,duration,wake:(start+duration)%24,energyAtPlanning:current,recoveryRate:recovery,decayRate:decay,minimumSleepHours:minSleep,maximumSleepHours:maxSleep,plannedAt:Date.now(),planVersion:3};
}
function reserveSleepRange(key,start,end){
 const day=s.calendar.days[key]||(s.calendar.days[key]=[]),protectedEvents=day.filter(ev=>ev.activity!=='sleep'&&ev.kind!=='autonomous'&&ev.activity!=='idle'&&!ev.unresolved),kept=day.slice();
 const conflicts=protectedEvents.filter(ev=>Number(ev.start)<end&&Number(ev.end)>start);
 const next=kept.filter(ev=>(ev.kind!=='autonomous'&&ev.activity!=='idle'&&!ev.unresolved)||Number(ev.end)<=start||Number(ev.start)>=end);
 const boundaries=new Set([start,end]);conflicts.forEach(ev=>{boundaries.add(Math.max(start,Number(ev.start)));boundaries.add(Math.min(end,Number(ev.end)))});
 const points=[...boundaries].sort((a,b)=>a-b);
 for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1];if(b<=a||conflicts.some(ev=>Number(ev.start)<b&&Number(ev.end)>a))continue;next.push({start:a,end:b,title:'睡眠',kind:'routine',activity:'sleep'})}
 next.sort((a,b)=>a.start-b.start);
 const merged=[];for(const ev of next){const prev=merged[merged.length-1];if(ev.activity==='sleep'&&prev?.activity==='sleep'&&prev.end===ev.start)prev.end=ev.end;else merged.push(ev)}
 s.calendar.days[key]=merged;
}
function ensureSleepSchedule(key){
 const plans=s.sleepPlans||(s.sleepPlans={}),today=keyAt(Date.now()),hour=new Date().getHours(),previousDate=plusDays(new Date(key+'T12:00:00'),-1),previousKey=dayKey(previousDate),recovery=Math.max(.01,Number(energyConfig.sleepRecoveryPerHour)||14),decay=Math.max(0,Number(energyConfig.hourlyDecay)||0),minSleep=Math.max(0,Number.isFinite(Number(energyConfig.minimumSleepHours))?Number(energyConfig.minimumSleepHours):0),maxSleep=Math.max(minSleep,Number(energyConfig.maximumSleepHours)||8),energy=Math.max(0,Math.min(100,Number(s.energy)||0));
 const emergencyBedtime=key===today&&hour>=18&&(energy<25||hour>22)?hour:22;
 const valid=p=>p&&Number.isFinite(Number(p.duration))&&Number(p.duration)>=minSleep&&Number(p.duration)<=maxSleep&&Number(p.bedtime)>=18&&Number(p.bedtime)<=23&&Number(p.recoveryRate)===recovery&&Number(p.decayRate)===decay&&Number(p.planVersion)===3;
 if(!plans[previousKey])plans[previousKey]=makeSleepPlan(previousKey,100);
 if(!plans[key])plans[key]=makeSleepPlan(key,key===today?energy:100,emergencyBedtime);
 let p=plans[key];
 if(!valid(p))p=plans[key]=makeSleepPlan(key,key===today?energy:100,emergencyBedtime);
 else if(key===today&&((hour<22&&Math.abs(energy-(Number(p.energyAtPlanning)||0))>=8)||emergencyBedtime<Number(p.bedtime)))p=plans[key]=makeSleepPlan(key,energy,emergencyBedtime);
 else if(key===today&&hour>=22&&energy<25&&makeSleepPlan(key,energy,emergencyBedtime).duration>Number(p.duration))p=plans[key]=makeSleepPlan(key,energy,emergencyBedtime);
 p=plans[key];const previous=plans[previousKey],previousHours=Math.max(0,Number(previous.duration||0)-(24-Number(previous.bedtime??22))),tonightEnd=Math.min(24,Number(p.bedtime)+Number(p.duration));
 const day=s.calendar.days[key]||(s.calendar.days[key]=[]);s.calendar.days[key]=day.filter(ev=>ev.activity!=='sleep');
 if(previousHours>0)reserveSleepRange(key,0,Math.min(24,previousHours));
 if(Number(p.duration)>0&&tonightEnd>Number(p.bedtime))reserveSleepRange(key,Number(p.bedtime),tonightEnd);
}
function prioritizeRecoverySchedule(key,hour){
 const energy=Math.max(0,Math.min(100,Number(s.energy)||0));
 if(energy>=55)return false;
 const options=autonomousFurnitureOptions().filter(option=>option.activity==='rest');
 if(!options.length)return false;
 const day=s.calendar?.days?.[key]||[];
 const dailyRestCount=day.filter(ev=>normalizeActivity(ev.activity)==='rest').length;
 if(dailyRestCount>=Number(activityDailyLimits?.rest??2))return false;
 const futureRests=day.filter(ev=>ev.activity==='rest'&&Number(ev.start)>=hour).sort((a,b)=>a.start-b.start);
 if(futureRests.length&&Number(futureRests[0].start)<=hour+1)return false;
 const slot=day.filter(ev=>ev.kind==='autonomous'&&Number(ev.start)>=hour).sort((a,b)=>a.start-b.start)[0];
 if(!slot)return false;
 const option=options[Math.floor(Math.random()*options.length)],meta=activityMeta.rest||{};
 Object.assign(slot,{title:meta.menuLabel||meta.title||'休息',kind:'autonomous',activity:'rest',autonomous:true,source:'recovery',unresolved:false,plannedAt:Date.now(),room:option.room,anchor:option.anchor||meta.anchor||'sofa',furnitureId:option.furnitureId,furnitureKind:option.furnitureKind});
 return true;
}
function ensureSchedule(){ensureScheduleAt(Date.now())}

function renderCalendar(){
 ensureSchedule();const anchor=dayAnchor(),d=plusDays(anchor,selectedCalendarDay),key=dayKey(d),now=new Date();
 const labels=['今天','明天','后天'];
 let html='<div class="calendar-editorial-masthead"><div class="calendar-masthead-copy"><span class="calendar-eyebrow">ARDAY COMPANION　 /　 THE DAILY EDITION</span><div class="calendar-display-title">日程<span class="calendar-title-mark"></span></div><div class="calendar-subtitle">A QUIET RECORD OF ORDINARY DAYS</div></div><div class="calendar-date-stamp"><span>ISSUE</span><strong>'+String(d.getDate()).padStart(2,'0')+'</strong><small>'+dayLabel(d)+'</small></div><span class="calendar-ornament calendar-ornament-one"></span><span class="calendar-ornament calendar-ornament-two"></span></div><div class="calendar-day-tabs">'+labels.map((x,i)=>'<button class="'+(selectedCalendarDay===i?'active':'')+'" data-day-select="'+i+'"><span class="calendar-tab-index">0'+(i+1)+'</span><span class="calendar-tab-label">'+x+'</span><small>'+dayLabel(plusDays(anchor,i))+'</small></button>').join('')+'</div>';
 html+='<section class="day-card '+(selectedCalendarDay===0?'today':'')+'"><div class="day-card-head"><strong>'+labels[selectedCalendarDay]+' · '+dayLabel(d)+'</strong></div><div class="day-timeline">';
 for(let hour=0;hour<24;hour++){let ev=eventAt(key,hour),isNow=selectedCalendarDay===0&&now.getHours()===hour;let label=ev?ev.title:'自主安排';html+='<div class="day-slot"><time>'+pad(hour)+':00</time><button class="'+(ev?(ev.kind==='dungeon'?'dungeon':ev.kind==='proposal'?'proposal':ev.activity==='sleep'?'sleep':ev.kind==='work'?'work':'busy'):'free')+(isNow?' now':'')+'" data-day="'+selectedCalendarDay+'" data-hour="'+hour+'">'+label+'</button></div>'}
 html+='</div></section>';
 $('calendarContent').innerHTML=html;
 $('calendarContent').querySelectorAll('[data-day-select]').forEach(b=>b.onclick=()=>{selectedCalendarDay=+b.dataset.daySelect;renderCalendar()});
 $('calendarContent').querySelectorAll('[data-hour]').forEach(b=>b.onclick=()=>slotClick(+b.dataset.day,+b.dataset.hour));
}
function renderProfile(){
 $('choices').className='choices';
 const esc=x=>String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 $('drawerTitle').textContent='人物档案';
 $('drawer').classList.add('profile-expanded');
 $('choices').innerHTML='<div class="dossier-hero"><div class="dossier-monogram">A</div><div class="dossier-name"><span>CHARACTER FILE</span><h2>Arday <i>·</i> 阿尔</h2></div></div>';
 const stats=s.dungeonStats?.byTier||{},totalDungeonAttempts=DUNGEON_TIERS.reduce((n,t)=>n+(stats[t]?.attempts||0),0);
 const tierRecords=DUNGEON_TIERS.map(t=>{const x=stats[t]||{attempts:0,clears:0,ratings:{},recent:[]},ratings=['SS','S','A','B','C','D'].filter(r=>x.ratings?.[r]).map(r=>'<span class="dossier-record-rating rating-'+r+'">'+r+' <b>'+x.ratings[r]+'</b></span>').join(''),recent=(x.recent||[]).slice(0,4).map(r=>'<i class="dossier-record-result '+(r.success?'is-clear':'is-fail')+'">'+r.rating+'</i>').join('');return '<article class="dossier-tier-card"><div class="dossier-tier-top"><b class="dossier-tier-code">'+t+'</b><div class="dossier-tier-metrics"><span>挑战 <strong>'+x.attempts+'</strong></span><span>通关 <strong>'+x.clears+'</strong></span></div></div><div class="dossier-tier-bottom"><div class="dossier-record-ratings">'+ratings+'</div><div class="dossier-record-recent">'+recent+'</div></div></article>'}).join('');
 $('choices').innerHTML+='<details class="dossier-record-section dossier-dungeon-section" open><summary class="dossier-record-heading"><span class="dossier-record-kicker">DUNGEON</span><b>副本挑战</b><strong>'+totalDungeonAttempts+'</strong><span class="dossier-record-chevron" aria-hidden="true"></span></summary><div class="dossier-record-content"><div class="dossier-tier-grid">'+tierRecords+'</div></div></details>';
 const readingCatalog=bookCategories?.['读物']||[],readingProgress=s.readingProgress||{},ownedReading=readingCatalog.filter(book=>(s.readingBooks||[]).includes(book[2]));
 const readingRows=ownedReading.map(book=>{const record=readingProgress[book[2]]||{},progress=Math.max(0,Math.min(100,Number(record.progress)||0)),count=Math.max(0,Math.floor(Number(record.readCount)||0));return '<article class="dossier-reading-row"><div class="dossier-reading-top"><b>'+esc(book[0])+'</b><span><strong>'+count+'</strong> 次读完</span></div><div class="dossier-reading-track"><i style="width:'+progress+'%"></i></div><small>'+progress+'%</small></article>'}).join('');
 $('choices').innerHTML+='<details class="dossier-record-section dossier-reading-section" open><summary class="dossier-record-heading"><span class="dossier-record-kicker">READING</span><b>阅读次数</b><strong>'+Math.max(0,Math.floor(Number(s.readingCount)||0))+'</strong><span class="dossier-record-chevron" aria-hidden="true"></span></summary><div class="dossier-record-content"><div class="dossier-reading-list">'+readingRows+'</div></div></details>';
 $('drawer').classList.add('open');
}
function openCalendar(){selectedCalendarDay=0;ensureSchedule();$('drawer').classList.remove('open','profile-expanded');$('stage').classList.add('calendar-mode');$('stage').style.touchAction='pan-y';renderCalendar();document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tab==='日程'))}
function refreshTopActions(){let n=s.events.filter(e=>e.status==='open'&&e.type!=='player-action').length;let c=$('eventCount');if(c)c.textContent=n?'· '+n:''}
function renderSettings(){
 window.ArdayDungeonBoardRuntime?.pauseBoard?.();
 $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded','furniture-drawer','inventory-confirm-modal');
 $('stage').classList.remove('inventory-confirm-active');
 $('drawer').classList.add('settings-fullscreen');
 $('drawer').querySelector('.furniture-close')?.remove();
 $('drawerTitle').textContent='设置';
 $('choices').className='choices settings-view';
 const slotKey=n=>'arday-manual-save-slot-'+n;
 const readSlot=n=>{try{const value=JSON.parse(localStorage.getItem(slotKey(n))||'null');return value&&value.version===1&&value.state&&typeof value.state==='object'?value:null}catch(e){return null}};
 // Migrate the previous single manual save into slot 1 without overwriting an existing slot.
 try{if(!localStorage.getItem(slotKey(1))){const legacy=JSON.parse(localStorage.getItem('arday-manual-save-v1')||'null');if(legacy&&legacy.version===1&&legacy.state)localStorage.setItem(slotKey(1),JSON.stringify(legacy))}}catch(e){console.warn('Legacy save migration skipped:',e)}
 const formatSavedAt=value=>{const date=new Date(value||0);return Number.isNaN(date.getTime())?'时间未知':date.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})};
 const slots=[1,2,3].map(n=>{const data=readSlot(n);return {n,data}});
 $('choices').innerHTML='<section class="settings-poster"><header class="settings-poster-head"><div class="settings-poster-mark">A<span>·</span>3</div><div class="settings-poster-kicker">ARDAY / PERSONAL ARCHIVE</div><h2>游戏设置</h2><div class="settings-poster-sub">SAVE YOUR DAYS, KEEP YOUR STORY</div></header><div class="settings-poster-body"><section class="settings-module settings-archive-module"><button class="settings-section-label settings-module-toggle" type="button" aria-expanded="true" aria-controls="settingsArchiveContent"><span>存档管理</span><em>ARCHIVE SLOTS / 03</em></button><div class="settings-module-content" id="settingsArchiveContent"><div class="settings-slots">'+slots.map(({n,data})=>'<article class="settings-slot '+(data?'is-occupied':'is-empty')+'" data-slot="'+n+'"><div class="slot-index"><small>DATA</small><b>0'+n+'</b></div><div class="slot-content"><strong>存档位 '+n+'</strong><span class="slot-status">'+(data?'已保存 · '+formatSavedAt(data.savedAt):'空存档位')+'</span></div><div class="slot-actions"><button class="slot-save" data-slot-save="'+n+'">保存</button><button class="slot-load" data-slot-load="'+n+'" '+(data?'':'disabled')+'>读取</button></div></article>').join('')+'</div><div class="settings-poster-foot"><span>ARDAY ARCHIVE SYSTEM</span><span>01 — 03</span></div></div></section><section class="settings-module settings-reset-module is-collapsed"><button class="settings-section-label settings-module-toggle" type="button" aria-expanded="false" aria-controls="settingsResetContent"><span>重新开始</span><em>NEW JOURNEY</em></button><div class="settings-module-content" id="settingsResetContent"><button class="settings-restart" id="settingsNewGame"><span>↻</span><b>新的开始</b><small>NEW JOURNEY</small></button></div></section></div></section>';
 $('choices').querySelectorAll('.settings-module-toggle').forEach(toggle=>toggle.addEventListener('click',()=>{const module=toggle.closest('.settings-module'),collapsed=module.classList.toggle('is-collapsed');toggle.setAttribute('aria-expanded',String(!collapsed));}));
  document.querySelectorAll('[data-slot-save]').forEach(button=>button.onclick=()=>{const n=Number(button.dataset.slotSave);if(!Number.isInteger(n)||n<1||n>3)return;try{if(!save()){toast('当前进度保存失败');return}localStorage.setItem(slotKey(n),JSON.stringify({version:1,savedAt:Date.now(),state:s}));toast('已保存至存档位 '+n);renderSettings()}catch(error){console.error('Manual save failed:',error);toast('存档空间不足，保存失败')}});
 document.querySelectorAll('[data-slot-load]').forEach(button=>button.onclick=async()=>{const n=Number(button.dataset.slotLoad),slot=readSlot(n);if(!slot){toast('这个存档位为空或已损坏');return}if(!await confirmGameAction('读取存档','读取存档位 '+n+' 将覆盖当前进度，确定继续吗？'))return;try{localStorage.setItem('arday-save-v3',JSON.stringify(slot.state));skipUnloadSave=true;location.reload()}catch(error){skipUnloadSave=false;console.error('Manual load failed:',error);toast('存档读取失败')}});
 $('settingsNewGame').onclick=async()=>{if(!await confirmGameAction('重新开始','确定重新开始吗？当前游戏进度将被清除，三个手动存档位不会受到影响。'))return;try{localStorage.setItem(forceNewGameKey,'1');localStorage.removeItem('arday-save-v3');location.reload()}catch(error){console.error('New game reset failed:',error);localStorage.removeItem(forceNewGameKey);toast('重新开始失败，请检查浏览器存储空间')}};
 $('drawer').classList.add('open');
}
 $('profileEntry').addEventListener('click',()=>{window.ArdayDungeonBoardRuntime?.pauseBoard?.();if($('drawer').classList.contains('open')&&$('drawerTitle').textContent==='人物档案'){$('drawer').classList.remove('open','profile-expanded');return}renderProfile()});
let settingsClickTimer=null,settingsClickCount=0;
$('settingsEntry').addEventListener('click',event=>{event.preventDefault();settingsClickCount++;if(settingsClickCount===1){settingsClickTimer=setTimeout(()=>{settingsClickCount=0;settingsClickTimer=null;window.ArdayDungeonBoardRuntime?.pauseBoard?.();if($('drawer').classList.contains('open')&&$('drawerTitle').textContent==='设置'){$('drawer').classList.remove('open');return}renderSettings()},280);return}clearTimeout(settingsClickTimer);settingsClickTimer=null;settingsClickCount=0;s.money=(Number(s.money)||0)+100000;s.moneyLog=Array.isArray(s.moneyLog)?s.moneyLog:[];s.moneyLog.unshift({account:'shared',kind:'income',amount:100000,note:'测试功能：双击设置按钮',at:Date.now()});s.moneyLog=s.moneyLog.slice(0,40);save();render();toast('测试资金已到账：共同账户 +¥100,000')});
$('recentEvents').addEventListener('click',()=>{window.ArdayDungeonBoardRuntime?.pauseBoard?.();if($('drawer').classList.contains('open')&&$('drawerTitle').textContent==='信箱'){$('drawer').classList.remove('open');return}renderEvents()});
document.querySelectorAll('[data-decorate-object]').forEach(b=>b.addEventListener('click',()=>{
 const obj=b.dataset.decorateObject,opts=obj==='沙发'?['鼠尾草绿','暖杏色','砖红色']:obj==='窗户'?['打开窗帘','合上窗帘','换一幅窗景']:['摆上花瓶','放一本书','点亮台灯'];
 $('drawerTitle').textContent='装修 · '+obj;$('choices').innerHTML='';
 opts.forEach((o,i)=>{let x=document.createElement('button');x.className='choice';x.textContent=o;x.onclick=()=>{
  if(obj==='沙发'){document.querySelector('.sofa').style.background=['#819477','#d9a77d','#b96e5c'][i];s.room.sofa=i}
  else if(obj==='窗户'){document.querySelector('.window').style.background=['linear-gradient(145deg,#b9d0c0,#f2d9a9)','linear-gradient(145deg,#9c9a91,#c9bba7)','linear-gradient(145deg,#c0d4dd,#f4d5a8)'][i];s.room.window=i}
  else{s.room.table=i;remember('room',o,1);say(o+'。')}
  save();$('drawer').classList.remove('open');
 };$('choices').appendChild(x)});
 $('drawer').classList.add('open');
}));



// === Unified activity / schedule / scene layer (v1) ===
// The calendar is the source of truth. Player actions, autonomous actions and
// scheduled actions all become time blocks in the same day schedule.






function rejectActivityProposal(activity){
 const refusals={chat:['稍等，我把手上的事忙完。','抱歉，或许我们应该做点别的事。'],computerPlay:['玩物丧志啊。','你有推荐的游戏？我记下了，之后会玩的。'],walk:['我们一起窝在家里吧。','今天似乎很冷。'],read:['我今天读过书啦，该你读书了。','没什么有趣的书。'],rest:['我可不累，还是说，你想去床上做点别的事？','生前何必久睡，死后自会长眠。']};
 const lines=refusals[activity]||['如果我拒绝你，你会伤心吗？','我很不想拒绝你，但是……'];
 say(lines[Math.floor(Math.random()*lines.length)]);s.rejections=(s.rejections||0)+1;
 if(s.rejections>=2)s.revealedTraits=[...new Set([...(s.revealedTraits||[]),'坚持自己的节奏'])];
}
function dayAnchorAt(value){
 const d=new Date(value);
 /* The simulation day changes at local midnight. */
 d.setHours(0,0,0,0);
 return d;
}
function keyAt(value){return dayKey(dayAnchorAt(value))}
function ensureScheduleAt(value){
 const currentKey=keyAt(Date.now()),requestedKey=keyAt(value);
 if(!s.calendar)s.calendar={anchor:currentKey,days:{},version:5};
 s.calendar.days=s.calendar.days||{};
 // Apply migrations in ascending order. Never advance the version before older migrations run.
 if((s.calendar.version||0)<6){
  s.calendar.anchor=currentKey;
  Object.keys(s.calendar.days).forEach(k=>{
   s.calendar.days[k]=(s.calendar.days[k]||[]).filter(ev=>!['routine','personal','free'].includes(ev.kind));
   if(!s.calendar.days[k].length)delete s.calendar.days[k];
  });
  s.sleepPlans={};s.calendar.version=6;
 }
 if((s.calendar.version||0)<9){
  Object.keys(s.calendar.days).forEach(k=>{s.calendar.days[k]=(s.calendar.days[k]||[]).map(ev=>ev.autonomous?{...ev,kind:'autonomous',source:ev.source||'simulation'}:ev)});
  s.calendar.version=9;
 }
 if((s.calendar.version||0)<10){
  const fixed=new Set(['read','rest','computerPlay','walk','chat']);
  Object.keys(s.calendar.days).forEach(k=>{s.calendar.days[k]=(s.calendar.days[k]||[]).filter(ev=>!(ev.kind==='personal'&&fixed.has(ev.activity)))});
  s.calendar.version=10;
 }
 if((s.calendar.version||0)<11){
  // Remove obsolete schedule activities by validating against the canonical activity registry.
  Object.keys(s.calendar.days).forEach(k=>{
   s.calendar.days[k]=(s.calendar.days[k]||[]).filter(ev=>!ev.activity||!!activityMeta[ev.activity]);
   if(!s.calendar.days[k].length)delete s.calendar.days[k];
  });
  s.activityLog=(s.activityLog||[]).filter(entry=>!entry.activity||!!activityMeta[entry.activity]);
  if(s.sharedGoal?.id==='meal')s.sharedGoal=null;
  s.calendar.version=11;
 }
 if((s.calendar.version||0)<12){
  delete s.pendingWork;
  s.calendar.version=12;
 }
 if((s.calendar.version||0)<13){
  Object.keys(s.calendar.days).forEach(key=>{const day=s.calendar.days[key]||[];for(let hour=0;hour<24;hour++){if(!day.some(ev=>hour>=ev.start&&hour<ev.end))day.push({start:hour,end:hour+1,title:'自主安排',kind:'autonomous',activity:'autonomous',autonomous:true,source:'simulation',unresolved:true})}day.sort((a,b)=>a.start-b.start);s.calendar.days[key]=day});
  s.calendar.version=13;
 }
 if((s.calendar.version||0)<14){
  Object.keys(s.calendar.days).forEach(key=>{
   s.calendar.days[key]=(s.calendar.days[key]||[]).filter(ev=>!(ev.kind==='routine'&&ev.activity==='eat'));
   [[7,'早餐'],[12,'午餐'],[18,'晚餐']].forEach(([hour,title])=>writeBlockForKey(key,hour,hour+1,{title,kind:'routine',activity:'eat'}));
  });
  s.calendar.version=14;
 }
 if((s.calendar.version||0)<15){
  Object.keys(s.calendar.days).forEach(key=>{
   s.calendar.days[key]=(s.calendar.days[key]||[]).map(ev=>{
    if(ev.kind!=='proposal')return ev;
    const {withPlayer,byPlayer,startedBy,anchor,furnitureId,furnitureKind,...rest}=ev;
    return {...rest,title:'自主安排',kind:'autonomous',activity:'autonomous',autonomous:true,source:'simulation',unresolved:true};
   });
  });
  s.calendar.version=15;
 }
 if((s.calendar.version||0)<16){
  const recent=[...(s.activityLog||[]).slice(-5).map(item=>item.activity)];
  Object.keys(s.calendar.days).sort().forEach(key=>{
   const day=(s.calendar.days[key]||[]).sort((a,b)=>a.start-b.start);
   day.forEach(ev=>{
    if(ev.kind==='autonomous'&&(ev.unresolved||ev.activity==='autonomous'))Object.assign(ev,createAutonomousScheduleEvent(ev.start,recent),{end:ev.end||ev.start+1});
    if(ev.activity&&ev.activity!=='idle'){recent.push(ev.activity);if(recent.length>5)recent.shift()}
   });
   s.calendar.days[key]=day;
  });
  s.calendar.version=16;
 }
 if((s.calendar.version||0)<17){
  // Short interactions are player-triggered only and must never survive as scheduled blocks.
  Object.keys(s.calendar.days).forEach(key=>{
   const day=s.calendar.days[key]||[];
   s.calendar.days[key]=day.filter(ev=>!ev.activity||activityMeta[normalizeActivity(ev.activity)]?.duration!=='short');
   if(!s.calendar.days[key].length)delete s.calendar.days[key];
  });
  s.calendar.version=17;
 }
 if((s.calendar.version||0)<18){
  const now=new Date(),today=keyAt(now),hour=now.getHours(),recent=[...(s.activityLog||[]).slice(-5).map(item=>item.activity)];
  Object.keys(s.calendar.days).sort().forEach(key=>{
   if(key<today)return;
   const day=(s.calendar.days[key]||[]).sort((a,b)=>a.start-b.start);
   day.forEach(ev=>{
    if(ev.kind==='autonomous'&&(key>today||ev.start>hour))Object.assign(ev,createAutonomousScheduleEvent(ev.start,recent),{end:ev.end||ev.start+1});
    if(ev.activity&&ev.activity!=='idle'&&ev.activity!=='autonomous'){recent.push(ev.activity);if(recent.length>5)recent.shift()}
   });
   s.calendar.days[key]=day;
  });
  s.calendar.version=18;
 }
 if((s.calendar.version||0)<19){
  // Migrate active dungeon sessions onto the calendar block; the schedule owns the end time.
  const mission=s.activeDungeon;
  if(mission&&mission.status==='active'){
   let located=null,locatedKey=null;
   Object.keys(s.calendar.days||{}).some(key=>(s.calendar.days[key]||[]).some(ev=>{
    if(ev.dungeonId===mission.id){located=ev;locatedKey=key;return true}return false
   }));
   if(!located){
    const now=new Date(),key=keyAt(now),hour=now.getHours();
    writeBlockForKey(key,hour,hour+1,{title:'副本',kind:'dungeon',activity:'dungeon',dungeonId:mission.id,priority:'forced'});
    located=eventAt(key,hour);locatedKey=key;
   }
   located.title='副本';located.kind='dungeon';located.activity='dungeon';
   const start=new Date(locatedKey+'T00:00:00');start.setHours(Number(located.start)||0,0,0,0);
   const finish=new Date(locatedKey+'T00:00:00');finish.setHours(Number(located.end)||24,0,0,0);
   mission.scheduleKey=locatedKey;mission.scheduleStartHour=located.start;mission.startAt=start.getTime();mission.endsAt=finish.getTime();mission.scheduleEndAt=finish.getTime();
   s.activeInteraction=null;
  }
  Object.keys(s.calendar.days||{}).forEach(key=>(s.calendar.days[key]||[]).forEach(ev=>{
   if(ev.kind==='dungeon'){ev.title='副本';ev.activity='dungeon'}
  }));
  s.calendar.version=19;
 }
 if((s.calendar.version||0)<20){
  // Replan consecutive identical autonomous activities; sleep is the sole exception.
  Object.keys(s.calendar.days||{}).forEach(key=>{
   const day=(s.calendar.days[key]||[]).sort((a,b)=>a.start-b.start);
   let previous=null;
   for(const ev of day){
    const activity=normalizeActivity(ev.activity);
    if(activity&&activity!=='idle'&&activity!=='sleep'&&activity===previous&&ev.kind==='autonomous'){
     Object.assign(ev,{title:'自主安排',activity:'autonomous',kind:'autonomous',autonomous:true,source:'simulation',unresolved:true,room:null,anchor:null,furnitureId:null,furnitureKind:null});
    }else if(activity&&activity!=='idle'&&activity!=='sleep'){previous=activity}
    else if(activity==='sleep')previous='sleep';
   }
   s.calendar.days[key]=day;
  });
  s.calendar.version=20;
 }
 if((s.calendar.version||0)<21){s.sleepPlans=s.sleepPlans||{};s.calendar.version=21}
 if((s.calendar.version||0)<23){
  Object.keys(s.calendar.days||{}).forEach(key=>{s.calendar.days[key]=(s.calendar.days[key]||[]).filter(ev=>!['food','company'].includes(ev.activity));if(!s.calendar.days[key].length)delete s.calendar.days[key]});
  s.activityLog=(s.activityLog||[]).filter(entry=>!['food','company'].includes(entry.activity));
  if(['food','company'].includes(s.activeInteraction?.activity))s.activeInteraction=null;
  if(['food','company'].includes(s.currentActivity)){s.currentActivity='idle';s.currentActivityAnchor=null;s.currentActivityFurnitureId=null}
  s.calendar.version=23;
 }
 
 
 
 
 
 if((s.calendar.version||0)<24){
  // Remove legacy scheduled meals and all saved autonomous cooking/eating blocks.
  Object.keys(s.calendar.days||{}).forEach(key=>{
   s.calendar.days[key]=(s.calendar.days[key]||[]).filter(ev=>!['eat','cook'].includes(normalizeActivity(ev.activity)));
   if(!s.calendar.days[key].length)delete s.calendar.days[key];
  });
  if(['eat','cook'].includes(normalizeActivity(s.currentActivity))&&!s.activeInteraction){
   s.currentActivity='idle';s.currentActivityAnchor=null;s.currentActivityRoom='living';s.currentActivityFurnitureId=null;
  }
  if(['eat','cook'].includes(normalizeActivity(s.activeInteraction?.activity)))s.activeInteraction=null;
  s.calendar.version=24;
 }
 if((s.calendar.version||0)<25){
  Object.keys(s.calendar.days||{}).forEach(key=>{
   writeBlockForKey(key,8,9,{title:'早餐',kind:'routine',activity:'eat'});
   writeBlockForKey(key,12,13,{title:'午餐',kind:'routine',activity:'eat'});
   writeBlockForKey(key,18,19,{title:'晚餐',kind:'routine',activity:'eat'});
  });
  s.calendar.version=25;
 }
 if(s.calendar.anchor!==currentKey&&requestedKey>=currentKey){
  s.calendar.anchor=currentKey;
  Object.keys(s.calendar.days).forEach(k=>{if(k<currentKey)delete s.calendar.days[k]});
  Object.keys(s.sleepPlans||{}).forEach(k=>{if(k<currentKey)delete s.sleepPlans[k]});
 }
 const ensureDay=key=>{
  const existing=s.calendar.days[key];
  if(!existing)s.calendar.days[key]=buildDay(key);
  const day=s.calendar.days[key];
  for(let hour=0;hour<24;hour++)if(!day.some(ev=>hour>=ev.start&&hour<ev.end)){
   const history=day.filter(ev=>Number(ev.start)<hour).sort((a,b)=>a.start-b.start);
   const recent=history.map(ev=>ev.activity).filter(Boolean);
   const planned=createAutonomousScheduleEvent(hour,recent,history);day.push(planned);
  }
  day.sort((a,b)=>a.start-b.start);
 };
 ensureDay(currentKey);
 for(let i=1;i<=2;i++)ensureDay(dayKey(plusDays(dayAnchor(),i)));
 if(!s.calendar.days[requestedKey])ensureDay(requestedKey);
 [currentKey,dayKey(plusDays(dayAnchor(),1)),dayKey(plusDays(dayAnchor(),2)),requestedKey].filter((key,index,array)=>array.indexOf(key)===index&&s.calendar.days[key]).forEach(ensureSleepSchedule);
 // Replan only future autonomous slots when the set or placement of home furniture changes.
 const furnitureSignature=JSON.stringify({activityCatalogVersion:2,furniture:(s.placed||[]).filter(item=>item&&item.id).map(item=>({id:String(item.id),name:String(item.name||''),room:String(item.room||''),supportId:String(item.supportId||''),kind:furnitureKindForPlaced(item)})).sort((a,b)=>a.id.localeCompare(b.id))});
 if(s.calendar.autonomyFurnitureSignature!==furnitureSignature){
  const currentHour=new Date().getHours();
  Object.keys(s.calendar.days||{}).filter(key=>key>=currentKey).sort().forEach(key=>{
   const day=(s.calendar.days[key]||[]).sort((a,b)=>a.start-b.start),recent=[];
   day.forEach(ev=>{
    const isFuture=key>currentKey||Number(ev.start)>currentHour;
    if(ev.kind==='autonomous'&&isFuture){
     const start=ev.start,end=ev.end,withPlayer=ev.withPlayer;
     const history=day.filter(item=>Number(item.start)<Number(start));
     const planned=createAutonomousScheduleEvent(start,recent,history);
     Object.assign(ev,planned,{start,end,...(withPlayer?{withPlayer}: {})});
    }
    if(ev.activity&&ev.activity!=='idle'&&ev.activity!=='autonomous')recent.push(ev.activity);
   });
  });
  s.calendar.autonomyFurnitureSignature=furnitureSignature;
 }
 // Enforce per-day limits on already-saved future autonomous blocks as well as newly generated ones.
 Object.keys(s.calendar.days||{}).filter(key=>key>=currentKey).sort().forEach(key=>{
  const day=(s.calendar.days[key]||[]).sort((a,b)=>a.start-b.start),counts={},history=[];
  const currentHour=key===currentKey?new Date().getHours():-1;
  for(const ev of day){
   const activity=normalizeActivity(ev.activity),limit=activityDailyLimits?.[activity];
   const editable=ev.kind==='autonomous'&&(key>currentKey||Number(ev.start)>currentHour);
   if(editable&&Number.isFinite(limit)&&(counts[activity]||0)>=limit){
    const recent=history.map(item=>item.activity).filter(Boolean);
    const replacement=createAutonomousScheduleEvent(Number(ev.start),recent,history);
    Object.assign(ev,replacement,{start:ev.start,end:ev.end});
   }
   const finalActivity=normalizeActivity(ev.activity);
   if(finalActivity)counts[finalActivity]=(counts[finalActivity]||0)+1;
   history.push(ev);
  }
  s.calendar.days[key]=day;
 });
 if(s.job?.active){
  Object.keys(s.calendar.days).filter(k=>k>=s.job.startDate).sort().forEach(key=>{
   if(!(s.calendar.days[key]||[]).some(e=>e.jobShift&&e.jobId===s.job.id)){
    writeBlockForKey(key,s.job.start,s.job.end,{title:'工作 · '+s.job.title,kind:'work',activity:'work',jobShift:true,jobId:s.job.id});
   }
  });
 }
 return requestedKey;
}
function writeBlockForKey(key,start,end,block){
 const day=s.calendar.days[key]||(s.calendar.days[key]=[]);
 const next=[];
 day.forEach(ev=>{
  if(ev.end<=start||ev.start>=end){next.push(ev);return}
  if(ev.start<start)next.push({...ev,end:start});
  if(ev.end>end)next.push({...ev,start:end});
 });
 next.push({...block,start,end});
 next.sort((a,b)=>a.start-b.start);
 s.calendar.days[key]=next;
}

function settleWorkAt(key,hour,at=Date.now()){
 const job=s.job;
 if(!job?.active||key<job.startDate||hour<job.end)return false;
 job.paidDays=job.paidDays||[];
 if(job.paidDays.includes(key))return false;
 job.paidDays.push(key);
 s.personalMoney+=Math.max(0,Number(job.salary)||0);
 moneyRecord('personal','income',Math.max(0,Number(job.salary)||0),job.title+' · 日薪',at);
 addEvent('今日薪资到账','阿尔完成了'+job.title+'的工作，获得日薪 ¥'+job.salary+'。','daily');
 remember('salary','获得'+job.title+'日薪 ¥'+job.salary,1);
 return true;
}

function applyOffline(){
 if(document.hidden)return false;
 const now=Date.now(),last=Number(s.lastTick||s.last||now);
 const offlineReplay=now-(Number(s.lastOnlineAt)||now)>=60000;
 if(!Number.isFinite(last)||last<=0){s.lastTick=now;return}
 const first=Math.floor(last/3600000)+1;
 const final=Math.floor(now/3600000);
 // Replay at most 7 days. For longer absences, retain the most recent week
 // rather than attempting an unbounded loop on a mobile browser.
 const start=Math.max(first,final-167);
 for(let t=start;t<=final;t++)processActivityAt(t*3600000,{offlineReplay});
 s.lastTick=now;
 save();
 return true;
}
function tick(){
 if(document.hidden)return;
 expireCookedMeals(Date.now());
 applyOffline();
 processPendingActivityLetters(Date.now());
 checkAbsenceLetters(Date.now());
 const now=new Date(),key=keyAt(now),hourKey=key+'-'+now.getHours();
 // On a fresh install or when reopening within the same hour, initialize the
 // current activity once. Replay above handles all completed intervening hours.
 if(s.lastUnifiedHourKey!==hourKey)processActivityAt(now.getTime());
 settleDungeonIfDue(now.getTime());
 refreshImmediateInteraction(now.getTime());
 ensurePersonalGoal(Date.now());updatePersonalGoal('balance',Date.now());
 generateDailyEvents();

 render();
 if($('stage').classList.contains('calendar-mode'))renderCalendar();
 if($('drawer').classList.contains('open')&&$('drawerTitle').textContent==='职业'&&s.careerQuotaRenderDay!==key){const activeTab=$('choices').querySelector('[data-career-tab].active')?.dataset.careerTab||'real';showCareer(activeTab)}
 save();
}


function relation(action){
 // Repeating an activity is not relationship fatigue. Boredom here means
 // emotional distance in the relationship and changes only through neglect
 // or relational conflict, not through repeated music, reading or games.
 if(['listen','walk','read','game','music','chat','computerPlay','browseWeb','program','playPiano','exercise','laundry','hug','admireDecor','admireView','watchTV','listenRecords','bouquet','admireFlowers','smellFlowers'].includes(action)){
  s.lastPlayerInteractionAt=Date.now();
  s.friend=clamp(s.friend+1);
  if(['hug','bouquet','admireFlowers'].includes(action))s.love=clamp(s.love+1);
  remember('shared',action);
 }
}



function pantryCount(k){return Math.max(0,Number(s.pantry?.[k]||0))}
function canCook(id){const r=recipes[id];return !!r&&Object.entries(r.ingredients).every(([k,n])=>pantryCount(k)>=n)}
function hasCookableRecipe(){return (s.unlockedRecipes||[]).some(id=>canCook(id))}

function buyIngredient(id,label,cost){const k=id.replace('buy-ingredient-','');if(!(k in ingredientNames))return;if(s.money<cost){toast('¥不足');return}const before=actionFeedback?.capture?.();s.money-=cost;s.pantry[k]=pantryCount(k)+1;addEvent('你补充了食材',label+'已放入冰箱。','player-action');remember('purchase','购买食材：'+label,1);saySystem('食材放进冰箱了。');const persisted=save();render();if(actionFeedback&&before)actionFeedback.success('食材已购入',before,persisted);openTab('商店',true)}
function kitchenOpen(){if(!s.roomUnlocks?.kitchen){toast('厨房尚未解锁');return}$('stage').classList.add('kitchen-mode');$('stage').classList.remove('bedroom-mode','bathroom-mode');updateArday3D()}
function kitchenClose(){$('stage').classList.remove('kitchen-mode','bedroom-mode','bathroom-mode');updateArday3D()}
function kitchenRecipeArtwork(id){
 const art={
  eggRice:{bg:'#f2dfb8',svg:'<ellipse cx="50" cy="58" rx="36" ry="25" fill="#fff8e9"/><ellipse cx="50" cy="55" rx="29" ry="18" fill="#e7c56d"/><g fill="#fff0c7"><circle cx="36" cy="51" r="5"/><circle cx="55" cy="62" r="5"/><circle cx="67" cy="48" r="4"/></g><g fill="#78905d"><path d="M30 39l7-5 3 7-7 4zM62 36l8 2-4 7-7-3zM46 68l7-4 4 6-8 3z"/></g><g fill="#c87945"><circle cx="46" cy="47" r="3"/><circle cx="60" cy="55" r="2.5"/></g>'},
  tomatoEgg:{bg:'#f4d6c6',svg:'<ellipse cx="50" cy="57" rx="36" ry="25" fill="#fff7ec"/><path d="M21 55q2-22 25-20 18-15 33 5 11 22-13 32-31 8-45-17z" fill="#d96d4e"/><path d="M33 51q-3-14 10-15 10 0 10 12-3 11-13 10-7-1-7-7zM55 62q-4-13 8-16 11 2 8 14-6 9-16 2z" fill="#f5e3a6"/><g fill="#f8efcf"><circle cx="40" cy="47" r="3"/><circle cx="63" cy="58" r="3"/></g><path d="M48 34l5-8 4 7" fill="none" stroke="#718957" stroke-width="4" stroke-linecap="round"/>'},
  vegetableSoup:{bg:'#dce8cb',svg:'<path d="M15 43q35 10 70 0l-7 29q-28 17-56 0z" fill="#f7f0dd"/><ellipse cx="50" cy="44" rx="35" ry="13" fill="#d5a85e"/><ellipse cx="50" cy="43" rx="30" ry="9" fill="#a9bd78"/><g fill="#e6c56e"><circle cx="34" cy="40" r="5"/><circle cx="60" cy="47" r="5"/><circle cx="70" cy="39" r="4"/></g><g fill="#6e8f5b"><path d="M41 35l7-7 4 8-7 5zM23 47l8-7 4 8-8 4zM55 37l6-7 5 8-8 4z"/></g><g fill="#d77c59"><circle cx="48" cy="47" r="3"/><circle cx="28" cy="38" r="2.5"/></g>'},
  beefNoodles:{bg:'#ead8b8',svg:'<path d="M13 39q37 12 74 0l-8 34q-29 15-58 0z" fill="#f7eee0"/><ellipse cx="50" cy="41" rx="37" ry="15" fill="#9c6844"/><g fill="none" stroke="#f0d58f" stroke-width="4" stroke-linecap="round"><path d="M25 40q12-17 24 0t25 0M23 47q13-13 25 0t27 0M33 33q10-9 19 0t18 0"/></g><g fill="#9b5138"><path d="M28 38l10-8 9 9-8 7zM57 50l9-9 10 7-8 9z"/></g><g fill="#78905b"><path d="M45 32l6-9 7 8-7 6zM68 35l7-6 4 8-8 4z"/></g>'},
  mushroomRisotto:{bg:'#e8dfcf',svg:'<ellipse cx="50" cy="57" rx="37" ry="25" fill="#fff7e8"/><ellipse cx="50" cy="54" rx="30" ry="18" fill="#e7d6a8"/><g fill="#f7edcf"><circle cx="34" cy="48" r="6"/><circle cx="50" cy="60" r="6"/><circle cx="67" cy="48" r="6"/></g><g fill="#927257"><path d="M27 44q2-10 10-8 8 3 5 10l-7 4zM48 53q2-11 10-8 8 3 5 11l-8 3zM62 39q2-9 9-7 8 4 4 10l-7 4z"/></g><g fill="#71875a"><path d="M43 38l4-7 5 7-5 3zM71 61l5-7 4 7-5 3z"/></g>'},
  eggToast:{bg:'#efdfc1',svg:'<path d="M19 39l51-8 14 32-52 12z" fill="#c68a52"/><path d="M25 39l43-6 10 25-44 8z" fill="#f1d18c"/><path d="M32 39q3-13 16-10 14 2 13 14-3 11-17 10-13-1-12-14z" fill="#fff4d8"/><circle cx="48" cy="40" r="7" fill="#e8ad4d"/><g fill="#6d8c5c"><path d="M25 58l7-8 6 8-7 5zM68 56l7-7 5 9-8 4z"/></g>'},
  tofuStew:{bg:'#dce7dc',svg:'<path d="M13 43q37 10 74 0l-8 30q-29 15-58 0z" fill="#f6efe0"/><ellipse cx="50" cy="44" rx="36" ry="14" fill="#b77a4d"/><g fill="#f3e6c9"><rect x="27" y="34" width="14" height="13" rx="3" transform="rotate(-8 27 34)"/><rect x="48" y="45" width="15" height="13" rx="3" transform="rotate(9 48 45)"/><rect x="59" y="31" width="13" height="12" rx="3" transform="rotate(-12 59 31)"/></g><g fill="#728b5c"><path d="M37 31l6-8 5 8-6 4zM65 57l7-7 5 8-8 3zM24 48l6-7 5 8-7 3z"/></g><g fill="#b85d45"><circle cx="48" cy="37" r="3"/><circle cx="72" cy="43" r="2.5"/></g>'},
  potatoBeef:{bg:'#eadbc6',svg:'<ellipse cx="50" cy="56" rx="37" ry="25" fill="#fff6e7"/><path d="M19 55q10-24 31-20 24-8 32 17-8 25-34 23-24 1-29-20z" fill="#a96c42"/><g fill="#e6c27b"><path d="M27 43l13-7 10 10-9 11-14-3zM54 57l10-10 12 7-5 13-14 1z"/></g><g fill="#8a4d35"><path d="M39 35l12-5 8 10-10 9-12-5zM58 65l11-8 9 7-8 9-11-2z"/></g><g fill="#708a56"><path d="M33 59l5-9 6 8-6 5zM68 37l7-8 5 8-7 4z"/></g>'},
  potatoPancake:{bg:'#f0dfbd',svg:'<ellipse cx="50" cy="57" rx="36" ry="24" fill="#fff7e8"/><path d="M24 56q-1-19 19-22 21-4 34 13 7 15-12 22-25 8-38-4-5-4-3-9z" fill="#d7a34e"/><path d="M29 54q4-13 18-14 17-2 26 12-7 14-23 15-16-1-21-13z" fill="#edc978"/><g fill="none" stroke="#78905b" stroke-width="3" stroke-linecap="round"><path d="M36 49l8-8M48 60l9-12M61 58l8-7M43 68l7-5"/></g><g fill="#fff0d1"><circle cx="36" cy="57" r="2"/><circle cx="63" cy="46" r="2"/></g>'},
  tomatoBeefPasta:{bg:'#f0d5c7',svg:'<ellipse cx="50" cy="58" rx="37" ry="25" fill="#fff7e9"/><g fill="none" stroke="#e2bd78" stroke-width="4" stroke-linecap="round"><path d="M22 52q14-20 27 0t28 0M24 61q14-18 28 0t25-1M35 43q10-13 21 0t19 0"/></g><g fill="#a9563e"><circle cx="34" cy="48" r="7"/><circle cx="62" cy="62" r="8"/><circle cx="69" cy="43" r="6"/></g><g fill="#78905d"><path d="M45 35l7-9 7 10-8 5zM27 68l7-7 6 8-8 4z"/></g>'},
  mushroomCreamSoup:{bg:'#e8dfc9',svg:'<path d="M14 42q36 12 72 0l-8 31q-28 14-56 0z" fill="#f7f0e2"/><ellipse cx="50" cy="43" rx="35" ry="13" fill="#e8d8b7"/><g fill="#a58a6a"><ellipse cx="31" cy="40" rx="8" ry="5"/><ellipse cx="53" cy="47" rx="8" ry="5"/><ellipse cx="70" cy="38" rx="7" ry="5"/></g><g fill="#71875a"><path d="M42 34l5-8 6 8-6 4zM65 55l6-7 5 8-7 3z"/></g>'},
  cheesePotatoGratin:{bg:'#f0dfbd',svg:'<rect x="13" y="31" width="74" height="42" rx="12" fill="#f8f0df"/><path d="M19 48q9-17 19-4t18-2 25 6l-5 18H24z" fill="#e3b65f"/><g fill="#f3d37e"><circle cx="31" cy="49" r="8"/><circle cx="51" cy="43" r="8"/><circle cx="69" cy="52" r="8"/></g><g fill="#78905d"><path d="M42 59l5-8 6 8-6 4zM66 39l5-7 5 8-7 3z"/></g>'},
  mushroomTofuEgg:{bg:'#f2e5c7',svg:'<path d="M14 43q36 10 72 0l-8 30q-28 14-56 0z" fill="#f8f1e3"/><ellipse cx="50" cy="44" rx="34" ry="13" fill="#e8cf88"/><g fill="#f4e4c2"><rect x="27" y="35" width="14" height="13" rx="4"/><rect x="49" y="45" width="15" height="13" rx="4"/></g><g fill="#9a8061"><ellipse cx="35" cy="34" rx="8" ry="5"/><ellipse cx="68" cy="43" rx="8" ry="5"/></g><g fill="#78905d"><path d="M45 34l5-8 6 8-6 4zM68 60l5-7 6 8-7 3z"/></g>'},
  carrotBeefRice:{bg:'#eadcc8',svg:'<ellipse cx="50" cy="57" rx="37" ry="25" fill="#fff7e8"/><ellipse cx="50" cy="55" rx="29" ry="18" fill="#e8d7ad"/><g fill="#985a3c"><ellipse cx="34" cy="48" rx="8" ry="6"/><ellipse cx="60" cy="61" rx="8" ry="6"/><ellipse cx="66" cy="45" rx="7" ry="5"/></g><g fill="#df9148"><rect x="26" y="57" width="9" height="7" rx="2" transform="rotate(-20 26 57)"/><rect x="51" y="39" width="9" height="7" rx="2" transform="rotate(15 51 39)"/><rect x="69" y="55" width="8" height="6" rx="2"/></g><g fill="#78905d"><circle cx="43" cy="40" r="3"/><circle cx="72" cy="66" r="3"/></g>'},
  garlicMushroomPancake:{bg:'#f0dfbd',svg:'<ellipse cx="50" cy="57" rx="37" ry="24" fill="#fff7e8"/><ellipse cx="50" cy="55" rx="30" ry="18" fill="#d6a45c"/><g fill="#9b7654"><ellipse cx="31" cy="47" rx="8" ry="6"/><ellipse cx="52" cy="61" rx="8" ry="6"/><ellipse cx="68" cy="47" rx="8" ry="6"/></g><g fill="#78905d"><path d="M40 39l6-8 6 8-6 4zM65 62l6-8 6 8-7 4z"/></g>'}
 ,
  teriyakiChickenRice:{bg:'#eadcc8',svg:'<ellipse cx="50" cy="58" rx="37" ry="25" fill="#fff7e8"/><ellipse cx="48" cy="58" rx="27" ry="16" fill="#e8d7ad"/><g fill="#9a5735"><path d="M23 43q8-12 20-4l7 13-14 8-14-6zM53 49q9-13 20-4l8 13-13 9-16-7z"/></g><g fill="#e8c45f"><circle cx="37" cy="42" r="2"/><circle cx="65" cy="58" r="2"/></g>'},
  creamyCornSoup:{bg:'#f0e3c9',svg:'<path d="M14 42q36 12 72 0l-8 31q-28 14-56 0z" fill="#f7f0e2"/><ellipse cx="50" cy="43" rx="35" ry="13" fill="#ead9b6"/><g fill="#e8c45f"><circle cx="30" cy="40" r="3"/><circle cx="41" cy="47" r="3"/><circle cx="55" cy="38" r="3"/><circle cx="68" cy="46" r="3"/></g>'},
  strawberryPancake:{bg:'#f4dfd9',svg:'<ellipse cx="50" cy="61" rx="37" ry="22" fill="#fff7e8"/><path d="M22 57q3-22 28-22t29 22q-6 16-29 17-23-1-28-17z" fill="#d7a45e"/><path d="M28 54q5-12 22-12t22 12" fill="none" stroke="#f4eadb" stroke-width="7" stroke-linecap="round"/><g fill="#c94f5c"><path d="M34 39q-7-10 1-13 8 0 6 9l-4 8zM56 42q-5-11 3-14 8 2 5 10l-5 7z"/></g>'},
  chickenMushroomPasta:{bg:'#e8dfcf',svg:'<ellipse cx="50" cy="58" rx="37" ry="24" fill="#fff7e8"/><g fill="none" stroke="#e7d2a8" stroke-width="4" stroke-linecap="round"><path d="M22 53q14-19 27 0t28 0M25 63q14-16 28 0t25 0"/></g><g fill="#b9855b"><ellipse cx="35" cy="43" rx="8" ry="6"/><ellipse cx="62" cy="57" rx="8" ry="6"/></g>'},
  cornCheeseRice:{bg:'#f0dfbd',svg:'<rect x="13" y="31" width="74" height="42" rx="12" fill="#f8f0df"/><path d="M19 48q9-17 19-4t18-2 25 6l-5 18H24z" fill="#e3b65f"/><g fill="#e8c45f"><circle cx="31" cy="49" r="4"/><circle cx="51" cy="43" r="4"/><circle cx="69" cy="52" r="4"/></g>'}
 };
 const item=art[id]||art.eggRice;
 return '<svg viewBox="0 0 100 100" role="img" aria-label="'+(recipes[id]?.name||'料理')+'" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="'+item.bg+'"/><circle cx="50" cy="50" r="42" fill="#ffffff" opacity=".22"/>'+item.svg+'</svg>';
}
function openKitchenPanel(){
 $('drawer').classList.remove('exchange-drawer','furniture-drawer','shop-drawer','profile-expanded');
 $('drawer').querySelector('.furniture-close')?.remove();
 kitchenOpen();
 const cards=Object.entries(recipes).filter(([id])=>(s.unlockedRecipes||[]).includes(id)).map(([id,recipe])=>{
  const enough=canCook(id),parts=Object.entries(recipe.ingredients),ingredients=parts.map(([key,count])=>'<span class="kitchen-recipe-ingredient'+(pantryCount(key)>=count?' ready':' missing')+'">'+ingredientNames[key]+' <b>×'+count+'</b></span>').join('');
  return '<article class="kitchen-recipe-card"><div class="kitchen-recipe-art">'+kitchenRecipeArtwork(id)+'</div><div class="kitchen-recipe-main"><div class="kitchen-recipe-heading"><strong>'+recipe.name+'</strong><span class="kitchen-recipe-benefit">饱腹 +'+recipe.hunger+'</span></div><div class="kitchen-recipe-ingredients">'+ingredients+'</div></div><button type="button" class="kitchen-cook-button" data-recipe="'+id+'" '+(enough?'':'disabled')+'>'+(enough?'开始制作':'食材不足')+'</button></article>';
 }).join('')||'<p class="kitchen-empty-note">暂无菜谱</p>';
 $('drawerTitle').textContent='厨房';
 $('choices').className='choices cooking-panel';
 $('choices').innerHTML='<button type="button" id="kitchen-close" class="kitchen-close" aria-label="关闭烹饪界面" title="关闭">×</button><header class="kitchen-menu-heading"><h2>菜单</h2></header><section class="kitchen-menu"><div class="kitchen-recipe-list">'+cards+'</div></section>';
 $('choices').querySelectorAll('[data-recipe]').forEach(button=>button.onclick=()=>cookRecipeForPlayer(button.dataset.recipe));
 $('kitchen-close').onclick=()=>{ $('drawer').classList.remove('open');kitchenClose(); };
 $('drawer').classList.add('open');
}
function cookRecipeForPlayer(id){const recipe=recipes[id];if(!recipe||(s.unlockedRecipes||[]).indexOf(id)<0){toast('请先购买这道菜的菜谱');return}if(!canCook(id)){toast('食材不足');return}Object.entries(recipe.ingredients).forEach(([key,count])=>s.pantry[key]=pantryCount(key)-count);const itemName='成品食物·'+recipe.name,meal=addInventoryItem(itemName,'food');meal.preparedBy='player';meal.expiresAt=Date.now()+6*3600000;meal.originalPrice=Object.entries(recipe.ingredients).reduce((sum,[key,count])=>sum+(ingredientUnitPrices[key]||0)*count,0);addEvent('完成了一道料理',recipe.name+'已放入物品栏，保鲜时间为六小时。','system-action');remember('cooking','亲手制作：'+recipe.name,2);saySystem(recipe.name+'做好了。六小时内记得吃掉。');save();render();openKitchenPanel();toast('已制作：'+recipe.name)}
// Presentation only. The schedule processor is the sole writer of currentActivity.
const immediateInteractionDuration=120000;
const immediateInteractionRefusalRate=.3;
function finishImmediateInteraction(at=Date.now()){
 const interaction=s.activeInteraction;if(!interaction)return false;if(s.activeDungeon){s.activeInteraction=null;return false}if(at<Number(interaction.endsAt||0))return false;
 const currentKey=keyAt(at),currentHour=new Date(at).getHours();
 if(s.lastUnifiedHourKey!==currentKey+'-'+currentHour)processActivityAt(at);
 s.activeInteraction=null;
 const activity=normalizeActivity(interaction.activity),meta=activityMeta[activity];
 if(activity==='read')recordReadingSession(null,at);
 if(activity==='combatTraining')grantCombatTrainingAttribute(at);
 if(activity==='walk')discoverSpecialCommission(at);
 if(meta){
  const effects={...(meta.effect||{})};
  if(Object.prototype.hasOwnProperty.call(energyEffects,activity))effects.energy=Number(energyEffects[activity])||0;
  applyActivityEffectsWithFeedback(effects);
  recordActivityPreference(activity,at);
  if(['read','write','program'].includes(activity))updatePersonalGoal(activity==='program'?'write':activity,at);
  relation(activity);
  s.activityLog=s.activityLog||[];s.activityLog.push({activity,key:keyAt(at),hour:new Date(at).getHours(),at,withPlayer:true,immediate:true});
  if(s.activityLog.length>100)s.activityLog.splice(0,s.activityLog.length-100);
  remember('shared',activityLabel(activity)+' · 即时互动',1);
 }
 const restored=resolveScheduledActivity(keyAt(at),new Date(at).getHours()),scheduled=restored.event;
 const restoredActivity=normalizeActivity(restored.activity||s.currentActivity||'idle');
 const restoredMeta=activityMeta[restoredActivity]||{};
 s.currentActivity=restoredActivity;
 s.currentActivityAnchor=scheduled?.anchor||restoredMeta.anchor||null;
 s.currentActivityRoom=scheduled?.room||(restoredActivity==='sleep'?'bedroom':'living');
 s.currentActivityFurnitureId=scheduled?.furnitureId||null;
 presentActivity(restoredActivity,s.currentActivityAnchor,s.currentActivityRoom,s.currentActivityFurnitureId);
 say('还行。下次也要和我一起。');
 save();render();return true;
}
function refreshImmediateInteraction(at=Date.now()){
 const interaction=s.activeInteraction;if(!interaction)return false;if(s.activeDungeon){s.activeInteraction=null;return false}
 if(at>=Number(interaction.endsAt||0))return finishImmediateInteraction(at);
 const hourKey=keyAt(at)+'-'+new Date(at).getHours();
 if(interaction.presentationHourKey!==hourKey){interaction.presentationHourKey=hourKey;presentActivity(interaction.activity,interaction.anchor||null,interaction.room||null,interaction.furnitureId||null)}
 return true;
}
function beginImmediateInteraction(action,options={}){
 if(s.activeDungeon){toast('副本进行中，暂时无法进行即时互动');return false}
 const activity=normalizeActivity(action),meta=activityMeta[activity];
 if(!meta||activity==='idle'||!['short','long'].includes(meta.duration))return false;
 if(activity==='combatTraining'&&combatTrainingDailyCount()>=3){saySystem('今天的力量与敏捷训练额度已经用完。');return false;}
 if(meta.duration==='short'&&!['furniture','window'].includes(options.source))return false;
 const now=Date.now(),hourKey=keyAt(now)+'-'+new Date(now).getHours();
 if(activity==='guildTraining'){saySystem('请在组织身份中的每日训练板块参加训练。');return false}
 if(s.lastUnifiedHourKey!==hourKey)processActivityAt(now);
 const availability=resolveCharacterAvailability(new Date(now));
 if(availability.status!=='available'){
  const messages={sleeping:'别吵。',working:'正在工作中，有事请留言。',eating:'你也想来一起吃饭吗？坐下吧。',outside:'有事请留言。',busy:'等阿尔回来再告诉他吧。'};
  if(availability.status==='busy')saySystem(messages.busy);else say(messages[availability.status]||messages.busy);return false;
 }
 if(s.activeInteraction&&now<Number(s.activeInteraction.endsAt||0)){say('这么贪心？三心二意可不好。');return false}
 const requiredFurniture=meta.requires;
 const sourceFurniture=(s.placed||[]).find(item=>String(item.id)===String(options.furnitureId));
 if(options.source==='furniture'||options.source==='window'){
  if(options.source==='window'){
   if(!furnitureActivities.window?.activities?.[activity]){saySystem('这扇窗户没有配置这项互动。');return false}
  }else{
   if(!sourceFurniture){saySystem('这件家具暂时无法执行该互动。');return false}
   const sourceKind=furnitureKindForPlaced(sourceFurniture),sourceSet=sourceKind&&furnitureActivities[sourceKind];
   if(!sourceSet?.activities?.[activity]){saySystem('这件家具没有配置这项互动。');return false}
   if(!furnitureRequirementAvailable(requiredFurniture,sourceFurniture.room)){saySystem('这件家具附近还没有适合进行这项活动的设备。');return false}
   if(activity==='computerPlay'&&sourceKind==='desk'&&!((s.placed||[]).some(entry=>entry.name==='电脑'&&String(entry.supportId)===String(sourceFurniture.id)))){saySystem('这张书桌上还没有放置电脑。');return false}
   if(['computerPlay','write','browseWeb','program','guildTraining'].includes(activity)&&sourceKind==='computer'&&!((s.placed||[]).some(entry=>String(entry.id)===String(sourceFurniture.supportId)&&furnitureKindForPlaced(entry)==='desk'))){saySystem('这台电脑需要放在书桌上才能使用。');return false}
  }
 }else if(requiredFurniture&&!hasAutonomyFurniture(requiredFurniture,options.room||null)){saySystem('家里还没有适合进行这项活动的家具。');return false}
 const furnitureId=String(options.furnitureId||options.furnitureKind||'unspecified');
 const attemptKey=hourKey,attemptId=furnitureId+'|'+activity,attempts=s.interactionAttempts[attemptKey]||[];
 if(attempts.includes(attemptId)){say('这么想做的话，明天吧。');return false}
 const startedAt=now,durationMs=meta.duration==='short'?24000:120000;
 const nextScheduleBoundary=new Date(now);nextScheduleBoundary.setMinutes(0,0,0);nextScheduleBoundary.setHours(nextScheduleBoundary.getHours()+1);
 if(startedAt+durationMs>nextScheduleBoundary.getTime()){say('这段时间不够完成互动，等下一段日程开始再说吧。');return false}
 if(meta.duration==='long'&&activity!=='combatTraining'&&!consumeDailyChanceAttempt('日程互动申请',now))return false;
 s.interactionAttempts[attemptKey]=[...attempts,attemptId];
 Object.keys(s.interactionAttempts).forEach(key=>{if(key.slice(0,10)<hourKey.slice(0,10))delete s.interactionAttempts[key]});save();
 if(meta.duration==='long'&&Math.random()<immediateInteractionRefusalRate){rejectActivityProposal(activity);save();return false}
 s.activeInteraction={activity,anchor:options.anchor||meta.anchor||null,furnitureId,room:sourceFurniture?.room||options.room||'living',startedAt,endsAt:startedAt+durationMs,interrupted:{activity:s.currentActivity||availability.activity||'idle',anchor:s.currentActivityAnchor||null},presentationHourKey:hourKey};
 presentActivity(activity,s.activeInteraction.anchor,s.activeInteraction.room,furnitureId);say('想让我陪你？那我勉为其难试试吧。');save();return true;
}
function presentActivity(activity,anchor=null,room=null,furnitureId=null){
 const a=normalizeActivity(activity);if(!activityMeta[a])return;updateArday3D(a,anchor,room,furnitureId);
}
function furnitureKindForPlaced(item){
 const name=String(item?.name||'');
 if(/沙发|躺椅|懒人沙发|沙发床/.test(name))return 'sofa';
 if(/餐桌/.test(name))return 'dining';
 if(/^冰箱/.test(name))return 'fridge';
 if(/灶/.test(name))return 'stove';
 if(/淋浴间/.test(name))return 'shower';
 if(/浴缸/.test(name))return 'bathtub';
 if(/马桶/.test(name))return 'toilet';
 if(/水槽|洗手台/.test(name))return 'sink';
 if(/上床下桌/.test(name))return 'loftBed';
 if(/^(?:床(?:$|·)|布艺床|双人床|软包床|木框床|榻榻米)/.test(name))return 'bed';
 if(/坐垫|蒲团/.test(name))return 'cushion';
 if(/椅/.test(name)||/凳子/.test(name))return 'chair';
 if(/书架|书柜/.test(name))return 'bookshelf';
 if(/书桌/.test(name))return 'desk';
 if(/^电脑/.test(name))return 'computer';
 if(/^电视(?:$|·)/.test(name))return 'television';
 if(/唱片机/.test(name))return 'recordPlayer';
 if(/捧花摆件/.test(name))return 'bouquet';
 if(/钢琴/.test(name))return 'piano';
 if(/洗衣机/.test(name))return 'washingMachine';
 if(/跑步机/.test(name))return 'treadmill';
 if(/力量敏捷训练架/.test(name))return 'combatTrainingRig';
 if(/哑铃架/.test(name))return 'dumbbellRack';
 if(/窗户|^窗$/.test(name))return 'window';
 if(/海报|壁画|照片墙/.test(name))return 'wallArt';
 if(/坐垫/.test(name))return 'cushion';
 if(/游戏机/.test(name))return 'gameConsole';
 return null;
}
function normalizeActivity(a){return ({reading:'read',listen:'music'})[a]||a||'idle'}
// Resolve every hour through the calendar. Autonomous choice fills only an unassigned slot;
// fixed routines and player proposals already exist as calendar events and take precedence.
function updateStatusBuffs(at=Date.now()){
 const hourMs=3600000,period=12*hourMs;s.statusBuffs=s.statusBuffs||{};
 const fatalState=s.statusBuffs.fatal;
 if(fatalState?.active){
  const fatalSince=Number(fatalState.since)||at;
  if(at-fatalSince>=3*24*hourMs){
   s.statusBuffs.fatal={...fatalState,active:false,since:0,nextEffectAt:0,clearedAt:at,clearReason:'auto-expired'};
   addEvent('濒死状态自然解除','Arday的濒死状态持续满三天，已自动解除。请及时恢复精力、食欲、卫生与娱乐指标。','system-action');
  }
 }
 const rules=[
  {id:'fatal',active:!!s.statusBuffs.fatal?.active,apply:n=>{['energy','hunger','clean','fun'].forEach(key=>{s[key]=clamp((Number(s[key])||0)-3*n)})}},
  {id:'depressed',active:Number(s.hunger)<40,apply:n=>{s.friend=Math.max(0,(Number(s.friend)||0)-n)}},
  {id:'starving',active:Number(s.hunger)<15,apply:n=>{s.energy=clamp(s.energy-2*n);s.fun=clamp(s.fun-n)}},
  {id:'sick',active:Number(s.clean)<25,apply:n=>{s.bored=Math.min(100,(Number(s.bored)||0)+n);s.energy=clamp(s.energy-n)}},
  {id:'fatigued',active:Number(s.energy)<25,apply:n=>{s.fun=clamp(s.fun-n);s.bored=Math.min(100,(Number(s.bored)||0)+n)}},
  {id:'insomnia',active:(()=>{const hour=new Date(at).getHours(),since=at-24*hourMs,started=Number(s.gameStartedAt)||at,slept=(s.activityLog||[]).filter(entry=>entry&&entry.activity==='sleep'&&Number(entry.at)>=since&&Number(entry.at)<=at).length;return at-started>=24*hourMs&&hour>=8&&slept<5})(),apply:()=>{}},
  {id:'lonely',active:(()=>{const since=at-48*hourMs,lastInteraction=Number(s.lastPlayerInteractionAt)||Number(s.gameStartedAt)||at,shared=(s.activityLog||[]).some(entry=>entry&&entry.withPlayer&&Number(entry.at)>=since&&Number(entry.at)<=at);return !!s.introNarrationCompleted&&Number(s.friend)<25&&at-lastInteraction>=48*hourMs&&!shared})(),apply:()=>{}},
  {id:'joyful',active:Number(s.fun)>=80&&Number(s.hunger)>=40,apply:()=>{}}
 ];
 for(const rule of rules){let state=s.statusBuffs[rule.id]||(s.statusBuffs[rule.id]={active:false,since:0,nextEffectAt:0});
  if(rule.active&&!state.active){state.active=true;state.since=at;state.nextEffectAt=at+period}
  else if(!rule.active&&state.active){state.active=false;state.since=0;state.nextEffectAt=0}
  if(rule.active&&state.active){if(!Number(state.nextEffectAt)){state.since=at;state.nextEffectAt=at+period}if(at>=state.nextEffectAt){const periods=Math.floor((at-state.nextEffectAt)/period)+1;rule.apply(periods);state.nextEffectAt+=periods*period}}
 }
 renderStatusTags();
}
function applyFatalCondition(at=Date.now(),startingValue=18){const previous=s.statusBuffs?.fatal,wasActive=!!previous?.active;s.statusBuffs=s.statusBuffs||{};s.statusBuffs.fatal={active:true,since:wasActive?Number(previous.since)||at:at,nextEffectAt:wasActive&&Number(previous.nextEffectAt)>at?Number(previous.nextEffectAt):at+12*3600000};['energy','hunger','clean','fun'].forEach(key=>{s[key]=wasActive?Math.min(Number(s[key])||0,startingValue):clamp(startingValue)});}
function applyActivityEffectsWithFeedback(effects){
 const before={};for(const key of Object.keys(effects||{}))before[key]=Number(s[key])||0;
 change(effects);
 const gains={};for(const key of Object.keys(before)){const delta=(Number(s[key])||0)-before[key];if(delta>0)gains[key]=delta;}
 if(Object.keys(gains).length)arday3D?.showStatGain?.(gains);
}
function maybeScheduleMoneyGiftLetter(at=Date.now()){
 const day=keyAt(at);
 if(s.moneyGiftLetterDay===day)return;
 if(s.introStage&&s.introStage!=='complete')return;
 if(s.introStage==='complete'&&!s.introFriendshipAwarded)return;
 if((Number(s.personalMoney)||0)<30)return;
 s.moneyGiftLetterDay=day;
 s.pendingMoneyGiftLetter=null;
 if(Math.random()>=.18)return;
 const date=new Date(at),hour=9+Math.floor(Math.random()*13),minute=Math.floor(Math.random()*60);
 const due=new Date(date.getFullYear(),date.getMonth(),date.getDate(),hour,minute,0,0).getTime();
 s.pendingMoneyGiftLetter={day,dueAt:due};
}
function deliverMoneyGiftLetter(at=Date.now()){
 const pending=s.pendingMoneyGiftLetter;
 if(!pending||Number(pending.dueAt)>at)return false;
 s.pendingMoneyGiftLetter=null;
 const balance=Math.max(0,Math.floor(Number(s.personalMoney)||0));
 if(balance<5)return false;
 const amount=Math.min(balance,100,Math.max(5,Math.floor(balance*(.08+Math.random()*.10))));
 const library=window.ArdayLetterCopy;
 const letter=library?.generateMoneyGift?.({random:Math.random,amount});
 if(!letter)return false;
 s.personalMoney=balance-amount;
 moneyRecord('personal','expense',amount,'给你的信件附赠',at);
 const e=addEvent(letter.title,letter.detail,'arday-letter');
 if(!e){s.personalMoney+=amount;moneyRecord('personal','income',amount,'信件未成功送达，退回附赠',at);return false;}
 e.created=at;e.letterId=letter.id;e.letterTopic='money-gift';
 e.moneyGiftAttachment={amount,claimed:false};
 s.lastMoneyGiftLetterAt=at;
 s.ardayLetterHistory=Array.isArray(s.ardayLetterHistory)?s.ardayLetterHistory:[];
 s.ardayLetterHistory.unshift(letter.id);s.ardayLetterHistory=s.ardayLetterHistory.slice(0,12);
 return true;
}
function recordReadingSession(event,at=Date.now()){
 const owned=(s.readingBooks||[]).filter(id=>typeof id==='string'&&id.startsWith('buy-reading-'));
 if(!owned.length)return null;
 const catalog=bookCategories?.['读物']||[];
 const books=owned.map(id=>catalog.find(book=>book[2]===id)).filter(Boolean);
 if(!books.length)return null;
 const selected=books[Math.floor(Math.random()*books.length)],id=selected[2];
 s.readingProgress=s.readingProgress&&typeof s.readingProgress==='object'?s.readingProgress:{};
 const record=s.readingProgress[id]&&typeof s.readingProgress[id]==='object'?s.readingProgress[id]:(s.readingProgress[id]={progress:0,readCount:0});
 record.progress=Math.max(0,Math.min(100,Number(record.progress)||0)+20);
 if(event){event.readingBookId=id;event.title='阅读《'+selected[0]+'》'}
 let completed=false;
 if(record.progress>=100){
  record.progress=0;record.readCount=Math.max(0,Math.floor(Number(record.readCount)||0))+1;
  s.readingCount=Math.max(0,Math.floor(Number(s.readingCount)||0))+1;
  s.attributes=s.attributes&&typeof s.attributes==='object'?s.attributes:{agility:15,strength:15,intelligence:15,perception:15,willpower:15};
  s.attributes.intelligence=Math.min(100,Math.max(0,Number(s.attributes.intelligence)||0)+1);
  s.combat=Math.round(['agility','strength','intelligence','perception','willpower'].reduce((sum,key)=>sum+(Number(s.attributes[key])||0),0)/5);
  completed=true;remember('reading','读完《'+selected[0]+'》',2);
  addEvent('完成了一本书','《'+selected[0]+'》已完整阅读。智力 +1。','system-action');
 }
 return {id,title:selected[0],progress:record.progress,readCount:record.readCount,completed,at};
}
function processActivityAt(value,options={}){
 const offlineReplay=!!options.offlineReplay;
 const d=new Date(value),hour=d.getHours(),key=ensureScheduleAt(d),hourKey=key+'-'+hour;
 maybeScheduleMoneyGiftLetter(d.getTime());deliverMoneyGiftLetter(d.getTime());
 if(s.lastUnifiedHourKey===hourKey)return false;
 // An immediate interaction may never leak into the next scheduled hour.
 if(s.activeInteraction)s.activeInteraction=null;
 const pendingGuildTraining=s.guildTrainingPending;
 if(pendingGuildTraining&&Number(pendingGuildTraining.completesAt)<=Number(value)){
  grantGuildTrainingAttribute(Number(pendingGuildTraining.completesAt));
 }
 // Preserve fractional hourly decay; integer clamping would round small losses to zero.
 const hourlyLoss={energy:Number(energyConfig.hourlyDecay)||0,hunger:Number(needDecay.hungerHourlyDecay)||0,clean:Number(needDecay.cleanHourlyDecay)||0,fun:Number(needDecay.funHourlyDecay)||0};
 for(const [k,loss] of Object.entries(hourlyLoss))s[k]=Math.max(0,Math.min(100,(Number(s[k])||0)-loss));
 
 const recoveryScheduled=prioritizeRecoverySchedule(key,hour);
 if(recoveryScheduled&&$('stage')?.classList.contains('calendar-mode'))renderCalendar();
 const resolved=resolveScheduledActivity(key,hour);
 let ev=resolved.event,activity=resolved.activity;
 let placedMealEaten=false;
 if([8,12,18].includes(hour)){
  const meal=(s.placed||[]).find(item=>typeof item.name==='string'&&item.name.startsWith('成品食物·')&&item.preparedBy==='player'&&['living','bedroom','kitchen','bathroom'].includes(item.room));
  if(meal){
   const dishName=meal.name.split('·').slice(1).join('·'),recipe=Object.values(recipes).find(r=>r.name===dishName);
   s.placed=s.placed.filter(item=>item.id!==meal.id);arday3D?.consumePlacedMeal?.(meal.id);
   applyActivityEffectsWithFeedback({hunger:recipe?.hunger||28,fun:2});placedMealEaten=true;s.mealPrepMisses=0;
   say('这道'+dishName+'是你做的？手艺真好。');remember('meal','Arday吃了'+dishName,2);
   scheduleActivityLetter('meal','meal-'+key+'-'+hour,d.getTime(),{start:hour,end:hour+1},{item:dishName});
  }else{
   // No player-prepared dish means no meal recovery. Arday asks the player instead of self-serving.
   const missedKey=key+'-'+hour;
   s.mealMissedKeys=Array.isArray(s.mealMissedKeys)?s.mealMissedKeys:[];
   if(!s.mealMissedKeys.includes(missedKey)){
    s.mealMissedKeys.push(missedKey);s.mealMissedKeys=s.mealMissedKeys.slice(-60);
    s.mealPrepMisses=Math.max(0,Number(s.mealPrepMisses)||0)+1;
   }
   scheduleActivityLetter('meal-missed','meal-missed-'+key+'-'+hour,d.getTime(),{start:hour,end:hour+1},{misses:Math.max(0,Number(s.mealPrepMisses)||0)});
   if(s.lastMealPromptDay!==key){
    const misses=Math.max(0,Number(s.mealPrepMisses)||0);
    say('今天没等到饭呢。你是不是忙忘了？我有点饿了，回来给我补一顿，好不好？');
    s.lastMealPromptDay=key;
   }
  }
 }
 const meta=activityMeta[activity],sessionId=key+'-'+(ev?.start??hour)+'-'+activity;
 const sessionStart=s.lastProcessedSessionKey!==sessionId;
 if(meta&&!s.activeInteraction){
  const effects={...(meta.effect||{})};if(activity==='sleep')effects.energy=Number(energyConfig.sleepRecoveryPerHour)||1;else if(Object.prototype.hasOwnProperty.call(energyEffects,activity))effects.energy=Number(energyEffects[activity])||0;
  if(activity==='eat'&&placedMealEaten)delete effects.hunger
  applyActivityEffectsWithFeedback(effects);
  
  recordActivityPreference(activity,d.getTime());
  // Scene presentation is applied once after the authoritative state is committed.
 }
 if(sessionStart&&!s.activeInteraction){
  if(activity==='read')recordReadingSession(ev,d.getTime());
  if(activity==='combatTraining')grantCombatTrainingAttribute(d.getTime());
  if(activity==='walk')discoverSpecialCommission(d.getTime());
  if(ev?.kind==='autonomous'){
   const letterTriggers={read:'read',music:'music',listenRecords:'listenRecords',laundry:'laundry',walk:'walk',tidy:'tidy',exercise:'exercise',playPiano:'playPiano',computerPlay:'computerPlay',watchTV:'watchTV',browseWeb:'browseWeb',program:'program',write:'write',chat:'chat',rest:'rest',cook:'cook'};
   const trigger=letterTriggers[activity];
   const sessionKey=key+'-'+(ev?.start??hour)+'-'+activity;
   s.ardayLetterSessionHistory=Array.isArray(s.ardayLetterSessionHistory)?s.ardayLetterSessionHistory:[];
   if(trigger&&!s.ardayLetterSessionHistory.includes(sessionKey)){
    scheduleActivityLetter(trigger,sessionKey,d.getTime(),ev);
   }
  }
  if(ev?.withPlayer){
   relation(activity);
   advanceSharedGoal(activity,d.getTime());
  }
  if(activity!=='work'&&activity!=='computerWork'&&activity!=='sleep'&&activity!=='eat')updatePersonalGoal(activity,d.getTime());
 }
 const workCompleted=settleWorkAt(key,hour,d.getTime());
 if(workCompleted)updatePersonalGoal('work',d.getTime());
 if(Number(s.fun)<=30)s.bored=Math.min(100,(Number(s.bored)||0)+(5/24));
 updateStatusBuffs(d.getTime());
 updateOrganizationContributionCompliance(d.getTime());

 s.lastUnifiedHourKey=hourKey;s.lastHourKey=hourKey;s.currentActivity=activity;s.currentActivityAnchor=ev?.anchor||meta?.anchor||null;
 s.currentActivityRoom=ev?.room||(activity==='sleep'?'bedroom':'living');
 s.currentActivityFurnitureId=ev?.furnitureId||null;
 if(!s.activeInteraction)presentActivity(activity,s.currentActivityAnchor,s.currentActivityRoom,s.currentActivityFurnitureId);
 s.lastProcessedSessionKey=sessionId;
 s.activityLog=s.activityLog||[];
 s.activityLog.push({activity,key,hour,at:d.getTime(),withPlayer:!!ev?.withPlayer});
 if(s.activityLog.length>100)s.activityLog.splice(0,s.activityLog.length-100);
 const previousPersonalExpense=(s.moneyLog||[]).find(entry=>entry.account==='personal'&&entry.kind==='expense');
 reviewPersonalSpending(d.getTime());
 const latestPersonalExpense=(s.moneyLog||[]).find(entry=>entry.account==='personal'&&entry.kind==='expense');
 if(latestPersonalExpense&&latestPersonalExpense.at!==previousPersonalExpense?.at&&/^购买/.test(latestPersonalExpense.note||'')&&s.lastLetteredPersonalPurchaseAt!==latestPersonalExpense.at){
  s.lastLetteredPersonalPurchaseAt=latestPersonalExpense.at;
  if(offlineReplay)writeArdayLetter(d.getTime(),'purchase',{item:(latestPersonalExpense.note||'').replace(/^购买/,''),cost:latestPersonalExpense.amount});
 }
 settleDungeonIfDue(d.getTime());
 return true;
}
// Furniture declares only which canonical activities it exposes.
// Names, poses, locations and effects live exclusively in activityMeta.
function activityLabel(activity){
 const meta=activityMeta[normalizeActivity(activity)];
 return meta?.menuLabel||meta?.title||activity;
}
function furnitureRequirementAvailable(requirement,room){
 if(!requirement)return true;
 return (s.placed||[]).some(item=>item&&item.room===room&&furnitureSatisfiesRequirement(item,requirement));
}
function closeFurnitureActions(){
 const wheel=document.querySelector('.furniture-wheel');
 if(wheel){
  if(wheel._outsideHandler)document.removeEventListener('pointerdown',wheel._outsideHandler,true);
  if(wheel._escapeHandler)document.removeEventListener('keydown',wheel._escapeHandler,true);
  wheel.remove();
 }
 const drawer=$('drawer');
 if(!drawer.classList.contains('furniture-drawer'))return;
 drawer.classList.remove('open');
 delete drawer.dataset.furnitureId;
 delete drawer.dataset.furnitureKind;
 document.querySelectorAll('.tool').forEach(button=>button.classList.remove('active'));
}
function invokeFurnitureAction(item){
 if(!item)return;
 if(typeof item.action==='function')item.action();
 const drawer=$('drawer');
 if(drawer.classList.contains('furniture-drawer')&&drawer.dataset.furnitureId!==item.id)closeFurnitureActions();
}
function furnitureInteractionBlockReason(){
 const interaction=s.activeInteraction;
 if(interaction&&Date.now()<Number(interaction.endsAt||0))return '阿尔正在'+activityLabel(interaction.activity)+'，暂时无法回应新的邀请。';
 const availability=resolveCharacterAvailability();
 const messages={sleeping:'阿尔已经睡下了，暂时无法回应。',working:'阿尔正在工作，结束后才能回应。',eating:'阿尔正在用餐，暂时无法回应。',outside:'阿尔目前在外面，回来后才能回应。',busy:'阿尔现在有其他安排，暂时无法回应。'};
 return messages[availability.status]||'';
}
function openFurnitureActions(kind,furnitureId=null){
 const set=furnitureActivities[kind];if(!set)return;
 if(set.action==='kitchen'){openKitchenPanel();return}
 const stage=$('stage'),drawer=$('drawer');
 closeFurnitureActions();
 drawer.classList.remove('open','furniture-drawer','shop-drawer','profile-expanded');
 const targetItem=window.ArdayGetFurnitureHotspot?.(furnitureId)?.__furnitureItem||null;
 const interactionTitle=targetItem?.name==='力量敏捷训练架'?'训练架':set.title;
 const room=targetItem?.room||(s.placed||[]).find(item=>String(item.id)===String(furnitureId))?.room||(stage.classList.contains('bathroom-mode')?'bathroom':stage.classList.contains('bedroom-mode')?'bedroom':stage.classList.contains('kitchen-mode')?'kitchen':'living');
 const actions=Object.entries(set.activities||{}).filter(([activity,meta])=>activityMeta[activity]&&furnitureRequirementAvailable(activityMeta[activity].requires,room)&&(activity!=='guildTraining'||(isGuildMember()&&s.guildTrainingDate!==keyAt(Date.now())))&&(activity!=='combatTraining'||combatTrainingDailyCount()<3));
 const blockedReason=furnitureInteractionBlockReason();
 const stageRect=stage.getBoundingClientRect();
 const hotspot=window.ArdayGetFurnitureHotspot?.(furnitureId)||Array.from(stage.querySelectorAll('.furniture-hotspot')).find(button=>button.dataset.furnitureId===String(furnitureId||''));
 // Hotspots are already projected into stage-local CSS pixels by the Three.js scene.
 // Read those exact coordinates instead of mixing viewport and stage coordinate spaces.
 const hotX=hotspot?Number.parseFloat(hotspot.style.left):NaN,hotY=hotspot?Number.parseFloat(hotspot.style.top):NaN;
 const targetRect=hotspot?.getBoundingClientRect();
 const cx=Number.isFinite(hotX)?hotX:targetRect?targetRect.left+targetRect.width/2-stageRect.left:stageRect.width/2;
 const cy=Number.isFinite(hotY)?hotY:targetRect?targetRect.top+targetRect.height/2-stageRect.top:stageRect.height/2;
 const edgeSpace=Math.min(cx,stageRect.width-cx,cy,stageRect.height-cy);
 const radius=Math.max(46,Math.min(88,edgeSpace-30,Math.min(stageRect.width,stageRect.height)*.22));
 const wheel=document.createElement('div');wheel.className='furniture-wheel';wheel.setAttribute('role','group');wheel.setAttribute('aria-label',interactionTitle+'互动');
 wheel.style.left=cx+'px';wheel.style.top=cy+'px';wheel.style.width=(radius*2)+'px';wheel.style.height=(radius*2)+'px';wheel.style.setProperty('--wheel-radius',radius+'px');
 wheel.style.setProperty('--wheel-count',Math.max(actions.length,1));
 const center=document.createElement('div');center.className='furniture-wheel-center';center.style.left=radius+'px';center.style.top=radius+'px';
 const title=document.createElement('span');title.className='furniture-wheel-title';title.textContent=interactionTitle;
 const subtitle=document.createElement('span');subtitle.className='furniture-wheel-subtitle';subtitle.textContent='选择互动';
 center.setAttribute('role','button');center.setAttribute('tabindex','0');center.setAttribute('aria-label','关闭'+set.title+'互动菜单');center.title='点击关闭';
 center.onclick=closeFurnitureActions;center.onkeydown=(event)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();closeFurnitureActions()}};
 center.append(title,subtitle);wheel.appendChild(center);
 const symbols={read:'▤',write:'✎',chat:'♡',computerPlay:'⌘',browseWeb:'⌕',program:'⌘',guildTraining:'⚑',walk:'↗',playPiano:'♫',exercise:'↗',laundry:'◌',hug:'♡',admireDecor:'◇',admireView:'☼',watchTV:'▣',listenRecords:'♫',rest:'☾',music:'♫',wash:'◌',bouquet:'✿',admireFlowers:'✿',smellFlowers:'❀',sleep:'☾'};
 if(actions.length){
  actions.forEach(([activity,context],index)=>{
   const angle=(-90+index*(360/actions.length))*Math.PI/180;
   const button=document.createElement('button');button.type='button';button.className='furniture-wheel-action';
   const icon=document.createElement('span');icon.className='furniture-wheel-icon';icon.setAttribute('aria-hidden','true');icon.textContent=symbols[activity]||'•';
   const label=document.createElement('span');label.className='furniture-wheel-label';label.textContent=activityLabel(activity);
   button.append(icon,label);
   button.style.left=(radius+Math.cos(angle)*radius*.78)+'px';
   button.style.top=(radius+Math.sin(angle)*radius*.78)+'px';
   button.disabled=!!blockedReason;
   button.setAttribute('aria-label',activityLabel(activity)+(blockedReason?'。'+blockedReason:''));
   button.onclick=()=>{
    if(button.disabled)return;
    const started=perform(activity,true,{anchor:context?.anchor||null,source:kind==='window'?'window':'furniture',furnitureId,furnitureKind:kind,room});
    if(started)closeFurnitureActions();
   };
   wheel.appendChild(button);
  });
 }else{
  const empty=document.createElement('span');empty.className='furniture-wheel-empty';empty.textContent='暂无可用互动';center.appendChild(empty);
 }
 if(blockedReason){const status=document.createElement('span');status.className='furniture-wheel-status';status.textContent=blockedReason;wheel.appendChild(status)}
 stage.appendChild(wheel);
 wheel._outsideHandler=event=>{if(!wheel.contains(event.target)&&event.target!==hotspot)closeFurnitureActions()};
 wheel._escapeHandler=event=>{if(event.key==='Escape')closeFurnitureActions()};
 document.addEventListener('pointerdown',wheel._outsideHandler,true);
 document.addEventListener('keydown',wheel._escapeHandler,true);
}
function resolveCharacterAvailability(at=new Date()){
 const hour=at.getHours(),key=keyAt(at),ev=eventAt(key,hour);
 const activity=normalizeActivity(ev?.activity||(s.lastUnifiedHourKey===key+'-'+hour?s.currentActivity:'idle'));
 if(activity==='sleep')return {status:'sleeping',activity,event:ev,key,hour};
 if(['work','computerWork'].includes(activity)||ev?.kind==='work')return {status:'working',activity,event:ev,key,hour};
 if(activity==='eat')return {status:'eating',activity,event:ev,key,hour};
 if(activity==='walk')return {status:'outside',activity,event:ev,key,hour};
 if(ev&&['busy','unavailable','dungeon'].includes(ev.kind))return {status:'busy',activity,event:ev,key,hour};
 return {status:'available',activity,event:ev,key,hour};
}
function ardayUnavailable(){return resolveCharacterAvailability().status!=='available'}
function busyBubble(){say('等Arday回家后和他商量吧。')}
function perform(action,force=false,options={}){if(options.source==='furniture'||options.source==='window')return beginImmediateInteraction(action,options);return false}
// The old sceneSwitch control was removed from the interface; kitchen access is contextual now.

const {moneyRecord,ensurePersonalGoal,updatePersonalGoal,reviewPersonalSpending}=window.ArdayEconomy.create({state:s,has,hasPlaced,remember,addEvent,say,grantGoalReward:grantGoalAttributeReward});
const actionFeedback=window.ArdayActionFeedback.create({state:s,toast,render,getSaveError:()=>save.lastError});
const inventorySystem=window.ArdayInventorySystem.create({state:s,recipes,shopCatalog,ingredientNames,furnitureNameById,getShopFurnitureGroup:()=>shopFurnitureGroup,getScene:()=>arday3D,pantryCount,addEvent,toast,save,render,openTab,remember,saySystem,$,moneyRecord,feedback:actionFeedback});
const {addInventoryItem,addItem,expireCookedMeals,inventoryOriginalPrice,recycleInventoryItem,recyclePantryIngredient,ingredientUnitPrices}=inventorySystem;
let purchase=inventorySystem.purchase;
const originalPurchase=purchase;
purchase=function(id,label,cost){
 const before=s.money;originalPurchase(id,label,cost);
 const spent=before-s.money;if(spent>0)moneyRecord('shared','expense',spent,'购买'+label);
};
const originalBuyIngredient=buyIngredient;
buyIngredient=function(id,label,cost){
 const before=s.money;originalBuyIngredient(id,label,cost);
 const spent=before-s.money;if(spent>0)moneyRecord('shared','expense',spent,'购买食材：'+label);
};

function eventChoices(e){
 $('drawer').classList.remove('furniture-drawer');$('drawer').querySelector('.furniture-close')?.remove();
 if(e.type!=='bill')return eventChoicesLegacy(e);
 $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded');$('choices').className='choices compact-action-view';$('drawerTitle').textContent=e.title;
 $('choices').innerHTML='<div class="calendar-note">'+e.detail+'</div><div class="calendar-actions"><button id="paybill">从共同账户支付 ¥80</button><button id="delaybill">暂时记账</button></div>';
 $('paybill').onclick=()=>{
  if(s.money>=80){s.money-=80;s.unpaidBill=Math.max(0,(s.unpaidBill||0)-80);moneyRecord('shared','expense',80,'水电与日常开销');say('共同账户已经支付本周开销。')}
  else{say('共同账户资金不够，先记账。');s.unpaidBill=(s.unpaidBill||0)+80}
  completeEvent(e,'支付或记账');save();render();renderEvents();
 };
 $('delaybill').onclick=()=>{s.unpaidBill=(s.unpaidBill||0)+80;completeEvent(e,'暂时记账');say('好，先记在共同开销里。');save();render();renderEvents()};
 $('drawer').classList.add('open');
}


/* === Shared goals and situational events === */
s.sharedGoals=Array.isArray(s.sharedGoals)?s.sharedGoals:[];
 if(!s.sharedGoals.length&&s.sharedGoal?.status==='active'&&!['room','meal'].includes(s.sharedGoal.id))s.sharedGoals.push(s.sharedGoal);
 s.sharedGoals=s.sharedGoals.filter(g=>g&&g.status==='active'&&g.id!=='outing').slice(0,2);
 delete s.sharedGoal;
 s.sharedGoalHistory=(Array.isArray(s.sharedGoalHistory)?s.sharedGoalHistory:[]).filter(g=>g?.id!=='outing');
 s.goalArchive=Array.isArray(s.goalArchive)?s.goalArchive:[];
 const archivedGoalKeys=new Set(s.goalArchive.map(g=>(g.scope||'')+':'+(g.type||g.id||g.title)+':'+(Number(g.completedAt)||0)));
 const legacyGoalRecords=[
  ...(Array.isArray(s.personalGoalHistory)?s.personalGoalHistory:[]).map(g=>({...g,id:'personal-'+(g.type||g.title)+'-'+(Number(g.completedAt)||0),scope:'personal'})),
  ...(Array.isArray(s.sharedGoalHistory)?s.sharedGoalHistory:[]).map(g=>({...g,id:'shared-'+(g.id||g.title)+'-'+(Number(g.completedAt)||0),scope:'shared'}))
 ];
 legacyGoalRecords.forEach(g=>{
  const key=(g.scope||'')+':'+(g.type||g.id||g.title)+':'+(Number(g.completedAt)||0);
  if(!archivedGoalKeys.has(key)){s.goalArchive.push(g);archivedGoalKeys.add(key)}
 });
 s.goalArchive.sort((a,b)=>(Number(b.completedAt)||0)-(Number(a.completedAt)||0));
 s.goalArchive=s.goalArchive.slice(0,100);
 s.lastRandomEventAt=Number(s.lastRandomEventAt||0);
 s.lastSharedProposalAt=Number(s.lastSharedProposalAt||0);s.lastSharedProposalAt=Number(s.lastSharedProposalAt||0);

const GOAL_REWARD_STATS=[
 ['energy','精力'],['hunger','食欲'],['clean','卫生'],['fun','娱乐'],
 ['friend','友谊'],['bored','厌倦'],['hate','恨意'],['love','爱意'],
 ['agility','敏捷'],['strength','力量'],['intelligence','智力'],['perception','感知'],['willpower','意志']
];
function grantGoalAttributeReward(){
 const eligible=GOAL_REWARD_STATS.filter(([key])=>{
  const value=['agility','strength','intelligence','perception','willpower'].includes(key)?s.attributes?.[key]:s[key];
  const current=clamp(Number(value)||0);
  return ['bored','hate'].includes(key)?current>0:current<100;
 });
 if(!eligible.length)return {key:'',label:'属性已满',amount:0,delta:0};
 const [key,label]=eligible[Math.floor(Math.random()*eligible.length)];
 const delta=['bored','hate'].includes(key)?-1:1;
 if(['agility','strength','intelligence','perception','willpower'].includes(key)){
  s.attributes[key]=clamp((Number(s.attributes[key])||0)+delta);
  s.combat=Math.round(Object.values(s.attributes).reduce((sum,value)=>sum+(Number(value)||0),0)/5);
 }else s[key]=clamp((Number(s[key])||0)+delta);
 return {key,label,amount:1,delta};
}
function ardayLine(kind, fallback){
 const lines={
  proposal:[
   '我倒是有个主意。你先别急着拒绝，听完再说。',
   '这件事若有你在，似乎会有意思得多。至于怎么做……我们可以慢慢商量。',
   '我已经替我们想好了一个大致的方向。当然，最后还得看看你愿不愿意。'
  ],
  accept:[
   '好。既然你也有兴致，那就照这个意思来。',
   '成交。看来今天的安排要比原先有趣一些。',
   '那便这么定了。我很期待，至少现在是。'
  ],
  decline:[
   '也好，不必为了一个念头把日子安排得满满当当。',
   '那就先搁着。好东西总不至于因为晚几天就失去趣味。',
   '听你的。只是我可没保证过会一直惦记这件事。'
  ],
  incident:[
   '生活偶尔就是这样，偏要在最不合时宜的时候添一点麻烦。',
   '看来今天有件小事需要处理。别担心，还称不上什么大灾难。',
   '出了点状况。不过，若每件事都顺顺当当，未免也太无趣了。'
  ]
 };
 const pool=lines[kind]||[fallback];
 let line=pool[Math.floor(Math.random()*pool.length)];
 return line||fallback;
}
function sharedGoalCatalog(){
  return [
   {id:'reading',title:'找个晚上一起读书',detail:'找个不赶时间的晚上，各自拿本书坐一会儿。我想和你待在同一盏灯下面。',condition:'在阿尔的阅读安排上选择「问他能否一起」，共同完成 2 次阅读。',target:2,unit:'次共同阅读',action:'read',icon:'▤'}
  ];
 }
 s.sharedGoals=s.sharedGoals.map(g=>{
  const template=sharedGoalCatalog().find(x=>x.id===g.id);
  return {...(template||{}),...g,condition:g.condition||template?.condition||'按照目标进度完成共同活动。'};
 });
 function proposeSharedGoal(at=Date.now()){
  if(keyAt(at)<=keyAt(s.firstPlayedAt))return;
  const active=s.sharedGoals.filter(g=>g.status==='active');
  const pending=s.events.filter(e=>e.status==='open'&&e.type==='shared-goal-proposal');
  if(active.length+pending.length>=2)return;
  const available=sharedGoalCatalog().filter(g=>!active.some(x=>x.id===g.id)&&!pending.some(e=>e.goalId===g.id));
  if(!available.length)return;
  const recent=s.sharedGoalHistory.slice(0,2).map(g=>g.id);
  const fresh=available.filter(g=>!recent.includes(g.id));
  const pool=fresh.length?fresh:available;
  const g=pool[Math.floor(Math.random()*pool.length)];
  if(!g)return;
  s.lastSharedProposalAt=at;
  const e=addEvent('阿尔想和你一起做件事',g.detail,'shared-goal-proposal');if(!e)return;
  e.goalId=g.id;e.goalCondition=g.condition;e.expiresAt=at+72*3600000;s.lastArdayLetterAt=at;say(ardayLine('proposal',g.detail));
 }
 delete s.project;
 Object.values(s.calendar?.days||{}).forEach(day=>day.forEach(ev=>{if(ev.activity==='project'||ev.activity==='tidy'){ev.activity='idle';ev.title='自由时间';ev.kind='free'}}));
 function acceptSharedGoal(id,variant='normal'){
  s.sharedGoals=s.sharedGoals.filter(g=>g&&g.status==='active');
  if(s.sharedGoals.length>=2||s.sharedGoals.some(g=>g.id===id))return false;
  const g=sharedGoalCatalog().find(x=>x.id===id);if(!g)return false;
  const target=variant==='slow'?Math.max(1,g.target-1):g.target;
  s.sharedGoals.push({...g,target,progress:0,status:'active',startedAt:Date.now(),variant});
  say(ardayLine('accept','好。那就把这件事记下来。'));
  change({love:1});
  remember('shared-goal','你们决定一起做：'+g.title,2);
  return true;
 }
 function advanceSharedGoal(action,at=Date.now()){
  s.sharedGoals.forEach(g=>{
   if(g.status!=='active'||g.action!==action)return;
   g.progress=Math.min(g.target,(g.progress||0)+1);g.updatedAt=at;
   if(g.progress>=g.target){
    g.status='completed';g.completedAt=at;
    const reward=grantGoalAttributeReward();
    const archived={id:g.id,scope:'shared',title:g.title,completedAt:at,reward};
    s.goalArchive.unshift(archived);s.goalArchive=s.goalArchive.slice(0,100);
    s.sharedGoalHistory.unshift({id:g.id,title:g.title,completedAt:at,reward});
    s.sharedGoalHistory=s.sharedGoalHistory.slice(0,30);
    change({friend:2,fun:3,love:1});
    addEvent('你们完成了一件共同计划','「'+g.title+'」已经完成。获得随机属性奖励：'+(reward.label?reward.label+' '+(reward.delta<0?'-':'+')+reward.amount:'属性已满')+'。那些零碎的时间，最后真的拼成了一件事。','daily');
    remember('shared-goal','共同完成：'+g.title,3);
    say('原来一起做一件事，最后会留下这样的感觉。');
   }
  });
  s.sharedGoals=s.sharedGoals.filter(g=>g.status==='active');
  proposeSharedGoal(at);
 }
 function createSituationalEvent(at=Date.now()){
 if(s.events.filter(e=>e.status==='open').length>=4)return;
 if(at-s.lastRandomEventAt<22*3600000)return;
 const hour=new Date(at).getHours();
 if(hour<8||hour>22)return;
 const candidates=[];
 
 
 candidates.push({
  id:'evening',title:'阿尔想临时改一改今晚的安排',
  detail:'他看了看时间，忽然觉得原定的安排没那么重要了。比起各做各的，他似乎更想把今晚留给一点别的事情。',
  type:'life-evening'
 });
 const e=candidates[Math.floor(Math.random()*candidates.length)];
 addEvent(e.title,e.detail,e.type);s.events[0].situationId=e.id;s.lastRandomEventAt=at;say(ardayLine('incident',e.detail));
}
function writeArdayLetter(at=Date.now(),trigger='daily',context={}){
 if(s.introStage&&s.introStage!=='complete')return null;
 if(s.introStage==='complete'&&!s.introFriendshipAwarded)return null;
 const library=window.ArdayLetterCopy;if(!library?.generate)return null;
 const letter=library.generate({state:s,random:Math.random,trigger,context});if(!letter)return null;
 const e=addEvent(letter.title,letter.detail,'arday-letter');if(!e)return null;
 const createdAt=Number.isFinite(Number(at))&&Number(at)>0?Number(at):Date.now();e.created=createdAt;
 e.letterId=letter.id;e.letterTopic=letter.topic;
 s.lastArdayLetterAt=createdAt;s.ardayLetterHistory=Array.isArray(s.ardayLetterHistory)?s.ardayLetterHistory:[];
 s.ardayLetterHistory.unshift(letter.id);s.ardayLetterHistory=s.ardayLetterHistory.slice(0,12);
 return e;
}
const activityLetterChance={
 read:.24,music:.25,listenRecords:.22,laundry:.20,tidy:.20,exercise:.18,
 playPiano:.28,computerPlay:.22,watchTV:.18,browseWeb:.18,program:.28,
 write:.30,chat:.32,rest:.16,cook:.30,walk:.22,meal:.36,'meal-missed':1
};
s.ardayPendingActivityLetters=Array.isArray(s.ardayPendingActivityLetters)?s.ardayPendingActivityLetters.filter(x=>x&&typeof x.trigger==='string'&&Number.isFinite(Number(x.dueAt))):[];
function scheduleActivityLetter(trigger,sessionKey,at,event,context={}){
 if(!trigger||!sessionKey||s.ardayLetterSessionHistory?.includes(sessionKey))return false;
 s.ardayLetterSessionHistory=Array.isArray(s.ardayLetterSessionHistory)?s.ardayLetterSessionHistory:[];
 // Each activity session gets one independent Bernoulli trial. A failed roll is final.
 const configuredChance=activityLetterChance[trigger];
 if(!Number.isFinite(configuredChance))return false;
 const chance=Math.max(0,Math.min(1,configuredChance));
 s.ardayLetterSessionHistory.unshift(sessionKey);
 s.ardayLetterSessionHistory=s.ardayLetterSessionHistory.slice(0,120);
 if(Math.random()>=chance)return false;
 const startHour=Number(event?.start),endHour=Number(event?.end);
 const duration=Number.isFinite(startHour)&&Number.isFinite(endHour)&&endHour>startHour
  ?Math.max(1,Math.min(8,endHour-startHour)):2;
 const firstPossibleMinute=5;
 const lastPossibleMinute=Math.max(firstPossibleMinute,duration*60-5);
 // Draw the delivery time independently after the trigger succeeds.
 // Averaging two uniform samples creates a triangular distribution: the middle
 // of the activity is more likely, while early and late delivery remain possible.
 const timingRoll=(Math.random()+Math.random())/2;
 const delayMinutes=firstPossibleMinute+timingRoll*(lastPossibleMinute-firstPossibleMinute);
 s.ardayPendingActivityLetters.push({
  trigger,sessionKey,dueAt:Math.round(at+delayMinutes*60000),
  context:context&&typeof context==='object'?context:{}
 });
 return true;
}
function processPendingActivityLetters(at=Date.now()){
 if(!Array.isArray(s.ardayPendingActivityLetters)||!s.ardayPendingActivityLetters.length)return false;
 const pending=s.ardayPendingActivityLetters.sort((a,b)=>Number(a.dueAt)-Number(b.dueAt));
 let changed=false;
 while(pending.length&&Number(pending[0].dueAt)<=at){
  const item=pending.shift();
  if(s.introStage&&s.introStage!=='complete')continue;
  if(s.introStage==='complete'&&!s.introFriendshipAwarded)continue;
  writeArdayLetter(Number(item.dueAt),item.trigger,item.context||{});
  changed=true;
 }
 s.ardayPendingActivityLetters=pending;
 return changed;
}
function checkAbsenceLetters(at=Date.now()){
 if(document.hidden)return false;
 const previous=Number(s.lastOnlineAt)||at,elapsed=at-previous;
 if(elapsed<0){s.lastOnlineAt=at;return false}
 const milestones=[1,3,7,14,21,30],sent=new Set(s.absenceLetterMilestones||[]);
 if(elapsed>=86400000&&s.introStage==='complete'&&s.introFriendshipAwarded){
  const library=window.ArdayLetterCopy;
  if(library?.generateAbsence){
   for(const days of milestones){
    if(elapsed<days*86400000||sent.has(days))continue;
    const letter=library.generateAbsence({days,random:Math.random});
    if(!letter)continue;
    const event=addEvent(letter.title,letter.detail,'arday-letter');
    if(!event)continue;
    event.letterId=letter.id;event.letterTopic='absence';event.absenceDays=days;
    event.created=previous+days*86400000;
    sent.add(days);
   }
  }
 }
 s.absenceLetterMilestones=Array.from(sent).sort((a,b)=>a-b);
 s.lastOnlineAt=at;
 return true;
}
function expireSharedGoalProposals(at=Date.now()){
 const expired=(s.events||[]).filter(e=>e.type==='shared-goal-proposal'&&e.status==='open'&&Number(e.expiresAt)>0&&Number(e.expiresAt)<=at);
 if(!expired.length)return;
 expired.forEach(e=>{e.status='resolved';e.choice='逾期未回复';e.resolvedAt=at;});
 change({love:-1});
 remember('relationship-distance','阿尔的共同计划邀约一直没有得到回应。',2);
}
function maybeGenerateRelationshipConflict(at=Date.now()){
 if((Number(s.friend)||0)<18&&(Number(s.love)||0)<5)return;
 if(at-(Number(s.lastRelationshipConflictAt)||0)<5*86400000)return;
 if((s.events||[]).some(e=>e.type==='relationship-conflict'&&e.status==='open'))return;
 if((s.events||[]).filter(e=>e.status==='open').length>=4||Math.random()>=.08)return;
 const e=addEvent('有件小事想和你谈谈','今天有件日常安排让我有点在意。事情不大，但我不想装作完全没发生过。你愿意听我说说吗？','relationship-conflict');
 if(e)s.lastRelationshipConflictAt=at;
}
function generateDailyEvents(){
 const today=s.calendar?.anchor||dayKey(dayAnchor());
 if(s.dailyEventDate===today)return;
 s.dailyEventDate=today;
 const at=Date.now();
 expireSharedGoalProposals(at);
 proposeSharedGoal(at);
 maybeGenerateRelationshipConflict(at);
 // Personal letters come from replayed autonomous activity and absence milestones.

}
const oldEventChoicesForGoals=eventChoices;
eventChoices=function(e){
 $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded');$('choices').className='choices';
 if(e.type==='shared-goal-proposal'){
   const g=sharedGoalCatalog().find(x=>x.id===e.goalId);
   if(!g){completeEvent(e,'计划已过期');save();renderEvents();return}
   $('drawerTitle').textContent=e.title;$('choices').className='choices compact-action-view';
   const condition=e.goalCondition||g.condition;
   $('choices').innerHTML='<div class="event-detail">'+e.detail+'</div><div class="goal-proposal-condition"><small>完成条件</small><strong>'+condition+'</strong></div><div class="calendar-actions"><button id="sg-accept">同意，一起做</button><button id="sg-decline">这次先不安排</button></div>';
   $('sg-accept').onclick=()=>{if(!acceptSharedGoal(g.id)){toast('共同目标已满');return}completeEvent(e,'接受共同计划');proposeSharedGoal(Date.now());save();render();renderEvents()};
   $('sg-decline').onclick=()=>{say(ardayLine('decline'));completeEvent(e,'暂不安排');save();renderEvents()};
   $('drawer').classList.add('open');return;
  }
  if(e.type==='relationship-conflict'){
  $('drawerTitle').textContent=e.title;$('choices').className='choices compact-action-view';
  $('choices').innerHTML='<div class="event-detail">'+e.detail+'</div><div class="calendar-actions"><button id="conflict-listen">听他把话说完</button><button id="conflict-explain">解释自己的想法</button><button id="conflict-dismiss">敷衍地结束话题</button></div>';
  $('conflict-listen').onclick=()=>{change({hate:-2,love:1,friend:1});say('谢谢你愿意听我说。其实我只是希望你能把这件事放在心上。');remember('relationship-repair','你认真听完了阿尔的想法。',2);completeEvent(e,'认真倾听');save();render();renderEvents()};
  $('conflict-explain').onclick=()=>{change({hate:-1,friend:1});say('我明白你的意思。我们不必完全一样，但至少可以把话说清楚。');remember('relationship-repair','你们把各自的想法说开了。',2);completeEvent(e,'解释并沟通');save();render();renderEvents()};
  $('conflict-dismiss').onclick=()=>{change({hate:2,love:-1});say('算了。既然你不想谈，那我也不勉强。');remember('relationship-conflict','你没有回应阿尔想认真讨论的事情。',2);completeEvent(e,'敷衍结束');save();render();renderEvents()};
  $('drawer').classList.add('open');return;
 }
 if(e.type==='life-memory'){
  $('drawerTitle').textContent=e.title;$('choices').className='choices compact-action-view';
  $('choices').innerHTML='<div class="event-detail">'+e.detail+'</div><div class="calendar-actions"><button id="memory-ask">问问纸条的来历</button><button id="memory-keep">替他收起来</button></div>';
  $('memory-ask').onclick=()=>{say('你倒是很会挑时候。只是这件事，我还没想好要从哪里说起。');remember('old-memory','你问起那张旧纸条，阿尔没有立刻回答。',2);change({friend:1});completeEvent(e,'询问纸条来历');save();renderEvents()};
  $('memory-keep').onclick=()=>{say('替我收着吧。说不定哪天，我会想起它。');remember('old-memory','你替阿尔收起了旧纸条。',2);completeEvent(e,'收起纸条');save();renderEvents()};
  $('drawer').classList.add('open');return;
 }
 if(e.type==='life-evening'){
  $('drawerTitle').textContent=e.title;$('choices').className='choices compact-action-view';
  $('choices').innerHTML='<div class="event-detail">'+e.detail+'</div><div class="calendar-actions"><button id="evening-together">今晚一起待着</button><button id="evening-free">维持原定安排</button></div>';
  $('evening-together').onclick=()=>{change({friend:1,fun:2});say('我就知道你会答应。过来吧，今晚不必赶时间。');remember('evening','你们临时改变安排，共度了一个晚上。',2);completeEvent(e,'一起度过晚上');save();renderEvents()};
  $('evening-free').onclick=()=>{say('也好。今晚就照原来的安排来。');completeEvent(e,'维持原定安排');save();renderEvents()};
  $('drawer').classList.add('open');return;
 }
 oldEventChoicesForGoals(e);
};
function showCollection(){
 const log=(s.moneyLog||[]).slice(0,8).map(x=>'<p>'+new Date(x.at).toLocaleDateString('zh-CN')+' · '+(x.account==='shared'?'共同账户':'阿尔个人账户')+' · '+(x.kind==='income'?'+':'−')+'¥'+x.amount+' · '+x.note+'</p>').join('')||'<p>暂时没有账户记录。</p>';
 $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded');$('drawerTitle').textContent='账户';$('choices').className='choices account-view';
 $('choices').innerHTML=
  '<section class="account-balance"><div><span>SHARED ACCOUNT</span><h2>¥'+s.money+'</h2></div><div class="account-symbol">¥</div><small>未付共同开销 ¥'+(s.unpaidBill||0)+'</small></section>'+
  '<section class="account-personal"><div class="section-kicker">ARDAY · PERSONAL</div><h3>阿尔的个人账户</h3><strong>¥'+s.personalMoney+'</strong></section>'+
  '<section class="profile-section account-transfer"><div class="section-kicker">TRANSFER</div><h3>账户转账</h3><label>金额（¥）<input id="transferAmount" type="number" min="1" step="1" inputmode="numeric" placeholder="输入金额"></label><div class="calendar-actions"><button id="giftMoney">赠与阿尔</button><button id="requestMoney">向阿尔索要</button></div></section>'+
  '<section class="profile-section account-records"><div class="section-kicker">TRANSACTION HISTORY</div><h3>近期账户记录</h3>'+log+'</section>';
 $('drawer').classList.add('open');
 const amount=()=>Math.floor(Number($('transferAmount')?.value||0));
 $('giftMoney').onclick=()=>{const n=amount();if(!Number.isFinite(n)||n<=0){toast('请输入有效金额');return}if(n>s.money){toast('共同账户余额不足');return}s.money-=n;s.personalMoney+=n;moneyRecord('shared','expense',n,'赠与阿尔');moneyRecord('personal','income',n,'收到赠与');save();render();showCollection();toast('已赠与 ¥'+n)};
 $('requestMoney').onclick=()=>{const n=amount();if(!Number.isFinite(n)||n<=0){toast('请输入有效金额');return}if(n>s.personalMoney){say('我个人账户里没有这么多钱。');toast('个人账户余额不足');return}const chance=Math.max(.12,Math.min(.92,.32+s.friend*.004-s.hate*.004));if(!consumeDailyChanceAttempt('账户转账请求'))return;if(Math.random()>chance){say('这笔钱我暂时不想转给共同账户。你可以告诉我这笔支出有什么必要。');toast('阿尔暂时拒绝了');return}s.personalMoney-=n;s.money+=n;moneyRecord('personal','expense',n,'转给共同账户');moneyRecord('shared','income',n,'阿尔转入');save();render();showCollection();toast('阿尔转入共同账户 ¥'+n)};
}
window.resignFromJob=function(event){
 if(event){event.preventDefault();event.stopPropagation()}
 if(!s.job?.active){toast('当前没有在职岗位');return false}
 const ended=dayKey(Date.now()),title=s.job.title;s.job.active=false;s.job.endedAt=ended;
 Object.keys(s.calendar?.days||{}).forEach(k=>{if(k>=ended)s.calendar.days[k]=(s.calendar.days[k]||[]).filter(e=>!e.jobShift)});
 addEvent('阿尔辞去了工作','他结束了在'+title+'的任职。','daily');save();showCareer();render();renderCalendar();toast('已离职');return false;
};
const careerRules=window.ArdayCareerRules.create(()=>s);
function careerPoster(title,index=0){return careerRules.poster(title,index)}
function careerStatBreakdown(job){return careerRules.statBreakdown(job)}
function careerCompositeScore(job=null){return careerRules.compositeScore(job)}
function careerApplicationChance(job,score=careerCompositeScore(job)){return careerRules.applicationChance(job,score)}
function showCareer(tab='real'){
 s.careerQuotaRenderDay=keyAt(Date.now());
 if(tab==='guild'){renderOrganizationCareer();return}
 $('drawer').classList.remove('profile-expanded','shop-drawer','furniture-drawer');
 $('drawerTitle').textContent='职业';$('choices').className='choices career-view';
 if(s.job?.active){
  const j=s.job;
  $('choices').innerHTML='<nav class="career-tabs"><button data-career-tab="real" class="active"><i class="career-tab-glyph">▤</i><span>社会履历</span></button><button data-career-tab="guild"><i class="career-tab-glyph">✣</i><span>组织身份</span></button></nav><section class="career-current"><div class="career-current-mark">在职</div><div class="career-current-copy"><h2>'+j.title+'</h2><strong>¥'+j.salary+' / 日</strong><small>'+pad(j.start)+':00–'+pad(j.end)+':00 · '+(j.end-j.start)+'小时</small><small>入职日期 '+j.startDate+'</small></div><button id="resignJob" type="button" onclick="window.resignFromJob(event)">辞职</button></section>';
 }else{
  const jobs=ARDAY_SOCIAL_JOBS.map((job,index)=>({job,index,eligible:careerCompositeScore(job)>=Number(job.minScore||0)})).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||a.index-b.index).map(entry=>entry.job);
  const applicationDay=keyAt(Date.now());s.jobApplications=s.jobApplications||{};s.jobApplications[applicationDay]=s.jobApplications[applicationDay]||{};
  $('choices').innerHTML='<nav class="career-tabs"><button data-career-tab="real" class="active"><i class="career-tab-glyph">▤</i><span>社会履历</span></button><button data-career-tab="guild"><i class="career-tab-glyph">✣</i><span>组织身份</span></button></nav><div class="career-application-quota">今日申请 '+dailyJobApplicationCount()+'/2</div><div class="career-jobs-grid">'+jobs.map((j,index)=>{
   const attempted=!!s.jobApplications[applicationDay][j.id],dailyChanceLocked=!canMakeDailyJobApplication(),parts=careerStatBreakdown(j),fitScore=careerCompositeScore(j),eligible=fitScore>=j.minScore,chance=careerApplicationChance(j,fitScore),hours=j.end-j.start,main=parts[0];
   return '<article class="career-job-card"><div class="career-job-poster">'+careerPoster(j.title,index)+'</div><div class="career-job-content"><div class="career-job-heading"><strong>¥'+j.salary+'<small>/日</small></strong></div><div class="career-job-time">'+pad(j.start)+':00–'+pad(j.end)+':00 <span>'+hours+'小时</span></div><div class="career-job-score"><span>适配 '+Math.round(fitScore)+' / '+j.minScore+'</span><span>录用 '+(eligible?Math.round(chance*100):0)+'%</span></div><div class="career-job-priority"><b>重点要求</b><strong>'+main.label+' '+main.weight+'% <small>当前 '+Math.round(main.value)+'</small></strong></div><button class="career-job-apply" data-apply-job="'+j.id+'" '+(attempted||!eligible||dailyChanceLocked?'disabled':'')+'>'+(attempted?'今日已申请':dailyChanceLocked?'今日申请次数已用完':eligible?'申请职位':'条件不足')+'</button></div></article>';;
  }).join('')+'</div>';
  $('choices').querySelectorAll('[data-apply-job]').forEach(b=>b.onclick=()=>{
   const j=jobs.find(x=>x.id===b.dataset.applyJob);if(!j)return;
   if(s.jobApplications?.[applicationDay]?.[j.id]){toast('这个职位今天已经申请过了');return}
   if(!canMakeDailyJobApplication()){toast('今日社会职业申请次数已用完（每日最多 2 次）');showCareer();return}
   const score=careerCompositeScore(j);if(score<j.minScore){toast('当前综合条件尚未达到职位要求');showCareer();return}
   s.jobApplications=s.jobApplications||{};s.jobApplications[applicationDay]=s.jobApplications[applicationDay]||{};s.jobApplications[applicationDay][j.id]={at:Date.now()};consumeDailyJobApplication();save();
   const chance=careerApplicationChance(j,score);
   if(Math.random()>chance){say('这次面试没有通过。我会再看看其他机会。');addEvent('求职暂未成功','阿尔申请了'+j.title+'，但这次没有获得录用。','daily');save();showCareer();return}
   const nextWorkday=plusDays(dayAnchor(),1);nextWorkday.setHours(12,0,0,0);const startDate=dayKey(nextWorkday);
   s.job={...j,active:true,startDate,appliedAt:Date.now(),paidDays:[]};ensureScheduleAt(nextWorkday);save();
   addEvent('阿尔找到工作了','他获得了'+j.title+'的职位，每日工作 '+pad(j.start)+':00–'+pad(j.end)+':00，日薪 ¥'+j.salary+'。','long');
   say('我找到工作了。明天开始上班，薪资按天结算。');showCareer();renderCalendar();toast('录用成功');
  });
 }
 $('choices').querySelectorAll('[data-career-tab]').forEach(b=>b.onclick=()=>showCareer(b.dataset.careerTab));
 $('drawer').classList.add('open');
}
const {ARDAY_SOCIAL_JOBS,ARDAY_FACTIONS,ARDAY_CANDIDATE_POOL,ARDAY_ELITE_RANKERS}=window.ArdayCareerData;
function isGuildMember(){return organizationSystem.isGuildMember()}
function grantGuildTrainingAttribute(at=Date.now()){return organizationSystem.grantGuildTrainingAttribute(at)}
function beginGuildDailyTraining(at=Date.now()){return organizationSystem.beginGuildDailyTraining(at)}
function combatTrainingDailyCount(at=Date.now()){return organizationSystem.combatTrainingDailyCount(at)}
function grantCombatTrainingAttribute(at=Date.now()){return organizationSystem.grantCombatTrainingAttribute(at)}
function tapWoodenFish(item){return organizationSystem.tapWoodenFish(item)}
function organizationWeekKey(date=new Date()){return organizationSystem.organizationWeekKey(date)}
function createOrganizationMaterialStock(guildId,week){return organizationSystem.createOrganizationMaterialStock(guildId,week)}
function grantOrganizationMaterial(item){return organizationSystem.grantOrganizationMaterial(item)}
function updateOrganizationContributionCompliance(at=Date.now()){return organizationSystem.updateOrganizationContributionCompliance(at)}
function renderOrganizationCareer(){
 s.careerQuotaRenderDay=keyAt(Date.now());
 $('drawer').classList.remove('profile-expanded','shop-drawer','furniture-drawer');
 $('drawerTitle').textContent='职业';$('choices').className='choices career-view';
 const g=ARDAY_FACTIONS.find(f=>f.id===s.factionMembership),tabs='<nav class="career-tabs"><button data-career-tab="real"><i class="career-tab-glyph">▤</i><span>社会履历</span></button><button data-career-tab="guild" class="active"><i class="career-tab-glyph">✣</i><span>组织身份</span></button></nav>';
 if(!g){$('choices').innerHTML=tabs+'<section class="guild-career-empty"><div class="guild-empty-emblem"><i>✣</i><b>FACTION</b></div><h2>未登记组织</h2><button id="guildRecruitJump" class="recruit-action">选择组织</button></section>';$('choices').querySelector('#guildRecruitJump').onclick=()=>openTab('招募',true);$('choices').querySelectorAll('[data-career-tab]').forEach(b=>b.onclick=()=>showCareer(b.dataset.careerTab));$('drawer').classList.add('open');return}
 const isBureau=g.id==='anomaly-bureau',rank=Math.max(1,Math.min(ARDAY_FACTIONS.length,Number(g.organizationRank)||1)),last=Math.max(0,Number(s.lastDungeonResult?.points)||0),due=Math.ceil(last*.2),today=keyAt(Date.now()),bureauGrant=Math.floor(last*.4);
 const guildWeek=organizationWeekKey();if(!s.organizationMaterials||s.organizationMaterials.week!==guildWeek||s.organizationMaterials.guildId!==g.id){s.organizationMaterials={guildId:g.id,week:guildWeek,free:0,paid:0,stock:createOrganizationMaterialStock(g.id,guildWeek)}}else{if(!Array.isArray(s.organizationMaterials.stock)||s.organizationMaterials.stock.length!==4||!s.organizationMaterials.stock.every(item=>item&&DUNGEON_ITEM_CATALOG[item.id]))s.organizationMaterials.stock=createOrganizationMaterialStock(g.id,guildWeek);s.organizationMaterials.free=Math.max(0,Math.min(1,Math.floor(Number(s.organizationMaterials.free)||0)));s.organizationMaterials.paid=0}
 if(!s.organizationApplicants||s.organizationApplicants.guildId!==g.id){const ix=highestUnlockedDungeonIndex();s.organizationApplicants={guildId:g.id,list:['裴知行','顾南枝','陆闻舟'].map((name,i)=>({id:'guild-'+g.id+'-'+i,name,role:['前线突击','异常侦察','战术支援'][i],combat:Math.min(100,s.combat+10+i*2),malice:10+i*12,maxTier:DUNGEON_TIERS[Math.min(8,ix+i+1)],portrait:['刃','鸦','灯'][i]}))}}
 const people=s.organizationApplicants.list.filter(m=>!s.teamRoster.some(x=>x.id===m.id));
 s.organizationCommission=s.organizationCommission||{status:'available',title:'边境异常清剿',detail:'完成一次成功副本挑战',minTier:highestUnlockedDungeonTier(),reward:90};const c=s.organizationCommission;s.guildPanelOpen=s.guildPanelOpen||{};
  const panel=(id,art,eyebrow,title,content)=>{const expanded=s.guildPanelOpen[id]===undefined?id==='contribution':s.guildPanelOpen[id];return `<details class="guild-career-section" data-guild-panel="${id}" ${expanded?'open':''}><summary><div class="guild-section-art ${art}"><i></i><b></b><em></em></div><div class="guild-section-heading"><small>${eyebrow}</small><strong>${title}</strong></div><span class="guild-section-toggle" aria-hidden="true"></span></summary><div class="guild-section-body">${content}</div></details>`};
  $('choices').innerHTML = tabs +
    `<section class="guild-career-banner"><div class="guild-banner-sigil"><i>${g.mark}</i></div><div class="guild-banner-identity"><small>${isBureau?'OFFICIAL AUTHORITY':'FACTION RECORD / '+String(rank).padStart(2,'0')}</small><h2>${g.name}</h2>${isBureau?'<span class="guild-official-caption">官方直属机构</span>':'<div class="guild-rank-track"><i style="width:${Math.max(0,Math.min(100,(ARDAY_FACTIONS.length-rank)/(ARDAY_FACTIONS.length-1)*100))}%"></i></div>'}</div>${isBureau?'<b class="guild-banner-rank">局</b>':'<b class="guild-banner-rank">#'+rank+'</b>'}</section>` +
    (isBureau?panel('contribution','art-contribution','01 / DAILY ALLOCATION','每日拨款',`<strong class="guild-due">+${bureauGrant} <small>积分 · 每日发放</small></strong><div class="guild-bureau-grant-note">依据上一次副本结算积分的 40% 计算</div><div class="guild-contribution-total"><i>✦</i><b>${s.bureauGrantDate===today?'已发放':s.lastDungeonResult?'待发放':'等待首次副本结算'}</b><small>今日拨款状态</small></div>`):panel('contribution','art-contribution','01 / DAILY DUES','组织贡献',`<strong class="guild-due">${due} <small>积分 · 今日应缴</small></strong><button id="guildContribute" class="recruit-action" ${s.guildContributionDay===today||!last||s.points<due?'disabled':''}>${s.guildContributionDay===today?'今日已贡献':!last?'完成副本后开放':s.points<due?'积分不足':'提交贡献'}</button><div class="guild-contribution-total"><i>✦</i><b>${s.guildContributionTotal||0}</b><small>累计贡献</small></div>`)) +
    panel('applicants','art-applicants','02 / PERSONNEL','成员引荐',`<div class="guild-referral-count">今日招募 ${dailyTeammateRecruitmentCount()}/2</div><div class="guild-applicant-list">${people.map(m=>{const available=canMakeDailyTeammateRecruitment()&&s.teamRoster.length<8;return `<article class="guild-applicant"><div class="guild-applicant-mark">${m.portrait}</div><div><b>${m.name}</b><small>战力 ${m.combat} · 最高副本 ${m.maxTier}</small></div><button data-guild-invite="${m.id}" ${available?'':'disabled'}>${s.teamRoster.length>=8?'队伍已满':available?'邀请':'今日次数已用完'}</button></article>`}).join('')}</div>`) +
    panel('materials','art-materials','03 / QUARTERMASTER','物资配给',`<div class="guild-material-count">本周免费配给 ${s.organizationMaterials.free}/1</div><div class="guild-material-grid">${s.organizationMaterials.stock.map((item,i)=>`<button data-guild-material="${i}" ${s.organizationMaterials.free>=1?'disabled':''}><span class="guild-material-icon">${item.icon}</span>${item.name}<small>${s.organizationMaterials.free<1?'免费领取':'本周已领取'}</small></button>`).join('')}</div>`) +
    panel('commission','art-commission','04 / FIELD OPERATION','特别行动',`<h3>${c.title}</h3><div class="guild-contract-meta"><b>${c.minTier}</b><span>等级</span><strong>${c.reward}</strong><span>积分</span></div><button id="guildCommission" class="recruit-action" ${c.status!=='available'?'disabled':''}>${c.status==='active'?'委托进行中':c.status==='completed'?'已完成':'接受委托'}</button>`) +
    panel('training','art-training','05 / DAILY PRACTICE','每日训练',`<div class="guild-training-streak"><span class="guild-training-flame">🔥</span><b>${Math.max(0,Number(s.guildTrainingStreak)||0)}</b><small>连续打卡</small><div class="guild-training-flames" aria-hidden="true">${Array.from({length:7},(_,i)=>'<i class="'+(i<Math.min(7,Number(s.guildTrainingStreak)||0)?'is-lit':'')+'">🔥</i>').join('')}</div></div><div class="guild-training-meta"><strong>07:00–08:00</strong><span>${s.guildTrainingDate===today?'今日训练已完成':s.guildTrainingPending?.day===today?'训练进行中':'每日开放一小时'}</span></div><button id="guildDailyTraining" class="recruit-action" ${s.guildTrainingDate===today||s.guildTrainingPending?.day===today?'disabled':''}>${s.guildTrainingDate===today?'今日已完成':s.guildTrainingPending?.day===today?'训练进行中':'开始训练'}</button><small class="guild-training-reward">完成后随机一项战斗属性 +5</small>`);
 $('choices').querySelectorAll('[data-guild-panel]').forEach(el=>el.addEventListener('toggle',()=>{s.guildPanelOpen[el.dataset.guildPanel]=el.open;save()}));
 $('choices').querySelectorAll('[data-career-tab]').forEach(b=>b.onclick=()=>showCareer(b.dataset.careerTab));
 if(!isBureau){const contributeButton=$('choices').querySelector('#guildContribute');if(contributeButton)contributeButton.onclick=()=>{if(s.guildContributionDay===today||!last||s.points<due)return;const before=actionFeedback.capture();s.points-=due;s.guildContributionDay=today;s.guildContributionTotal=(s.guildContributionTotal||0)+due;const week=organizationWeekKey(new Date());if(s.guildContributionComplianceWeek!==week){s.guildContributionComplianceWeek=week;s.guildContributionMisses=0}s.guildContributionComplianceDay=s.guildContributionComplianceDay||today;const persisted=save();render();renderOrganizationCareer();actionFeedback.success('组织贡献已提交',before,persisted)}}
 $('choices').querySelectorAll('[data-guild-invite]').forEach(b=>b.onclick=()=>{if(s.teamRoster.length>=8){toast('队友名单已满');return}const m=people.find(x=>x.id===b.dataset.guildInvite);if(!m)return;const inviteChance=Math.max(.35,Math.min(.62,.48+Math.max(0,s.combat-m.combat)*.004));if(!consumeDailyGuildReferral('组织成员邀请'))return;if(Math.random()<inviteChance){s.teamRoster.push({...m,combat:Math.min(Number(m.combat)||0,s.combat+15),selected:false,recruited:true});save();toast(m.name+'已加入队友名单')}else toast(m.name+'暂时无法离开当前任务');renderOrganizationCareer()});
 $('choices').querySelectorAll('[data-guild-material]').forEach(b=>b.onclick=()=>{const item=s.organizationMaterials.stock[Number(b.dataset.guildMaterial)];if(!item)return;if(s.organizationMaterials.free>=1){toast('本周免费配给已领取');return}const before=actionFeedback.capture();if(!grantOrganizationMaterial(item)){toast('该商品暂时无法配给');return}s.organizationMaterials.free=1;addEvent('领取组织物资','从'+g.name+'领取了'+item.name+'。','daily');const persisted=save();render();renderOrganizationCareer();actionFeedback.success('组织物资已领取',before,persisted)});
 $('choices').querySelector('#guildCommission').onclick=()=>{if(c.status!=='available')return;s.organizationCommission={...c,status:'active'};save();renderOrganizationCareer();toast('已接受特殊委托')};
 const dailyTrainingButton=$('choices').querySelector('#guildDailyTraining');
 if(dailyTrainingButton)dailyTrainingButton.onclick=()=>{if(beginGuildDailyTraining())renderOrganizationCareer()};
 $('drawer').classList.add('open');
}

let recruitmentCandidates=Array.isArray(s.recruitmentCandidates)?s.recruitmentCandidates:[];
let recruitmentInvites=s.recruitmentInvites&&typeof s.recruitmentInvites==='object'?s.recruitmentInvites:{};
let recruitmentMarketDay=String(s.recruitmentMarketDay||'');
function refreshRecruitmentMarket(manual=false){
 const today=keyAt(Date.now());if(s.marketRefresh.day!==today)s.marketRefresh={day:today,count:0};
 if(manual&&s.marketRefresh.count>=2){toast('今天的人才市场刷新次数已用完');return false}
 if(manual)s.marketRefresh.count++;
 const max=highestUnlockedDungeonIndex(),combatCap=Math.min(100,(Number(s.combat)||15)+15);
 const pool=ARDAY_CANDIDATE_POOL.map(c=>({...c,combat:Math.min(c.combat,Math.round((Number(s.combat)||15)*.78+c.combat*.22)),acceptance:Math.max(.42,Math.min(.78,c.acceptance*.82+.08)),maxTier:DUNGEON_TIERS[Math.max(0,max-Math.floor(Math.random()*3))]}));
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
 recruitmentInvites={};s.recruitmentInvites=recruitmentInvites;recruitmentCandidates=pool.slice(0,6).map((c,i)=>({...c,id:'market-'+Date.now().toString(36)+'-'+i+'-'+Math.random().toString(36).slice(2,6)}));recruitmentMarketDay=today;s.recruitmentCandidates=recruitmentCandidates;s.recruitmentMarketDay=today;save();return true
}
function showRecruitment(tab){
 $('drawer').classList.remove('profile-expanded','shop-drawer','furniture-drawer');$('drawerTitle').textContent='招募';$('choices').className='choices recruitment-view';
 const active=tab||s.recruitmentTab||'organization';s.recruitmentTab=active;
 if(active==='personal'&&(!recruitmentCandidates.length||recruitmentMarketDay!==keyAt(Date.now())))refreshRecruitmentMarket(false);
 const orgs=ARDAY_FACTIONS.map((f,i)=>{const member=s.factionMembership===f.id,req=f.joinRequirements,isBureau=f.id==='anomaly-bureau',topFour=Number(f.organizationRank)<=4,application=s.factionApplications[f.id]||{},chanceLocked=!canMakeDailyFactionApplication(),now=Date.now(),windowStart=Number(application.attemptWindowStartedAt)||0,windowActive=topFour&&windowStart>0&&now<windowStart+30*86400000,attempts=windowActive?Number(application.attempts)||0:0,limitUntil=windowActive&&attempts>=3?windowStart+30*86400000:0,cooldownUntil=(topFour||isBureau)?Math.max(Number(application.cooldownUntil)||0,limitUntil):0,cooldownActive=cooldownUntil>now,cooldownDays=Math.max(1,Math.ceil((cooldownUntil-now)/86400000)),bureauClears=(s.dungeonHistory||[]).filter(result=>result&&result.success).length,bureauBestRating=(s.dungeonHistory||[]).filter(result=>result&&result.success).reduce((best,result)=>['SS','S','A','B','C','D'].indexOf(result.rating)<['SS','S','A','B','C','D'].indexOf(best)?result.rating:best,'D'),reqText=req?'<p class="faction-requirements">申请条件 · 战力 '+req.combat+' · 友谊 '+req.friend+' · '+req.tier+'级通关'+(isBureau?' · 累计成功 '+bureauClears+'/'+req.clears+' · 最高评级 '+bureauBestRating+'/'+req.bestRating:'')+'</p>':'';const actionLabel=member?'已加入':s.factionMembership?'已加入其他组织':cooldownActive?'冷却中 · '+cooldownDays+'天':chanceLocked?'今日次数已用完':application.status==='declined'?'再次申请':'申请加入';return '<article class="faction-card faction-tone-'+(i%4)+' faction-'+f.id+'"><div class="faction-poster"><span>'+f.type+'</span><b>'+f.mark+'</b><small>'+String(f.organizationRank||i+1).padStart(2,'0')+' / PUBLIC FACTION</small></div><div class="faction-card-copy"><div class="guild-rank-mark"><small>FACTION RANK</small><b>#'+(f.organizationRank||i+1)+'</b></div><h3>'+f.name+'</h3><p>'+f.desc+'</p>'+reqText+'<button class="recruit-action" data-faction="'+f.id+'" '+(s.factionMembership&&!member||cooldownActive||chanceLocked&&!member?'disabled':'')+'>'+actionLabel+'</button></div></article>'}).join('');
 const candidates=recruitmentCandidates.map((c,i)=>{const inv=recruitmentInvites[c.id]||{},joined=s.teamRoster.some(m=>m.id===c.id),quotaLocked=!canMakeDailyTeammateRecruitment(),action=joined?'已确认队友':inv.status==='pending'?'查看回复':inv.status==='declined'?'再次邀请':quotaLocked?'今日次数已用完':'邀请入队',attr=joined?'disabled':inv.status==='pending'?'data-check-invite="'+c.id+'"':'data-invite-candidate="'+c.id+'"',reply=inv.reply?'<div class="candidate-tier candidate-reply" role="status">'+inv.reply+'</div>':'';return '<article class="candidate-card candidate-tone-'+(i%4)+'"><div class="candidate-portrait"><i>'+c.portrait+'</i><b></b></div><div class="candidate-copy"><div class="candidate-power"><small>COMBAT POWER</small><b>'+c.combat+'</b></div><h3>'+c.name+'</h3><div class="candidate-tier">最高副本等级 <b>'+c.maxTier+'</b></div>'+reply+'<div class="candidate-meter"><i style="width:'+c.combat+'%"></i></div><button class="recruit-action" '+attr+' '+(joined||quotaLocked&&inv.status!=='pending'?'disabled':'')+'>'+action+'</button></div></article>'}).join('');

 const orgPanel='<section class="recruitment-masthead"><div class="recruitment-kicker">ARDAY PUBLIC HALL · FACTION OFFICE</div><h2>组织招募</h2><small>今日申请 '+dailyFactionApplicationCount()+'/2</small></section><div class="faction-grid">'+orgs+'</div>';
 const refreshDay=s.marketRefresh.day===keyAt(Date.now())?s.marketRefresh.count:0,personalPanel='<section class="recruitment-masthead personal-masthead"><div class="recruitment-kicker">ARDAY · OPEN PARTY CALL</div><h2>个人招募</h2><small>今日招募 '+dailyTeammateRecruitmentCount()+'/2</small></section><button class="market-refresh" data-refresh-market="true" '+(refreshDay>=2?'disabled':'')+'>↻　刷新人才市场　'+refreshDay+' / 2</button><div class="candidate-grid">'+candidates+'</div>';
 $('choices').innerHTML='<nav class="recruitment-tabs"><button data-recruit-tab="organization" class="'+(active==='organization'?'active':'')+'">组织招募</button><button data-recruit-tab="personal" class="'+(active==='personal'?'active':'')+'">个人招募</button></nav>'+(active==='personal'?personalPanel:orgPanel);$('drawer').classList.add('open');
 $('choices').querySelectorAll('[data-recruit-tab]').forEach(b=>b.onclick=()=>showRecruitment(b.dataset.recruitTab));
 $('choices').querySelectorAll('[data-refresh-market]').forEach(b=>b.onclick=()=>{if(refreshRecruitmentMarket(true))showRecruitment('personal')});
 $('choices').querySelectorAll('[data-faction]').forEach(b=>b.onclick=()=>{
  const f=ARDAY_FACTIONS.find(x=>x.id===b.dataset.faction);if(!f)return;
  if(s.factionMembership){toast('你已经加入一个组织');return}
  const now=Date.now(),isBureau=f.id==='anomaly-bureau',topFour=Number(f.organizationRank)<=4,previous=s.factionApplications[f.id]||{},oldWindowStart=Number(previous.attemptWindowStartedAt)||0,windowActive=topFour&&oldWindowStart>0&&now<oldWindowStart+30*86400000,attemptWindowStartedAt=windowActive?oldWindowStart:now,attempts=windowActive?Number(previous.attempts)||0:0,limitUntil=windowActive&&attempts>=3?oldWindowStart+30*86400000:0;
  if((topFour||isBureau)&&(Number(previous.cooldownUntil)>now||limitUntil>now)){toast(isBureau?'管理局申请审查期尚未结束':'该组织暂不接受重复申请');return}
  const req=f.joinRequirements;
  if(req){
   const missing=[];
   if((Number(s.combat)||0)<req.combat)missing.push('战力 '+req.combat);
   if((Number(s.friend)||0)<req.friend)missing.push('友谊 '+req.friend);
   if(highestUnlockedDungeonIndex()<dungeonTierIndex(req.tier))missing.push(req.tier+'级副本通关');
   if(isBureau){const successful=(s.dungeonHistory||[]).filter(result=>result&&result.success),best=successful.reduce((rating,result)=>['SS','S','A','B','C','D'].indexOf(result.rating)<['SS','S','A','B','C','D'].indexOf(rating)?result.rating:rating,'D');if(successful.length<Number(req.clears||0))missing.push('累计成功通关 '+req.clears+' 次');if(!successful.some(result=>dungeonTierIndex(result.tier)>=dungeonTierIndex(req.tier)))missing.push('至少成功通关一次 '+req.tier+'级副本');if(['SS','S'].includes(req.bestRating)&&!['SS','S'].includes(best))missing.push('至少取得一次 '+req.bestRating+' 级评级');}
   if(missing.length){s.factionApplications[f.id]={...previous,status:'ineligible',at:now,missing};save();toast('申请条件未满足：'+missing.join('、'));showRecruitment('organization');return}
  }
  const combat=Number(s.combat)||0,friend=Number(s.friend)||0;
  if(!consumeDailyFactionApplication(now)){showRecruitment('organization');return}
  const chance=isBureau?Math.max(.04,Math.min(.18,.07+Math.max(0,combat-req.combat)*.001+Math.max(0,friend-req.friend)*.001)):topFour?Math.max(.12,Math.min(.38,.18+(combat-req.combat)*.003+(friend-req.friend)*.002)):Math.max(.28,Math.min(.94,.48+combat*.003+friend*.001));
  if(Math.random()<chance){
   s.factionMembership=f.id;s.guildContributionComplianceDay=keyAt(now);s.guildContributionComplianceWeek=organizationWeekKey(new Date(now));s.guildContributionMisses=0;delete s.factionApplications[f.id];addEvent('加入组织','你已加入'+f.name+'。','long');toast('申请通过');
  }else{
   const nextAttempts=topFour?attempts+1:(Number(previous.attempts)||0)+1;
   s.factionApplications[f.id]={status:'declined',at:now,attempts:nextAttempts,...(isBureau?{cooldownUntil:now+14*86400000}:topFour?{attemptWindowStartedAt,cooldownUntil:nextAttempts>=3?attemptWindowStartedAt+30*86400000:now+7*86400000}:{cooldownUntil:0})};toast(isBureau?'管理局暂不予录用，14日后可重新提交':'申请暂未通过');
  }
  save();showRecruitment('organization');
 });
 $('choices').querySelectorAll('[data-invite-candidate]').forEach(b=>b.onclick=()=>{const c=recruitmentCandidates.find(x=>x.id===b.dataset.inviteCandidate);if(!c)return;if(dungeonTierIndex(c.maxTier)>highestUnlockedDungeonIndex()){toast('该队友副本等级超过当前解锁进度');return}const sentAt=Date.now();if(!consumeDailyTeammateRecruitment('个人队友招募',sentAt))return;const accepted=Math.random()<c.acceptance,pendingReply=accepted?'好，我有时间，可以一起行动。':['抱歉，这几天有别的安排，抽不开身。','今天临时有事，恐怕去不了了。','我现在接了别的委托，暂时没法组队。','最近状态不太好，想先休息一阵。'][Math.floor(Math.random()*4)];recruitmentInvites[c.id]={status:'pending',sentAt,outcome:accepted?'accepted':'declined',pendingReply};save();say('邀请已经发出。','system');showRecruitment('personal')});
 $('choices').querySelectorAll('[data-check-invite]').forEach(b=>b.onclick=()=>{const c=recruitmentCandidates.find(x=>x.id===b.dataset.checkInvite),inv=recruitmentInvites[c?.id];if(!c||!inv||inv.status!=='pending')return;if(s.teamRoster.length>=8){inv.status='declined';inv.reply='队伍名额已经满了，我暂时没法加入。'}else if(inv.outcome==='accepted'||(!inv.outcome&&Math.random()<c.acceptance)){inv.status='accepted';inv.reply=inv.pendingReply||'好，我有时间，可以一起行动。';if(!s.teamRoster.some(m=>m.id===c.id)&&s.teamRoster.length<8)s.teamRoster.push({id:c.id,name:c.name,role:c.role,combat:c.combat,malice:c.malice,maxTier:c.maxTier,selected:false,recruited:true,portrait:c.portrait});addEvent('队友确认加入',c.name+'接受了你的组队邀请。','long')}else{inv.status='declined';inv.reply=inv.pendingReply||['抱歉，这几天有别的安排，抽不开身。','今天临时有事，恐怕去不了了。','我现在接了别的委托，暂时没法组队。','最近状态不太好，想先休息一阵。'][Math.floor(Math.random()*4)]}delete inv.outcome;delete inv.pendingReply;inv.repliedAt=Date.now();save();toast(c.name+'：'+inv.reply);showRecruitment('personal')});
}
function resumeDungeonMission(){if(!s.activeDungeon)return;$('drawer').classList.add('open');if(settleDungeonIfDue(Date.now()))return;showDungeonPending()}
function showDungeon(){window.ArdayDungeonBoardRuntime?.pauseBoard?.();commissionSystem.record('dungeon-open');if(s.activeDungeon&&settleDungeonIfDue(Date.now()))return;$('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded','furniture-drawer');$('drawerTitle').textContent='组队';$('choices').className='choices party-view';refreshDungeonUnlocks();
 const tierScenes={F:'forest',E:'fog',D:'crypt',C:'ember',B:'wild',A:'moon',S:'storm',SS:'abyss',SSS:'eclipse'},active=s.activeDungeon;
 const tiers=DUNGEON_TIERS.map((tier,index)=>{const unlocked=dungeonUnlocked(tier),clears=Number(s.dungeonProgress[tier])||0,next=index<DUNGEON_TIERS.length-1?DUNGEON_CLEAR_REQUIREMENTS[DUNGEON_TIERS[index+1]]:null,progress=next?Math.min(1,clears/next):unlocked?1:0;return '<button class="guild-gate '+(unlocked?'available':'sealed')+' scene-'+tierScenes[tier]+'" data-instance-tier="'+tier+'" '+(unlocked&&!active?'':'disabled')+'><span class="guild-gate-scene"><i class="gate-orb"></i><i class="gate-spire"></i><i class="gate-ground"></i></span><span class="guild-gate-code">'+tier+'</span><span class="guild-gate-state">'+(active?'进行中':unlocked?'可进入':'未解锁')+'</span><span class="guild-gate-progress"><i style="width:'+(progress*100)+'%"></i></span></button>'}).join('');
 const members=s.teamRoster.slice(0,8).map((m,index)=>'<article class="guild-member-card"><button class="guild-member '+(m.selected?'is-selected':'')+'" data-member="'+m.id+'"><span class="guild-member-art tone-'+(index%4)+'"><i class="member-hair"></i><i class="member-face"></i><i class="member-neck"></i><i class="member-shoulders"></i><i class="member-cloak"></i><i class="member-light"></i></span><span class="guild-member-info"><strong>'+m.name+'</strong><small>最高副本 '+(m.maxTier||'F')+'</small><span class="guild-member-stats"><b>战力 '+m.combat+'</b></span><span class="guild-member-meter"><i style="width:'+Math.max(0,Math.min(100,m.combat))+'%"></i></span></span><span class="guild-member-check">'+(m.selected?'✓':'＋')+'</span></button><button class="guild-member-remove" data-remove-member="'+m.id+'" aria-label="移除队友">×</button></article>').join('');
 const rosterMarkup=members||'<div class="guild-roster-empty"><button class="recruit-action" id="openPartyRecruitment">招募队友</button></div>';const selected=s.teamRoster.slice(0,8).filter(m=>m.selected),teamPower=selected.length?selected.reduce((n,m)=>n+m.combat,0)/selected.length:0,combined=selected.length?Math.round((s.combat+teamPower)/2):Math.round(s.combat);
 const activeMissionMarkup=active?'<section class="guild-active-mission"><div class="guild-active-mission-mark">'+active.tier+'</div><div class="guild-active-mission-copy"><small>ACTIVE EXPEDITION</small><b>'+active.tier+' 级副本</b><span>'+(active.mode==='board'?'棋盘进度 '+Math.min(108,Number(active.board?.steps)||0)+' / 108':'副本进行中')+'</span></div><button id="resumeActiveDungeon">'+(active.mode==='board'?'继续棋盘':'返回副本')+'</button></section>':'';
 $('choices').innerHTML='<section class="guild-cover"><div class="guild-cover-sky"></div><div class="guild-cover-mountains"></div><div class="guild-cover-arch"><i></i><b></b></div><div class="guild-cover-copy"><small>THE FRONTIER · GUILD HALL</small><h2>组队</h2><span>选择目的地，召集队友</span></div></section><section class="guild-cover-utility-panel"><div class="guild-utility-stat"><small>积分</small><b>'+s.points.toLocaleString('zh-CN')+'</b></div><div class="guild-utility-stat"><small>副本期限</small><b>'+dungeonDeadlineCompactText()+'</b></div></section>'+activeMissionMarkup+'<section class="guild-destinations"><div class="guild-gate-grid">'+tiers+'</div></section><section class="guild-party"><div class="guild-section-head"><span>队友</span><small>'+selected.length+' / '+s.teamRoster.length+' · 最多 8 人</small></div><div class="guild-roster">'+rosterMarkup+'</div></section><section class="guild-strength"><div class="guild-strength-emblem">⚔</div><div class="guild-strength-copy"><small>EXPEDITION POWER</small><b>'+combined+'</b><span>队伍综合战力</span></div><div class="guild-strength-meter"><i style="width:'+Math.max(0,Math.min(100,combined))+'%"></i></div></section>';
 $('drawer').classList.add('open');const recruitEmpty=$('openPartyRecruitment');if(recruitEmpty)recruitEmpty.onclick=()=>showRecruitment('personal');$('choices').querySelectorAll('[data-instance-tier]').forEach(button=>button.onclick=()=>startDungeon(button.dataset.instanceTier));const resume=$('resumeActiveDungeon');if(resume)resume.onclick=resumeDungeonMission;
 $('choices').querySelectorAll('[data-member]').forEach(button=>button.onclick=()=>{const m=s.teamRoster.find(x=>x.id===button.dataset.member);if(!m)return;if(!m.selected&&s.teamRoster.filter(x=>x.selected).length>=3){toast('最多携带 3 名自己的队友');return}m.selected=!m.selected;save();showDungeon()});
 $('choices').querySelectorAll('[data-remove-member]').forEach(button=>button.onclick=event=>{event.stopPropagation();const index=s.teamRoster.findIndex(x=>x.id===button.dataset.removeMember);if(index<0)return;const removed=s.teamRoster.splice(index,1)[0];save();toast('已移除队友：'+removed.name);showDungeon()});
}

const exchangeData=window.ArdayExchangeData||{itemCatalog:{},typeLabels:{},exchangePrices:{}};
if(!window.ArdayExchangeData)console.error('[Arday] exchange-data.js 未加载；游戏主体将继续初始化，但副本兑换目录暂不可用。');
const {itemCatalog:DUNGEON_ITEM_CATALOG,typeLabels:DUNGEON_ITEM_TYPE_LABELS,exchangePrices:DUNGEON_EXCHANGE_PRICES}=exchangeData;
const organizationSystem=window.ArdayOrganizationSystem.create({state:s,factions:ARDAY_FACTIONS,itemCatalog:DUNGEON_ITEM_CATALOG,keyAt,dayKey,clamp,save,remember,say,toast,ensureScheduleAt,writeBlockForKey,render,presentActivity,renderCalendar,$,addDungeonItem,addEvent,feedback:actionFeedback});
function addDungeonItem(id){const data=DUNGEON_ITEM_CATALOG[id];if(!data)return null;const item=addInventoryItem(data.name,'dungeon-item');item.itemId=id;item.icon=data.icon;item.originalPrice=Number(window.ArdayExchangeData?.exchangePrices?.[id])||0;return item}
const commissionSystem=window.ArdayCommissionSystem.create({state:s,keyAt,addDungeonItem,grantPoints,save});
function discoverSpecialCommission(at=Date.now()){
 const task=commissionSystem.discoverSpecial(at);if(!task)return null;
 addEvent('发现特殊委托',task.title+'：'+task.detail,'long');
 say('刚才外出时发现了一份特别委托。你看看，似乎挺有意思。');save();return task;
}
const combatCommissionHeader=document.querySelector('.combat-group-title');
if(combatCommissionHeader&&!combatCommissionHeader.dataset.commissionBound){
 combatCommissionHeader.dataset.commissionBound='1';
 combatCommissionHeader.addEventListener('click',()=>commissionSystem.record('combat-inspect'));
 combatCommissionHeader.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();commissionSystem.record('combat-inspect')}});
}
// Narrow runtime bridge for the separately maintained dungeon-board module.
window.ArdayDungeonBoardRuntime={get state(){return s},$:id=>$(id),save:()=>save(),clamp:value=>clamp(value),addDungeonItem:id=>addDungeonItem(id),settleDungeonIfDue:at=>settleDungeonIfDue(at),pauseBoard:()=>pauseDungeonBoard(),showDungeon:()=>showDungeon()};

function confirmGameAction(title,message,confirmLabel='确认',cancelLabel='取消'){
 return new Promise(resolve=>{
  const returnFocus=document.activeElement,overlay=document.createElement('div');overlay.className='inventory-use-backdrop';overlay.setAttribute('role','presentation');
  const dialog=document.createElement('section');dialog.className='inventory-use-dialog';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','gameConfirmTitle');dialog.setAttribute('aria-describedby','gameConfirmMessage');dialog.tabIndex=-1;
  const heading=document.createElement('h2');heading.id='gameConfirmTitle';heading.className='inventory-use-title';heading.textContent=title;
  const question=document.createElement('p');question.id='gameConfirmMessage';question.className='inventory-use-question';question.textContent=message;
  const actions=document.createElement('div');actions.className='inventory-use-actions';
  const confirm=document.createElement('button');confirm.type='button';confirm.className='inventory-use-confirm-button';confirm.textContent=confirmLabel;
  const cancel=document.createElement('button');cancel.type='button';cancel.className='inventory-use-cancel-button';cancel.textContent=cancelLabel;
  let settled=false;
  const finish=value=>{if(settled)return;settled=true;overlay.remove();document.removeEventListener('keydown',onKeyDown);if(returnFocus?.isConnected)returnFocus.focus();resolve(value)};
  const onKeyDown=event=>{if(event.key==='Escape'){event.preventDefault();finish(false);return}if(event.key!=='Tab')return;const nodes=[confirm,cancel];if(event.shiftKey&&document.activeElement===nodes[0]){event.preventDefault();nodes[1].focus()}else if(!event.shiftKey&&document.activeElement===nodes[1]){event.preventDefault();nodes[0].focus()}};
  confirm.onclick=()=>finish(true);cancel.onclick=()=>finish(false);overlay.addEventListener('click',event=>{if(event.target===overlay)finish(false)});
  actions.append(confirm,cancel);dialog.append(heading,question,actions);overlay.appendChild(dialog);document.body.appendChild(overlay);document.addEventListener('keydown',onKeyDown);confirm.focus();
 });
}
async function showInventoryUseConfirm(entity){
 if(!entity||!['consumable','dungeon-item'].includes(entity.kind))return;
 const accepted=await confirmGameAction('使用道具','确认向 Arday 使用「'+entity.name+'」吗？');if(!accepted)return;
 const index=s.inventory.findIndex(item=>item.id===entity.id);if(index<0){toast('这件道具已不在背包中');openTab('物品',true);return}
 if(entity.kind==='consumable')useConsumableItem(s.inventory[index],index);else useDungeonItem(s.inventory[index],index);
}
function startArdayAwakening(){
 s.introStage='awakening';s.introWakePending=true;save();updateArday3D('wake',null,'living',null);
 const lines=['……咳。','好冷……我刚才，是躺在地上吗？','这里是哪儿？','我为什么会在这里？','头好痛。什么都想不起来……'];
 let index=Math.max(0,Math.min(lines.length,Math.floor(Number(s.introWakeDialogueIndex)||0)));
 const next=()=>{
  if(index>=lines.length){s.introStage='awaiting-first-contact';save();const bubble=$('dialogue');if(bubble){bubble._introAdvance=null;bubble.style.display='none'}renderChatTopics();return}
  say(lines[index++]);s.introWakeDialogueIndex=index;save();armIntroDialogueAdvance(next);
 };
 next();
}
function useConsumableItem(entity,index){if(entity?.itemId!=='first-aid-kit'){toast('该消耗品暂不可使用');return}if(!s.statusBuffs?.fatal?.active){toast('Arday目前不需要急救');return}const state=s.statusBuffs.fatal;s.statusBuffs.fatal={...state,active:false,since:0,nextEffectAt:0,clearedAt:Date.now()};['energy','hunger','clean','fun'].forEach(key=>{s[key]=clamp((Number(s[key])||0)+35)});s.inventory.splice(index,1);addEvent('急救包已使用','Arday的濒死状态已解除，四项生存指标得到紧急恢复。','system-action');save();render();toast('濒死状态已解除');openTab('物品',true);if(s.introStage==='awaiting-first-aid')startArdayAwakening()}
function useDungeonItem(entity,index){
 const data=DUNGEON_ITEM_CATALOG[entity.itemId];if(!data){toast('道具数据不存在');return}
 const applyEffects=effects=>{const today=keyAt(Date.now());if(s.dungeonItemStatGainDay!==today){s.dungeonItemStatGainDay=today;s.dungeonItemStatGains={}}s.dungeonItemStatGains=s.dungeonItemStatGains||{};Object.entries(effects||{}).forEach(([key,value])=>{const amount=Number(value)||0;if(key in s.attributes){if(amount>0){const used=Number(s.dungeonItemStatGains[key])||0,allowed=Math.min(amount,Math.max(0,2-used));s.attributes[key]=clamp((Number(s.attributes[key])||0)+allowed);s.dungeonItemStatGains[key]=used+allowed}else s.attributes[key]=clamp((Number(s.attributes[key])||0)+amount)}else if(key in s)s[key]=clamp((Number(s[key])||0)+amount)});s.combat=Math.round(Object.values(s.attributes).reduce((n,v)=>n+Number(v||0),0)/5)};
 if(data.lifeSave){
  const current=Math.max(0,Number(s.dungeonProtection)||0),isFatal=!!s.statusBuffs?.fatal?.active;
  if(current>=2&&!isFatal){toast('保命储备已达上限');return}
  if(isFatal){
   const state=s.statusBuffs.fatal;
   s.statusBuffs.fatal={...state,active:false,since:0,nextEffectAt:0,clearedAt:Date.now(),clearReason:'life-saving-item'};
   ['energy','hunger','clean','fun'].forEach(key=>{s[key]=clamp((Number(s[key])||0)+35)});
   addEvent('保命道具已用于急救',data.name+'解除濒死状态，四项生存指标各恢复 35 点。','system-action');
  }
  if(current<2)s.dungeonProtection=Math.min(2,current+Math.max(1,Number(data.protectionCharges)||1));
  applyEffects(data.effects);s.inventory.splice(index,1);toast(isFatal?data.name+'已解除濒死状态':data.name+'已生效')
 }
 else if(data.type==='probability'){const current=Number(s.nextDungeonChanceModifier)||0,addition=Math.max(0,Number(data.chance)||0)/100;s.nextDungeonChanceModifier=Math.min(.08,current+Math.min(.04,addition));s.inventory.splice(index,1);toast('下次副本概率加成已调整')}
 else if(data.type==='tactical'){s.nextDungeonDifficultyReduction=Math.min(6,(Number(s.nextDungeonDifficultyReduction)||0)+Math.min(4,Number(data.difficultyReduction)||0));s.nextDungeonMaliceReduction=Math.min(10,(Number(s.nextDungeonMaliceReduction)||0)+Math.min(6,Number(data.maliceReduction)||0));s.inventory.splice(index,1);toast(data.name+'已部署')}
 else if(data.type==='buff'){applyEffects(data.effects);s.inventory.splice(index,1);toast(data.name+'已使用')}
 else{toast('该道具暂不可使用');return}
 save();render();openTab('物品',true);
}
function dungeonDeadlineCompactText(at=Date.now()){const due=Number(s.nextDungeonDueAt)||((Number(s.lastDungeonAt)||Number(s.dungeonCycleStartedAt)||at)+7*86400000),left=due-at;if(left<=0)return '逾期 '+Math.ceil(-left/86400000)+' 天';const days=Math.floor(left/86400000),hours=Math.floor(left%86400000/3600000);return days+'天 '+hours+'小时'}
function dungeonDeadlineText(at=Date.now()){const due=Number(s.nextDungeonDueAt)||((Number(s.lastDungeonAt)||Number(s.dungeonCycleStartedAt)||at)+7*86400000),left=due-at;return left<=0?'已逾期 '+Math.ceil(-left/86400000)+' 天 · 需要立即进入副本':'距离下次强制副本 '+Math.floor(left/86400000)+' 天 '+Math.floor(left%86400000/3600000)+' 小时'}
function applyDungeonDeadlinePenalty(at=Date.now()){
 const due=Number(s.nextDungeonDueAt)||((Number(s.lastDungeonAt)||Number(s.dungeonCycleStartedAt)||at)+7*86400000);
 if(at<due||s.dungeonOverdueCollapseApplied)return;
 s.dungeonOverdueCollapseApplied=true;s.dungeonOverduePenaltyDay=keyAt(at);
 s.energy=1;s.hunger=1;s.clean=1;s.fun=1;
 ['agility','strength','intelligence','perception','willpower'].forEach(key=>{s.attributes[key]=1});
 s.combat=1;
 addEvent('副本期限逾期','连续七天未进入副本，生存状态与战斗能力已严重衰竭。','daily');save();
}
function keepClassicDungeon(){const mission=s.activeDungeon;if(!mission)return;mission.mode='classic';save();showDungeonPending()}
function showDungeonPending(){
 if(s.activeDungeon&&settleDungeonIfDue(Date.now()))return;
 const mission=s.activeDungeon;if(!mission)return;
 if(mission.mode==='board'){if(mission.board?.pending)renderDungeonEvent();else if(mission.board?.result)renderDungeonResult();else renderDungeonBoard();return}
 $('drawerTitle').textContent='副本';$('choices').className='choices infinite-view';
 $('choices').innerHTML='<section class="mission-waiting"><div class="mission-portal"><svg viewBox="0 0 240 220" role="img" aria-label="副本入口"><path d="M25 198V87Q25 20 120 12Q215 20 215 87V198" fill="none" stroke="#6e7770" stroke-width="4"/><path d="M48 198V90Q48 38 120 30Q192 38 192 90V198" fill="none" stroke="#a18d70" stroke-width="2"/><path d="M83 198V99Q83 65 120 60Q157 65 157 99V198" fill="#5b6870" stroke="#d2c4aa" stroke-width="2"/><circle cx="120" cy="111" r="13" fill="none" stroke="#e4d5b8" stroke-width="2"/><path d="M120 93V129M102 111H138" stroke="#e4d5b8" stroke-width="1.5"/><path d="M12 198H228M40 211H200" stroke="#7d796e" stroke-width="2"/></svg></div><div class="mission-seal">'+mission.tier+'</div><div class="mission-status">副本进行中</div></section>';
 const matched=mission.snapshot?.matchedStrangers||[];$('choices').innerHTML+='<section class="mission-matchmaking"><div class="mission-matchmaking-head"><b>临时匹配</b><small>BLACK-BOX MATCHMAKING</small></div><div class="mission-matchmaking-slots">'+matched.map((m,i)=>'<div class="mission-match-slot"><span>?</span><b>陌生队友 '+(i+1)+'</b><small>数据未知</small></div>').join('')+'</div></section>';
 $('choices').innerHTML+='<section class="mission-board-choice"><button id="enterDungeonBoard" aria-label="进入转盘">⚄</button><button id="keepClassicDungeon">等待</button></section>';
 const enter=$('enterDungeonBoard');if(enter)enter.onclick=chooseDungeonBoard;const keep=$('keepClassicDungeon');if(keep)keep.onclick=keepClassicDungeon;
}
function updateDungeonCountdown(){const m=s.activeDungeon;if(!m)return;const clock=$('missionClock');if(clock)clock.textContent='日程结束时结算 · '+new Date(Number(m.scheduleEndAt||m.endsAt)).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}
function dungeonCooldownRemaining(at=Date.now()){const last=Number(s.lastDungeonAt)||0;return last>0?Math.max(0,last+86400000-at):0}
function startDungeon(tier){
 if(s.activeDungeon){$('drawer').classList.add('open');if(!settleDungeonIfDue(Date.now()))showDungeonPending();return}
 const cooldown=dungeonCooldownRemaining();if(cooldown>0){toast('副本冷却中，还需 '+Math.ceil(cooldown/3600000)+' 小时');return}
 const incompatible=s.teamRoster.filter(m=>m.selected&&dungeonTierIndex(m.maxTier)<dungeonTierIndex(tier));if(incompatible.length){toast('队友最高副本等级不足：'+incompatible.map(m=>m.name+'（'+(m.maxTier||'F')+'）').join('、'));return}
 if(!dungeonUnlocked(tier)){toast('尚未解锁');return}const energyCost=Number(({F:5,E:7,D:9,C:12,B:15,A:18,S:22,SS:26,SSS:30})[tier]||5);if(s.energy<energyCost){toast('精力不足');return}dispatchDungeon(tier,energyCost,DUNGEON_BASE_REWARD[tier]||25);
}
function dispatchDungeon(tier,energyCost,base){
 const cooldown=dungeonCooldownRemaining();if(cooldown>0){toast('副本冷却中，还需 '+Math.ceil(cooldown/3600000)+' 小时');return}
 if(s.teamRoster.some(m=>m.selected&&dungeonTierIndex(m.maxTier)<dungeonTierIndex(tier))){toast('队友副本等级不足，无法进入');return}
 const now=Date.now(),date=dayAnchorAt(now),key=dayKey(date),hour=new Date(now).getHours(),scheduleStart=new Date(now);scheduleStart.setMinutes(0,0,0);const scheduleEnd=new Date(scheduleStart.getTime()+3600000),selected=s.teamRoster.filter(m=>m.selected);
 const matchedStrangers=Array.from({length:2},(_,i)=>({id:'stranger-'+now+'-'+i,name:'陌生匹配者 '+(i+1),role:'临时队员',combat:Math.round(34+Math.random()*54),malice:Math.round(8+Math.random()*82),anonymous:true}));
 const fullTeam=[...selected,...matchedStrangers],playerPower=Number(s.combat)||0,teamPower=fullTeam.reduce((n,m)=>n+Math.min(Number(m.combat)||0,playerPower+12),0)/fullTeam.length,teamMalice=Math.max(0,fullTeam.reduce((n,m)=>n+(Number(m.malice)||0),0)/fullTeam.length-(Number(s.nextDungeonMaliceReduction)||0)),tierDifficulty=[12,22,34,47,61,77,95,112,132][DUNGEON_TIERS.indexOf(tier)],difficulty=Math.max(1,tierDifficulty-(Number(s.nextDungeonDifficultyReduction)||0)),end=scheduleEnd.getTime();
 s.energy=Math.max(0,s.energy-energyCost);s.lastDungeonAt=now;s.dungeonCycleStartedAt=now;s.nextDungeonDueAt=now+7*86400000;s.dungeonOverdueCollapseApplied=false;const nextModifier=Number(s.nextDungeonChanceModifier)||0;s.nextDungeonChanceModifier=0;s.nextDungeonDifficultyReduction=0;s.nextDungeonMaliceReduction=0;
 s.activeDungeon={id:'dungeon-'+now,status:'active',mode:'classic',boardChoiceMade:false,tier,energyCost,baseReward:base,difficulty,startAt:scheduleStart.getTime(),endsAt:end,scheduleKey:key,scheduleStartHour:hour,scheduleEndAt:end,duration:1,successChanceModifier:nextModifier,snapshot:{playerPower,teamPower,teamMalice,energy:s.energy,hunger:s.hunger,clean:s.clean,selected:selected.map(m=>({id:m.id,name:m.name,combat:m.combat,malice:m.malice})),matchedStrangers},board:{version:3,missionId:'dungeon-'+now,steps:0,position:0,chanceModifier:0,pending:null}};
 writeBlockForKey(key,hour,hour+1,{title:'副本',kind:'dungeon',activity:'dungeon',dungeonId:s.activeDungeon.id,priority:'forced'});
 s.activeInteraction=null;s.currentActivity='dungeon';s.currentActivityAnchor=null;s.currentActivityRoom='dungeon';s.currentActivityFurnitureId=null;s.lastUnifiedHourKey=key+'-'+hour;s.lastProcessedSessionKey=key+'-'+hour+'-dungeon';
 save();render();renderCalendar();showDungeonPending();$('drawer').classList.add('open');
}
function settleDungeonIfDue(at=Date.now()){
 const mission=s.activeDungeon;if(!mission||mission.status!=='active'||mission.settling)return false;const deadline=Number(mission.scheduleEndAt||mission.endsAt||0);if(!deadline||at<deadline)return false;mission.settling=true;const wasBoard=mission.mode==='board';
 const snap=mission.snapshot||{},board=mission.board||{},power=(Number(snap.playerPower)||0)*.72+(Number(snap.teamPower)||0)*.28,modifier=((Number(board.chanceModifier)||0)+(Number(mission.successChanceModifier)||0))/100,successChance=Math.max(.05,Math.min(.95,.50+(power-mission.difficulty)*.0095-(Number(snap.teamMalice)||0)*.0009+modifier)),success=Math.random()<successChance;
 let fatal=false,survived=true,protectionUsed=false;
 if(!success){const protection=s.inventory.findIndex(item=>item.kind==='dungeon-item'&&item.itemId==='standin');if(Number(s.dungeonProtection)>0){s.dungeonProtection--;protectionUsed=true}else if(protection>=0){s.inventory.splice(protection,1);protectionUsed=true}fatal=true;survived=true;applyFatalCondition(at,protectionUsed?30:18);const attributeLoss=protectionUsed?5:10;['agility','strength','intelligence','perception','willpower'].forEach(key=>{s.attributes[key]=clamp((Number(s.attributes[key])||0)-attributeLoss)});s.combat=Math.round(Object.values(s.attributes).reduce((n,v)=>n+Number(v||0),0)/5)}
 const successfulNodes=Object.values(board.specialNodes||{}).filter(Boolean).length,nodeScore=successfulNodes*4,raw=Math.round(Math.max(0,Math.min(100,52+power*.34-mission.difficulty*.17+(Math.random()*20-10)-(Number(snap.teamMalice)||0)*.025+(Number(board.chanceModifier)||0)*.25+nodeScore))),rating=success?(raw>=94?'SS':raw>=84?'S':raw>=72?'A':raw>=59?'B':'C'):'D',earned=success?Math.max(5,Math.round(mission.baseReward*(.65+raw/150))):Math.max(2,Math.round(mission.baseReward*.08));
 grantPoints(earned);if(success)s.dungeonProgress[mission.tier]=(Number(s.dungeonProgress[mission.tier])||0)+1;
 if(success&&s.organizationCommission?.status==='active'&&dungeonTierIndex(mission.tier)>=dungeonTierIndex(s.organizationCommission.minTier||'F')){const commissionReward=Math.max(0,Math.floor(Number(s.organizationCommission.reward)||0));if(commissionReward){grantPoints(commissionReward);s.organizationCommission={...s.organizationCommission,status:'completed',completedAt:at};addEvent('特别行动完成','完成组织委托，获得 '+commissionReward+' 积分。','daily')}}
 const before=[...s.dungeonUnlocks];refreshDungeonUnlocks();const newly=s.dungeonUnlocks.filter(x=>!before.includes(x)),result={tier:mission.tier,success,rating,score:raw,points:earned,successChance:Math.round(successChance*100),teamPower:Math.round(snap.teamPower||0),teamMalice:Math.round(snap.teamMalice||0),matchedCount:(snap.matchedStrangers||[]).length,at,unlocked:newly,survived,fatal,protectionUsed,boardSteps:Math.max(0,Math.min(108,Number(board.steps)||0))};
 recordDungeonStat(result);const elite=maybeMeetElite(mission.tier,at);if(elite)result.eliteEncounter={name:elite.name,relation:elite.relation};s.dungeonHistory.unshift(result);s.dungeonHistory=s.dungeonHistory.slice(0,80);s.activeDungeon=null;s.lastDungeonResult=result;
 addEvent('副本结算报告 · '+result.tier,'校园灵异副本已结束。'+(success?'成功通关':'未能通关')+'，评级 '+rating+'，获得 '+earned+' 积分。'+(success?'':protectionUsed?'保命储备已消耗，但角色仍陷入濒死状态。':'角色陷入濒死状态，四项生存指标将持续衰减。'),'daily');save();render();if($('drawer').classList.contains('open')&&($('drawerTitle').textContent.includes('副本')||wasBoard))showDungeonResult(result);return true;
}
function showDungeonResult(result){
 $('drawerTitle').textContent='副本结算';$('choices').className='choices infinite-view';
 $('choices').innerHTML='<section class="instance-result '+(result.success?'cleared':'failed')+'"><div class="result-emblem">'+(result.success?'✦':'✕')+'</div><div class="instance-result-status">'+(result.success?'通关':'失败')+'</div><div class="instance-rating">'+result.rating+'</div><div class="result-tier">'+result.tier+'级 · 校园灵异</div><p>通关概率 '+result.successChance+'% · 完成 '+result.boardSteps+' 格</p></section><div class="instance-reward"><span>获得积分</span><strong>+'+result.points+'</strong><small>可用余额 '+s.points.toLocaleString('zh-CN')+' · 排名积分 '+s.rankPoints.toLocaleString('zh-CN')+'</small></div><div class="instance-result-detail"><span>生还状态</span><b>'+(result.fatal?'濒死状态':result.survived?'已生还':'濒死重创')+'</b><span>完成圈数</span><b>'+Math.floor(Math.max(0,Number(result.boardSteps)||0)/36)+' / 3</b></div><button class="instance-primary" id="instanceAgain">返回组队</button>';
 $('instanceAgain').onclick=showDungeon;
}

function entertainmentCurrencyBalance(c){return Math.max(0,Math.floor(Number(c==='money'?s.money:s.points)||0))}
function entertainmentSetBalance(c,v){if(c==='money')s.money=Math.max(0,Math.floor(v));else s.points=Math.max(0,Math.floor(v))}
function entertainmentDay(){return keyAt(Date.now())}
function entertainmentBalloonAccess(){
 const today=entertainmentDay();
 if(!s.entertainmentBalloonAccess||s.entertainmentBalloonAccess.day!==today)s.entertainmentBalloonAccess={day:today,freeUsed:false,commissionEarned:0,commissionUsed:0};
 const a=s.entertainmentBalloonAccess;
 a.freeUsed=!!a.freeUsed;a.commissionEarned=Math.max(0,Math.floor(Number(a.commissionEarned)||0));a.commissionUsed=Math.max(0,Math.min(a.commissionEarned,Math.floor(Number(a.commissionUsed)||0)));
 return a;
}
function entertainmentBalloonRemaining(){
 const a=entertainmentBalloonAccess();
 return (a.freeUsed?0:1)+Math.max(0,a.commissionEarned-a.commissionUsed);
}
function grantEntertainmentBalloonCommissionChance(){
 const a=entertainmentBalloonAccess();a.commissionEarned++;save();return entertainmentBalloonRemaining();
}
function consumeEntertainmentBalloonChance(){
 const a=entertainmentBalloonAccess();
 if(!a.freeUsed){a.freeUsed=true;return true}
 if(a.commissionUsed<a.commissionEarned){a.commissionUsed++;return true}
 return false;
}
function entertainmentCard(){return{rank:1+Math.floor(Math.random()*13),suit:['♠','♥','♣','♦'][Math.floor(Math.random()*4)]}}
function entertainmentValue(cards){let t=0,a=0;cards.forEach(c=>{if(c.rank===1){t+=11;a++}else t+=Math.min(10,c.rank)});while(t>21&&a){t-=10;a--}return t}
function entertainmentCurrencyLabel(c){return c==='money'?'游戏金钱（¥）':'积分'}
function entertainmentPoster(title,kicker,art){return '<section class="entertainment-poster"><div class="entertainment-poster-top"><span>ARDAY / CLUB ROOM</span><span>'+kicker+'</span></div><h2>'+title+'</h2>'+art+'<div class="entertainment-poster-foot">✦　THE ENTERTAINMENT ROOM　✦</div></section>'}
function entertainmentPosterArt(){return '<svg class="entertainment-poster-art" viewBox="0 0 360 180" aria-hidden="true"><circle cx="265" cy="85" r="70" fill="none" stroke="#d8b77d"/><circle cx="265" cy="85" r="54" fill="#40565a" stroke="#d8b77d"/><path d="M265 31V139M211 85H319M227 47L303 123M303 47L227 123" stroke="#d8b77d"/><circle cx="265" cy="85" r="17" fill="#b88756"/><path d="M265 70l5 11 12 1-9 8 2 12-10-7-10 7 2-12-9-8 12-1z" fill="#f7edda"/><g transform="translate(39 34) rotate(-12 43 60)"><rect width="82" height="112" rx="7" fill="#f8f0df" stroke="#d4b984" stroke-width="2"/><text x="41" y="79" text-anchor="middle" fill="#a9574c" font-size="46">♥</text><text x="10" y="22" fill="#9d584b" font-size="19">A</text></g><g transform="translate(135 94) rotate(13 29 29)"><rect width="58" height="58" rx="9" fill="#d8c29c"/><g fill="#56565a"><circle cx="15" cy="15" r="5"/><circle cx="43" cy="15" r="5"/><circle cx="29" cy="29" r="5"/><circle cx="15" cy="43" r="5"/><circle cx="43" cy="43" r="5"/></g></g></svg>'}
function showEntertainment(){if(Object.prototype.hasOwnProperty.call(s,'entertainmentChips')){delete s.entertainmentChips;save()}$('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded','furniture-drawer');$('drawerTitle').textContent='娱乐区';$('choices').className='choices infinite-view entertainment-view';renderEntertainmentHome();$('drawer').classList.add('open')}
function renderEntertainmentHome(){
 const used=s.entertainmentDailySpinDay===entertainmentDay();
 $('choices').innerHTML=entertainmentPoster('夜场俱乐部','NO. 01 — LUCKY DRAW',entertainmentPosterArt())+'<section class="entertainment-spin-entry"><div class="entertainment-spin-title"><small>DAILY LUCKY DRAW</small><h3>每日幸运抽取</h3></div><button type="button" data-ent="spin" '+(used?'disabled':'')+'>'+(used?'今日已抽取':'开始抽取')+'</button></section><div class="entertainment-ornament-divider" aria-hidden="true"><svg viewBox="0 0 320 44"><path d="M160 22c-18-18-35-18-47-4 12 0 18 5 21 12-14-7-28-6-39 4 20-2 34 1 48 7M160 22c18-18 35-18 47-4-12 0-18 5-21 12 14-7 28-6 39 4-20-2-34 1-48 7" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M160 5l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="160" cy="22" r="3" fill="currentColor"/><circle cx="69" cy="22" r="2" fill="currentColor"/><circle cx="251" cy="22" r="2" fill="currentColor"/><path d="M48 22h-20m244 0h-20" stroke="currentColor" stroke-width="1" stroke-dasharray="1 4"/></svg></div><div class="entertainment-game-grid"><button type="button" data-ent="dice"><span class="entertainment-game-art">⚄</span><strong>骰子猜大小</strong><small>GUESS THE DICE</small></button><button type="button" data-ent="blackjack"><span class="entertainment-game-art card-art">♠</span><strong>二十一点</strong><small>BLACKJACK</small></button><button type="button" data-ent="balloon"><span class="entertainment-game-art balloon-art">♧</span><strong>吹气球</strong><small>BALLOON RISK</small></button></div>';
 $('choices').querySelectorAll('[data-ent]').forEach(b=>b.onclick=()=>({spin:runEntertainmentSpin,dice:showEntertainmentDice,blackjack:showEntertainmentBlackjack,balloon:showEntertainmentBalloon}[b.dataset.ent])());
}
function runEntertainmentSpin(){
 const today=entertainmentDay();if(s.entertainmentDailySpinDay===today){toast('今天已经抽取过了');return}
 const prizes=[6,12,30,68,128,328,628],weights=[14,14,14,14,14,15,15];let roll=Math.random()*weights.reduce((a,b)=>a+b,0),index=0;
 while(index<6&&roll>=weights[index]){roll-=weights[index];index++}
 const prize=prizes[index];s.entertainmentDailySpinDay=today;s.money=(Number(s.money)||0)+prize;save();
 const choices=$('choices');choices.innerHTML=entertainmentPoster('幸运抽取','DAILY PRIZE','<div class="entertainment-prize-poster"><span>¥</span><strong>6　12　30</strong><b>68　128</b><small>328　/　628</small></div>')+'<section class="entertainment-draw"><div class="entertainment-prize-grid">'+prizes.map((v,i)=>'<div class="entertainment-prize-tile" data-prize-index="'+i+'"><small>NO. '+String(i+1).padStart(2,'0')+'</small><strong>'+v+'</strong><span>¥</span></div>').join('')+'</div><div class="entertainment-draw-result" aria-live="polite">抽取中</div></section>';
 const nodes=[...choices.querySelectorAll('[data-prize-index]')];let step=0;const total=25+index;
 const timer=setInterval(()=>{nodes.forEach(n=>n.classList.remove('is-lit'));nodes[step%7].classList.add('is-lit');step++;if(step>=total){clearInterval(timer);nodes.forEach(n=>n.classList.remove('is-lit'));nodes[index].classList.add('is-winner');const result=choices.querySelector('.entertainment-draw-result');if(result)result.innerHTML='本次获得 <strong>¥'+prize+'</strong>'; }},75);
}
const entertainmentBalloonTypes=[
 {id:'small',name:'轻盈气球',base:8,step:4,burst:8,rise:5,empty:10,color:'mint',shape:'round'},
 {id:'medium',name:'标准气球',base:20,step:9,burst:14,rise:7,empty:16,color:'rose',shape:'oval'},
 {id:'large',name:'巨型气球',base:45,step:18,burst:22,rise:9,empty:24,color:'gold',shape:'large'}
];
function entertainmentBalloonArt(type,blows=0){
 const scale=Math.min(1.55,1+blows*.045);
 return '<div class="balloon-illustration balloon-'+type.color+'" style="--balloon-scale:'+scale+'"><svg viewBox="0 0 180 190" role="img" aria-label="'+type.name+'"><defs><radialGradient id="balloonGloss" cx="32%" cy="24%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".28" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="90" cy="78" rx="55" ry="67" fill="currentColor"/><ellipse cx="90" cy="78" rx="55" ry="67" fill="url(#balloonGloss)"/><path d="M83 143l7 12 7-12" fill="currentColor"/><path d="M90 155q-15 15 1 28" fill="none" stroke="#8b7866" stroke-width="1.5"/></svg></div>';
}
function showEntertainmentBalloon(){
 const active=s.entertainmentBalloonRound?.status==='active'?s.entertainmentBalloonRound:null;
 if(active){$('choices').classList.add('balloon-fullscreen');renderEntertainmentBalloonRound();return}
 startEntertainmentBalloon();
}
function startEntertainmentBalloon(){
 if(!consumeEntertainmentBalloonChance()){renderEntertainmentBalloonUnavailable();return}
 const type=entertainmentBalloonTypes[Math.floor(Math.random()*entertainmentBalloonTypes.length)];
 s.entertainmentBalloonRound={type:type.id,blows:0,status:'active',startedAt:Date.now()};
 $('choices').classList.add('balloon-fullscreen');save();renderEntertainmentBalloonRound();
}
function renderEntertainmentBalloonUnavailable(){
 const remaining=entertainmentBalloonRemaining();
 $('choices').classList.add('balloon-fullscreen');
 $('choices').innerHTML=entertainmentPoster('吹气球','BALLOON RISK','<div class="balloon-unavailable-art"><span>✳</span><b>THE NEXT ROUND</b></div>')+'<section class="balloon-unavailable"><div class="balloon-result-title">今日机会已用完</div><p>每天可免费游玩一次。领取一项日程委托奖励，可再获得一次机会。</p><div class="balloon-remaining-mark">NEXT / 00</div><button type="button" class="entertainment-back" data-balloon-back>返回娱乐区</button></section>';
 $('choices').querySelector('[data-balloon-back]').onclick=renderEntertainmentHome;
}
function renderEntertainmentBalloonRound(message=''){
 const round=s.entertainmentBalloonRound;if(!round)return;
 const type=entertainmentBalloonTypes.find(t=>t.id===round.type);if(!type)return;
 const blows=round.blows||0,amount=type.base+type.step*blows,risk=Math.min(90,type.burst+type.rise*blows);
 const remaining=entertainmentBalloonRemaining();
 if(round.status==='active'){
  $('choices').classList.add('balloon-fullscreen');
  $('choices').innerHTML=entertainmentPoster('吹气球','BALLOON RISK / '+type.name,'<div class="balloon-poster-mark"><span>ARDAY</span><b>INFLATE<br>OR CASH OUT</b><i>✳</i></div>')+'<section class="balloon-playfield"><div class="balloon-stage balloon-'+type.color+'">'+entertainmentBalloonArt(type,blows)+'<div class="balloon-stage-caption"><span>NO. 0'+(entertainmentBalloonTypes.findIndex(t=>t.id===type.id)+1)+'</span><b>'+type.name+'</b></div></div><div class="balloon-dashboard"><div class="balloon-round-stats"><div><small>当前奖金</small><strong>¥'+amount+'</strong></div><div><small>吹气次数</small><strong>'+blows+'</strong></div></div><div class="balloon-risk-track"><span style="width:'+risk+'%"></span></div><div class="balloon-risk-labels"><span>下一次爆炸风险</span><strong>'+risk+'%</strong></div><div class="balloon-round-actions"><button type="button" data-balloon-pump>继续充气 <i>＋</i></button><button type="button" class="balloon-cashout" data-balloon-stop>停止并领取</button></div><div class="balloon-footer-mark"><span>今日剩余机会</span><b>'+remaining+'</b><span>ARDAY / CLUB ROOM</span></div></div></section>';
  $('choices').querySelector('[data-balloon-pump]').onclick=pumpEntertainmentBalloon;
  $('choices').querySelector('[data-balloon-stop]').onclick=stopEntertainmentBalloon;
 }else{
  const popped=round.status==='popped';
  $('choices').classList.add('balloon-fullscreen');
  $('choices').innerHTML=entertainmentPoster(popped?'气球爆炸':'气球结算',popped?'BALLOON POPPED':'CASH OUT','<div class="balloon-poster-mark"><span>ARDAY</span><b>'+ (popped?'ONE MORE BREATH':'WELL PLAYED') +'</b><i>✳</i></div>')+'<section class="balloon-finish"><div class="balloon-finish-art">'+entertainmentBalloonArt(type,blows)+'</div><div class="balloon-result-title">'+(popped?'气球爆炸，本轮未获得金钱':round.payout>0?'成功结算':'本轮空奖')+'</div><div class="balloon-result-amount">¥'+(round.payout||0)+'</div><p>吹气 '+blows+' 次 · '+type.name+'</p><div class="balloon-finish-actions">'+(remaining>0?'<button type="button" data-balloon-again>再来一局</button>':'')+'<button type="button" class="entertainment-back" data-balloon-back>返回娱乐区</button></div><div class="balloon-footer-mark"><span>今日剩余机会</span><b>'+remaining+'</b><span>ARDAY / CLUB ROOM</span></div></section>';
  const again=$('choices').querySelector('[data-balloon-again]');if(again)again.onclick=()=>{s.entertainmentBalloonRound=null;startEntertainmentBalloon()};
  $('choices').querySelector('[data-balloon-back]').onclick=()=>{s.entertainmentBalloonRound=null;renderEntertainmentHome()};
 }
}
function pumpEntertainmentBalloon(){
 const round=s.entertainmentBalloonRound;if(!round||round.status!=='active')return;
 const type=entertainmentBalloonTypes.find(t=>t.id===round.type),risk=Math.min(90,type.burst+type.rise*round.blows);
 if(Math.random()*100<risk){round.status='popped';round.payout=0;save();renderEntertainmentBalloonRound();return}
 round.blows++;save();renderEntertainmentBalloonRound();
}
function stopEntertainmentBalloon(){
 const round=s.entertainmentBalloonRound;if(!round||round.status!=='active')return;
 const type=entertainmentBalloonTypes.find(t=>t.id===round.type),amount=type.base+type.step*round.blows;
 round.status='settled';round.payout=Math.random()*100<type.empty?0:amount;
 if(round.payout>0)s.money=(Number(s.money)||0)+round.payout;
 save();renderEntertainmentBalloonRound();
}
function entertainmentBetCurrency(){return $('entertainmentCurrency')?.value==='money'?'money':'points'}
function entertainmentBet(){return Math.max(0,Math.floor(Number($('entertainmentBet')?.value)||0))}
function entertainmentCurrencyPicker(c){return '<div class="entertainment-currency-picker"><label for="entertainmentCurrency">结算货币</label><select id="entertainmentCurrency"><option value="points">积分</option><option value="money">游戏金钱（¥）</option></select></div>'}
function entertainmentBetControls(c,v){const balance=entertainmentCurrencyBalance(c),safe=Math.max(1,Math.min(balance||1,Math.floor(Number(v)||1)));return '<div class="entertainment-stake"><label for="entertainmentBet">单局投入</label><div class="entertainment-stake-control"><button type="button" data-bet-step="-10">−10</button><button type="button" data-bet-step="-1">−</button><input id="entertainmentBet" type="number" inputmode="numeric" min="1" max="'+balance+'" value="'+safe+'"><button type="button" data-bet-step="1">+</button><button type="button" data-bet-step="10">+10</button></div><small id="entertainmentBalanceHint">可用 '+balance+' '+entertainmentCurrencyLabel(c)+'</small></div>'}
function bindEntertainmentBet(c){const select=$('entertainmentCurrency'),input=$('entertainmentBet');if(select)select.value=c;const refresh=()=>{const cur=entertainmentBetCurrency(),bal=entertainmentCurrencyBalance(cur);if(input){input.max=String(bal);input.value=String(Math.max(1,Math.min(bal||1,entertainmentBet()||1)))}const hint=$('entertainmentBalanceHint');if(hint)hint.textContent='可用 '+bal.toLocaleString('zh-CN')+' '+entertainmentCurrencyLabel(cur)};if(select)select.onchange=refresh;$('choices').querySelectorAll('[data-bet-step]').forEach(b=>b.onclick=()=>{const max=entertainmentCurrencyBalance(entertainmentBetCurrency());if(input)input.value=String(Math.max(1,Math.min(max||1,entertainmentBet()+(Number(b.dataset.betStep)||0))))});refresh()}
function showEntertainmentDice(message='',currency='points',bet=10){
 const art='<div class="entertainment-dice-hero"><span>⚄</span><span>⚂</span></div>';
 $('choices').innerHTML=entertainmentPoster('骰子猜大小','DICE TABLE',art)+'<section class="entertainment-game-panel"><p>投入积分或金钱，猜测两颗骰子的总点数。猜小为 2–6，猜大为 8–12；掷出 7 时庄家胜。猜中返还本金并额外获得等额奖励。</p>'+entertainmentCurrencyPicker(currency)+entertainmentBetControls(currency,bet)+'<div class="entertainment-actions"><button type="button" data-dice="low">猜小 · 2–6</button><button type="button" data-dice="high">猜大 · 8–12</button></div><div class="entertainment-game-result">'+message+'</div><button class="entertainment-back" type="button" data-back>返回娱乐区</button></section>';
 bindEntertainmentBet(currency);$('choices').querySelectorAll('[data-dice]').forEach(b=>b.onclick=()=>playEntertainmentDice(b.dataset.dice));$('choices').querySelector('[data-back]').onclick=renderEntertainmentHome;
}
function playEntertainmentDice(choice){
 const c=entertainmentBetCurrency(),bet=entertainmentBet(),bal=entertainmentCurrencyBalance(c);if(bet<1||bet>bal){toast('投入金额超出可用余额');return}
 entertainmentSetBalance(c,bal-bet);const a=1+Math.floor(Math.random()*6),b=1+Math.floor(Math.random()*6),sum=a+b,win=choice==='high'?sum>=8:sum<=6;
 if(win)entertainmentSetBalance(c,entertainmentCurrencyBalance(c)+bet*2);save();
 const message='掷出 '+a+' 点与 '+b+' 点，总点数 '+sum+'。'+(sum===7?'庄家胜。':win?'猜中，获得 '+bet*2+' '+entertainmentCurrencyLabel(c)+'（含本金）。':'未猜中，投入已扣除。');
 showEntertainmentDice(message,c,bet);
}
function showEntertainmentBlackjack(currency='points',bet=10){
 const game=s.entertainmentBlackjack,art='<div class="entertainment-card-hero"><span>♠</span><b>21</b><i>♥</i></div>';
 if(game?.status==='active'){const face=c=>c.suit+['','A','2','3','4','5','6','7','8','9','10','J','Q','K'][c.rank];$('choices').innerHTML=entertainmentPoster('二十一点','BLACKJACK TABLE',art)+'<section class="entertainment-game-panel"><p>你的手牌</p><div class="entertainment-cards">'+game.player.map(face).join('　')+'</div><strong>点数：'+entertainmentValue(game.player)+'</strong><p>庄家明牌</p><div class="entertainment-cards">'+face(game.dealer[0])+'　？</div><div class="entertainment-actions"><button type="button" data-bj="hit">要牌</button><button type="button" data-bj="stand">停牌</button></div></section>';$('choices').querySelectorAll('[data-bj]').forEach(b=>b.onclick=()=>blackjackAction(b.dataset.bj));return}
 $('choices').innerHTML=entertainmentPoster('二十一点','BLACKJACK TABLE',art)+'<section class="entertainment-game-panel"><p>与庄家比点数。A 可计 1 或 11，J/Q/K 计 10。普通胜利返还 2 倍投入，黑杰克返还 2.5 倍，平局退回本金。</p>'+entertainmentCurrencyPicker(currency)+entertainmentBetControls(currency,bet)+'<button type="button" data-bj-start>开始牌局</button><div class="entertainment-game-result"></div><button class="entertainment-back" type="button" data-back>返回娱乐区</button></section>';
 bindEntertainmentBet(currency);$('choices').querySelector('[data-bj-start]').onclick=startEntertainmentBlackjack;$('choices').querySelector('[data-back]').onclick=renderEntertainmentHome;
}
function startEntertainmentBlackjack(){const c=entertainmentBetCurrency(),bet=entertainmentBet(),bal=entertainmentCurrencyBalance(c);if(bet<1||bet>bal){toast('投入金额超出可用余额');return}entertainmentSetBalance(c,bal-bet);s.entertainmentBlackjack={currency:c,bet,player:[entertainmentCard(),entertainmentCard()],dealer:[entertainmentCard(),entertainmentCard()],status:'active'};save();if(entertainmentValue(s.entertainmentBlackjack.player)===21)finishEntertainmentBlackjack();else showEntertainmentBlackjack()}
function blackjackAction(action){const game=s.entertainmentBlackjack;if(!game||game.status!=='active')return;if(action==='hit'){game.player.push(entertainmentCard());if(entertainmentValue(game.player)>21)finishEntertainmentBlackjack('爆牌，庄家获胜。');else if(entertainmentValue(game.player)===21)finishEntertainmentBlackjack();else{save();showEntertainmentBlackjack()}}else finishEntertainmentBlackjack()}
function finishEntertainmentBlackjack(message=''){
 const game=s.entertainmentBlackjack;if(!game||game.status!=='active')return;const player=entertainmentValue(game.player);let dealer=entertainmentValue(game.dealer);if(player<=21)while(dealer<17){game.dealer.push(entertainmentCard());dealer=entertainmentValue(game.dealer)}
 let payout=0,result=message;if(!message){if(player>21)result='爆牌，庄家获胜。';else if(dealer>21||player>dealer){payout=Math.floor(game.bet*(player===21&&game.player.length===2?2.5:2));result='你赢了，获得 '+payout+' '+entertainmentCurrencyLabel(game.currency)+'。'}else if(player===dealer){payout=game.bet;result='平局，退回本金。'}else result='庄家获胜，本局未获得返还。'}
 if(payout)entertainmentSetBalance(game.currency,entertainmentCurrencyBalance(game.currency)+payout);game.status='settled';game.result=result;game.payout=payout;save();
 const face=c=>c.suit+['','A','2','3','4','5','6','7','8','9','10','J','Q','K'][c.rank];
 $('choices').innerHTML=entertainmentPoster('二十一点','ROUND COMPLETE','<div class="entertainment-card-hero"><span>♠</span><b>21</b><i>♥</i></div>')+'<section class="entertainment-game-panel"><p>你的手牌：'+game.player.map(face).join('　')+'（'+player+' 点）</p><p>庄家手牌：'+game.dealer.map(face).join('　')+'（'+dealer+' 点）</p><div class="entertainment-game-result">'+result+'</div><button type="button" data-bj-again>再开一局</button><button class="entertainment-back" type="button" data-back>返回娱乐区</button></section>';
 $('choices').querySelector('[data-bj-again]').onclick=()=>{s.entertainmentBlackjack=null;showEntertainmentBlackjack(game.currency,game.bet)};$('choices').querySelector('[data-back]').onclick=renderEntertainmentHome;
}
function leaderboardNPCs(){
 const surnames='沈顾裴陆温谢岑江许周林秦苏程叶白唐祁陈宋',given='星河照临川月深远知秋砚宁',roles=['探索者','战斗员','侦察员','支援者','研究员'];
 if(!Number.isFinite(Number(s.leaderboardSeasonStartAt)))s.leaderboardSeasonStartAt=Date.now();
 const elapsedDays=Math.max(0,Math.floor((Date.now()-Number(s.leaderboardSeasonStartAt))/86400000));
 const generic=Array.from({length:19990},(_,i)=>{const seed=(i*9301+49297)%233280,rnd=seed/233280;const baseScore=i<19700?Math.round(11900-i*(11800/19699)):Math.max(1,99-Math.floor((i-19700)*.34));const dailyGrowth=.18+((i*37)%100)/100*1.35;const score=baseScore+Math.floor(elapsedDays*dailyGrowth);return{id:'ranked-'+String(i+1).padStart(5,'0'),name:surnames[i%surnames.length]+given[(i*7)%given.length]+'·'+String(i+1).padStart(4,'0'),role:roles[i%roles.length],combat:35+Math.floor(rnd*55),malice:Math.floor(((i*233+719)%7919)%100),points:score,isElite:false}});
 const elites=ARDAY_ELITE_RANKERS.map((x,i)=>({...x,points:x.points+Math.floor(elapsedDays*(13-i*.85)),isElite:true}));
 return [...elites,...generic];
}
function getLeaderboard(){
 const all=[...leaderboardNPCs(),{id:'player',name:'Arday',points:s.rankPoints,isPlayer:true}].sort((a,b)=>b.points-a.points||a.id.localeCompare(b.id));
 const playerIndex=all.findIndex(x=>x.isPlayer);
 return {all,rank:playerIndex+1,topTen:all.slice(0,10),neighbors:[all[playerIndex-1],all[playerIndex+1]].filter(Boolean)};
}
function maybeMeetElite(tier,at){
 const chance=({A:.12,S:.24,SS:.38,SSS:.55})[tier]||0;if(Math.random()>=chance)return null;
 s.leaderboardContacts=Array.isArray(s.leaderboardContacts)?s.leaderboardContacts:[];
 const available=ARDAY_ELITE_RANKERS.filter(n=>!s.leaderboardContacts.some(c=>c.id===n.id));
 if(!available.length)return null;
 const npc=available[Math.floor(Math.random()*available.length)],friendly=Math.random()<.5;
 const contact={id:npc.id,name:npc.name,role:npc.role,combat:npc.combat,malice:npc.malice,relation:friendly?'ally':'hostile',at};
 s.leaderboardContacts.push(contact);

 return contact;
}
function showRanking(){
 $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded','furniture-drawer');
 $('drawerTitle').textContent='积分排行榜';$('choices').className='choices infinite-view ranking-view';
 const board=getLeaderboard(),entries=[...new Map([...board.topTen,...board.neighbors].map(x=>[x.id,x])).values()].sort((a,b)=>board.all.indexOf(a)-board.all.indexOf(b));
 const podium=entries.slice(0,3).map(entry=>{const index=board.all.indexOf(entry);return '<article class="leader-podium leader-place-'+(index+1)+(entry.isPlayer?' is-player':'')+'"><div class="leader-podium-crown">'+(index===0?'✦':index===1?'✧':'◇')+'</div><div class="leader-podium-avatar '+(entry.isPlayer?'leader-avatar-arday':'')+'">'+(entry.isPlayer?'<strong>A</strong>':'<i></i><b></b>')+'</div><strong>'+entry.name+(entry.isPlayer?'<small>ARDAY</small>':'')+'</strong><span class="leader-podium-score">'+entry.points.toLocaleString('zh-CN')+'</span><em>积分</em><div class="leader-podium-step"><b>'+(index+1)+'</b></div></article>'}).join('');
 const rest=entries.slice(3).map(entry=>{const rank=board.all.indexOf(entry)+1;return '<article class="leader-row '+(entry.isPlayer?'is-player':'')+(entry.isElite?' elite-ranker':'')+'"><b class="leader-row-number">'+String(rank).padStart(2,'0')+'</b><span class="leader-row-avatar">'+(entry.isPlayer?'A':entry.name.slice(0,1))+'</span><strong>'+entry.name+(entry.isPlayer?'<small>YOU</small>':entry.isElite?'<small>ELITE</small>':'')+'</strong><b class="leader-row-score">'+entry.points.toLocaleString('zh-CN')+'</b></article>'}).join('');
 $('choices').innerHTML='<section class="leader-cover"><div class="leader-cover-glow"></div><div class="leader-cover-copy"><small>ARDAY GUILD · 1,000 REGISTERED</small><h2>积分排行榜</h2><span>RANKED BY POINTS</span></div><div class="leader-cover-insignia">榜</div></section><section class="leader-self"><div><small>MY POSITION</small><b>#'+board.rank.toLocaleString('zh-CN')+'</b></div><div class="leader-self-score"><small>我的积分</small><strong>'+s.rankPoints.toLocaleString('zh-CN')+'</strong></div></section><section class="leader-podium-wrap"><div class="leader-podium-grid">'+podium+'</div></section><section class="leader-list"><div class="leader-list-caption">TOP 10 · PERSONAL SCORE</div>'+rest+'</section>';
 $('drawer').classList.add('open');
}
const exchangeSystem=window.ArdayExchangeSystem.create({state:s,itemCatalog:DUNGEON_ITEM_CATALOG,prices:DUNGEON_EXCHANGE_PRICES,addDungeonItem,addInventoryItem,toast,addEvent,remember,save,render,feedback:actionFeedback});
function exchangeEffectText(item){return exchangeSystem.effectText(item)}
function purchaseDungeonExchangeItem(id){return exchangeSystem.purchaseItem(id)}
function purchaseCombatTrainingFurniture(){return exchangeSystem.purchaseTrainingFurniture()}
function showExchange(activeType='all'){
 closeCalendar();
 $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded','furniture-drawer');
 $('drawer').classList.add('exchange-drawer');
 $('drawerTitle').textContent='兑换区';
 $('choices').className='choices exchange-view';
 const filters=[['all','全部'],['buff','增益类'],['life','保命类'],['tactical','战术干预'],['probability','概率类'],['training','训练器材']];
 const isTraining=activeType==='training';
 const items=Object.entries(DUNGEON_ITEM_CATALOG).filter(([id,item])=>activeType==='all'||item.type===activeType);
 const trainingPrice=180,trainingOwned=s.inventory.filter(entry=>entry?.kind==='furniture'&&entry.name==='力量敏捷训练架').length;
 const trainingBlocked=!!s.activeDungeon,trainingPoor=(Number(s.points)||0)<trainingPrice;
 const trainingCard='<article class="exchange-product"><div class="exchange-product-art"><span>✣</span><small>TR-01</small></div><div class="exchange-product-main"><div class="exchange-product-kind">训练器材</div><h3>力量敏捷训练架</h3><p>摆放后可进行力量与敏捷训练；每次完成随机提升其中一项 1 点，每日合计最多提升 3 点。</p><div class="exchange-product-stock">'+(trainingOwned?'持有 '+trainingOwned+' 件':'尚未持有')+'</div></div><div class="exchange-product-action"><strong>'+trainingPrice+' <small>PT</small></strong><button type="button" data-exchange-training-buy '+(trainingBlocked||trainingPoor?'disabled':'')+'>'+(trainingBlocked?'副本中':trainingPoor?'积分不足':'兑换')+'</button></div></article>';
 const equipmentCards=items.map(([id,item],index)=>{
  const price=Number(DUNGEON_EXCHANGE_PRICES[id])||0;
  const owned=s.inventory.filter(entry=>entry?.kind==='dungeon-item'&&entry.itemId===id).length;
  const blocked=!!s.activeDungeon,poor=(Number(s.points)||0)<price;
  const detail=exchangeEffectText(item);
  const code='EX-'+String(Object.keys(DUNGEON_ITEM_CATALOG).indexOf(id)+1).padStart(2,'0');
  return '<article class="exchange-product"><div class="exchange-product-art"><span>'+item.icon+'</span><small>'+code+'</small></div><div class="exchange-product-main"><div class="exchange-product-kind">'+DUNGEON_ITEM_TYPE_LABELS[item.type]+'</div><h3>'+item.name+'</h3><p>'+detail+'</p><div class="exchange-product-stock">'+(owned?'持有 '+owned+' 件':'尚未持有')+'</div></div><div class="exchange-product-action"><strong>'+price+' <small>PT</small></strong><button type="button" data-exchange-buy="'+id+'" '+(blocked||poor?'disabled':'')+'>'+(blocked?'副本中':poor?'积分不足':'兑换')+'</button></div></article>';
 }).join('');
 const cards=isTraining?trainingCard:equipmentCards+(activeType==='all'?trainingCard:'');
 const resultCount=isTraining?1:items.length+(activeType==='all'?1:0),totalCount=Object.keys(DUNGEON_ITEM_CATALOG).length+1;
 $('choices').innerHTML=
  '<section class="exchange-masthead"><div class="exchange-orbit"><i></i><b>✦</b></div><div class="exchange-heading"><small>ARDAY / MATERIAL EXCHANGE</small><h2>物资兑换</h2><span>FIELD EQUIPMENT DIVISION</span></div><div class="exchange-balance"><small>AVAILABLE POINTS</small><strong>'+Number(s.points||0).toLocaleString('zh-CN')+'</strong><em>PT</em></div><span class="exchange-index">EXCHANGE<br>DEPOT / 04</span></section>'+
  '<nav class="exchange-filters">'+filters.map(([id,label])=>'<button type="button" data-exchange-filter="'+id+'" class="'+(activeType===id?'active':'')+'">'+label+'</button>').join('')+'</nav>'+
  '<div class="exchange-results-head"><span>物资目录</span><b>'+resultCount.toString().padStart(2,'0')+' / '+totalCount+'</b></div>'+
  '<div class="exchange-product-grid">'+(cards||'<div class="exchange-empty">NO MATCHING EQUIPMENT</div>')+'</div>';
 $('choices').querySelectorAll('[data-exchange-filter]').forEach(button=>button.onclick=()=>showExchange(button.dataset.exchangeFilter));
 $('choices').querySelectorAll('[data-exchange-buy]').forEach(button=>button.onclick=()=>{
  const scroll=$('choices').scrollTop;
  if(purchaseDungeonExchangeItem(button.dataset.exchangeBuy)){showExchange(activeType);$('choices').scrollTop=scroll}
 });
 $('choices').querySelectorAll('[data-exchange-training-buy]').forEach(button=>button.onclick=()=>{
  const scroll=$('choices').scrollTop;
  if(purchaseCombatTrainingFurniture()){showExchange(activeType);$('choices').scrollTop=scroll}
 });
 $('drawer').classList.add('open');
}
const goalView=window.ArdayGoalView.create({state:s,$,ensurePersonalGoal,commissionSystem,grantEntertainmentBalloonCommissionChance,save,render,toast,feedback:actionFeedback});
function showGoals(tab='personal'){return goalView.show(tab)}

/* Three.js room system. Simulation state remains authoritative. */
let activeCameraGesture='pan';
let arday3D=null,arday3DLoading=false,arday3DFallbackTried=false,arday3DError='';
function initArday3D(){
 let host=null;
 if(!window.THREE){
  if(!arday3DLoading){
   arday3DLoading=true;
   const load=(url,onfail)=>{const tag=document.createElement('script');tag.src=url;tag.onload=()=>{arday3DLoading=false;initArday3D();updateArday3D()};tag.onerror=()=>{tag.remove();onfail()};document.head.appendChild(tag)};
   load('https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',()=>{if(arday3DFallbackTried)return;arday3DFallbackTried=true;load('https://unpkg.com/three@0.128.0/build/three.min.js',()=>{arday3DLoading=false;const stage=$('stage');let status=stage.querySelector('.three-status');if(!status){status=document.createElement('div');status.className='three-status';stage.appendChild(status)}arday3DError='3D 引擎加载失败：jsDelivr 与 unpkg 均无法连接';status.textContent=arday3DError;console.error('Arday Three.js CDN load failed: jsDelivr and unpkg');window.ArdaySceneFallback?.show(stage)})});
  }return false;
 }
 const stage=$('stage');
 try{
  const T=THREE,scene=new T.Scene();scene.background=new T.Color(0xd9d7d1);
  const camera=new T.PerspectiveCamera(38,1,.1,1800);
  const isTouchDevice=window.matchMedia('(pointer: coarse)').matches;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  // Desktop previously rendered at 60 FPS and a higher backing resolution.
  // Keep the GPU budget predictable across desktop and touch devices.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,isTouchDevice?1.5:1.35));renderer.outputEncoding=T.sRGBEncoding;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.76;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;let shadowMapDirty=true;const invalidateShadowMap=()=>{shadowMapDirty=true};
  // A restrained studio equirectangular environment gives metal, glass and polished wood something to reflect.
  const environmentCanvas=document.createElement('canvas');environmentCanvas.width=1024;environmentCanvas.height=512;
  const environmentContext=environmentCanvas.getContext('2d');
  const environmentGradient=environmentContext.createLinearGradient(0,0,0,512);
  environmentGradient.addColorStop(0,'#45494d');environmentGradient.addColorStop(.42,'#77766e');environmentGradient.addColorStop(.72,'#a49b8c');environmentGradient.addColorStop(1,'#55514b');
  environmentContext.fillStyle=environmentGradient;environmentContext.fillRect(0,0,1024,512);
  const softbox=(x,y,w,h,alpha)=>{
   const glow=environmentContext.createRadialGradient(x+w/2,y+h/2,8,x+w/2,y+h/2,Math.max(w,h)*.72);
   glow.addColorStop(0,`rgba(255,246,229,${alpha})`);glow.addColorStop(.55,`rgba(232,224,210,${alpha*.42})`);glow.addColorStop(1,'rgba(232,224,210,0)');
   environmentContext.fillStyle=glow;environmentContext.fillRect(x-w*.4,y-h*.4,w*1.8,h*1.8);
   environmentContext.fillStyle=`rgba(255,250,239,${alpha*.55})`;environmentContext.fillRect(x,y,w,h);
  };
  softbox(112,84,86,238,.30);softbox(470,48,142,174,.25);softbox(824,104,72,210,.27);
  const floorBounce=environmentContext.createLinearGradient(0,300,0,512);
  floorBounce.addColorStop(0,'rgba(225,197,158,0)');floorBounce.addColorStop(1,'rgba(225,197,158,.11)');
  environmentContext.fillStyle=floorBounce;environmentContext.fillRect(0,300,1024,212);
  const environmentTexture=new T.CanvasTexture(environmentCanvas);
  environmentTexture.mapping=T.EquirectangularReflectionMapping;environmentTexture.encoding=T.sRGBEncoding;
  environmentTexture.generateMipmaps=true;environmentTexture.minFilter=T.LinearMipmapLinearFilter;
  scene.environment=environmentTexture;
  host=document.createElement('div');host.className='three-scene';host.setAttribute('aria-label','Arday 三维生活场景，可拖动旋转视角');host.appendChild(renderer.domElement);stage.insertBefore(host,stage.firstChild);
  const hemi=new T.HemisphereLight(0xe8e3da,0x514b43,.58);scene.add(hemi);
  // A low-intensity warm bounce softens the contrast without flattening room shadows.
  const warmBounce=new T.DirectionalLight(0xffdfbd,.16);warmBounce.position.set(2.5,4,3.5);scene.add(warmBounce);
  const sun=new T.DirectionalLight(0xe8d9c2,.92);sun.position.set(-4,9,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-7;sun.shadow.camera.right=7;sun.shadow.camera.top=7;sun.shadow.camera.bottom=-7;sun.shadow.camera.near=.5;sun.shadow.camera.far=24;sun.shadow.bias=-.00012;sun.shadow.normalBias=.018;sun.shadow.radius=5;sun.shadow.camera.updateProjectionMatrix();scene.add(sun);
  const fill=new T.DirectionalLight(0xb8c2cb,.30);fill.position.set(5,4,-5);scene.add(fill);
  // Sparse, clearly visible colored glimmers with a controlled soft halo.
  const moteMaterial=new T.ShaderMaterial({
   transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,
   uniforms:{uTime:{value:0},uCeiling:{value:4.8}},
   vertexShader:`attribute float aPhase;attribute vec3 aColor;attribute float aSize;uniform float uTime;uniform float uCeiling;varying float vAlpha;varying vec3 vColor;
    void main(){vec3 p=position;p.x+=sin(uTime*.2+aPhase)*.18+cos(uTime*.1+aPhase*1.9)*.06;p.z+=cos(uTime*.18+aPhase*1.3)*.16+sin(uTime*.08+aPhase*2.1)*.05;p.y=.28+mod(position.y+uTime*.105,uCeiling-.48)+sin(uTime*.28+aPhase)*.055;
    vec4 mvPosition=modelViewMatrix*vec4(p,1.0);float pulse=.76+.24*sin(uTime*.68+aPhase);vAlpha=pulse*(.82+.16*sin(aPhase*2.1));vColor=aColor;
    gl_PointSize=clamp((2.6+aSize*1.5+pulse*.8)*(34.0/max(1.0,-mvPosition.z)),4.8,7.2);gl_Position=projectionMatrix*mvPosition;}`,
   fragmentShader:`varying float vAlpha;varying vec3 vColor;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float halo=1.0-smoothstep(.08,.5,d);float core=1.0-smoothstep(.015,.2,d);float rayH=exp(-abs(p.y)*38.0)*exp(-abs(p.x)*7.0);float rayV=exp(-abs(p.x)*38.0)*exp(-abs(p.y)*7.0);float rays=(rayH+rayV)*.2;float alpha=(halo*.42+core*.72+rays*.48)*vAlpha;if(alpha<.012)discard;gl_FragColor=vec4(vColor*1.85,alpha);}`
  });
  function createRoomAmbientMotes(parent,room,bounds,ceiling){
   const width=Math.max(1,bounds.maxX-bounds.minX),depth=Math.max(1,bounds.maxZ-bounds.minZ),area=width*depth;
   const count=Math.max(28,Math.min(isTouchDevice?34:44,Math.round(area*.48)));
   const positions=new Float32Array(count*3),phases=new Float32Array(count),colors=new Float32Array(count*3),sizes=new Float32Array(count);
   const polygons=Array.isArray(room?.topologyPolygons)&&room.topologyPolygons.length?room.topologyPolygons:[room?.topologyPolygon].filter(poly=>Array.isArray(poly)&&poly.length>=3);
   let seed=String(room?.id||'room').split('').reduce((value,char)=>(value*31+char.charCodeAt(0))>>>0,2166136261);
   const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
   const inside=(x,z,poly)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit};
   const palette=[0xffa93d,0x38cfff,0xa879ff,0xff65b7];
   for(let i=0;i<count;i++){
    let x=0,z=0,accepted=false;
    for(let attempt=0;attempt<36;attempt++){x=bounds.minX+random()*width;z=bounds.minZ+random()*depth;if(!polygons.length||polygons.some(poly=>inside(x,z,poly))){accepted=true;break}}
    if(!accepted){x=bounds.minX+random()*width;z=bounds.minZ+random()*depth}
    positions[i*3]=x;positions[i*3+1]=random()*Math.max(1,ceiling-.55);positions[i*3+2]=z;
    phases[i]=random()*Math.PI*2;sizes[i]=.55+random()*.65;
    const color=new T.Color(palette[Math.floor(random()*palette.length)]);colors.set([color.r,color.g,color.b],i*3);
   }
   const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('aPhase',new T.BufferAttribute(phases,1));geometry.setAttribute('aColor',new T.BufferAttribute(colors,3));geometry.setAttribute('aSize',new T.BufferAttribute(sizes,1));
   const motes=new T.Points(geometry,moteMaterial);motes.name='room-wide-dream-motes-'+(room?.id||'room');motes.frustumCulled=false;motes.renderOrder=3;parent.add(motes);moteMaterial.uniforms.uCeiling.value=Math.max(2,ceiling-.12);
   return motes;
  }
  const daylightWindows=[],practicalLights=[];let lastDaylightUpdate=0,activeLampShadowSource=null;const lampShadowWorldPosition=new T.Vector3(),lampShadowTargetPosition=new T.Vector3();
  const lampShadow=new T.SpotLight(0xffd8a6,0,8,Math.PI/3,.82,1.8);lampShadow.castShadow=false;lampShadow.shadow.mapSize.set(512,512);lampShadow.shadow.camera.near=.12;lampShadow.shadow.camera.far=9;lampShadow.shadow.bias=-.00016;lampShadow.shadow.normalBias=.025;lampShadow.shadow.radius=5;scene.add(lampShadow,lampShadow.target);
  function addWindowSun(root,windowGroup,centerY=2.65){
   const spot=new T.SpotLight(0xffe7bd,0,9,Math.PI/4,.72,1.35);
   spot.position.set(0,centerY,.16);spot.target.position.set(0,centerY-2.33,3.75);
   spot.castShadow=false;spot.shadow.mapSize.set(256,256);spot.shadow.camera.near=.1;spot.shadow.camera.far=10;spot.shadow.bias=-.00012;spot.shadow.normalBias=.025;spot.shadow.radius=5;
   windowGroup.add(spot,spot.target);
   const beam=new T.Mesh(new T.PlaneGeometry(2.75,3.8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{sunColor:{value:new T.Color(0xffdfaa)},sunStrength:{value:0}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform vec3 sunColor;uniform float sunStrength;varying vec2 vUv;
     void main(){vec2 p=vUv*2.0-1.0;float edgeX=1.0-smoothstep(.72,1.0,abs(p.x));float edgeY=1.0-smoothstep(.72,1.0,abs(p.y));float broad=pow(max(0.0,1.0-dot(p*vec2(.78,1.0),p*vec2(.78,1.0))),1.35);float streak=.94+.06*sin((p.x*8.0+p.y*2.0)*3.14159);float alpha=edgeX*edgeY*broad*streak*sunStrength*.18;gl_FragColor=vec4(sunColor,alpha);}`
   }));
   beam.rotation.x=-Math.PI/2;beam.position.set(0,centerY-2.574,1.42);beam.renderOrder=2;beam.frustumCulled=false;windowGroup.add(beam);
   daylightWindows.push({root,windowGroup,spot,beam});
  }
  function updateDaylight(force=false){
   const now=Date.now();if(!force&&now-lastDaylightUpdate<1000)return;lastDaylightUpdate=now;
   const d=new Date(),h=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;
   const keys=[{h:0,c:0x26334c,a:.14,s:0,e:.16},{h:5,c:0x596b8a,a:.20,s:.03,e:.24},{h:7,c:0xe8b58a,a:.42,s:.25,e:.38},{h:10,c:0xffedcf,a:.68,s:.78,e:.58},{h:14,c:0xfff0d9,a:.72,s:.82,e:.62},{h:17,c:0xf2a16f,a:.52,s:.48,e:.48},{h:19,c:0x5b6689,a:.24,s:.07,e:.25},{h:21,c:0x29364f,a:.14,s:0,e:.16},{h:24,c:0x26334c,a:.14,s:0,e:.16}];
   let i=0;while(i<keys.length-1&&h>keys[i+1].h)i++;
   const a=keys[i],b=keys[Math.min(i+1,keys.length-1)],t=Math.max(0,Math.min(1,(h-a.h)/(b.h-a.h))),mix=(x,y)=>x+(y-x)*t,col=new T.Color(a.c).lerp(new T.Color(b.c),t);
   hemi.color.copy(col);hemi.intensity=mix(a.a,b.a)*1.08;sun.color.copy(col).lerp(new T.Color(0xfff1dc),.42);sun.intensity=mix(a.s,b.s);sun.castShadow=sun.intensity>.08;
   sun.position.set(-Math.cos((h-6)/12*Math.PI)*7,8,Math.sin((h-6)/12*Math.PI)*5+1);sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();invalidateShadowMap();
   fill.color.copy(col).lerp(new T.Color(0xa8c4e2),.48);fill.intensity=mix(a.e,b.e)*1.08;warmBounce.intensity=.13+.05*Math.min(1,hemi.intensity);renderer.toneMappingExposure=mix(.73,.83,Math.min(1,hemi.intensity));scene.background.copy(col).lerp(new T.Color(0xd9d7d1),.58);
   const daylight=Math.max(0,Math.min(1,(h-5.8)/1.7,(20-h)/2.2)),night=h>=20||h<5?1:h>=18?(h-18)/2:h<7?(7-h)/2:0;
   daylightWindows.forEach(w=>{const active=w.root===(roomMode==='bedroom'?bedroom:roomMode==='kitchen'?kitchen:roomMode==='bathroom'?bathroom:living)&&w.windowGroup.visible!==false,strength=mix(a.s,b.s)*.92*daylight*(active?1:.12),sunDrift=Math.sin((h-8)/12*Math.PI)*1.05;w.spot.intensity=strength;w.spot.target.position.set(sunDrift,.32,3.75);w.spot.target.updateMatrixWorld();w.spot.castShadow=false;w.beam.position.x=sunDrift*.46;w.beam.material.uniforms.sunStrength.value=daylight*(active?1:.12)*Math.max(.12,mix(a.s,b.s));w.beam.material.uniforms.sunColor.value.copy(col).lerp(new T.Color(0xffdca5),.62)});
   practicalLights.forEach(item=>{item.light.intensity=item.enabled?item.base*(item.light.distance>9?.48+.52*night:.5+.5*night):0;if(item.bulb){item.bulb.material.color.setHex(item.enabled?0xffe4b5:0x786f63);item.bulb.material.emissive?.setHex(item.enabled?0x8d5422:0x000000);item.bulb.material.emissiveIntensity=item.enabled?.55:0}if(item.glow)item.glow.visible=item.enabled});
   // Only one light owns real-time shadow casting at a time: daylight sun first,
   // otherwise the enabled practical light nearest to Arday in the active room.
   activeLampShadowSource=null;
   if(!sun.castShadow&&roomMode!=='hall'){
    const characterPosition=person.getWorldPosition(lampShadowTargetPosition);
    let bestScore=Infinity;
    for(const item of practicalLights){
     if(!item.enabled||item.room!==roomMode||!item.group?.parent||!item.group.visible||item.light.intensity<=.01)continue;
     const lightPosition=item.light.getWorldPosition(lampShadowWorldPosition);
     const dx=lightPosition.x-characterPosition.x,dy=(lightPosition.y-characterPosition.y)*.55,dz=lightPosition.z-characterPosition.z;
     const distanceSq=dx*dx+dy*dy+dz*dz,range=item.light.distance||6;
     if(distanceSq>range*range)continue;
     const score=distanceSq/Math.max(.5,item.light.intensity);
     if(score<bestScore){bestScore=score;activeLampShadowSource=item}
    }
   }
   if(activeLampShadowSource&&!sun.castShadow){
    const range=activeLampShadowSource.light.distance||6;
    lampShadow.distance=range;lampShadow.shadow.camera.far=Math.max(6,Math.min(10,range+.5));lampShadow.shadow.camera.updateProjectionMatrix();
    lampShadow.intensity=Math.min(.82,Math.max(.3,activeLampShadowSource.light.intensity*.32));lampShadow.castShadow=true;
   }else{activeLampShadowSource=null;lampShadow.intensity=0;lampShadow.castShadow=false}
  }
  function syncLampShadowTarget(){
   if(!lampShadow.castShadow||!activeLampShadowSource)return;
   activeLampShadowSource.light.getWorldPosition(lampShadowWorldPosition);
   lampShadow.position.copy(lampShadowWorldPosition);
   person.getWorldPosition(lampShadowTargetPosition);
   lampShadowTargetPosition.y+=.72;
   lampShadow.target.position.copy(lampShadowTargetPosition);
   lampShadow.target.updateMatrixWorld();
  }
  const furniturePalette={0x8b7764:0x6e7782,0x513a2b:0x252c36,0x806044:0x586473,0xd9cdbb:0x40566e,0xc4b49e:0x5b7186,0xb2a18c:0x2d3f55,0xf1eee7:0xcbd2d8,0xd7b990:0x65717f,0xe7d4ba:0x7f8b98,0xb58c68:0x556272,0x805b4e:0x252c36,0xf8eee4:0xcbd2d8,0xfaf0e7:0xd8dee3,0xf0d9d1:0x566d84,0x7897b5:0x263d58,0xd9b7b5:0x4a627b,0xc6a3ad:0x38a4b5,0x9a7059:0x3c4653,0xc99570:0x7d8a96,0xb98968:0x586473,0xd8bd91:0x65717f,0xf1dfbd:0xadb8c2,0x8c6c62:0x2d3540,0xc49b7f:0x65717f,0xc68f9d:0x2d3f55,0x8a7867:0x6e7782,0x9dc3bd:0x405c68,0x9a7655:0x252c36,0xc98d6d:0x65717f,0xe7b89b:0x38a4b5,0xd9a184:0x5b7186,0xe9dfd0:0xcbd2d8,0x78917a:0x3f5668,0x9eb49a:0x536d7b,0x6b856c:0x405c68,0xe4e2d9:0xcbd2d8,0x8c8a83:0x7f8b98,0x4e514b:0x252c36,0x8d8981:0x65717f,0x91b8ba:0x38a4b5,0x65452f:0x252c36,0x9a704b:0x586473,0xd6b77d:0x38a4b5,0xf1e5d1:0xcbd2d8,0x77513b:0x252c36,0x718778:0x405c68,0xf4f2ed:0xcbd2d8,0x514b43:0x252c36,0xfff1dc:0xcbd2d8,0xc8d0d8:0x7f8b98,0xe4d9c7:0x40566e,0xd3c5b1:0x5b7186,0xc2b39e:0x7f8b98,0x67452f:0x252c36,0x8a6344:0x586473};
  const recolorFurniture=color=>furniturePalette[color]??color;
  // One deterministic noise texture is shared by stylized materials. Sampling uses
  // each mesh's bind/local coordinates, so the grain stays attached to the surface.
  const paperNoiseData=new Uint8Array(64*64*4);
  let paperNoiseSeed=0x41da7;
  for(let i=0;i<64*64;i++){
   paperNoiseSeed=(paperNoiseSeed*1664525+1013904223)>>>0;
   const value=96+((paperNoiseSeed>>>24)&0x3f);
   const offset=i*4;paperNoiseData[offset]=value;paperNoiseData[offset+1]=value;paperNoiseData[offset+2]=value;paperNoiseData[offset+3]=255;
  }
  const paperNoiseTexture=new T.DataTexture(paperNoiseData,64,64,T.RGBAFormat);
  paperNoiseTexture.wrapS=T.RepeatWrapping;paperNoiseTexture.wrapT=T.RepeatWrapping;
  paperNoiseTexture.magFilter=T.LinearFilter;paperNoiseTexture.minFilter=T.LinearFilter;
  paperNoiseTexture.generateMipmaps=false;paperNoiseTexture.needsUpdate=true;
  const stylizeMaterialWithProfile=(material,profile)=>{
   if(!material||!material.isMeshStandardMaterial||material.userData.inkStyleProfile)return material;
   material.userData.inkStyleProfile=profile.name;
   material.onBeforeCompile=shader=>{
    shader.uniforms.ardayPaperNoise={value:paperNoiseTexture};
    shader.uniforms.ardayPaperNoiseScale={value:profile.noiseScale};
    shader.uniforms.ardayPaperNoiseStrength={value:profile.noiseStrength};
    shader.vertexShader=shader.vertexShader.replace(
     '#include <common>',
     '#include <common>\nvarying vec3 vArdayMaterialPosition;'
    ).replace(
     '#include <begin_vertex>',
     '#include <begin_vertex>\nvArdayMaterialPosition=position;'
    );
    shader.fragmentShader=shader.fragmentShader.replace(
     '#include <common>',
     '#include <common>\nuniform sampler2D ardayPaperNoise;\nuniform float ardayPaperNoiseScale;\nuniform float ardayPaperNoiseStrength;\nvarying vec3 vArdayMaterialPosition;'
    ).replace(
     '#include <lights_fragment_end>',
     `#include <lights_fragment_end>
      float inkDirectLuma=dot(reflectedLight.directDiffuse,vec3(0.2126,0.7152,0.0722));
      float inkBandValue=inkDirectLuma;
      inkBandValue=mix(inkBandValue,${profile.band1.toFixed(3)},smoothstep(${(profile.threshold1-.075).toFixed(3)},${(profile.threshold1+.075).toFixed(3)},inkDirectLuma));
      inkBandValue=mix(inkBandValue,${profile.band2.toFixed(3)},smoothstep(${(profile.threshold2-.075).toFixed(3)},${(profile.threshold2+.075).toFixed(3)},inkDirectLuma));
      inkBandValue=mix(inkBandValue,${profile.band3.toFixed(3)},smoothstep(${(profile.threshold3-.075).toFixed(3)},${(profile.threshold3+.075).toFixed(3)},inkDirectLuma));
      reflectedLight.directDiffuse*=inkBandValue/max(inkDirectLuma,0.0001);`
    ).replace(
     '#include <tonemapping_fragment>',
     `float inkPaperSample=texture2D(ardayPaperNoise,(vArdayMaterialPosition.xy+vec2(vArdayMaterialPosition.z*0.371,vArdayMaterialPosition.z*0.619))*ardayPaperNoiseScale).r;
      outgoingLight*=1.0+(inkPaperSample-0.5)*ardayPaperNoiseStrength;
      #include <tonemapping_fragment>`
    );
   };
   material.customProgramCacheKey=()=> 'arday-material-shader-v2-'+profile.name;
   return material;
  };
  // Character shading: broader, softer value steps to retain the clay-like skin and clothing.
  const stylizeCharacterMaterial=material=>material;
  // Furniture shading: slightly firmer planes and a finer paper grain than the character.
  const stylizeFurnitureMaterial=material=>stylizeMaterialWithProfile(material,{
   name:'furniture',threshold1:.14,threshold2:.39,threshold3:.69,
   band1:.16,band2:.39,band3:.69,noiseScale:4.1,noiseStrength:.065
  });
  const M=(color,roughness=.82,metalness=0)=>stylizeFurnitureMaterial(new T.MeshStandardMaterial({color:recolorFurniture(color),roughness:Math.max(.08,Math.min(1,roughness)),metalness:Math.max(0,Math.min(.9,metalness))}));
  const painterTextureCache=new Map();
  function createPainterTexture(kind){
   if(painterTextureCache.has(kind))return painterTextureCache.get(kind);
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
   const ctx=canvas.getContext('2d'),bases={wood:'#c8aa86',fabric:'#c9c1b8',ceramic:'#e6e0d5',wall:'#d8d0c4',floor:'#c7a57f'};
   ctx.fillStyle=bases[kind]||'#d8d0c4';ctx.fillRect(0,0,512,512);
   let seed=kind.length*7919;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
   if(kind==='wood'){
    for(let i=0;i<74;i++){const y=rand()*512,amp=1+rand()*5,freq=.012+rand()*.026;ctx.beginPath();ctx.moveTo(0,y);for(let x=0;x<=512;x+=16)ctx.lineTo(x,y+Math.sin(x*freq+i*1.7)*amp+Math.sin(x*.008+i)*2);ctx.strokeStyle=i%8===0?'rgba(73,43,27,.24)':'rgba(93,61,39,.105)';ctx.lineWidth=i%8===0?2:1;ctx.stroke()}
    for(let i=0;i<13;i++){const x=rand()*512,y=rand()*512;ctx.beginPath();ctx.ellipse(x,y,10+rand()*17,2+rand()*3,rand()*.25,0,Math.PI*2);ctx.strokeStyle='rgba(73,43,27,.18)';ctx.lineWidth=1.2;ctx.stroke()}
    for(let i=0;i<1500;i++){ctx.fillStyle=rand()>.5?'rgba(255,255,255,.035)':'rgba(65,43,28,.025)';ctx.fillRect(rand()*512,rand()*512,1,1)}
   }else if(kind==='fabric'){
    for(let y=0;y<512;y+=4){ctx.fillStyle='rgba(73,62,54,.12)';ctx.fillRect(0,y,512,1);ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(0,y+1,512,1)}
    for(let x=0;x<512;x+=4){ctx.fillStyle='rgba(73,62,54,.10)';ctx.fillRect(x,0,1,512);ctx.fillStyle='rgba(255,255,255,.18)';ctx.fillRect(x+1,0,1,512)}
    for(let i=0;i<1800;i++){ctx.fillStyle=rand()>.5?'rgba(255,255,255,.09)':'rgba(55,47,42,.055)';ctx.fillRect(rand()*512,rand()*512,1,2)}
   }else if(kind==='ceramic'){
    for(let i=0;i<2800;i++){ctx.fillStyle=rand()>.82?'rgba(255,255,255,.3)':'rgba(75,70,64,.07)';ctx.fillRect(rand()*512,rand()*512,1+rand()*2,1+rand()*2)}
    ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=2;for(let y=20;y<512;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke()}
   }else if(kind==='wall'){
    for(let i=0;i<900;i++){const r=2+rand()*13;ctx.fillStyle=rand()>.48?'rgba(255,255,255,.055)':'rgba(83,72,61,.045)';ctx.beginPath();ctx.arc(rand()*512,rand()*512,r,0,Math.PI*2);ctx.fill()}
    for(let i=0;i<38;i++){ctx.beginPath();const y=rand()*512;ctx.moveTo(0,y);ctx.bezierCurveTo(150,y-8,350,y+8,512,y+(rand()-.5)*12);ctx.strokeStyle='rgba(95,81,68,.035)';ctx.lineWidth=1+rand()*2;ctx.stroke()}
   }else{
    // The starter architectural floor uses broad, hand-finished oak boards.
    const plankColors=['#c5a17b','#b99169','#d0ad85','#ad865f','#c09a71'];
    const plankHeight=128;
    for(let row=0;row<4;row++){
     const y=row*plankHeight,offset=row%2?176:0;
     for(let x=-352+offset;x<700;x+=352){
      const color=plankColors[Math.floor(rand()*plankColors.length)];
      ctx.fillStyle=color;ctx.fillRect(x+1,y+1,350,126);
      ctx.strokeStyle='rgba(61,43,29,.19)';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,348,124);
      ctx.strokeStyle='rgba(255,244,224,.20)';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x+8,y+5);ctx.lineTo(x+342,y+5);ctx.stroke();
      for(let grain=0;grain<7;grain++){
       const gy=y+15+grain*15+rand()*5;
       ctx.beginPath();ctx.moveTo(x+12,gy);
       ctx.bezierCurveTo(x+100,gy+(rand()-.5)*8,x+240,gy+(rand()-.5)*7,x+338,gy+(rand()-.5)*5);
       ctx.strokeStyle=grain===2?'rgba(66,43,28,.13)':'rgba(255,246,229,.075)';
       ctx.lineWidth=grain===2?1.5:.85;ctx.stroke();
      }
      if(rand()>.45){ctx.beginPath();ctx.ellipse(x+75+rand()*190,y+64,18+rand()*12,2.5,rand()*.1,0,Math.PI*2);ctx.strokeStyle='rgba(75,48,29,.16)';ctx.lineWidth=1.4;ctx.stroke()}
     }
    }
   }
   const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(kind==='wood'?1.5:kind==='wall'?2:kind==='floor'?.72:3,kind==='wood'?3:kind==='wall'?2:kind==='floor'?.72:3);texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());painterTextureCache.set(kind,texture);return texture;
  }
  function applyPainterMap(material,texture,bump){if(!material)return material;material.map=texture;material.bumpMap=texture;material.bumpScale=bump;material.needsUpdate=true;return material}
  // Warm ink outline pass: inverted-hull shells follow animated meshes and newly placed furniture.
  const inkOutlineMaterial=new T.ShaderMaterial({
   uniforms:{outlineColor:{value:new T.Color(0x49362e)},outlineAlpha:{value:.9},outlineThickness:{value:.0058}},
   vertexShader:`uniform float outlineThickness;
    void main(){float wobble=sin(position.x*13.0+position.y*7.0)*sin(position.z*11.0-position.y*5.0);float secondWobble=sin(position.x*23.0-position.y*17.0+position.z*9.0);float fineWobble=sin(position.x*31.0+position.z*23.0)*.35;float width=outlineThickness*(1.0+0.16*wobble+0.055*secondWobble+0.035*fineWobble);vec3 expanded=position+normalize(normal)*width;gl_Position=projectionMatrix*modelViewMatrix*vec4(expanded,1.0);}`,
   fragmentShader:`uniform vec3 outlineColor;uniform float outlineAlpha;
    void main(){float grain=fract(sin(dot(gl_FragCoord.xy,vec2(41.7,289.3)))*43758.5453);float fiber=fract(sin(dot(gl_FragCoord.xy,vec2(17.3,91.7)))*15731.743);float inkBreak=mix(.72,1.0,step(.08,grain));float inkDensity=mix(.84,1.0,smoothstep(.08,.92,fiber));gl_FragColor=vec4(outlineColor,outlineAlpha*inkBreak*inkDensity);}`,
   side:T.BackSide,transparent:true,depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,toneMapped:false
  });
  const inkDetailMaterial=new T.LineBasicMaterial({color:0x59463d,transparent:true,opacity:.2,depthTest:true,depthWrite:false,toneMapped:false});
  const hallInkOutlineMaterial=inkOutlineMaterial.clone();
  hallInkOutlineMaterial.uniforms.outlineThickness.value=.035;
  hallInkOutlineMaterial.uniforms.outlineAlpha.value=.74;
  hallInkOutlineMaterial.uniforms.outlineColor.value.setHex(0x303640);
  function applyInkOutlines(root){
   root.traverse(object=>{
    if(!object.isMesh||object.userData.inkOutline||!object.geometry||!object.geometry.attributes?.normal||(object.userData.characterSurface&&!object.userData.characterOutline))return;
    if(!object.geometry.boundingSphere)object.geometry.computeBoundingSphere();
    if(isTouchDevice&&object.userData.hallIllustration)return;if((object.geometry.boundingSphere?.radius||0)<.23)return;
    const materials=Array.isArray(object.material)?object.material:[object.material];
    if(!materials.some(material=>material&&material.isMeshStandardMaterial&&!material.transparent&&(material.opacity??1)>.94&&(material.roughness??1)>.28))return;
    const shell=new T.Mesh(object.geometry,object.userData.hallIllustration?hallInkOutlineMaterial:inkOutlineMaterial);
    shell.name='hand-drawn-ink-outline';shell.userData.inkOutline=true;shell.frustumCulled=false;
    shell.castShadow=false;shell.receiveShadow=false;shell.renderOrder=1;
    // Outline geometry must be a sibling, not a child of the source mesh.
    // Parenting it to the mesh applies the source transform twice (position,
    // rotation and scale), causing detached outlines to drift during animation.
    shell.position.copy(object.position);shell.quaternion.copy(object.quaternion);shell.scale.copy(object.scale);
    shell.matrixAutoUpdate=object.matrixAutoUpdate;if(!shell.matrixAutoUpdate)shell.matrix.copy(object.matrix);
    object.userData.hasInkOutline=true;object.parent?.add(shell);
    // Fine pen strokes on hard-surface seams; rounded forms keep their clean silhouette.
    if(object.geometry.type==='BoxGeometry'&&!object.userData.inkDetail){const detail=new T.LineSegments(new T.EdgesGeometry(object.geometry,28),inkDetailMaterial);detail.name='hand-drawn-edge-detail';detail.userData.inkDetail=true;detail.renderOrder=2;detail.frustumCulled=false;object.add(detail);object.userData.inkDetail=true;}
   });
  }
  const m={wall:M(0xd8d5ce),floor:M(0x8b7764),wood:M(0x513a2b),oak:M(0x806044),sofa:M(0xd9cdbb),sofa2:M(0xc4b49e),skin:M(0xd9a17c),hair:M(0x302629),shirt:M(0x526575),pants:M(0x454c5c),glass:new T.MeshPhysicalMaterial({color:0xd7e5e7,roughness:.12,metalness:.04,transparent:true,opacity:.24,reflectivity:.72,clearcoat:.85,clearcoatRoughness:.08,depthWrite:false,side:T.DoubleSide}),rug:M(0xb2a18c),leaf:M(0x64775d),dark:M(0x423a36),cream:M(0xf1eee7)};
  m.glass.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`float glassFresnel=pow(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),4.0);outgoingLight=mix(outgoingLight,vec3(.66,.79,.84),glassFresnel*.24);\n#include <opaque_fragment>`)};
  m.glass.customProgramCacheKey=()=> 'arday-window-glass-fresnel-v1';
  function box(parent,x,y,z,w,h,d,material){const o=new T.Mesh(new T.BoxGeometry(w,h,d),material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
  function ball(parent,x,y,z,sx,sy,sz,material,seg=14){const o=new T.Mesh(new T.SphereGeometry(1,seg,10),material);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
  function cyl(parent,x,y,z,r,h,material,seg=14){const o=new T.Mesh(new T.CylinderGeometry(r,r,h,seg),material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
  const roomFloorMap=createPainterTexture('floor'),roomWallMap=createPainterTexture('wall');
  const outdoorCanvas=document.createElement('canvas');outdoorCanvas.width=512;outdoorCanvas.height=384;
  const outdoorCtx=outdoorCanvas.getContext('2d'),outdoorGradient=outdoorCtx.createLinearGradient(0,0,0,384);
  outdoorGradient.addColorStop(0,'#a9c8d0');outdoorGradient.addColorStop(.58,'#e7d8bd');outdoorGradient.addColorStop(1,'#b7b49b');outdoorCtx.fillStyle=outdoorGradient;outdoorCtx.fillRect(0,0,512,384);
  outdoorCtx.fillStyle='rgba(255,239,198,.8)';outdoorCtx.beginPath();outdoorCtx.arc(390,92,34,0,Math.PI*2);outdoorCtx.fill();
  for(let i=0;i<8;i++){const x=i*78-25,h=65+(i*37)%95;outdoorCtx.fillStyle=i%2?'#81958b':'#71877f';outdoorCtx.fillRect(x,260-h,58,h);outdoorCtx.fillStyle='#647c72';for(let y=260-h;y<260;y+=28)outdoorCtx.fillRect(x+8,y,42,3)}
  outdoorCtx.fillStyle='#627c6e';outdoorCtx.beginPath();outdoorCtx.moveTo(0,300);outdoorCtx.quadraticCurveTo(130,250,250,302);outdoorCtx.quadraticCurveTo(390,255,512,294);outdoorCtx.lineTo(512,384);outdoorCtx.lineTo(0,384);outdoorCtx.fill();
  const outdoorTexture=new T.CanvasTexture(outdoorCanvas);outdoorTexture.encoding=T.sRGBEncoding;
  function addWindowDressing(windowGroup,width,height,color=0xc8b9a8,centerY=2.6){
   const fabric=new T.MeshStandardMaterial({color,roughness:.96,side:T.DoubleSide});
   const rod=cyl(windowGroup,0,centerY+height/2+.11,.12,.035,width+.24,M(0x9a7655,.42),16);rod.rotation.z=Math.PI/2;
   for(const side of [-1,1]){
    const geometry=new T.PlaneGeometry(.58,height,18,28),positions=geometry.attributes.position;
    for(let i=0;i<positions.count;i++){const x=positions.getX(i),y=positions.getY(i),v=(y+height/2)/height;positions.setX(i,x+Math.sin((x+.29)*42)*.022+Math.sin(v*8)*.012)}
    geometry.computeVertexNormals();
    const panel=new T.Mesh(geometry,fabric);panel.position.set(side*(width*.5-.3),centerY,.13);panel.castShadow=true;panel.receiveShadow=true;windowGroup.add(panel);
    const tie=new T.Mesh(new T.TorusGeometry(.19,.018,8,24),M(0xb18b58,.48));tie.position.set(side*(width*.5-.3),centerY-height*.07,.17);tie.scale.set(1,.55,1);windowGroup.add(tie);
    for(let j=0;j<4;j++){const ring=new T.Mesh(new T.TorusGeometry(.035,.009,6,12),M(0x9a7655,.4));ring.position.set(side*(width*.5-.3)+side*(-.21+j*.14),centerY+height/2+.1,.12);ring.rotation.x=Math.PI/2;windowGroup.add(ring)}
   }
   for(const side of [-1,1]){const finial=new T.Mesh(new T.SphereGeometry(.055,10,8),M(0xb18b58,.42));finial.position.set(side*(width*.5+.12),centerY+height/2+.11,.12);windowGroup.add(finial)}
  }

  // Shared procedural textures keep contact shading and lamp bloom consistent without per-object canvases.
  function radialTexture(inner,outer){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
   const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(64,64,2,64,64,62);
   g.addColorStop(0,inner);g.addColorStop(.42,outer);g.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
   const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;return texture;
  }
  const contactShadowTexture=radialTexture('rgba(29,24,20,.28)','rgba(29,24,20,.12)');
  const lampGlowTexture=radialTexture('rgba(255,224,174,.30)','rgba(255,198,126,.09)');
  function addContactShadow(group,width,depth){
   const mesh=new T.Mesh(new T.PlaneGeometry(width*1.16,depth*1.16),new T.MeshBasicMaterial({map:contactShadowTexture,transparent:true,depthWrite:false,toneMapped:false}));
   mesh.rotation.x=-Math.PI/2;mesh.position.y=.012;mesh.renderOrder=0;mesh.userData.furnitureContactShadow=true;mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);return mesh;
  }
  // Shadow policy: large furniture receives real projection plus its soft
  // grounding decal; small decor casts only when its silhouette matters.
  const selectiveShadowDecor=/台灯|落地灯|花瓶|绿植|盆栽|雕塑|摆件|玩偶|烛台|台钟|鱼缸/;
  function classifyFurnitureShadows(group,{name,width,depth,wallAxis}){
   const large=!wallAxis&&Number(width)*Number(depth)>=.75&&!/壁画|地毯/.test(name);
   const selective=!wallAxis&&selectiveShadowDecor.test(name);
   group.userData.shadowClass=wallAxis?'wall-mounted':large?'large-furniture':selective?'selective-decor':'small-decor';
   group.userData.shadowCaster=large||selective;
   group.traverse(object=>{
    if(!object.isMesh)return;
    const mats=Array.isArray(object.material)?object.material:[object.material];
    const opaque=mats.every(material=>material&&!material.transparent&&(material.opacity??1)>=.98);
    if(object.userData.furnitureContactShadow){
     object.visible=large;
     object.castShadow=false;object.receiveShadow=false;
     return;
    }
    if(!opaque||object.userData.inkOutline||object.userData.windowScenery){object.castShadow=false;object.receiveShadow=false;return}
    object.castShadow=!!(large||selective||object.userData.shadowCaster);
    object.receiveShadow=true;
   });
  }
  function classifyStaticRoomShadows(room){
   room.traverse(object=>{
    if(!object.isMesh||object.userData.furnitureKey||object.userData.characterSurface||object.userData.hallIllustration)return;
    const mats=Array.isArray(object.material)?object.material:[object.material];
    const opaque=mats.every(material=>material&&!material.transparent&&(material.opacity??1)>=.98);
    object.castShadow=false;
    let floorNode=object;while(floorNode&&floorNode!==room.userData.floorMesh)floorNode=floorNode.parent;object.receiveShadow=opaque&&floorNode===room.userData.floorMesh;
    if(object.userData.furnitureContactShadow){object.castShadow=false;object.receiveShadow=false}
   });
  }
  function buildArchitecturalBox(parent,record,material,role,elevation=0){
   const mesh=box(parent,...record.center,...record.size,material);
   mesh.castShadow=false;mesh.receiveShadow=role!=='ceiling-surface';mesh.position.y+=Number(elevation)||0;
   mesh.userData.architecturalRole=role;mesh.userData.architecturalId=record.id||null;
   mesh.userData.architecturalSourceWallId=record.sourceWallId||null;
   return mesh;
  }
  function buildFloorSlab(parent,record,material,role='floor-slab'){
   const group=new T.Group();parent.add(group);
   if(Array.isArray(record?.polygon)&&record.polygon.length>=3){
    const polygon=record.polygon,shape=new T.Shape();shape.moveTo(polygon[0][0],-polygon[0][1]);for(let i=1;i<polygon.length;i++)shape.lineTo(polygon[i][0],-polygon[i][1]);shape.closePath();
    for(const hole of record.openings||[]){if(!Array.isArray(hole.center)||!Array.isArray(hole.size))continue;const [x,z]=hole.center,[w,d]=hole.size,holePath=new T.Path();holePath.moveTo(x-w/2,-(z-d/2));holePath.lineTo(x-w/2,-(z+d/2));holePath.lineTo(x+w/2,-(z+d/2));holePath.lineTo(x+w/2,-(z-d/2));holePath.closePath();shape.holes.push(holePath)}
    const thickness=Math.max(.02,Number(record.size?.[1]??record.thickness)||.28),geometry=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:1});geometry.rotateX(-Math.PI/2);const mesh=new T.Mesh(geometry,material);mesh.position.y=(Number(record.center?.[1]??record.elevation)||0)-thickness/2;mesh.castShadow=false;mesh.receiveShadow=role!=='ceiling-surface';group.add(mesh);group.userData.architecturalRole=role;group.userData.architecturalId=record.sourceSurfaceId||record.id||null;return group;
   }
   const cutouts=Array.isArray(record?.openings)?record.openings.filter(x=>Array.isArray(x.center)&&Array.isArray(x.size)):[];
   if(!cutouts.length){buildArchitecturalBox(group,record,material,role);return group}
   const [cx,cy,cz]=record.center,[sx,thick,sz]=record.size,slab={minX:cx-sx/2,maxX:cx+sx/2,minZ:cz-sz/2,maxZ:cz+sz/2};
   for(const hole of cutouts){
    const hx=Number(hole.center[0]),hz=Number(hole.center[1]),hw=Number(hole.size[0])/2,hd=Number(hole.size[1])/2,x0=Math.max(slab.minX,hx-hw),x1=Math.min(slab.maxX,hx+hw),z0=Math.max(slab.minZ,hz-hd),z1=Math.min(slab.maxZ,hz+hd);
    if(x1<=x0||z1<=z0)continue;
    const add=(x,z,w,d)=>{if(w>.02&&d>.02){const mesh=box(group,x,cy,z,w,thick,d,material);mesh.castShadow=false;mesh.receiveShadow=role!=='ceiling-surface'}};
    add(cx,(slab.minZ+z0)/2,sx,z0-slab.minZ);add(cx,(z1+slab.maxZ)/2,sx,slab.maxZ-z1);add((slab.minX+x0)/2,(z0+z1)/2,x0-slab.minX,z1-z0);add((x1+slab.maxX)/2,(z0+z1)/2,slab.maxX-x1,z1-z0);
   }
   group.userData.architecturalRole=role;group.userData.architecturalId=record.sourceSurfaceId||record.id||null;return group;
  }
  function buildArchitecturalWall(parent,wall,material,openings){
   if(wall?.suppressedBySharedBoundary||wall?.suppressedByUser)return [];
   const segments=window.ArdayHouseData.getWallSegments(wall,openings);
   return segments.map(segment=>buildArchitecturalBox(parent,segment,material,'wall-segment'));
  }
  function buildCanonicalWallSegment(parent,segment,material,openings=[],wallSegments=[]){
   if(!segment||segment.suppressedByUser||segment.suppressedBySharedBoundary)return [];
   const a=segment.start||[],b=segment.end||[],dx=Number(b[0])-Number(a[0]),dz=Number(b[1])-Number(a[1]),length=Math.hypot(dx,dz);if(!Number.isFinite(length)||length<.001)return [];
   const height=Math.max(.1,Number(segment.height)||4.8),thickness=Math.max(.04,Number(segment.thickness)||.2),center=[(a[0]+b[0])/2,height/2,(a[1]+b[1])/2],sourceId=segment.sourceWallId||segment.id,linked=openings.filter(item=>item.wallId===sourceId&&item.cutsWall===true);
   if(linked.length){
    return window.ArdayHouseData.getWallSegmentsForSegment(segment,wallSegments,linked).map(part=>{const mesh=buildArchitecturalBox(parent,part,material,'wall-segment');mesh.rotation.y=Number(part.rotationY)||Math.atan2(-dz,dx);mesh.userData.architecturalSourceWallId=sourceId;mesh.userData.architecturalRoomId=segment.roomId||null;return mesh});
   }
   const mesh=buildArchitecturalBox(parent,{id:segment.id,sourceWallId:sourceId,center,size:[length,height,thickness]},material,'wall-segment');mesh.rotation.y=Math.atan2(-dz,dx);mesh.userData.architecturalRoomId=segment.roomId||null;return [mesh];
  }
  function roomInteriorPoint(room){
   const polygons=Array.isArray(room?.topologyPolygons)&&room.topologyPolygons.length?room.topologyPolygons:[room?.topologyPolygon].filter(poly=>Array.isArray(poly)&&poly.length>=3);
   let totalArea=0,totalX=0,totalZ=0;
   for(const polygon of polygons){
    let area2=0,cx=0,cz=0;
    for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],cross=Number(a[0])*Number(b[1])-Number(b[0])*Number(a[1]);area2+=cross;cx+=(Number(a[0])+Number(b[0]))*cross;cz+=(Number(a[1])+Number(b[1]))*cross}
    if(Math.abs(area2)<.0001)continue;
    const area=Math.abs(area2)/2,centroid=[cx/(3*area2),cz/(3*area2)];totalX+=centroid[0]*area;totalZ+=centroid[1]*area;totalArea+=area;
   }
   if(totalArea>.0001)return [totalX/totalArea,totalZ/totalArea];
   return [Number(room?.origin?.[0])||0,Number(room?.origin?.[2])||0];
  }
  function createWallVisibilityRecord(segment,room){
   const a=segment.start||[0,0],b=segment.end||[0,0],dx=Number(b[0])-Number(a[0]),dz=Number(b[1])-Number(a[1]),center=[(Number(a[0])+Number(b[0]))/2,(Number(segment.height)||4.8)/2,(Number(a[1])+Number(b[1]))/2],side=['back','front','left','right'].includes(segment.legacySide)?segment.legacySide:'custom';
   let normal=null;
   if(side==='custom'){
    const interior=roomInteriorPoint(room);let nx=interior[0]-center[0],nz=interior[1]-center[2],length=Math.hypot(nx,nz);
    if(length<.001){nx=-dz;nz=dx;length=Math.hypot(nx,nz)||1}
    normal=[nx/length,0,nz/length];
   }
   return {id:segment.sourceWallId||segment.id,side,center,size:[Math.hypot(dx,dz),Number(segment.height)||4.8,Number(segment.thickness)||.2],normal};
  }
  function buildRoomCeilingSurface(parent,floor,room,surfaces,material){
   const ceilingGroup=new T.Group();ceilingGroup.name='house-ceiling-surfaces';
   const height=Math.max(1,Number(floor?.wallHeight)||4.8),ceilingRecord=(floor?.ceilings||[]).find(item=>item.id===room.ceilingId||item.roomId===room.id),upperFloor=s.house?.floors?.find(item=>item.id===ceilingRecord?.sourceFloorId),upperRoom=upperFloor?.rooms?.find(item=>item.id===room.id||(item.roomStackId||item.id)===(room.roomStackId||room.id)),upperSurface=upperFloor?.floorSurfaces?.find(item=>item.roomId===upperRoom?.id||item.sourceSlabId===upperRoom?.floorSlabId);
   for(const surface of (surfaces||[]).filter(item=>item&&!item.suppressedByUser)){
    const ceilingOpenings=upperSurface?.openings?.length?upperSurface.openings:(surface.openings||[]);
    const ceilingSurface={...surface,id:'ceiling-'+surface.id,sourceSurfaceId:surface.id,center:undefined,elevation:height,thickness:.12,openings:ceilingOpenings};
    buildFloorSlab(ceilingGroup,ceilingSurface,material,'ceiling-surface');
   }
   if(!ceilingGroup.children.length){
    const bounds=window.ArdayHouseEditor.roomRect(room);
    buildArchitecturalBox(ceilingGroup,{id:'ceiling-'+room.id,center:[(bounds.minX+bounds.maxX)/2,height-.06,(bounds.minZ+bounds.maxZ)/2],size:[bounds.maxX-bounds.minX,.12,bounds.maxZ-bounds.minZ]},material,'ceiling-surface');
   }
   parent.add(ceilingGroup);ceilingGroup.visible=false;ceilingGroup.traverse(node=>{node.castShadow=false;node.receiveShadow=false;node.renderOrder=8});
   return ceilingGroup;
  }
  function roomShell(group,wallColor,floorColor,roomId){
   const floorMaterial=applyPainterMap(M(floorColor,.94),roomFloorMap,.0008),wallMaterial=applyPainterMap(M(wallColor),roomWallMap,.004);
   group.userData.architecturalMaterials={floorMaterial,wallMaterial,wallColor,floorColor};
   group.userData.architecturalMaterials={floorMaterial,wallMaterial,wallColor,floorColor};
   const houseFloor=s.house?.floors?.find(floor=>floor.rooms?.some(room=>room.id===roomId))||s.house?.floors?.find(floor=>floor.id==='floor-1');
   const houseRoom=houseFloor?.rooms?.find(room=>room.id===roomId);
   const floorElevation=Number(houseFloor?.elevation)||0;
   const slab=houseFloor?.floorSlabs?.find(item=>item.id===houseRoom?.floorSlabId||item.roomId===roomId);
   const ceiling=houseFloor?.ceilings?.find(item=>item.id===houseRoom?.ceilingId||item.roomId===roomId);
    const wallRecord=side=>houseFloor?.walls?.find(item=>item.id===houseRoom?.wallIds?.find(id=>houseFloor.walls.find(w=>w.id===id)?.side===side))||houseFloor?.walls?.find(item=>item.roomId===roomId&&item.side===side);
   const wallRecords={back:wallRecord('back'),front:wallRecord('front'),left:wallRecord('left'),right:wallRecord('right')},openings=houseFloor?.openings||[],canonicalSurfaces=(houseFloor?.floorSurfaces||[]).filter(item=>item.roomId===roomId||item.sourceSlabId===houseRoom?.floorSlabId),slabRecords=canonicalSurfaces.length?canonicalSurfaces:(slab?[slab]:[{id:roomId+'-floor',center:[0,-.14,0],size:[7.2,.28,7.2]}]);
   group.userData.houseRoomId=houseRoom?.id||roomId;group.userData.houseRoomStackId=houseRoom?.roomStackId||roomId;group.userData.houseFloorId=houseFloor?.id||'floor-1';group.userData.houseFloorElevation=floorElevation;group.position.y=floorElevation;
    const moteBounds=houseRoom?window.ArdayHouseEditor.roomRect(houseRoom):{minX:-3.6,maxX:3.6,minZ:-3.6,maxZ:3.6};createRoomAmbientMotes(group,houseRoom||{id:roomId},moteBounds,Math.max(2,Number(houseFloor?.wallHeight)||4.8));
   const floorSurfaceGroup=new T.Group();floorSurfaceGroup.name='house-floor-surfaces';for(const surface of slabRecords)if(surface&&!surface.suppressedByUser)buildFloorSlab(floorSurfaceGroup,surface,floorMaterial,'floor-surface');if(floorSurfaceGroup.children.length){group.add(floorSurfaceGroup);group.userData.floorMesh=floorSurfaceGroup}else group.userData.floorMesh=null;
   const backWallGroup=new T.Group(),frontWallGroup=new T.Group(),leftWallGroup=new T.Group(),rightWallGroup=new T.Group(),customWallGroup=new T.Group();group.add(backWallGroup,frontWallGroup,leftWallGroup,rightWallGroup,customWallGroup);
   group.userData.backWall=backWallGroup;group.userData.frontWall=frontWallGroup;group.userData.leftWall=leftWallGroup;group.userData.rightWall=rightWallGroup;group.userData.customWallGroup=customWallGroup;
   const ceilingMaterial=M(0xe9e3d8);ceilingMaterial.userData.houseOwnedMaterial=true;ceilingMaterial.transparent=true;ceilingMaterial.opacity=.22;ceilingMaterial.depthWrite=false;ceilingMaterial.side=T.DoubleSide;
   group.userData.ceilingMesh=houseRoom?buildRoomCeilingSurface(group,houseFloor,houseRoom,slabRecords,ceilingMaterial):null;if(group.userData.ceilingMesh)group.userData.ceilingMesh.visible=false;group.userData.ceilingRecord=ceiling||null;
   group.userData.wallMeshes=[];group.userData.wallVisibilityRecords=[];group.userData.backWallSegments=[];
   const wallMaterials={back:wallMaterial,front:wallMaterial.clone(),left:wallMaterial.clone(),right:wallMaterial.clone(),custom:wallMaterial.clone()};for(const material of Object.values(wallMaterials))if(material!==wallMaterial)material.userData.houseOwnedMaterial=true;
   const containers={back:backWallGroup,front:frontWallGroup,left:leftWallGroup,right:rightWallGroup,custom:customWallGroup};
   for(const segment of (houseFloor?.wallSegments||[]).filter(item=>item.roomId===roomId)){
    const side=['back','front','left','right'].includes(segment.legacySide)?segment.legacySide:'custom',container=containers[side],meshes=buildCanonicalWallSegment(container,segment,wallMaterials[side],openings,houseFloor?.wallSegments||[]);group.userData.wallMeshes.push(...meshes);if(side==='back')group.userData.backWallSegments.push(...meshes);
    if(meshes.length){const record=createWallVisibilityRecord(segment,houseRoom);group.userData.wallVisibilityRecords.push({side,container,record,meshes})}
   }
   // The old raised plank strips caused high-contrast shimmering on iPad
   // displays. Keep the floor's subtle painter texture, not floating seams.
  }
  function rebuildRoomArchitecture(root,roomId=root?.userData?.houseRoomId){
   if(!root||!roomId)return false;
   const floor=s.house?.floors?.find(f=>f.rooms?.some(r=>r.id===roomId)),room=floor?.rooms?.find(r=>r.id===roomId);
   if(!floor||!room)return false;
   let materials=root.userData.architecturalMaterials;if(!materials){const floorMaterial=applyPainterMap(M(room.floorColor??0xc4a783,.94),roomFloorMap,.0008),wallMaterial=applyPainterMap(M(room.wallColor??0xd5d1c9),roomWallMap,.004);floorMaterial.userData.houseOwnedMaterial=true;wallMaterial.userData.houseOwnedMaterial=true;materials=root.userData.architecturalMaterials={floorMaterial,wallMaterial,wallColor:room.wallColor??0xd5d1c9,floorColor:room.floorColor??0xc4a783}}
   const removeNode=node=>{if(!node)return;node.parent?.remove(node);node.traverse?.(child=>{child.geometry?.dispose?.();const materials=Array.isArray(child.material)?child.material:[child.material];materials.forEach(material=>{if(material?.userData?.houseOwnedMaterial)material.dispose?.()})})};root.children.filter(node=>node.userData?.architecturalTrim).forEach(removeNode);
   removeNode(root.userData.floorMesh);removeNode(root.userData.ceilingMesh);
   ['backWall','frontWall','leftWall','rightWall','customWallGroup'].forEach(key=>removeNode(root.userData[key]));
   root.position.y=Number(floor.elevation)||0;root.userData.houseFloorId=floor.id;root.userData.houseFloorElevation=root.position.y;root.userData.houseRoomId=room.id;
   const canonicalSurfaces=(floor.floorSurfaces||[]).filter(x=>x.roomId===room.id||x.sourceSlabId===room.floorSlabId),slabRecord=floor.floorSlabs?.find(x=>x.roomId===room.id||x.id===room.floorSlabId),surfaceRecords=canonicalSurfaces.length?canonicalSurfaces:(slabRecord?[slabRecord]:[]);
   const ceiling=floor.ceilings?.find(x=>x.id===room.ceilingId||x.roomId===room.id);
   const floorSurfaceGroup=new T.Group();floorSurfaceGroup.name='house-floor-surfaces';for(const surface of surfaceRecords)if(surface&&!surface.suppressedByUser)buildFloorSlab(floorSurfaceGroup,surface,materials.floorMaterial,'floor-surface');if(floorSurfaceGroup.children.length){root.add(floorSurfaceGroup);root.userData.floorMesh=floorSurfaceGroup}else root.userData.floorMesh=null;
   const ceilingMaterial=M(0xe9e3d8);ceilingMaterial.userData.houseOwnedMaterial=true;ceilingMaterial.transparent=true;ceilingMaterial.opacity=.22;ceilingMaterial.depthWrite=false;ceilingMaterial.side=T.DoubleSide;
   root.userData.ceilingMesh=buildRoomCeilingSurface(root,floor,room,surfaceRecords,ceilingMaterial);root.userData.ceilingMesh.visible=ceilingDisplayMode==='show';root.userData.ceilingRecord=ceiling||null;
   const wallBySide=side=>floor.walls?.find(w=>w.id===room.wallIds?.find(id=>floor.walls.find(x=>x.id===id)?.side===side))||floor.walls?.find(w=>w.roomId===room.id&&w.side===side),wallRecords={back:wallBySide('back'),front:wallBySide('front'),left:wallBySide('left'),right:wallBySide('right')};
   const openings=floor.openings||[],base=materials.wallMaterial,groups={back:new T.Group(),front:new T.Group(),left:new T.Group(),right:new T.Group(),custom:new T.Group()};
   Object.entries(groups).forEach(([side,g])=>{g.name='build-wall-'+side;root.add(g);root.userData[side==='custom'?'customWallGroup':side+'Wall']=g});
   root.userData.wallMeshes=[];root.userData.wallVisibilityRecords=[];
   const wallMaterials={back:base,front:base.clone(),left:base.clone(),right:base.clone(),custom:base.clone()};for(const material of Object.values(wallMaterials))if(material!==base)material.userData.houseOwnedMaterial=true;
   for(const segment of (floor.wallSegments||[]).filter(item=>item.roomId===room.id)){
    const side=['back','front','left','right'].includes(segment.legacySide)?segment.legacySide:'custom',container=groups[side],meshes=buildCanonicalWallSegment(container,segment,wallMaterials[side],openings,floor.wallSegments||[]);root.userData.wallMeshes.push(...meshes);
    if(meshes.length){const record=createWallVisibilityRecord(segment,room);root.userData.wallVisibilityRecords.push({side,container,record,meshes})}
   }
   applySavedRoomFinishesToRoot(root,room);
   // Recreate trim with the wall meshes so live previews cannot leave stale strips.
   return true;
  }

  function refreshHouseFloorSurface(roomId){
   const floor=s.house?.floors?.find(item=>item.rooms?.some(room=>room.id===roomId)),room=floor?.rooms?.find(item=>item.id===roomId),root=roomSceneRoots.get(roomId);
   if(!floor||!room||!root)return false;
   const old=root.userData.floorMesh;
   if(old){old.parent?.remove(old);old.traverse(node=>node.geometry?.dispose?.())}
   const surfaces=(floor.floorSurfaces||[]).filter(item=>(item.roomId===roomId||item.sourceSlabId===room.floorSlabId)&&!item.suppressedByUser);
   const group=new T.Group();group.name='house-floor-surfaces';
   const material=root.userData.architecturalMaterials?.floorMaterial;
   if(!material)return false;
   for(const surface of surfaces)buildFloorSlab(group,surface,material,'floor-surface');
   if(group.children.length){root.add(group);root.userData.floorMesh=group}else root.userData.floorMesh=null;
   const removeGroup=key=>{const oldGroup=root.userData[key];if(!oldGroup)return;oldGroup.parent?.remove(oldGroup);oldGroup.traverse(node=>{node.geometry?.dispose?.();const mats=Array.isArray(node.material)?node.material:[node.material];mats.forEach(mat=>{if(mat?.userData?.houseOwnedMaterial)mat.dispose?.()})})};
   removeGroup('ceilingMesh');
   const ceilingMaterial=M(0xe9e3d8);ceilingMaterial.userData.houseOwnedMaterial=true;ceilingMaterial.transparent=true;ceilingMaterial.opacity=.22;ceilingMaterial.depthWrite=false;ceilingMaterial.side=T.DoubleSide;
   root.userData.ceilingMesh=buildRoomCeilingSurface(root,floor,room,surfaces,ceilingMaterial);root.userData.ceilingMesh.visible=ceilingDisplayMode==='show'&&root.visible;
   ['backWall','frontWall','leftWall','rightWall','customWallGroup'].forEach(removeGroup);
   root.children.filter(node=>node.userData?.architecturalTrim).forEach(node=>{root.remove(node);node.geometry?.dispose?.()});
   const wallBase=root.userData.architecturalMaterials?.wallMaterial;if(!wallBase)return true;
   const groups={back:new T.Group(),front:new T.Group(),left:new T.Group(),right:new T.Group(),custom:new T.Group()};
   Object.entries(groups).forEach(([side,g])=>{g.name='build-wall-'+side;root.add(g);root.userData[side==='custom'?'customWallGroup':side+'Wall']=g});
   const wallMaterials={back:wallBase,front:wallBase.clone(),left:wallBase.clone(),right:wallBase.clone(),custom:wallBase.clone()};
   for(const mat of Object.values(wallMaterials))if(mat!==wallBase)mat.userData.houseOwnedMaterial=true;
   root.userData.wallMeshes=[];root.userData.wallVisibilityRecords=[];root.userData.backWallSegments=[];
   for(const segment of (floor.wallSegments||[]).filter(item=>item.roomId===roomId)){
    const side=['back','front','left','right'].includes(segment.legacySide)?segment.legacySide:'custom',container=groups[side],meshes=buildCanonicalWallSegment(container,segment,wallMaterials[side],floor.openings||[],floor.wallSegments||[]);
    root.userData.wallMeshes.push(...meshes);if(side==='back')root.userData.backWallSegments.push(...meshes);
    if(meshes.length){const record=createWallVisibilityRecord(segment,room);root.userData.wallVisibilityRecords.push({side,container,record,meshes})}
   }
   applySavedRoomFinishesToRoot(root,room);
   invalidateShadowMap();return true;
  }
  function getActiveHouseRoomRecord(floorId=activeFloorId){
   const floor=s.house?.floors?.find(item=>item.id===floorId);if(!floor)return null;
   const selectedId=building&&activeBuildRoomId?activeBuildRoomId:null;
   return (selectedId&&floor.rooms?.find(room=>room.id===selectedId))
    ||floor.rooms?.find(room=>room.id===roomMode)
    ||floor.rooms?.find(room=>(room.roomStackId||room.id)===roomMode)
    ||floor.rooms?.[0]
    ||null;
  }
  function getActiveHouseRoomRoot(floorId=activeFloorId){
   const record=getActiveHouseRoomRecord(floorId);
   if(record)return roomSceneRoots.get(record.id)||null;
   return roomMode==='hall'?null:(roomSceneRoots.get(roomMode)||null);
  }
  function syncHouseRoomVisibility(syncFurniture=true){
   const record=getActiveHouseRoomRecord(),root=getActiveHouseRoomRoot(),activeRoomId=record?.id||(root?.userData?.houseRoomId||null);
   const activeElevation=Number(s.house?.floors?.find(floor=>floor.id===activeFloorId)?.elevation)||0;
   const activeKey=record?.roomStackId||record?.id;
   for(const [id,itemRoot] of roomSceneRoots){
    const owner=s.house?.floors?.find(floor=>floor.rooms?.some(room=>room.id===id)),room=owner?.rooms?.find(entry=>entry.id===id);
    const sameRoomType=(room?.roomStackId||room?.id)===activeKey;
    const roomSelected=floorDisplayMode==='overview'?sameRoomType:!!record&&sameRoomType&&owner?.id===activeFloorId;
    const visible=!!roomSelected&&!!room&&roomMode!=='hall'&&window.ArdayHouseData.isFloorVisible(owner.id,activeFloorId,floorDisplayMode);
    itemRoot.visible=visible;
    const elevation=Number(owner?.elevation)||0;
    if(itemRoot.userData.floorMesh)itemRoot.userData.floorMesh.visible=visible&&(floorDisplayMode!=='overview'||elevation<=activeElevation+.001);
    if(itemRoot.userData.ceilingMesh)itemRoot.userData.ceilingMesh.visible=visible&&owner.id===activeFloorId&&ceilingDisplayMode==='show';
   }
   invalidateShadowMap();
   if(syncFurniture){
   for(const item of furnitureRegistry||[]){
    const saved=s.placed?.find(entry=>entry.id===item.id),roomId=saved?.room||item.room;
    const owner=s.house?.floors?.find(floor=>floor.rooms?.some(room=>room.id===roomId)),ownerRoom=owner?.rooms?.find(room=>room.id===roomId);
    const sameRoomType=(ownerRoom?.roomStackId||ownerRoom?.id)===activeKey;
    const roomSelected=floorDisplayMode==='overview'?sameRoomType:!!activeRoomId&&sameRoomType&&owner?.id===activeFloorId;
    const ownerElevation=Number(owner?.elevation)||0,elevationVisible=floorDisplayMode!=='overview'||ownerElevation<=activeElevation+.001;
    const visible=!!roomSelected&&!!owner&&!!ownerRoom&&elevationVisible&&window.ArdayHouseData.isFloorVisible(owner.id,activeFloorId,floorDisplayMode)&&roomMode!=='hall';
    item.group.visible=visible;
    if(item.button)item.button.style.visibility=visible?'visible':'hidden';
   }
   }
   return {record,root};
  }
  const roomSceneRoots=new Map(),stairSceneRoots=new Map();
   function rebuildStairScene(){
    const stairs=s.house?.stairs||[],live=new Set(stairs.map(x=>x.id));
    for(const [key,root] of stairSceneRoots)if(!live.has(key)){root.parent?.remove(root);root.traverse(node=>node.geometry?.dispose?.());stairSceneRoots.delete(key)}
    for(const stair of stairs){
     let root=stairSceneRoots.get(stair.id);if(!root){root=new T.Group();root.name='house-stair-'+stair.id;root.userData.stairId=stair.id;scene.add(root);stairSceneRoots.set(stair.id,root)}
     while(root.children.length){const child=root.children.pop();child.parent=null;child.geometry?.dispose?.()}
     const lower=s.house.floors.find(x=>x.id===stair.lowerFloorId),upper=s.house.floors.find(x=>x.id===stair.upperFloorId),n=Math.max(6,Math.min(20,Number(stair.steps)||12)),rise=Number(stair.rise)||((Number(upper?.elevation)||0)-(Number(lower?.elevation)||0)),run=Number(stair.run)||3.6,w=Number(stair.width)||1.2;
     root.position.set(Number(stair.origin?.[0])||0,Number(lower?.elevation)||0,Number(stair.origin?.[2])||0);root.rotation.y=(Number(stair.direction)||0)*Math.PI/180;
     const materials=root.userData.stairMaterials||(root.userData.stairMaterials={tread:M(0x9b7857),riser:M(0x73563f),rail:M(0x5d5147)}),{tread,riser,rail}=materials;
     for(let i=0;i<n;i++){const y=rise*(i+.5)/n,z=run/2-run*(i+.5)/n,d=run/n*1.18;box(root,0,y,z,w,.11,d,tread);box(root,0,y-.075,z-d*.43,w,.15,.08,riser)}
     for(const side of [-1,1]){const x=side*(w/2+.055);box(root,x,rise/2+.48,0,.07,rise+.96,.07,rail);for(let i=0;i<=n;i++){const y=rise*i/n,z=run/2-run*i/n;box(root,x,y+.42,z,.055,.84,.055,rail)}}
     root.traverse(node=>{if(node.isMesh){node.castShadow=false;node.receiveShadow=false}});
     const a=lower?.rooms?.find(x=>x.id===stair.lowerRoomId),b=upper?.rooms?.find(x=>x.id===stair.upperRoomId),activeRoom=getActiveHouseRoomRecord(),activeKey=activeRoom?.roomStackId||activeRoom?.id,related=floorDisplayMode==='overview'?((a?.roomStackId||a?.id)===activeKey||(b?.roomStackId||b?.id)===activeKey):(a?.id===activeRoom?.id||b?.id===activeRoom?.id);
     root.visible=!!related&&(floorDisplayMode==='overview'||activeFloorId===stair.lowerFloorId||activeFloorId===stair.upperFloorId);
    }
   }
  function refreshHouseArchitecture(roomIds=null){
   if(Array.isArray(roomIds)&&roomIds.length){
    const affected=new Set(roomIds),activeElevation=Number(s.house?.floors?.find(f=>f.id===activeFloorId)?.elevation)||0;
    for(const roomId of affected){
     const floor=s.house?.floors?.find(f=>(f.rooms||[]).some(room=>room.id===roomId)),room=floor?.rooms?.find(item=>item.id===roomId),root=roomSceneRoots.get(roomId);
     if(!floor||!room||!root)continue;
     rebuildRoomArchitecture(root,roomId);
     syncHouseRoomVisibility();
    }
    for(const item of furnitureRegistry||[]){
     if(!affected.has(item.room))continue;
     const saved=s.placed?.find(entry=>entry.id===item.id);if(!saved)continue;
     item.room=saved.room||item.room;
     if(Number.isFinite(Number(saved.x)))item.group.position.x=Number(saved.x);
     if(Number.isFinite(Number(saved.y)))item.group.position.y=Number(saved.y)+floorElevationForRoom(item.room);
     if(Number.isFinite(Number(saved.z)))item.group.position.z=Number(saved.z);
     if(Number.isFinite(Number(saved.rotation)))item.group.rotation.y=Number(saved.rotation);
     if(saved.wallSide){item.wallSide=saved.wallSide;item.wallAxis=saved.wallSide==='back'||saved.wallSide==='front'?'x':'z'}
    }
    const activeRecord=getActiveHouseRoomRecord();
    if(activeRecord&&typeof roomBounds!=='undefined')Object.assign(roomBounds,window.ArdayHouseEditor.roomRect(activeRecord));
    syncCamera(1);return true;
   }
   const liveRoomIds=new Set((s.house?.floors||[]).flatMap(f=>(f.rooms||[]).map(r=>r.id)));
   for(const [id,root] of roomSceneRoots)if(!liveRoomIds.has(id)){root.parent?.remove(root);root.traverse(node=>{if(node.geometry)node.geometry.dispose?.()});roomSceneRoots.delete(id)}
   for(const floor of s.house?.floors||[])for(const room of floor.rooms||[]){
    let root=roomSceneRoots.get(room.id);
    if(!root){
     const colors={wallColor:room.wallColor??0xd5d1c9,floorColor:room.floorColor??0xc4a783};
     root=new T.Group();root.name='house-room-'+room.id;scene.add(root);
     roomShell(root,room.wallColor??colors.wallColor,room.floorColor??colors.floorColor,room.id);
     roomSceneRoots.set(room.id,root);rebuildRoomArchitecture(root,room.id);
    }else rebuildRoomArchitecture(root,room.id);
   }
   // Apply the same stacked-room visibility rules after a full rebuild.
   syncHouseRoomVisibility(false);
   for(const item of furnitureRegistry||[]){
    const saved=s.placed?.find(entry=>entry.id===item.id);if(!saved)continue;
    item.room=saved.room||item.room;
    if(Number.isFinite(Number(saved.x)))item.group.position.x=Number(saved.x);
    if(Number.isFinite(Number(saved.y)))item.group.position.y=Number(saved.y)+floorElevationForRoom(item.room);
    if(Number.isFinite(Number(saved.z)))item.group.position.z=Number(saved.z);
    if(Number.isFinite(Number(saved.rotation)))item.group.rotation.y=Number(saved.rotation);
    if(saved.wallSide){item.wallSide=saved.wallSide;item.wallAxis=saved.wallSide==='back'||saved.wallSide==='front'?'x':'z'}
   }
   syncHouseRoomVisibility();
   const activeRecord=getActiveHouseRoomRecord();
   if(activeRecord&&typeof roomBounds!=='undefined')Object.assign(roomBounds,window.ArdayHouseEditor.roomRect(activeRecord));
   rebuildStairScene();syncCamera(1);
  }
  // Three distinct interiors; only one room is visible at a time.
  const living=new T.Group();scene.add(living);roomShell(living,0xd5d1c9,0xc4a783,'living');
  const livingWindow=new T.Group();livingWindow.position.set(-2.75,0,-3.88);living.add(livingWindow);addWindowSun(living,livingWindow);
  const addWindowView=(windowGroup,centerY,width=2.1,height=1.85)=>{const view=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:outdoorTexture,toneMapped:false,side:T.DoubleSide}));view.position.set(0,centerY,.012);view.renderOrder=1;view.castShadow=false;view.receiveShadow=false;view.userData.windowScenery=true;windowGroup.add(view);};
  const addOpenCasementWindow=(windowGroup,frameMaterial,style='casement')=>{
   const width=2.2,height=1.95,cy=2.6,halfW=width/2,halfH=height/2;
   const trim=M(0x9a7655,.48),inner=M(0x806b55,.72);
   const glass=new T.MeshPhysicalMaterial({color:0xb9d2d4,roughness:.12,metalness:.08,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false});
   const pane=(x,y,w,h,z=.035,material=glass)=>{const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);mesh.position.set(x,y,z);mesh.renderOrder=2;mesh.castShadow=false;mesh.receiveShadow=false;windowGroup.add(mesh);return mesh};
   if(style==='french'){
    const frame=frameMaterial;
    box(windowGroup,0,cy-halfH,0,width+.14,.15,.17,frame);box(windowGroup,0,cy+halfH,0,width+.14,.15,.17,frame);
    for(const x of [-halfW-.02,halfW+.02])box(windowGroup,x,cy,0,.15,height+.14,.17,frame);
    pane(0,cy,width-.3,height-.3,.035);
    for(const x of [-.48,0,.48])box(windowGroup,x,cy,.09,.055,height-.25,.11,frame);
    for(const y of [cy-.57,cy,cy+.57])box(windowGroup,0,y,.09,width-.25,.055,.11,frame);
    box(windowGroup,0,cy-halfH-.055,.12,width+.22,.085,.24,trim);
    for(const x of [-.12,.12]){const handle=box(windowGroup,x,cy,.16,.025,.13,.035,M(0xb18b58,.42));handle.castShadow=false}
   }else if(style==='shoji'){
    const paper=new T.MeshStandardMaterial({color:0xf0e8d5,roughness:1,side:T.DoubleSide});
    box(windowGroup,0,cy-halfH,0,width+.12,.13,.15,frameMaterial);box(windowGroup,0,cy+halfH,0,width+.12,.13,.15,frameMaterial);
    for(const x of [-halfW-.02,halfW+.02])box(windowGroup,x,cy,0,.13,height+.12,.15,frameMaterial);
    pane(0,cy,width-.24,height-.24,.045,paper);
    for(let x=-.84;x<=.841;x+=.28)box(windowGroup,x,cy,.105,.045,height-.28,.075,frameMaterial);
    for(let y=cy-.72;y<=cy+.721;y+=.36)box(windowGroup,0,y,.105,width-.25,.045,.075,frameMaterial);
    box(windowGroup,0,cy-halfH-.045,.12,width+.2,.07,.23,trim);
   }else if(style==='industrial'){
    const steel=M(0x30383d,.38,.72);
    box(windowGroup,0,cy-halfH,0,width+.14,.13,.16,steel);box(windowGroup,0,cy+halfH,0,width+.14,.13,.16,steel);
    for(const x of [-halfW-.02,halfW+.02])box(windowGroup,x,cy,0,.13,height+.12,.16,steel);
    pane(0,cy,width-.28,height-.28,.035);
    for(const x of [-.72,0,.72])box(windowGroup,x,cy,.09,.055,height-.25,.11,steel);
    box(windowGroup,0,cy+.22,.09,width-.22,.045,.11,steel);
    box(windowGroup,0,cy-halfH-.055,.12,width+.22,.075,.25,steel);
    for(const x of [-.22,.22])box(windowGroup,x,cy,.15,.025,.13,.035,trim);
   }else if(style==='sliding'){
    const slim=matWindowFrame();
    box(windowGroup,0,cy-halfH,0,width+.12,.14,.19,frameMaterial);box(windowGroup,0,cy+halfH,0,width+.12,.12,.17,frameMaterial);
    for(const x of [-halfW-.02,halfW+.02])box(windowGroup,x,cy,0,.13,height+.12,.17,frameMaterial);
    pane(-.48,cy,.94,height-.3,.045);pane(.48,cy,.94,height-.3,.065);
    for(const x of [-.96,0,.96])box(windowGroup,x,cy,.11,.045,height-.24,.1,frameMaterial);
    box(windowGroup,0,cy-halfH+.08,.13,width-.2,.045,.12,trim);
    for(const x of [-.08,.08])box(windowGroup,x,cy,.17,.025,.12,.035,trim);
   }else{
    box(windowGroup,0,cy-halfH,0,width+.12,.14,.14,frameMaterial);
    box(windowGroup,0,cy+halfH,0,width+.12,.14,.14,frameMaterial);
    for(const x of [-halfW-.01,halfW+.01])box(windowGroup,x,cy,0,.14,height+.12,.14,frameMaterial);
    box(windowGroup,0,cy,-.012,width-.24,height-.24,.035,inner);
    const paneW=(width-.32)/2,paneH=height-.32;
    for(const side of [-1,1]){
     pane(side*(paneW/2+.025),cy,paneW,paneH,.025);
     for(const x of [-1,1])box(windowGroup,side*(paneW/2+.025)+x*(paneW/2),cy,.052,.035,paneH+.035,.035,frameMaterial);
     for(const y of [-1,1])box(windowGroup,side*(paneW/2+.025),cy+y*(paneH/2),.052,paneW+.035,.035,.035,frameMaterial);
    }
    box(windowGroup,0,cy,.065,.075,height-.22,.07,frameMaterial);
    box(windowGroup,0,cy,.066,width-.22,.075,.07,frameMaterial);
    box(windowGroup,0,cy-halfH-.055,.105,width+.22,.09,.25,trim);
    box(windowGroup,0,cy+halfH+.055,.045,width+.16,.07,.17,frameMaterial);
    for(const x of [-.18,.18]){const latch=box(windowGroup,x,cy,.105,.025,.11,.035,M(0xb18b58,.42));latch.castShadow=false;}
   }
   function matWindowFrame(){return frameMaterial}
  };
  addWindowView(livingWindow,2.6);addOpenCasementWindow(livingWindow,m.oak);
  addWindowDressing(livingWindow,2.1,1.85,0xc7b7a4,2.6);
  const sofa=new T.Group(),table=new T.Group(),desk=new T.Group();living.add(sofa,table,desk);
  // Bedroom shell is intentionally empty; all movable furnishings are shop items.
  const bedroom=new T.Group();scene.add(bedroom);roomShell(bedroom,0xd0d1d0,0xb99b83,'bedroom');
  const bedroomWindow=new T.Group();bedroomWindow.position.set(-2.8,0,-3.88);bedroom.add(bedroomWindow);addWindowSun(bedroom,bedroomWindow);
  addWindowView(bedroomWindow,2.6);addOpenCasementWindow(bedroomWindow,M(0x8a6e68),'shoji');
  addWindowDressing(bedroomWindow,2.1,1.85,0xb9a9a0,2.6);
  // Kitchen shell keeps its tiled backsplash; cabinets and appliances are purchased separately.
  const kitchen=new T.Group();scene.add(kitchen);roomShell(kitchen,0xd8d5ce,0xc0a487,'kitchen');
  const kitchenWindow=new T.Group();kitchenWindow.position.set(-2.8,0,-3.87);kitchen.add(kitchenWindow);addWindowSun(kitchen,kitchenWindow);
  addWindowView(kitchenWindow,2.6);addOpenCasementWindow(kitchenWindow,M(0x9a7655),'sliding');
  addWindowDressing(kitchenWindow,2.1,1.85,0xd0c4b1,2.6);
  box(kitchen,0,1.12,-3.91,7.7,.55,.08,M(0xc98d6d));
  for(let x=-3.4;x<=3.4;x+=.48)for(let y=.88;y<=1.35;y+=.42)box(kitchen,x,y,-3.84,.43,.37,.035,M((Math.round((x+3.4)/.48)+Math.round(y*10))%3===0?0xe7b89b:0xd9a184));
  // All room doors are now instances of the same owned, movable furniture model.
  const hallScene=window.ArdayHallScene?.create(T,scene,M,box,{lowPower:isTouchDevice});if(!hallScene)throw new Error('Public hall scene failed to initialize');
  const hall=hallScene.group;hall.visible=false;
  const hallHomeButton=document.createElement('button');hallHomeButton.type='button';hallHomeButton.className='hotspot furniture-hotspot door-entry-hotspot hall-home-entry-hotspot';hallHomeButton.setAttribute('aria-label','返回居所');hallHomeButton.title='返回居所';hallHomeButton.onclick=()=>{if(!building&&!decorating)enterRoomFromDoor('living')};stage.appendChild(hallHomeButton);
  // Tiled bathroom shell; no sanitary fixtures are pre-installed.
  const bathroom=new T.Group();scene.add(bathroom);roomShell(bathroom,0xd7d8d4,0xb8b6aa,'bathroom');
  const bathroomTile=M(0xd9d7cf,.96);
  for(let x=-5.12;x<=5.12;x+=.34){box(bathroom,x,.66,-3.965,.31,1.18,.025,bathroomTile);box(bathroom,x,.66,3.965,.31,1.18,.025,bathroomTile)}
  for(let z=-3.8;z<=3.81;z+=.34){box(bathroom,-5.165,.66,z,.025,1.18,.31,bathroomTile);box(bathroom,5.165,.66,z,.025,1.18,.31,bathroomTile)}
  const bathroomAccent=M(0xb4b9b1,.9);box(bathroom,0,1.28,-3.94,10.3,.035,.035,bathroomAccent);box(bathroom,0,1.28,3.94,10.3,.035,.035,bathroomAccent);
  [living,bedroom,kitchen,bathroom].forEach(classifyStaticRoomShadows);
  [living,bedroom,kitchen,bathroom].forEach(root=>roomSceneRoots.set(root.userData.houseRoomId,root));
  kitchen.visible=false;bedroom.visible=false;bathroom.visible=false;
  // Chibi life-sim character: sculpted organic surfaces with the existing animation pivots.
  if(typeof window.ArdayCharacterModel?.create!=="function")throw new Error("Character model script did not load or failed to parse");
  window.ArdayCharacterModelError=null;
  const characterModel=window.ArdayCharacterModel.create(T,scene,stylizeCharacterMaterial);
  if(!characterModel){const detail=window.ArdayCharacterModelError?.message;throw new Error(detail?"Character model build failed: "+detail:"Character model create() returned null without an exception report");}
  const {person,rig,body,pelvis,spine,spineUpper,head,eyeGroups,arms,legs,bones,shadow}=characterModel;
  const positions={sofa:[-2.55,0,.32],table:[2.4,0,1],window:[-2.3,0,-1.5],outside:[3.8,0,2],rug:[0,0,1.5],shelf:[3.8,0,-2.3],desk:[3.1,0,-1.3],center:[0,0,1.7],kitchen:[.65,0,-.05],bed:[-.55,.86,-1.07]};
  let target=new T.Vector3(0,0,1.7),pose='idle',phase=0,last=performance.now(),lastDraw=0,lastHotspotUpdate=0;
  let activeActivity='idle',activityFacing=person.rotation.y,idleNextMove=performance.now()+900,idleWalkStartedAt=0,idleNextGesture=performance.now()+4200,idleGestureUntil=0,basePose='idle',walkRoute=[],walkIndex=0,walkPauseUntil=0,lastBlink=performance.now()+2600,wakeStartedAt=0,wakeLookAt=0,seatedHeight=0,activityTargetY=0,activityScaleY=1,wakeExitTarget=null,wakeExitLanding=false;
   let chatSeatRoam=null,stairTraversal=null;
  let roomMode='living',activeFloorId=s.house?.floors?.[0]?.id||'floor-1',floorDisplayMode='overview',ceilingDisplayMode='show',theta=.68,phi=1.08,radius=13.4,targetTheta=.68,targetPhi=1.08,targetRadius=13.4,cameraTarget=new T.Vector3(0,1,0),hallCameraOffset=new T.Vector3();
  function houseCameraBounds(){
   const floors=floorDisplayMode==='overview'?(s.house?.floors||[]):(s.house?.floors||[]).filter(f=>f.id===activeFloorId),entries=[];
   const selected=building?getActiveHouseRoomRecord():null;
   for(const floor of floors){const rooms=selected?[...(floor.id===selected.floorId?[selected]:[])]:floor.rooms||[];for(const room of rooms){const bounds=window.ArdayHouseEditor?.roomRect?.(room);if(bounds)entries.push({bounds,minY:Number(floor.elevation)||0,maxY:(Number(floor.elevation)||0)+(Number(floor.wallHeight)||4.8)})}}
   if(!entries.length)return null;
   return {minX:Math.min(...entries.map(x=>x.bounds.minX)),maxX:Math.max(...entries.map(x=>x.bounds.maxX)),minZ:Math.min(...entries.map(x=>x.bounds.minZ)),maxZ:Math.max(...entries.map(x=>x.bounds.maxZ)),minY:Math.min(...entries.map(x=>x.minY)),maxY:Math.max(...entries.map(x=>x.maxY))};
  }
  function houseCameraMaxRadius(){const b=houseCameraBounds();return b?Math.max(21,Math.hypot(b.maxX-b.minX,b.maxZ-b.minZ,b.maxY-b.minY)*1.25):21}
  function fitCameraToHouse(){
   if(roomMode==='hall')return false;
   const b=houseCameraBounds();if(!b)return false;
   const width=b.maxX-b.minX,depth=b.maxZ-b.minZ,height=b.maxY-b.minY,verticalFov=(camera.fov||40)*Math.PI/180,horizontalFov=2*Math.atan(Math.tan(verticalFov/2)*Math.max(.1,camera.aspect||1));
   const distance=Math.max(width/(2*Math.tan(horizontalFov/2)),depth/(2*Math.tan(verticalFov/2)),height/(2*Math.tan(verticalFov/2)))*1.22;
   cameraTarget.set((b.minX+b.maxX)/2,(b.minY+b.maxY)/2,(b.minZ+b.maxZ)/2);targetRadius=Math.max(7.2,distance);applyCamera();syncCamera(1);return true;
  }
  function applyCamera(){targetPhi=Math.max(roomMode==='hall'?.78:.48,Math.min(roomMode==='hall'?1.48:1.42,targetPhi));targetRadius=roomMode==='hall'?Math.max(28,Math.min(175,targetRadius)):Math.max(7.2,Math.min(houseCameraMaxRadius(),targetRadius))}
  function syncCamera(dt=1){const ease=1-Math.exp(-dt*13);theta+=(targetTheta-theta)*ease;phi+=(targetPhi-phi)*ease;radius+=(targetRadius-radius)*ease;camera.position.set(cameraTarget.x+radius*Math.sin(phi)*Math.sin(theta),cameraTarget.y+radius*Math.cos(phi),cameraTarget.z+radius*Math.sin(phi)*Math.cos(theta));camera.lookAt(cameraTarget);
   if(roomMode!=='hall'){
    syncHouseRoomVisibility(false);
    for(const root of roomSceneRoots.values()){
     if(!root.visible||!root.userData.wallVisibilityRecords)continue;
     root.updateMatrixWorld(true);
     const localCamera=root.worldToLocal(camera.position.clone()),cameraPoint=[localCamera.x,localCamera.y,localCamera.z];
     for(const entry of root.userData.wallVisibilityRecords){
      const visible=window.ArdayHouseData.shouldShowWall(entry.record,cameraPoint,.04);
      entry.container.visible=true;
      for(const mesh of entry.meshes||[])mesh.visible=visible;
     }
    }
   }else syncHouseRoomVisibility();
  }
  function setActiveFloor(floorId,mode='overview'){
   const floor=s.house?.floors?.find(item=>item.id===floorId);if(!floor)return false;
   const matching=getActiveHouseRoomRecord(floorId);
   if(!matching&&roomMode!=='hall')return false;
   stairTraversal=null;activeFloorId=floorId;floorDisplayMode=mode==='overview'?'overview':'play';
   const elevation=Number(floor.elevation)||0;if(roomMode!=='hall'){person.position.y=elevation;target.y=elevation;activityTargetY=elevation;cameraTarget.y=elevation+1}
   syncHouseRoomVisibility();
   rebuildStairScene();invalidateShadowMap();syncCamera(1);return true;
  }
  function setFloorDisplayMode(mode='play'){
   floorDisplayMode=mode==='overview'?'overview':'play';syncHouseRoomVisibility();rebuildStairScene();invalidateShadowMap();syncCamera(1);updateResizeHandles();return true;
  }
  function setCeilingDisplayMode(mode='hidden'){
   ceilingDisplayMode=mode==='show'?'show':'hidden';
   for(const root of roomSceneRoots.values())if(root.userData.ceilingMesh)root.userData.ceilingMesh.visible=root.visible&&root.userData.houseFloorId===activeFloorId&&ceilingDisplayMode==='show';
   return ceilingDisplayMode;
  }
  function climbStair(stairId,direction='up'){
   const route=arday3D?.houseEditor?.traverseStair?.(stairId,direction);if(!route?.ok)return false;
   const stair=route.stair,run=Math.max(2.4,Number(stair.run)||3.6),start=route.start,end=route.target,fromY=start[1],toY=end[1],startX=start[0],startZ=start[2],endX=end[0],endZ=end[2];
   if(!setActiveFloor(route.floorId))return false;
   person.visible=true;person.position.set(startX,fromY,startZ);target.set(endX,toY,endZ);
   stairTraversal={startX,startZ,endX,endZ,fromY,toY,run};
   pose='walk';basePose='idle';activeActivity='stairs';activityTargetY=toY;walkRoute=[];walkIndex=0;return true;
  }
  function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
  const furnitureRegistry=[];
  // Bridge the scene-local registry to the outer interaction-menu module without leaking the array.
  window.ArdayGetFurnitureHotspot=(id)=>{const item=furnitureRegistry.find(entry=>String(entry.id)===String(id));if(!item?.button)return null;item.button.__furnitureItem=item;return item.button};
  // Use the actual inner faces of all four room walls; previous bounds left 20–33 cm unusable margins.
  const roomBounds={minX:-3.34,maxX:3.34,minZ:-3.34,maxZ:3.34};
  function getWallAxisCenter(roomId,side,roomRecord=null){
   const room=roomRecord||s.house?.floors?.flatMap(f=>f.rooms||[]).find(record=>record.id===roomId),bounds=room?window.ArdayHouseEditor.roomRect(room):roomBounds,floor=s.house?.floors?.find(record=>record.rooms?.some(entry=>entry.id===roomId)),axis=side==='back'||side==='front'?0:1;
   const segments=(floor?.wallSegments||[]).filter(segment=>segment.roomId===roomId&&segment.legacySide===side&&!segment.suppressedByUser&&!segment.suppressedBySharedBoundary),values=segments.flatMap(segment=>[segment.start?.[axis],segment.end?.[axis]]).map(Number).filter(Number.isFinite);
   return values.length?(Math.min(...values)+Math.max(...values))/2:(axis===0?(bounds.minX+bounds.maxX)/2:(bounds.minZ+bounds.maxZ)/2);
  }
  function wallTransform(group,side,offset,y=0,roomId=null){
   const item=furnitureRegistry.find(entry=>entry.group===group)||s.placed?.find(entry=>entry.id===group.userData.furnitureKey),ownerRoom=item?.room||roomId||group.userData.roomKey,room=s.house?.floors?.flatMap(f=>f.rooms||[]).find(record=>record.id===ownerRoom),bounds=room?window.ArdayHouseEditor.roomRect(room):roomBounds;
   const width=item?.isDoor?1.24:(Number(item?.width)||Number(group.userData.furnitureWidth)||.35);
   if(side==='custom'){
    const floor=s.house?.floors?.find(entry=>entry.rooms?.some(room=>room.id===ownerRoom)),segment=(floor?.wallSegments||[]).find(entry=>entry.kind==='custom'&&(entry.sourceWallId===item?.wallSegmentId||entry.id===item?.wallSegmentId));
    if(segment){const a=segment.start,b=segment.end,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),ux=dx/(length||1),uz=dz/(length||1),cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2,limit=Math.max(0,length/2-width/2-.02),clamped=Math.max(-limit,Math.min(limit,Number(offset)||0)),nx=-uz,nz=ux,center=[Number(room?.origin?.[0])||0,Number(room?.origin?.[2])||0],sign=(center[0]-cx)*nx+(center[1]-cz)*nz>=0?1:-1,normalOffset=Number(segment.thickness||.2)/2+.11;group.position.set(cx+ux*clamped+nx*sign*normalOffset,y,cz+uz*clamped+nz*sign*normalOffset);group.rotation.y=Math.atan2(nx*sign,nz*sign);return}
   }
   const alongX=side==='back'||side==='front',half=(alongX?bounds.maxX-bounds.minX:bounds.maxZ-bounds.minZ)/2,center=getWallAxisCenter(ownerRoom,side,room),limit=Math.max(0,half-width/2-.02),clamped=Math.max(-limit,Math.min(limit,Number(offset)||0));
   if(side==='back'){group.position.set(center+clamped,y,bounds.minZ+.31);group.rotation.y=0}else if(side==='front'){group.position.set(center+clamped,y,bounds.maxZ-.31);group.rotation.y=Math.PI}else if(side==='left'){group.position.set(bounds.minX+.24,y,center+clamped);group.rotation.y=Math.PI/2}else if(side==='right'){group.position.set(bounds.maxX-.24,y,center+clamped);group.rotation.y=-Math.PI/2}
  }
  function isWallFaceVisible(roomGroup,side){return (roomGroup?.userData?.wallVisibilityRecords||[]).some(entry=>entry.side===side&&(entry.meshes||[]).some(mesh=>mesh.visible!==false))}
  function wallOffset(item){if(item.wallSide==='custom'){const floor=s.house?.floors?.find(entry=>entry.rooms?.some(room=>room.id===item.room)),segment=(floor?.wallSegments||[]).find(entry=>entry.kind==='custom'&&(entry.sourceWallId===item.wallSegmentId||entry.id===item.wallSegmentId));if(segment){const dx=segment.end[0]-segment.start[0],dz=segment.end[1]-segment.start[1],length=Math.hypot(dx,dz),ux=dx/(length||1),uz=dz/(length||1),cx=(segment.start[0]+segment.end[0])/2,cz=(segment.start[1]+segment.end[1])/2;return (item.group.position.x-cx)*ux+(item.group.position.z-cz)*uz}}const room=s.house?.floors?.flatMap(f=>f.rooms||[]).find(record=>record.id===item.room),center=getWallAxisCenter(item.room,item.wallSide,room);return item.wallSide==='back'||item.wallSide==='front'?item.group.position.x-center:item.group.position.z-center}
  function canPlaceOnWall(item,side,offset,wallSegmentId=null){
   // Validate the full wall-mounted object's span, not only its center.
   // Wall-mounted cabinets were previously allowed to overhang room edges.
   const alongBack=side==='back'||side==='front';
   const room=s.house?.floors?.flatMap(f=>f.rooms||[]).find(r=>r.id===item.room),bounds=room?window.ArdayHouseEditor.roomRect(room):roomBounds;
   const targetWallId=wallSegmentId||item.wallSegmentId,customSegment=side==='custom'?(s.house?.floors?.find(floor=>floor.rooms?.some(room=>room.id===item.room))?.wallSegments||[]).find(segment=>segment.roomId===item.room&&segment.kind==='custom'&&(segment.sourceWallId===targetWallId||segment.id===targetWallId)):null;if(side==='custom'&&!customSegment)return false;const wallHalf=(customSegment?Math.hypot(customSegment.end[0]-customSegment.start[0],customSegment.end[1]-customSegment.start[1]):(alongBack?(bounds.maxX-bounds.minX):(bounds.maxZ-bounds.minZ)))/2-.02;
   const width=item.isDoor?1.24:(Number(item.width)||.35);
   const half=width/2,limit=wallHalf-half;
   if(Math.abs(offset)>limit)return false;
   for(const other of furnitureRegistry){
    if(other===item||other.room!==item.room||!other.wallAxis||other.wallSide!==side||(side==='custom'&&other.wallSegmentId!==targetWallId))continue;
    const otherWidth=other.isDoor?1.24:(Number(other.width)||.35);
    const clearance=Math.max(0,(width+otherWidth)/2-.025);
    if(Math.abs(wallOffset(other)-offset)<clearance)return false;
   }
   return true;
  }
  function registerFurniture({id,name,room,group,width,depth,anchor=[0,0],action,wallAxis=null,wallSide=null,wallRange=4.5,record=null}){
   group.userData.furnitureKey=id;group.userData.roomKey=room;group.userData.furnitureWidth=width;
   const saved=record||s.placed?.find(item=>item.id===id);
   if(wallAxis){
    const side=saved?.wallSide||wallSide||(wallAxis==='x'?'back':'right');
    const roomRecord=s.house?.floors?.flatMap(f=>f.rooms||[]).find(record=>record.id===room),center=getWallAxisCenter(room,side,roomRecord);
    const offset=saved?.wallOffset??saved?.offset??saved?.position??(side==='back'||side==='front'?(Number(saved?.x??group.position.x)-center):(Number(saved?.z??group.position.z)-center));
    wallTransform(group,side,offset,saved?.y??group.position.y,room);wallSide=side;wallAxis=side==='custom'?'custom':side==='back'||side==='front'?'x':'z';
   }else if(saved){group.position.set(saved.x??0,saved.y??0,saved.z??0);group.rotation.y=saved.rotation||0}
   else{
    /* Position is restored from the canonical placed entity above. */
   }
   const item={id,name,room,group,width,depth,anchor,action,button:null,wallAxis,wallSide,wallRange,wallAnchorY:wallAxis?(anchor?.[1]??2.55)-group.position.y:0,isDoor:!!group.userData.isDoor};
   classifyFurnitureShadows(group,{name,width,depth,wallAxis});if(item.isDoor){const roomRecord=s.house?.floors?.flatMap(floor=>floor.rooms||[]).find(entry=>entry.id===room),stack=roomRecord?.roomStackId||roomRecord?.id||room,destination=String(saved?.destination||record?.destination||(stack==='living'?'hall':'living'));item.destination=destination;group.userData.roomTarget=destination;group.userData.doorFurniture=true;}
   const existing=document.querySelector('.spot-'+id);
   item.button=existing||document.createElement('button');
   if(!existing){
    item.button.className='hotspot furniture-hotspot spot-'+id;
    item.button.type='button';item.button.dataset.object=name;item.button.setAttribute('aria-label',name);
    item.button.textContent=id==='desk'?'✎':'▱';stage.appendChild(item.button);
   }
   /* Rebind on every scene rebuild: existing hotspot DOM nodes otherwise retain stale closures or no action. */
   item.button.onclick=()=>{if(building)return;if(decorating){selectFurniture(item);return}if(item.isDoor){const roomRecord=s.house?.floors?.flatMap(floor=>floor.rooms||[]).find(entry=>entry.id===item.room),stack=roomRecord?.roomStackId||roomRecord?.id||item.room;enterRoomFromDoor(item.destination||(stack==='living'?'hall':'living'));return}invokeFurnitureAction(item)};
   item.button.dataset.object=name;item.button.dataset.furnitureId=id;item.button.setAttribute('aria-label',name);
   // Door hotspots are the primary accessible click target in play mode; the 3D canvas is intentionally click-through.
   if(item.isDoor){item.button.classList.add('door-entry-hotspot');item.button.textContent='进入';item.button.setAttribute('aria-label',item.destination==='hall'?'进入游戏大厅':'进入相邻房间');}
   furnitureRegistry.push(item);return item;
  }
  function registerWallObject({id,name,room,group,axis,side,range,anchor,action}){
   group.userData.furnitureKey=id;group.userData.roomKey=room;group.userData.wallObject=true;
   let saved=s.placed?.find(item=>item.id===id);
   const savedSide=saved?.wallSide||side||'back';
   const roomRecord=s.house?.floors?.flatMap(floor=>floor.rooms||[]).find(record=>record.id===room);
   const wallCenter=getWallAxisCenter(room,savedSide,roomRecord),rawOffset=saved?.wallOffset??saved?.offset??saved?.position??(savedSide==='back'||savedSide==='front'?group.position.x-wallCenter:group.position.z-wallCenter);
   const bounds=roomRecord?window.ArdayHouseEditor.roomRect(roomRecord):roomBounds;
   const halfSpan=(savedSide==='back'||savedSide==='front'?bounds.maxX-bounds.minX:bounds.maxZ-bounds.minZ)/2;
   const objectWidth=id.includes('window')?2.2:Math.max(.1,Number(group.userData.furnitureWidth)||.35);group.userData.furnitureWidth=objectWidth;
   const offsetLimit=Math.max(0,halfSpan-objectWidth/2-.02);
   const initialOffset=Math.max(-offsetLimit,Math.min(offsetLimit,Number(rawOffset)||0));
   wallTransform(group,savedSide,initialOffset,saved?.y??group.position.y,room);
   // Built-in windows/doors need a canonical record before moveObject() is called.
   // The starter legacy window record has a different ID, so the editor previously
   // rejected the drag and the visual position reverted on reload.
   if(!saved){
    saved={id,name,room,kind:'scene',itemId:name,variant:'',wallSide:savedSide,wallOffset:initialOffset,
     x:group.position.x,y:group.position.y-floorElevationForRoom(room),z:group.position.z,rotation:group.rotation.y||0,width:0,depth:0};
    s.placed=s.placed||[];s.placed.push(saved);
   }else{
    saved.wallSide=savedSide;
   }
   if(savedSide==='custom')saved.wallSegmentId=saved.wallSegmentId||saved.wallId||null;
   saved.wallOffset=initialOffset;saved.width=objectWidth;saved.depth=.2;
   // The movable window group is an anchor; its visible frame is built 1.625m above it.
   // Persist that local bottom offset so wall openings follow the rendered frame vertically.
   saved.openingSillOffset=1.625;saved.openingHeight=1.95;
   saved.x=group.position.x;saved.z=group.position.z;
   const button=document.createElement('button');button.className='hotspot furniture-hotspot wall-hotspot spot-'+id;button.type='button';button.textContent=id.includes('door')?'门':'窗';button.setAttribute('aria-label',name);button.dataset.object=name;button.dataset.furnitureId=id;stage.appendChild(button);
   const item={id,name,room,group,button,wallAxis:savedSide==='custom'?'custom':savedSide==='back'||savedSide==='front'?'x':'z',wallSide:savedSide,wallSegmentId:saved?.wallSegmentId||null,wallNormal:saved?.wallNormal||null,wallRange:range,anchor:anchor||[0,0],action,width:objectWidth,depth:.2,wallAnchorY:(anchor?.[1]??2.55)-group.position.y};
   classifyFurnitureShadows(group,{name,width:0,depth:0,wallAxis:true});
   button.onclick=()=>{if(building)return;if(decorating)selectFurniture(item);else invokeFurnitureAction(item)};
   furnitureRegistry.push(item);return item;
  }
  const furnitureHotspots=[];
  function enterRoomFromDoor(mode){
   if(mode!=='hall'&&mode!=='living'&&privateRoomKeys.includes(mode)&&!s.roomUnlocks?.[mode]){toast('房间尚未解锁');return}
   stage.classList.remove('calendar-mode','kitchen-mode','bedroom-mode','bathroom-mode','hall-mode');
   if(mode==='hall'){stage.classList.add('hall-mode');person.position.set(hallScene.spawn.x,0,hallScene.spawn.z);target.copy(person.position);hallCameraOffset.set(0,0,0);activeActivity='idle';}else if(roomMode==='hall'){person.position.set(-4.25,0,0);target.copy(person.position);}
   else{
    if(mode==='kitchen')stage.classList.add('kitchen-mode');
    if(mode==='bedroom')stage.classList.add('bedroom-mode');
    if(mode==='bathroom')stage.classList.add('bathroom-mode');
    if(roomMode==='hall'){person.position.set(-4.25,0,0);target.copy(person.position);}
   }
   closeFurnitureActions();
   $('drawer').classList.remove('open','profile-expanded','furniture-drawer');
   $('drawer').querySelector('.furniture-close')?.remove();
   document.querySelectorAll('.tool').forEach(b=>b.classList.remove('active'));
   updateArday3D();
  }
  // The outdoor view is part of each movable window assembly.
  // The back wall remains solid behind it; no dynamic wall cut-outs are used.
  const wallObjects=[
   registerWallObject({id:'living-window',name:'客厅窗户',room:'living',group:livingWindow,axis:'x',side:'back',range:2.8,anchor:[0,2.65],action:()=>openFurnitureActions('window','living-window')}),
   registerWallObject({id:'bedroom-window',name:'卧室窗户',room:'bedroom',group:bedroomWindow,axis:'x',side:'back',range:2.8,anchor:[0,2.65],action:()=>openFurnitureActions('window','bedroom-window')}),
   registerWallObject({id:'kitchen-window',name:'厨房窗户',room:'kitchen',group:kitchenWindow,axis:'x',side:'back',range:2.8,anchor:[0,2.65],action:()=>openFurnitureActions('window','kitchen-window')}),
  ];
  const furnitureModelAliases=window.ArdayFurnitureCatalog.modelAliases;
  const furnitureModelBuilder=window.ArdayFurnitureModels.create({
   T,getRoomMode:()=>roomMode,getFurnitureParent:roomId=>roomSceneRoots.has(roomId)?scene:null,rooms:{bedroom,kitchen,bathroom,living},furnitureModelAliases,
   stylizeMaterial:stylizeFurnitureMaterial,recolorFurniture,createPainterTexture,applyPainterMap,roomWallMap,
   openFurnitureActions,openKitchenPanel,document,addWindowSun,addWindowView,addOpenCasementWindow,addWindowDressing,toast
  });
  function disposeFurnitureResources(root){
   if(!root)return;invalidateShadowMap();
   const geometries=new Set(),materials=new Set();
   root.traverse(object=>{
    if(object.geometry&&!geometries.has(object.geometry)){geometries.add(object.geometry);object.geometry.dispose?.()}
    if(object.userData?.inkOutline||object.userData?.inkDetail)return;
    const list=Array.isArray(object.material)?object.material:[object.material];
    list.forEach(material=>{if(material&&!materials.has(material)){materials.add(material);material.dispose?.()}});
   });
  }
  function createOwnedFurniture(name,record=null){
   const model=furnitureModelBuilder.build(name,record);
   if(!model)return null;
   const {variant,modelName,room,parent,id,group,restoring,width:initialWidth,depth:initialDepth,height,surfaceType:initialSurfaceType,surfaceY:initialSurfaceY,supportId:initialSupportId,wallAxis,wallSide,anchor}=model;
   let width=initialWidth,depth=initialDepth,surfaceType=initialSurfaceType,surfaceY=initialSurfaceY,supportId=initialSupportId,action=model.action;
   let modelMeshCount=0;
   group.traverse(object=>{if(object.isMesh){modelMeshCount++;object.visible=true;object.frustumCulled=false;object.castShadow=true;object.receiveShadow=true;if(object.material){object.material.visible=true;object.material.side=T.DoubleSide}}});
   if(modelMeshCount<2){disposeFurnitureResources(group);parent.remove(group);toast(name+'的3D模型没有正确生成，请重试');console.error('Furniture model incomplete',name,modelMeshCount);return null}
   applyInkOutlines(group);
   group.visible=true;group.updateMatrixWorld(true);
   const isPreparedFood=name.startsWith('成品食物·'),defaultWallY=wallAxis?(modelName==='门'?.05:2.65):0;let x=record?.x??0,z=record?.z??0,y=record?.y??defaultWallY,rotation=record?.rotation||0;
   // Wall cabinets are modeled around their local origin; legacy saves stored them at floor height.
   if(modelName==='吊柜'&&(!Number.isFinite(y)||y<1.6))y=2.65;if(modelName==='壁灯'&&(!Number.isFinite(y)||y<2.5))y=3.15;if(modelName==='吊灯'&&(!Number.isFinite(y)||y<4))y=4.45;
   if(record?.supportId&&!isPreparedFood){const savedSupport=s.placed?.find(it=>it.id===record.supportId),support=furnitureRegistry.find(it=>it.id===record.supportId);if(savedSupport?.modelName==='地毯'||support?.surfaceType==='rug'){supportId=null;y=0}else if(support&&support.surfaceType==='table'){supportId=support.id;y=record.y??(support.group.position.y+support.surfaceY)}else{supportId=null;y=0}}
   if(modelName==='壁画'){x=record?.x??-2.1;z=-3.78;y=record?.y??1.9}
   if(!wallAxis&&surfaceType==='floor'&&modelName!=='地毯'&&modelName!=='卧室地毯')addContactShadow(group,width,depth);
   if(modelName==='台灯'||modelName==='壁灯'||modelName==='吊灯'||modelName==='落地灯'){const isCeiling=modelName==='吊灯',isFloor=modelName==='落地灯',lampPoint=new T.PointLight(0xffd39a,isCeiling?2.5:isFloor?1.8:1.05,isCeiling?8.5:isFloor?7:4.8,1.8);lampPoint.position.set(isFloor&&variant==='黄铜弧形'?.47:0,isCeiling?-.56:isFloor?1.48:modelName==='台灯'?.72:-.02,isCeiling?0:modelName==='壁灯'?.24:0);lampPoint.castShadow=false;group.add(lampPoint);const enabled=record?.lightOn!==false,bulb=new T.Mesh(new T.SphereGeometry(isCeiling?.105:.075,16,12),new T.MeshStandardMaterial({color:enabled?0xffe4b5:0x786f63,emissive:enabled?0x8d5422:0x000000,emissiveIntensity:enabled?.55:0,roughness:.28,metalness:.05}));bulb.position.copy(lampPoint.position);group.add(bulb);const glow=new T.Sprite(new T.SpriteMaterial({map:lampGlowTexture,color:0xffdfae,transparent:true,opacity:enabled?.30:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));glow.position.copy(lampPoint.position);glow.scale.set(isCeiling?1.15:.82,isCeiling?1.15:.82,1);glow.visible=enabled;group.add(glow);practicalLights.push({light:lampPoint,base:lampPoint.intensity,enabled,bulb,glow,group,room});group.userData.lampLight=lampPoint;group.userData.lampBulb=bulb;action=()=>{const item=furnitureRegistry.find(x=>x.group===group);if(!item)return;item.lightOn=!item.lightOn;const light=practicalLights.find(x=>x.light===lampPoint);if(light){light.enabled=item.lightOn;if(light.glow)light.glow.visible=item.lightOn}updateDaylight(true);persistFurniture(item);toast(item.name+(item.lightOn?'已开启':'已关闭'))}}
   group.position.set(x,y,z);group.rotation.y=rotation;
   const item=registerFurniture({id,name,room,group,width,depth,anchor:wallAxis?[0,anchor[1]]:anchor,action,wallAxis,wallSide,wallRange:4.5,record});
   // The sectional's L footprint is two convex seat areas, not its full rectangular envelope.
   if(modelName==='沙发'&&variant==='雾蓝绒布'){
    item.collisionParts=[
     [[-1.55,-.84],[1.55,-.84],[1.55,.22],[-1.55,.22]],
     [[.30,.18],[1.55,.18],[1.55,1.12],[.30,1.12]]
    ];
   }
   // Large foliage overhangs cabinets visually, but only the planter base occupies floor space.
   if(modelName==='棕榈树绿植'){
    const radius=variant==='龟背竹'?.43:.37,points=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8)*radius,Math.sin(i*Math.PI/8)*radius]);
    item.collisionParts=[points];
   }
   item.kind=record?.kind||(name.startsWith('成品食物·')?'food':'furniture');item.owned=item.kind!=='scene';item.expiresAt=Number(record?.expiresAt)||null;item.preparedBy=record?.preparedBy||null;
   if(modelName==='木鱼'){
    item.button.classList.add('furniture-hotspot-wooden-fish');
    item.button.textContent='敲';item.button.setAttribute('aria-label','敲击木鱼，获得随机人民币');
    Object.assign(item.button.style,{width:'64px',height:'64px',minWidth:'64px',minHeight:'64px',borderRadius:'50%',background:'rgba(244,232,211,.96)',border:'1px solid rgba(112,75,45,.68)',color:'#65452f',fontSize:'21px',fontWeight:'700',touchAction:'manipulation'});
    item.action=()=>tapWoodenFish(item);
   }if(group.userData.lampLight){item.lightOn=record?.lightOn!==false;const light=practicalLights.find(x=>x.light===group.userData.lampLight);if(light){light.enabled=item.lightOn;if(light.glow)light.glow.visible=item.lightOn}}item.wallAxis=wallAxis;item.wallSide=wallSide;item.wallRange=4.5;item.surfaceType=surfaceType;item.surfaceY=surfaceY;item.supportId=supportId;
   item.dyeMaterials=[];group.traverse(object=>{if(object.isMesh&&!object.userData.inkOutline&&object.material){const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(material=>{if(material?.userData?.dyeable&&!item.dyeMaterials.includes(material))item.dyeMaterials.push(material)})}});
   if(record?.dyeColor)item.dyeMaterials.forEach(material=>material.color.setHex(record.dyeColor));item.dyeColor=record?.dyeColor||null;
   if(restoring){
    if(wallAxis){const side=record.wallSide||wallSide||'back',offset=record.wallOffset??(side==='back'||side==='front'?(record.x??x):(record.z??z));wallTransform(group,side,offset,modelName==='吊柜'?y:(record.y??y));item.wallSide=side;item.wallAxis=side==='back'||side==='front'?'x':'z';item.wallAnchorY=(anchor?.[1]??2.55)-group.position.y}
    else{const legacyRugSupport=record.supportId&&s.placed?.some(it=>it.id===record.supportId&&it.name?.startsWith('地毯'));if(legacyRugSupport)item.supportId=null;group.position.set(record.x??x,legacyRugSupport?0:(record.y??y),record.z??z);group.rotation.y=record.rotation||0;if(Number.isFinite(Number(record.scale))&&Number(record.scale)>0){item.footprintScale=Number(record.scale);group.scale.setScalar(item.footprintScale);width*=item.footprintScale;depth*=item.footprintScale;item.width=width;item.depth=depth}}
   }
   else{
    const supports=surfaceType==='tabletop'||['电脑','捧花摆件'].includes(modelName)?furnitureRegistry.filter(it=>it.room===room&&it.surfaceType==='table').sort((a,b)=>b.width*b.depth-a.width*a.depth):[];
    let support=null;
    let placed=false;
    if(surfaceType==='ceiling'){group.position.set(0,4.45,0);placed=true;}
    else if(surfaceType==='tabletop'&&supports.length){
     // Validate against the usable top and objects already resting on that same
     // support. Nearby chairs and cabinet fronts must not block tabletop placement.
     for(const candidate of supports){
      support=candidate;
      const topW=Math.max(.2,Number(support.width)||.2),topD=Math.max(.2,Number(support.depth)||.2);
      const halfW=item.width/2,halfD=item.depth/2,edgeGap=.015,limitX=topW/2-halfW-edgeGap,limitZ=topD/2-halfD-edgeGap;
      if(limitX<-.001||limitZ<-.001)continue;
      // Try center first, then a regular grid and all four corners. The previous
      // single large step skipped valid positions on narrow desks and counters.
      const positions=[[0,0]],stepX=item.width+.035,stepZ=item.depth+.035;
      for(let oz=-limitZ;oz<=limitZ+.001;oz+=stepZ)for(let ox=-limitX;ox<=limitX+.001;ox+=stepX)positions.push([ox,oz]);
      for(const oz of [-limitZ,limitZ])for(const ox of [-limitX,limitX])positions.push([ox,oz]);
      const uniquePositions=positions.filter((point,index)=>positions.findIndex(p=>Math.abs(p[0]-point[0])<.01&&Math.abs(p[1]-point[1])<.01)===index);
      const co=Math.cos(support.group.rotation.y),si=Math.sin(support.group.rotation.y);
      for(const [ox,oz] of uniquePositions){
       const occupied=furnitureRegistry.some(other=>{
        if(other===item||other.id===support.id||other.room!==room||other.supportId!==support.id)return false;
        const dx=other.group.position.x-support.group.position.x,dz=other.group.position.z-support.group.position.z;
        const localX=dx*co-dz*si,localZ=dx*si+dz*co,relativeAngle=other.group.rotation.y-support.group.rotation.y;
        const otherHalfX=(Math.abs(Math.cos(relativeAngle))*other.width+Math.abs(Math.sin(relativeAngle))*other.depth)/2;
        const otherHalfZ=(Math.abs(Math.sin(relativeAngle))*other.width+Math.abs(Math.cos(relativeAngle))*other.depth)/2;
        return Math.abs(localX-ox)<halfW+otherHalfX+.06&&Math.abs(localZ-oz)<halfD+otherHalfZ+.06;
       });
       if(occupied)continue;
       const x=support.group.position.x+ox*co+oz*si,z=support.group.position.z-ox*si+oz*co;
       item.supportId=support.id;group.position.set(x,support.group.position.y+support.surfaceY+.015,z);group.rotation.y=support.group.rotation.y;
       placed=true;break;
      }
      if(placed)break;
     }
     // If every normal slot was rejected because a particular side table or
     // cabinet has a narrower top than the plate, fit the dish to the largest
     // available support instead of silently falling through to the floor.
     if(!placed&&supports.length){
      // If a second dish cannot fit at full size, progressively test smaller
      // footprints before giving up. This keeps several dishes on one table
      // without allowing them to overlap.
      const orderedSupports=supports.slice().sort((a,b)=>b.width*b.depth-a.width*a.depth);
      for(const candidate of orderedSupports){
       for(let fit=1;fit>=.62;fit=Math.round((fit-.04)*100)/100){
        const fittedWidth=item.width*fit,fittedDepth=item.depth*fit;
        const limitX=candidate.width/2-fittedWidth/2-.018,limitZ=candidate.depth/2-fittedDepth/2-.018;
        if(limitX<0||limitZ<0)continue;
        const stepX=fittedWidth+.025,stepZ=fittedDepth+.025,positions=[[0,0]];
        for(let oz=-limitZ;oz<=limitZ+.001;oz+=stepZ)for(let ox=-limitX;ox<=limitX+.001;ox+=stepX)positions.push([ox,oz]);
        for(const oz of [-limitZ,limitZ])for(const ox of [-limitX,limitX])positions.push([ox,oz]);
        const co=Math.cos(candidate.group.rotation.y),si=Math.sin(candidate.group.rotation.y);
        const unique=positions.filter((point,index)=>positions.findIndex(p=>Math.abs(p[0]-point[0])<.01&&Math.abs(p[1]-point[1])<.01)===index);
        for(const [ox,oz] of unique){
         const occupied=furnitureRegistry.some(other=>{
          if(other===item||other.id===candidate.id||other.room!==room||other.supportId!==candidate.id)return false;
          const dx=other.group.position.x-candidate.group.position.x,dz=other.group.position.z-candidate.group.position.z;
          const localX=dx*co-dz*si,localZ=dx*si+dz*co,da=other.group.rotation.y-candidate.group.rotation.y;
          const otherHalfX=(Math.abs(Math.cos(da))*other.width+Math.abs(Math.sin(da))*other.depth)/2;
          const otherHalfZ=(Math.abs(Math.sin(da))*other.width+Math.abs(Math.cos(da))*other.depth)/2;
          return Math.abs(localX-ox)<fittedWidth/2+otherHalfX+.012&&Math.abs(localZ-oz)<fittedDepth/2+otherHalfZ+.012;
         });
         if(occupied)continue;
         if(fit<.999){group.scale.setScalar(fit);item.width=fittedWidth;item.depth=fittedDepth;item.footprintScale=(item.footprintScale||1)*fit}
         item.supportId=candidate.id;
         group.position.set(candidate.group.position.x+ox*co+oz*si,candidate.group.position.y+candidate.surfaceY+.015,candidate.group.position.z-ox*si+oz*co);
         group.rotation.y=candidate.group.rotation.y;placed=true;break;
        }
        if(placed)break;
       }
       if(placed)break;
      }
     }
    }else{
     if(surfaceType==='tabletop'){item.supportId=null;group.position.y=0}
     const rug=furnitureRegistry.find(it=>it.room===room&&it.surfaceType==='rug');
     const rugSpots=surfaceType==='floor'&&name!=='地毯'?window.ArdayFurniturePlacement.rugCandidates(rug):[];
     const roomRecord=s.house?.floors?.flatMap(f=>f.rooms||[]).find(entry=>entry.id===room),outerBounds=roomRecord?window.ArdayHouseEditor.roomRect(roomRecord):roomBounds,placementBounds=roomRecord?{minX:outerBounds.minX+.26,maxX:outerBounds.maxX-.26,minZ:outerBounds.minZ+.28,maxZ:outerBounds.maxZ-.28}:outerBounds,centerX=(placementBounds.minX+placementBounds.maxX)/2,centerZ=(placementBounds.minZ+placementBounds.maxZ)/2,spreadX=Math.min(2.3,Math.max(.35,(placementBounds.maxX-placementBounds.minX)*.28)),spreadZ=Math.min(2.1,Math.max(.35,(placementBounds.maxZ-placementBounds.minZ)*.28));
     const fallbackSpots=modelName==='壁画'?[[centerX-spreadX,outerBounds.minZ+.18],[centerX,outerBounds.minZ+.18],[centerX+spreadX,outerBounds.minZ+.18]]:[[centerX,centerZ],[centerX-spreadX,centerZ],[centerX+spreadX,centerZ],[centerX,centerZ+spreadZ],[centerX,centerZ-spreadZ],[centerX-spreadX,centerZ-spreadZ],[centerX+spreadX,centerZ+spreadZ]];
     const candidates=wallAxis?fallbackSpots:[...rugSpots,...fallbackSpots];
     if(wallAxis){
      const wallFit=window.ArdayFurniturePlacement.scanWallPositions(item,['back','front','left','right'],canPlaceOnWall,.22,outerBounds);
      if(wallFit){wallTransform(group,wallFit.side,wallFit.offset,group.position.y);item.wallSide=wallFit.side;item.wallAxis=wallFit.side==='back'||wallFit.side==='front'?'x':'z';placed=true;}
     }else{
      for(const point of candidates){if(canPlaceFurniture(item,point[0],point[1],rotation)){group.position.x=point[0];group.position.z=point[1];placed=true;break}}
      if(!placed){const fit=window.ArdayFurniturePlacement.scanFloorPositions(item,furnitureRegistry,placementBounds,canPlaceFurniture,rotation);if(fit){group.position.set(fit.x,group.position.y,fit.z);group.rotation.y=fit.angle;placed=true;}}
     }
    }
    if(!placed&&surfaceType==='tabletop'){
     // A cooked dish or small prop remains placeable on the floor when every top is full.
     item.supportId=null;group.position.y=0;group.rotation.y=rotation;
     const rug=furnitureRegistry.find(it=>it.room===room&&it.surfaceType==='rug');
     const floorSpots=[...window.ArdayFurniturePlacement.rugCandidates(rug),[0,0],[-2.3,.2],[2.2,.2],[0,2.2],[0,-2.1],[-2,-2],[2,2]];
     for(const point of floorSpots){if(canPlaceFurniture(item,point[0],point[1],rotation)){group.position.x=point[0];group.position.z=point[1];placed=true;break}}
    }
    if(!placed&&record&&restoring){
     // A saved furniture record must never be discarded merely because current
     // collision rules cannot find a free slot. Legacy records often lack a
     // transform; use a deterministic fallback so the object remains visible.
     if(wallAxis){
      const side=record.wallSide||wallSide||'back';
      const offset=Number.isFinite(Number(record.wallOffset))?Number(record.wallOffset):0;
      wallTransform(group,side,offset,Number.isFinite(Number(record.y))?Number(record.y):defaultWallY);
      item.wallSide=side;item.wallAxis=side==='back'||side==='front'?'x':'z';
     }else{
      const fallbackSpots=[[-3.25,-2.75],[0,-2.75],[3.25,-2.75],[-3.25,0],[3.25,0],[-3.25,2.75],[0,2.75],[3.25,2.75],[0,0]];
      const available=fallbackSpots.find(point=>canPlaceFurniture(item,point[0],point[1],rotation));
      const chosen=available||fallbackSpots[0];
      group.position.set(chosen[0],group.position.y,chosen[1]);group.rotation.y=rotation;
     }
     placed=true;
     console.warn('[Arday furniture restore fallback]',{id,name,room});
    }
    if(!placed&&!restoring){
     item.pendingPlacement=true;item.pendingValid=false;item.supportId=null;
     const pendingRoom=s.house?.floors?.flatMap(f=>f.rooms||[]).find(entry=>entry.id===room),pendingBounds=pendingRoom?window.ArdayHouseEditor.roomRect(pendingRoom):roomBounds,pendingX=(pendingBounds.minX+pendingBounds.maxX)/2,pendingZ=(pendingBounds.minZ+pendingBounds.maxZ)/2;
     if(wallAxis){const side=wallSide||'back';wallTransform(group,side,0,defaultWallY,room);item.wallSide=side;item.wallAxis=side==='back'||side==='front'?'x':'z'}else group.position.set(pendingX,0,pendingZ);
     group.rotation.y=rotation;
    }
    else if(!placed){console.error('[Arday furniture restore failed]',{id,name,room,record});disposeFurnitureResources(group);parent.remove(group);item.button?.remove();furnitureRegistry.splice(furnitureRegistry.indexOf(item),1);return null}
   }
   const roomFloorElevation=floorElevationForRoom(room);group.position.y+=roomFloorElevation;
   s.placed=s.placed||[];
   if(!record&&!item.pendingPlacement)s.placed.push({id,name,room,kind:name.startsWith('成品食物·')?'food':'furniture',...(item.preparedBy?{preparedBy:item.preparedBy}:{}),x:group.position.x,y:group.position.y-roomFloorElevation,z:group.position.z,rotation:group.rotation.y,supportId:item.supportId||null,...(item.expiresAt?{expiresAt:item.expiresAt,createdAt:record?.createdAt||Date.now()}:{}) ,});
   applyInkOutlines(group);invalidateShadowMap();if(!item.pendingPlacement)persistFurniture(item);console.info('[Arday furniture]',name,'meshes:',modelMeshCount,'children:',group.children.length);return item;
  }
  const hotspotWorld=new T.Vector3();
  s.placed=s.placed||[];
  s.placed=s.placed.filter(item=>item?.id!=='arday-cream-walnut-sofa');
  // Keep saved door records intact; the canonical door setup below repairs missing defaults.
  const starterSceneNames=new Set(['吊灯']);
  const obsoleteStarterSceneNames=new Set(['茶几','植物','盆栽','冰箱','灶台','水槽']);
  const restoredFurnitureRecords=(s.placed||[]).filter(record=>record&&typeof record==='object'&&typeof record.name==='string'&&record.name!=='窗户'&&!['living-window','bedroom-window','kitchen-window'].includes(String(record.id))&&(record.kind!=='scene'||starterSceneNames.has(record.name)||record.name.startsWith('门')||!String(record.id||'').startsWith('scene-default-')||!obsoleteStarterSceneNames.has(record.name)));
  restoredFurnitureRecords.forEach(record=>createOwnedFurniture(record.name,record));
  // Resolve support relationships after every saved item exists. The old
  // one-pass restore silently detached tabletop objects when their table
  // appeared later in s.placed.
  restoredFurnitureRecords.forEach(record=>{
   if(!record.supportId)return;
   const item=furnitureRegistry.find(entry=>entry.id===record.id);
   if(!item)return;
   const support=furnitureRegistry.find(entry=>entry.id===record.supportId&&entry.room===item.room);
   if(support?.surfaceType==='table'){
    item.supportId=support.id;item.allowSupportOverlap=false;
    item.group.position.y=support.group.position.y+support.surfaceY+.015;
    persistFurniture(item);
   }else{
    item.supportId=null;item.allowSupportOverlap=false;item.group.position.y=0;
    persistFurniture(item);
   }
  });

  // One matching default door per room: living opens to the public hall; private rooms return to the living room.
  const defaultDoorRecords=[
   {id:'default-door-living',name:'默认室内木门',room:'living',kind:'furniture',itemId:'默认室内木门',variant:'标准胡桃木',destination:'hall',wallSide:'right',wallOffset:.45,x:3.36,y:0,z:.45},
   {id:'default-door-bedroom',name:'默认室内木门',room:'bedroom',kind:'furniture',itemId:'默认室内木门',variant:'标准胡桃木',destination:'living',wallSide:'right',wallOffset:.45,x:5.16,y:0,z:.45},
   {id:'default-door-kitchen',name:'默认室内木门',room:'kitchen',kind:'furniture',itemId:'默认室内木门',variant:'标准胡桃木',destination:'living',wallSide:'right',wallOffset:.45,x:5.16,y:0,z:.45},
   {id:'default-door-bathroom',name:'默认室内木门',room:'bathroom',kind:'furniture',itemId:'默认室内木门',variant:'标准胡桃木',destination:'living',wallSide:'right',wallOffset:.45,x:5.16,y:0,z:.45}
  ];
  // Keep the canonical interior doors present on every load. The previous
  // version gated creation behind a migration number while deleting legacy
  // door IDs unconditionally, leaving rooms without doors on later versions.
  let defaultDoorsChanged=(Number(s.defaultDoorSetupVersion)||0)<4;
  defaultDoorRecords.forEach(def=>{
   let record=s.placed.find(entry=>entry.id===def.id);
   if(!record)record=s.placed.find(entry=>entry.room===def.room&&entry.destination===def.destination&&typeof entry.name==='string'&&/门/.test(entry.name));
   if(!record){
    record={...def};s.placed.push(record);defaultDoorsChanged=true;
   }
   const before=JSON.stringify(record);
   record.name=def.name;record.kind='furniture';record.destination=def.destination;
   record.wallSide=record.wallSide||def.wallSide;record.wallOffset=Number.isFinite(Number(record.wallOffset))?Number(record.wallOffset):def.wallOffset;
   record.x=Number.isFinite(Number(record.x))?Number(record.x):def.x;record.y=Number.isFinite(Number(record.y))?Number(record.y):def.y;record.z=Number.isFinite(Number(record.z))?Number(record.z):def.z;
   if(JSON.stringify(record)!==before)defaultDoorsChanged=true;
   const existing=furnitureRegistry.find(entry=>entry.id===record.id);
   if(!existing)createOwnedFurniture(record.name,record);
  });
  if(defaultDoorsChanged){s.defaultDoorSetupVersion=3;save();}
  const furnitureCorners=(...args)=>window.ArdayFurniturePlacement.corners(...args);
  const rectsOverlap=(...args)=>window.ArdayFurniturePlacement.rectsOverlap(...args);
  function furniturePlacementBounds(roomId){const room=s.house?.floors?.flatMap(f=>f.rooms||[]).find(entry=>entry.id===roomId),outer=room?window.ArdayHouseEditor.roomRect(room):roomBounds;return room?{minX:outer.minX+.26,maxX:outer.maxX-.26,minZ:outer.minZ+.28,maxZ:outer.maxZ-.28}:outer}
  const canPlaceFurniture=(item,x,z,angle=item.group.rotation.y)=>window.ArdayFurniturePlacement.canPlaceFurniture(item,x,z,angle,furnitureRegistry,furniturePlacementBounds(item.room),canPlaceOnWall);
  // A support surface and everything resting on it form one placement unit.
  // Validate attached objects at their prospective transforms before moving
  // the parent, otherwise a clear tabletop can carry a lamp/computer through
  // a wall or into another piece of furniture.
  function canPlaceFurnitureWithSupports(item,x,z,angle=item.group.rotation.y,y=item.group.position.y){
   if(!canPlaceFurniture(item,x,z,angle))return false;
   const children=furnitureRegistry.filter(child=>child.supportId===item.id);
   if(!children.length)return true;
   const old={x:item.group.position.x,y:item.group.position.y,z:item.group.position.z,angle:item.group.rotation.y};
   const snapshots=children.map(child=>({child,x:child.group.position.x,y:child.group.position.y,z:child.group.position.z,angle:child.group.rotation.y}));
   const da=angle-old.angle,co=Math.cos(da),si=Math.sin(da),dy=y-old.y;
   item.group.position.set(x,y,z);item.group.rotation.y=angle;
   snapshots.forEach(({child,x:cx,z:cz})=>{
    const rx=cx-old.x,rz=cz-old.z;
    child.group.position.set(x+rx*co+rz*si,child.group.position.y+dy,z-rx*si+rz*co);
    child.group.rotation.y+=da;
   });
   const valid=snapshots.every(({child})=>canPlaceFurniture(child,child.group.position.x,child.group.position.z,child.group.rotation.y));
   item.group.position.set(old.x,old.y,old.z);item.group.rotation.y=old.angle;
   snapshots.forEach(({child,x:cx,y:cy,z:cz,angle:ca})=>{child.group.position.set(cx,cy,cz);child.group.rotation.y=ca});
   return valid;
  }
   function moveSupportedFurniture(parent,oldX,oldY,oldZ,oldAngle){
    const dx=parent.group.position.x-oldX,dz=parent.group.position.z-oldZ,dy=parent.group.position.y-oldY,da=parent.group.rotation.y-oldAngle;
    const co=Math.cos(da),si=Math.sin(da);
    furnitureRegistry.filter(child=>child.supportId===parent.id).forEach(child=>{
     const rx=child.group.position.x-oldX,rz=child.group.position.z-oldZ;
     child.group.position.x=parent.group.position.x+rx*co+rz*si;
     child.group.position.z=parent.group.position.z-rx*si+rz*co;
     child.group.position.y+=dy;child.group.rotation.y+=da;
    });
   }
   function persistSupportedChildren(parent){
    furnitureRegistry.filter(child=>child.supportId===parent.id).forEach(persistFurniture);
   }
   function findTabletopSnap(item,x,z){
    const candidates=furnitureRegistry.filter(other=>other.room===item.room&&other.surfaceType==='table');
    let best=null;
    for(const support of candidates){
     const dx=x-support.group.position.x,dz=z-support.group.position.z,co=Math.cos(support.group.rotation.y),si=Math.sin(support.group.rotation.y);
     const localX=dx*co-dz*si,localZ=dx*si+dz*co;
     const fit=Math.min(1,(support.width-.036)/item.width,(support.depth-.036)/item.depth);
     if(!Number.isFinite(fit)||fit<.62)continue;
     const itemWidth=item.width*fit,itemDepth=item.depth*fit;
     const limitX=support.width/2-itemWidth/2-.018,limitZ=support.depth/2-itemDepth/2-.018;
     if(limitX<0||limitZ<0)continue;
     const snapRange=.42;
     if(Math.abs(localX)>limitX+snapRange||Math.abs(localZ)>limitZ+snapRange)continue;
     const clampedX=Math.max(-limitX,Math.min(limitX,localX)),clampedZ=Math.max(-limitZ,Math.min(limitZ,localZ));
     const distance=Math.hypot(localX-clampedX,localZ-clampedZ);
     if(!best||distance<best.distance)best={support,x:support.group.position.x+clampedX*co+clampedZ*si,z:support.group.position.z-clampedX*si+clampedZ*co,distance,fit};
    }
    return best;
   }
function floorElevationForRoom(roomId){const floor=s.house?.floors?.find(f=>(f.rooms||[]).some(r=>r.id===roomId));return Number(floor?.elevation)||0}
  function persistFurniture(item){
   s.placed=s.placed||[];
   let saved=s.placed.find(x=>x.id===item.id);
   if(!saved){saved={id:item.id,name:item.name,room:item.room,kind:item.kind||(item.owned?'furniture':'scene'),itemId:item.kind==='furniture'?item.name.split('·')[0].trim():item.name,variant:item.kind==='furniture'?item.name.split('·').slice(1).join('·').trim():''};s.placed.push(saved)}
   Object.assign(saved,{name:item.name,room:item.room,...(item.expiresAt?{expiresAt:item.expiresAt}:{}),...(item.preparedBy?{preparedBy:item.preparedBy}:{}),itemId:item.kind==='furniture'?item.name.split('·')[0].trim():item.name,variant:item.kind==='furniture'?item.name.split('·').slice(1).join('·').trim():'',x:item.group.position.x,y:item.group.position.y-floorElevationForRoom(item.room),z:item.group.position.z,rotation:item.group.rotation.y,width:Number(item.width)||.3,depth:Number(item.depth)||.3,scale:item.footprintScale||1,supportId:item.supportId||null});
   if(item.dyeColor)saved.dyeColor=item.dyeColor;
   if(typeof item.lightOn==='boolean')saved.lightOn=item.lightOn;
   if(item.isDoor&&item.destination)saved.destination=item.destination;
   invalidateShadowMap();
   if(item.wallAxis){saved.wallSide=item.wallSide;saved.wallOffset=wallOffset(item);saved.wallSegmentId=item.wallSide==='custom'?item.wallSegmentId:null;saved.wallNormal=item.wallSide==='custom'&&Array.isArray(item.wallNormal)?item.wallNormal.slice(0,2):null}
   save();
  }
  function recycleDoor(item){
   if(!item?.isDoor||!item.owned)return;
   const stored=addInventoryItem(item.name,'furniture',item.id);
   s.placed=s.placed.filter(entry=>entry.id!==item.id);disposeFurnitureResources(item.group);item.group.parent?.remove(item.group);item.button?.remove();furnitureRegistry.splice(furnitureRegistry.indexOf(item),1);
   selectedFurniture=null;rotateFurnitureButton.disabled=true;removeFurnitureButton.disabled=true;refreshDyePalette();save();updateFurnitureHotspots();toast('门已收回背包');
  }
  function selectFurniture(item){const validItem=item&&item.group&&item.group.userData?item:null;selectedFurniture=validItem;rotateFurnitureButton.disabled=!validItem||!!validItem.wallAxis;removeFurnitureButton.disabled=!validItem?.owned;rotateFurnitureButton.hidden=!validItem;removeFurnitureButton.hidden=!validItem?.owned;refreshDyePalette();return !!validItem;}
  const rotateFurnitureButton=document.createElement('button');
  rotateFurnitureButton.type='button';rotateFurnitureButton.id='rotateFurnitureButton';rotateFurnitureButton.textContent='↻';rotateFurnitureButton.disabled=true;
  const removeFurnitureButton=document.createElement('button');removeFurnitureButton.type='button';removeFurnitureButton.id='removeFurnitureButton';removeFurnitureButton.textContent='⌫';removeFurnitureButton.disabled=true;removeFurnitureButton.setAttribute('aria-label','回收家具');
  removeFurnitureButton.onclick=()=>{const item=selectedFurniture;if(!item?.owned)return;const children=furnitureRegistry.filter(x=>x.supportId===item.id);children.forEach(child=>{if(child.owned){const saved=s.placed.find(x=>x.id===child.id);addInventoryItem(child.name,saved?.kind||'furniture',child.id);s.placed=s.placed.filter(x=>x.id!==child.id)}disposeFurnitureResources(child.group);child.group.parent?.remove(child.group);child.button?.remove();furnitureRegistry.splice(furnitureRegistry.indexOf(child),1)});const saved=s.placed.find(x=>x.id===item.id);addInventoryItem(item.name,saved?.kind||'furniture',item.id);s.placed=s.placed.filter(x=>x.id!==item.id);disposeFurnitureResources(item.group);item.group.parent?.remove(item.group);item.button?.remove();furnitureRegistry.splice(furnitureRegistry.indexOf(item),1);selectedFurniture=null;removeFurnitureButton.disabled=true;rotateFurnitureButton.disabled=true;refreshDyePalette();save();updateFurnitureHotspots()};
  const dyePalette=document.createElement('div');dyePalette.className='furniture-dye-palette';dyePalette.hidden=true;
  const dyeColors=[['燕麦','#c7ad8d'],['奶油','#e8dfcf'],['陶土','#ad6955'],['鼠尾草','#89917b'],['雾蓝','#71899a'],['石墨','#55565a'],['酒红','#80565a'],['暖灰','#a5a09a'],['橄榄','#777b55'],['浅粉','#d4aaa4'],['胡桃','#634b3d'],['象牙','#f2eadb'],['雾紫','#96899e'],['灰绿','#aab4a1'],['焦糖','#b77d4f'],['海盐','#a9c0c4'],['莓果','#985f70'],['深海','#40596d'],['麦芽','#d5bd91'],['黑咖','#403a35'],['珊瑚','#c98272'],['冰川','#d2dfe0']];
  function refreshDyePalette(){dyePalette.replaceChildren();const item=selectedFurniture;dyePalette.hidden=!(item?.owned&&item.dyeMaterials?.length);if(dyePalette.hidden)return;dyeColors.forEach(([name,color])=>{const b=document.createElement('button');b.type='button';b.className='dye-swatch';b.style.setProperty('--swatch',color);b.setAttribute('aria-label',name);b.title=name;b.setAttribute('aria-pressed',item.dyeColor===parseInt(color.slice(1),16));b.onclick=()=>{const hex=parseInt(color.slice(1),16);item.dyeMaterials.forEach(material=>material.color.setHex(hex));item.dyeColor=hex;const saved=s.placed.find(x=>x.id===item.id);if(saved)saved.dyeColor=hex;save();refreshDyePalette()};dyePalette.appendChild(b)})}
  rotateFurnitureButton.onclick=()=>{
   const item=selectedFurniture;if(!item){toast('请先选中一件家具');return}
   const next=item.group.rotation.y+Math.PI/12;
   if(!canPlaceFurnitureWithSupports(item,item.group.position.x,item.group.position.z,next,item.group.position.y)){toast('这个方向会超出房间或与其他家具碰撞');return}
   arday3D?.houseEditor?.beginGroup?.();
   const ox=item.group.position.x,oy=item.group.position.y,oz=item.group.position.z,oa=item.group.rotation.y;
   item.group.rotation.y=next;moveSupportedFurniture(item,ox,oy,oz,oa);
   const moved=arday3D?.houseEditor?.moveObject?.(item.id,{x:item.group.position.x,y:item.group.position.y,z:item.group.position.z,rotation:item.group.rotation.y,wallSide:item.wallSide,wallSegmentId:item.wallSide==='custom'?item.wallSegmentId:undefined,wallOffset:item.wallAxis?wallOffset(item):undefined});
   if(!moved?.ok){arday3D?.houseEditor?.cancelGroup?.();toast(moved?.reason||'家具位置无法保存');return}
   persistFurniture(item);persistSupportedChildren(item);arday3D?.houseEditor?.endGroup?.();updateFurnitureHotspots();advanceEditTutorial('decorate-furniture-rotated');
  };
  function projectDoorHitArea(group,button,rect){
   if(!group){button.style.visibility='hidden';return}
   group.updateWorldMatrix(true,true);
   const bounds=new T.Box3().setFromObject(group);
   if(bounds.isEmpty()){button.style.visibility='hidden';return}
   const points=[];
   for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const p=new T.Vector3(x,y,z).project(camera);
    if(p.z>=-1&&p.z<=1&&Math.abs(p.x)<=1.2&&Math.abs(p.y)<=1.2)points.push({x:(p.x+1)*.5*rect.width,y:(1-p.y)*.5*rect.height});
   }
   if(!points.length){button.style.visibility='hidden';return}
   const left=Math.max(0,Math.min(...points.map(p=>p.x))),top=Math.max(0,Math.min(...points.map(p=>p.y)));
   const right=Math.min(rect.width,Math.max(...points.map(p=>p.x))),bottom=Math.min(rect.height,Math.max(...points.map(p=>p.y)));
   if(right-left<2||bottom-top<2){button.style.visibility='hidden';return}
   const centerX=(left+right)/2,centerY=(top+bottom)/2,minWidth=button.classList.contains('hall-home-entry-hotspot')?54:32,minHeight=button.classList.contains('hall-home-entry-hotspot')?64:32;
   const width=Math.max(minWidth,right-left),height=Math.max(minHeight,bottom-top);
   button.style.left=Math.max(0,Math.min(rect.width-width,centerX-width/2))+'px';button.style.top=Math.max(0,Math.min(rect.height-height,centerY-height/2))+'px';button.style.width=width+'px';button.style.height=height+'px';
   button.style.right='auto';button.style.bottom='auto';button.style.transform='none';button.style.visibility='visible';
  }
  function updateFurnitureHotspots(){
   const now=performance.now();if(now-lastHotspotUpdate<33)return;lastHotspotUpdate=now;
   const rect=stage.getBoundingClientRect();
   if(roomMode==='hall'){
    furnitureRegistry.forEach(item=>{if(item.button)item.button.style.visibility='hidden'});
    projectDoorHitArea(hallScene.homePortal,hallHomeButton,rect);
    return;
   }
   hallHomeButton.style.visibility='hidden';
   for(const item of furnitureRegistry){
    const b=item.button;if(!b)continue;
    if(decorating||(!roomSceneRoots.get(item.room)?.visible&&item.room!==roomMode)||!item.group.visible){b.style.visibility='hidden';continue}
    if(item.isDoor){projectDoorHitArea(item.group,b,rect);continue}
    item.group.updateWorldMatrix(true,false);
    if(item.wallAxis){
     const wallY=item.group.position.y+(item.wallAnchorY??(item.anchor[1]||2.55));
     if(item.wallSide==='back')hotspotWorld.set(item.group.position.x,wallY,item.group.position.z+.12);
     else if(item.wallSide==='front')hotspotWorld.set(item.group.position.x,wallY,item.group.position.z-.12);
     else if(item.wallSide==='left')hotspotWorld.set(item.group.position.x+.12,wallY,item.group.position.z);
     else hotspotWorld.set(item.group.position.x-.12,wallY,item.group.position.z);
    }
    else{const a=item.anchor,co=Math.cos(item.group.rotation.y),si=Math.sin(item.group.rotation.y);hotspotWorld.set(item.group.position.x+a[0]*co+a[1]*si,item.group.position.y+(a[2]||1.05),item.group.position.z-a[0]*si+a[1]*co);}
    const p=hotspotWorld.project(camera);
    const visible=p.z>=-1&&p.z<=1&&Math.abs(p.x)<=1.08&&Math.abs(p.y)<=1.08;
    b.style.visibility=visible?'visible':'hidden';
    if(visible){
     b.style.left=((p.x+1)*.5*rect.width)+'px';b.style.top=((1-p.y)*.5*rect.height)+'px';
     b.style.right='auto';b.style.bottom='auto';b.style.transform='translate(-50%,-50%)';
    }
   }
  }
  const finishTextureCache=new Map(),finishMaterialCache=new Map();
  function finishTexture(id,type){
   const key=type+':'+id;if(finishTextureCache.has(key))return finishTextureCache.get(key);
   const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
   const ctx=canvas.getContext('2d');
   let seed=0;for(const ch of id)seed=(seed*31+ch.charCodeAt(0))>>>0;
   const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
   const line=(x1,y1,x2,y2,color,width=1)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()};
   if(type==='floor'){
    const palette={
     oak:['#c7a078','#b78b62','#d0aa80','#ad8059','#c39a70'],
     smoke:['#80624f','#96745c','#705744','#a18166','#88694f'],
     parquet:['#b58a61','#c39d72','#9d744f','#d0ad83','#aa805d']
    };
    const strokeBoard=(x,y,w,h,color,vertical=false)=>{
     ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
     ctx.strokeStyle='rgba(48,36,27,.24)';ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,w-2,h-2);
     ctx.strokeStyle='rgba(255,242,222,.20)';ctx.lineWidth=1;
     ctx.beginPath();ctx.moveTo(x+3,y+3);ctx.lineTo(x+w-3,y+3);ctx.stroke();
     for(let k=0;k<5;k++){
      const p=vertical?x+12+k*(w-24)/5:y+10+k*(h-20)/5;
      ctx.beginPath();
      if(vertical){ctx.moveTo(p,y+8);ctx.bezierCurveTo(p+(rand()-.5)*7,y+h*.34,p+(rand()-.5)*8,y+h*.7,p+(rand()-.5)*5,y+h-8)}
      else{ctx.moveTo(x+8,p);ctx.bezierCurveTo(x+w*.28,p+(rand()-.5)*5,x+w*.68,p+(rand()-.5)*7,x+w-8,p+(rand()-.5)*4)}
      ctx.strokeStyle=k===1?'rgba(61,42,29,.12)':'rgba(255,240,218,.075)';ctx.lineWidth=k===1?1.5:.9;ctx.stroke();
     }
     if(rand()>.58){ctx.beginPath();ctx.ellipse(x+w*(.25+rand()*.5),y+h*(.25+rand()*.5),vertical?2:14,vertical?12:2,rand()*.1,0,Math.PI*2);ctx.strokeStyle='rgba(57,39,27,.15)';ctx.lineWidth=1.2;ctx.stroke()}
    };
    if(id==='buy-floor-oak-plank'||id==='buy-floor-herringbone'){
     const colors=id==='buy-floor-oak-plank'?palette.oak:palette.smoke;
     if(id==='buy-floor-oak-plank'){
      const h=102.4;
      for(let row=0;row<5;row++){
       const y=row*h,offset=row%2?154:0;
       for(let x=-330+offset;x<650;x+=330)strokeBoard(x,y,328,h,colors[Math.floor(rand()*colors.length)]);
      }
     }else{
      const w=76,h=152;
      for(let y=-152;y<664;y+=h)for(let x=-152;x<664;x+=w*2){
       const verticalX=x+((Math.floor((y+152)/h)%2)*w);
       strokeBoard(verticalX,y,w,h,colors[Math.floor(rand()*colors.length)],true);
       strokeBoard(verticalX+w,y+h-w,w*2,w,colors[Math.floor(rand()*colors.length)]);
      }
      ctx.strokeStyle='rgba(40,30,24,.16)';ctx.lineWidth=2;
      for(let d=-512;d<1024;d+=304){ctx.beginPath();ctx.moveTo(d,0);ctx.lineTo(d+512,512);ctx.stroke()}
     }
    }else if(id==='buy-floor-parquet'){
     const size=256,colors=palette.parquet;
     for(let y=0;y<512;y+=size)for(let x=0;x<512;x+=size){
      const c=colors[Math.floor(rand()*colors.length)];ctx.fillStyle=c;ctx.fillRect(x+3,y+3,size-6,size-6);
      ctx.strokeStyle='rgba(57,39,26,.27)';ctx.lineWidth=3;ctx.strokeRect(x+12,y+12,size-24,size-24);
      ctx.strokeStyle='rgba(245,224,194,.40)';ctx.lineWidth=2;ctx.strokeRect(x+20,y+20,size-40,size-40);
      ctx.fillStyle=colors[Math.floor(rand()*colors.length)];
      ctx.beginPath();ctx.moveTo(x+30,y+30);ctx.lineTo(x+size-30,y+30);ctx.lineTo(x+size/2,y+size/2);ctx.closePath();ctx.fill();
      ctx.fillStyle=colors[Math.floor(rand()*colors.length)];
      ctx.beginPath();ctx.moveTo(x+size-30,y+30);ctx.lineTo(x+size-30,y+size-30);ctx.lineTo(x+size/2,y+size/2);ctx.closePath();ctx.fill();
      ctx.fillStyle=colors[Math.floor(rand()*colors.length)];
      ctx.beginPath();ctx.moveTo(x+size-30,y+size-30);ctx.lineTo(x+30,y+size-30);ctx.lineTo(x+size/2,y+size/2);ctx.closePath();ctx.fill();
      ctx.fillStyle=colors[Math.floor(rand()*colors.length)];
      ctx.beginPath();ctx.moveTo(x+30,y+size-30);ctx.lineTo(x+30,y+30);ctx.lineTo(x+size/2,y+size/2);ctx.closePath();ctx.fill();
      ctx.fillStyle='rgba(70,46,30,.18)';ctx.beginPath();ctx.arc(x+size/2,y+size/2,9,0,Math.PI*2);ctx.fill();
     }
    }else if(id==='buy-floor-marble'){
     ctx.fillStyle='#e8e0d4';ctx.fillRect(0,0,512,512);
     for(let y=0;y<512;y+=256)for(let x=0;x<512;x+=256){
      const g=ctx.createLinearGradient(x,y,x+256,y+256);g.addColorStop(0,'#eee8de');g.addColorStop(.48,rand()>.5?'#d8d0c5':'#e2d9cd');g.addColorStop(1,'#f0e9df');
      ctx.fillStyle=g;ctx.fillRect(x+3,y+3,250,250);
      ctx.strokeStyle='rgba(112,99,84,.16)';ctx.lineWidth=2;ctx.strokeRect(x+3,y+3,250,250);
      for(let v=0;v<3;v++){
       const offset=rand()*120-60;ctx.beginPath();ctx.moveTo(x-12,y+40+offset);
       ctx.bezierCurveTo(x+70,y+10+offset,x+125,y+190+offset,x+270,y+145+offset);
       ctx.strokeStyle=v===0?'rgba(126,115,102,.30)':v===1?'rgba(255,255,255,.62)':'rgba(170,155,137,.18)';
       ctx.lineWidth=v===0?3.2:v===1?1.5:1;ctx.stroke();
      }
      ctx.beginPath();ctx.moveTo(x+35,y+20);ctx.bezierCurveTo(x+85,y+80,x+60,y+115,x+118,y+158);ctx.strokeStyle='rgba(143,130,113,.17)';ctx.lineWidth=1.3;ctx.stroke();
     }
    }else if(id==='buy-floor-slate'){
     ctx.fillStyle='#59615f';ctx.fillRect(0,0,512,512);
     const slabs=[[0,0,252,250],[258,0,254,250],[0,256,252,256],[258,256,254,256]];
     slabs.forEach(([x,y,w,h],i)=>{
      const colors=['#68716e','#737976','#5e6765','#626b68'];ctx.fillStyle=colors[i];ctx.fillRect(x+4,y+4,w-8,h-8);
      ctx.fillStyle='rgba(255,255,255,.035)';ctx.fillRect(x+9,y+9,w-18,Math.max(10,h*.22));
      ctx.strokeStyle='rgba(24,31,30,.48)';ctx.lineWidth=4;ctx.strokeRect(x+4,y+4,w-8,h-8);
      for(let k=0;k<7;k++){ctx.beginPath();const yy=y+25+k*29;ctx.moveTo(x+18,yy);ctx.bezierCurveTo(x+w*.35,yy-5,x+w*.65,yy+5,x+w-18,yy+(rand()-.5)*8);ctx.strokeStyle='rgba(220,224,216,.055)';ctx.lineWidth=1.2;ctx.stroke()}
     });
    }else if(id==='buy-floor-checker'){
     const size=256;
     for(let y=0;y<512;y+=size)for(let x=0;x<512;x+=size){
      const dark=(x/size+y/size)%2===0;
      const base=dark?'#363b3c':'#e9e3d8',edge=dark?'#252a2b':'#c9c2b7';
      const g=ctx.createLinearGradient(x,y,x+size,y+size);g.addColorStop(0,base);g.addColorStop(1,edge);
      ctx.fillStyle=g;ctx.fillRect(x+2,y+2,size-4,size-4);
      ctx.strokeStyle=dark?'rgba(255,255,255,.13)':'rgba(77,68,59,.22)';ctx.lineWidth=2;ctx.strokeRect(x+8,y+8,size-16,size-16);
      ctx.strokeStyle=dark?'rgba(0,0,0,.2)':'rgba(255,255,255,.38)';ctx.lineWidth=1;ctx.strokeRect(x+14,y+14,size-28,size-28);
     }
    }else if(id==='buy-floor-concrete'){
     ctx.fillStyle='#aaa9a1';ctx.fillRect(0,0,512,512);
     for(let i=0;i<26;i++){
      const x=rand()*512,y=rand()*512,r=35+rand()*105;
      const g=ctx.createRadialGradient(x-r*.2,y-r*.25,4,x,y,r);
      g.addColorStop(0,rand()>.5?'rgba(239,235,225,.18)':'rgba(65,68,66,.075)');g.addColorStop(1,'rgba(140,140,132,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
     }
     ctx.save();ctx.translate(256,256);ctx.rotate(-.18);
     for(let y=-320;y<640;y+=24){ctx.beginPath();ctx.moveTo(-360,y);ctx.lineTo(360,y+rand()*5);ctx.strokeStyle='rgba(245,242,232,.075)';ctx.lineWidth=1.2;ctx.stroke()}
     ctx.restore();
     ctx.strokeStyle='rgba(72,72,68,.15)';ctx.lineWidth=2;ctx.strokeRect(4,4,504,504);
    }else if(id==='buy-floor-terrazzo'){
     ctx.fillStyle='#ded8cc';ctx.fillRect(0,0,512,512);
     const chips=['#8c9995','#b67f66','#e9e2d6','#6f7b7c','#c5a47e','#a6a092'];
     for(let i=0;i<118;i++){
      const x=rand()*512,y=rand()*512,w=3+rand()*14,h=3+rand()*12;
      ctx.save();ctx.translate(x,y);ctx.rotate(rand()*Math.PI);
      ctx.fillStyle=chips[Math.floor(rand()*chips.length)];ctx.beginPath();ctx.moveTo(-w,-h*.5);ctx.lineTo(-w*.3,-h);ctx.lineTo(w*.8,-h*.7);ctx.lineTo(w,h*.25);ctx.lineTo(w*.1,h);ctx.lineTo(-w*.8,h*.7);ctx.closePath();ctx.fill();ctx.restore();
     }
     ctx.strokeStyle='rgba(100,91,78,.12)';ctx.lineWidth=1;ctx.strokeRect(3,3,506,506);
    }else{
     ctx.fillStyle='#c8b99f';ctx.fillRect(0,0,512,512);
     for(let i=0;i<90;i++){const x=rand()*512,y=rand()*512,r=4+rand()*18;ctx.fillStyle=rand()>.5?'rgba(255,255,255,.08)':'rgba(70,55,39,.06)';ctx.beginPath();ctx.ellipse(x,y,r,r*.42,rand(),0,Math.PI*2);ctx.fill()}
    }
   }else{
    const backgrounds={'buy-wallpaper-warm-white':'#e9e2d7','buy-wallpaper-deepblue':'#34485b','buy-wallpaper-mist':'#aab2a7','buy-wallpaper-botanical':'#e6dfcf','buy-wallpaper-deco':'#d7c5aa','buy-wallpaper-wainscot':'#e8dfd0','buy-wallpaper-brick':'#b77f69','buy-wallpaper-floral':'#eee5d8','buy-wallpaper-stripe':'#e9e0d3'};
    ctx.fillStyle=backgrounds[id]||'#e9e2d7';ctx.fillRect(0,0,512,512);
    if(id==='buy-wallpaper-botanical'||id==='buy-wallpaper-floral'){
     const floral=id==='buy-wallpaper-floral';for(let y=-20;y<560;y+=floral?86:112)for(let x=-20;x<560;x+=floral?86:112){const cx=x+(Math.floor(y/86)%2)*42,cy=y;ctx.strokeStyle=floral?'#9a8974':'#71816b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx,cy+35);ctx.quadraticCurveTo(cx+12,cy+5,cx+4,cy-24);ctx.stroke();for(let a=0;a<4;a++){ctx.save();ctx.translate(cx+(a%2?12:-10),cy+24-a*13);ctx.rotate((a%2?1:-1)*.55);ctx.fillStyle=floral?'#bd9a91':'#8e9c7b';ctx.beginPath();ctx.ellipse(0,0,8,17,.3,0,Math.PI*2);ctx.fill();ctx.restore()}if(floral){ctx.fillStyle='#b68b59';ctx.beginPath();ctx.arc(cx+4,cy-24,5,0,Math.PI*2);ctx.fill()}}
    }else if(id==='buy-wallpaper-deco'){
     for(let y=0;y<512;y+=64){for(let x=0;x<512;x+=64){ctx.strokeStyle='rgba(118,85,55,.48)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y+64);ctx.quadraticCurveTo(x+32,y-8,x+64,y+64);ctx.stroke();ctx.fillStyle='rgba(184,145,95,.22)';ctx.fillRect(x+29,y+26,6,6)}}
    }else if(id==='buy-wallpaper-wainscot'){
     ctx.fillStyle='#b7a38a';ctx.fillRect(0,310,512,202);ctx.fillStyle='#d7c5ad';ctx.fillRect(0,300,512,12);for(let x=0;x<512;x+=128){ctx.strokeStyle='#8e7a63';ctx.lineWidth=5;ctx.strokeRect(x+8,328,112,164);ctx.strokeStyle='rgba(245,233,214,.7)';ctx.lineWidth=2;ctx.strokeRect(x+14,334,100,152)}ctx.fillStyle='#f0e6d7';ctx.fillRect(0,294,512,7);
    }else if(id==='buy-wallpaper-brick'){
     for(let y=0;y<512;y+=52){const off=(Math.floor(y/52)%2)*64;for(let x=-64;x<576;x+=128){ctx.fillStyle='rgba(245,224,205,.25)';ctx.fillRect(x+off+2,y+2,124,48);ctx.strokeStyle='rgba(91,58,48,.34)';ctx.lineWidth=3;ctx.strokeRect(x+off+2,y+2,124,48)}}
    }else if(id==='buy-wallpaper-stripe'){
     for(let x=0;x<512;x+=48){ctx.fillStyle='rgba(110,128,139,.18)';ctx.fillRect(x,0,18,512)}
    }else{
     for(let i=0;i<1900;i++){ctx.fillStyle=rand()>.5?'rgba(255,255,255,.035)':'rgba(60,50,40,.025)';ctx.fillRect(rand()*512,rand()*512,1+rand()*2,1+rand()*2)}
    }
   }
   const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;texture.wrapS=T.RepeatWrapping;texture.wrapT=T.RepeatWrapping;texture.repeat.set(type==='floor'?.72:2.5,type==='floor'?.72:1);texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy?.()||1);texture.needsUpdate=true;finishTextureCache.set(key,texture);return texture;
  }
  function finishMaterial(id,type,transparent=false){
   const key=type+':'+id+':'+(transparent?'t':'o');if(finishMaterialCache.has(key))return finishMaterialCache.get(key);
   const texture=finishTexture(id,type);const material=new T.MeshStandardMaterial({color:0xffffff,map:texture,bumpMap:type==='floor'?texture:null,bumpScale:type==='floor'?.0018:0,roughness:type==='floor'?.98:.96,metalness:0,side:T.DoubleSide,transparent,opacity:transparent?.22:1,depthWrite:!transparent});
   finishMaterialCache.set(key,material);return material;
  }
  function applyFloorToRoom(root,id){
   if(!root?.userData?.floorMesh)return;
   const material=finishMaterial(id||'buy-floor-oak-plank','floor');root.userData.floorMesh.traverse(node=>{if(node.isMesh){node.material=material;node.material.needsUpdate=true}});
   root.userData.floorMesh.userData.floorFinish=id||'buy-floor-oak-plank';
  }
  function applyWallpaperToRoom(root,id){
   const wallpaper=id||'buy-wallpaper-warm-white';
   (root.userData.wallMeshes||[]).forEach(mesh=>{
    const previous=mesh.material,transparent=!!previous?.transparent;
    mesh.material=finishMaterial(wallpaper,'wall',transparent);mesh.userData.wallpaperSurface=true;mesh.userData.wallpaperFinish=wallpaper;
    mesh.receiveShadow=true;
   });
   invalidateShadowMap();
  }
  function applySavedRoomFinishesToRoot(root,room){
   if(!root||!room)return false;
   const finishKey=room.roomStackId||room.id,finish=s.roomFinishes?.[finishKey]||s.roomFinishes?.[room.id]||null;
   if(!finish&&getActiveHouseRoomRecord()?.id!==room.id)return false;
   applyWallpaperToRoom(root,finish?.wallpaper||'buy-wallpaper-warm-white');
   applyFloorToRoom(root,finish?.floor||'buy-floor-oak-plank');
   invalidateShadowMap();return true;
  }
  function setRoom(mode){
   const requestedRoom=mode==='hall'?'hall':privateRoomKeys.includes(mode)?mode:'living';
   roomMode=privateRoomKeys.includes(requestedRoom)&&!s.roomUnlocks?.[requestedRoom]?'living':requestedRoom;
   syncHouseRoomVisibility();hall.visible=roomMode==='hall';
   if(roomMode==='hall'){
    furnitureRegistry.forEach(item=>{if(item.button)item.button.style.visibility='hidden'});
    scene.background.set(0x07111f);cameraTarget.set(person.position.x,6.2,person.position.z);hallCameraOffset.set(0,0,0);targetTheta=.72;targetPhi=1.22;targetRadius=92;applyCamera();updateDaylight(true);invalidateShadowMap();scene.background.set(0x07111f);return;
   }
   const root=getActiveHouseRoomRoot()||(roomMode==='bedroom'?bedroom:roomMode==='kitchen'?kitchen:roomMode==='bathroom'?bathroom:living),finish=s.roomFinishes?.[roomMode]||{};
   applyWallpaperToRoom(root,finish.wallpaper||'buy-wallpaper-warm-white');
   applyFloorToRoom(root,finish.floor||'buy-floor-oak-plank');
   const colors={living:0x343b46,bedroom:0x3b4654,kitchen:0x343b46,bathroom:0x3b4546};scene.background.set(colors[roomMode]);
   cameraTarget.set(0,(Number(s.house?.floors?.find(f=>f.id===activeFloorId)?.elevation)||0)+1,roomMode==='kitchen'?-1:roomMode==='bathroom'?-.35:0);updateDaylight(true);
   targetTheta=roomMode==='bedroom'?.55:roomMode==='kitchen'?.78:roomMode==='bathroom'?.72:.68;targetPhi=1.08;targetRadius=roomMode==='bedroom'?12.7:roomMode==='bathroom'?13.1:13.4;applyCamera();
  }
  const seatRaycaster=new T.Raycaster();
  function resolveSeatSurfaceY(item,fallback=.66){
   if(!item?.group)return fallback;
   const group=item.group;group.updateMatrixWorld(true);
   const halfWidth=Math.max(.14,Math.min(.38,(Number(item.width)||.8)*.22));
   const depth=Number(item.depth)||.8;
   const sampleZ=depth>1.35?[.04,.2]:[.02,Math.min(.18,depth*.2)];
   const heights=[];
   for(const x of [-halfWidth,0,halfWidth])for(const z of sampleZ){
    const origin=new T.Vector3(x,2.5,z).applyMatrix4(group.matrixWorld);
    seatRaycaster.set(origin,new T.Vector3(0,-1,0));
    const hit=seatRaycaster.intersectObject(group,true).find(entry=>entry.point.y>group.position.y+.16&&entry.point.y<group.position.y+1.2);
    if(hit)heights.push(hit.point.y);
   }
   if(heights.length){
    heights.sort((a,b)=>a-b);
    return heights[Math.floor((heights.length-1)/2)];
   }
   const name=String(item.name||'');
   if(/沙发|躺椅|懒人沙发/.test(name))return group.position.y+.62;
   if(/坐垫/.test(name))return group.position.y+.22;
   if(/脚凳/.test(name))return group.position.y+.48;
   if(/阅读椅/.test(name))return group.position.y+.72;
   if(/办公椅/.test(name))return group.position.y+.74;
   return group.position.y+fallback;
  }
  function updateActivity(a,anchorOverride,roomOverride,furnitureIdOverride){
   const act=normalizeActivity(a),meta=activityMeta[act]||{location:'center',pose:act==='idle'?'idle':'wave',anchor:'default'};
   activeActivity=act;wakeExitTarget=null;wakeExitLanding=false;
   if(roomMode==='hall'){person.visible=true;pose='idle';basePose='idle';walkRoute=[];walkIndex=0;walkPauseUntil=0;rig.rotation.set(0,0,0);rig.position.set(0,0,0);eyeGroups.forEach(g=>g.scale.y=1);return;}
   const requestedCharacterRoom=privateRoomKeys.includes(roomOverride)?roomOverride:null;const characterRoom=requestedCharacterRoom&&s.roomUnlocks?.[requestedCharacterRoom]?requestedCharacterRoom:(act==='sleep'&&s.roomUnlocks?.bedroom?'bedroom':'living');person.visible=characterRoom===roomMode;
   const anchor=anchorOverride||meta.anchor||'default';let p=positions[meta.location]||positions.center,faceAngle=person.rotation.y,poseOverride=null,sleepingOnLoftBed=false,seatFurniture=null,wakeExitPosition=null;
   const furniture=(predicate,room=characterRoom)=>furnitureRegistry.filter(it=>it.room===room&&predicate(it));
   const nearest=(items,origin)=>items.sort((a,b)=>Math.hypot(a.group.position.x-origin.x,a.group.position.z-origin.z)-Math.hypot(b.group.position.x-origin.x,b.group.position.z-origin.z))[0];
   const nearestSeat=(origin,room=characterRoom,maxDistance=2.6)=>{
   const seats=furniture(it=>['chair','cushion'].includes(furnitureKindForPlaced({name:it.name})),room).map(item=>{
    const dx=origin.x-item.group.position.x,dz=origin.z-item.group.position.z,distance=Math.hypot(dx,dz);
    const forwardX=Math.sin(item.group.rotation.y),forwardZ=Math.cos(item.group.rotation.y),alignment=distance>.001?(forwardX*dx+forwardZ*dz)/distance:1;
    return {item,distance,alignment,score:distance+(1-alignment)*.42};
   }).filter(entry=>entry.distance<=maxDistance).sort((a,b)=>a.score-b.score);
   return seats[0]?.item||null;
  };
   const faceToward=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
   const standInFront=(item,extra=.52)=>{const front=new T.Vector3(0,0,1).applyAxisAngle(new T.Vector3(0,1,0),item.group.rotation.y),distance=(Number(item.depth)||.8)/2+extra;p=[item.group.position.x+front.x*distance,0,item.group.position.z+front.z*distance];faceAngle=faceToward({x:p[0],z:p[2]},item.group.position)};
   if(anchor==='desk'){
    const sourceFurniture=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride)[0]:null;
    const computer=sourceFurniture?.name==='电脑'?sourceFurniture:sourceFurniture?.name.startsWith('书桌')?furniture(it=>it.name==='电脑'&&String(it.supportId)===String(sourceFurniture.id))[0]:furniture(it=>it.name==='电脑'&&it.supportId)[0];
    const desk=sourceFurniture?.name.startsWith('书桌')?sourceFurniture:(computer&&furniture(it=>it.id===computer.supportId)[0])||furniture(it=>it.name.startsWith('书桌'))[0];
    if(desk){const seat=nearestSeat(desk.group.position);
     if(seat){p=[seat.group.position.x,0,seat.group.position.z];faceAngle=faceToward(seat.group.position,desk.group.position);seatFurniture=seat}
     else{const offset=new T.Vector3(0,0,Math.max(.82,desk.depth/2+.48)).applyAxisAngle(new T.Vector3(0,1,0),desk.group.rotation.y);p=[desk.group.position.x+offset.x,0,desk.group.position.z+offset.z];faceAngle=faceToward({x:p[0],z:p[2]},desk.group.position);poseOverride='stand'}}
   }else if(anchor==='shelf'){
    const selected=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&/书架|书柜/.test(it.name))[0]:null;
    const shelf=selected||nearest(furniture(it=>/书架|书柜/.test(it.name),characterRoom),person.position);
    if(shelf){const seat=nearestSeat(shelf.group.position),offset=new T.Vector3(0,0,-(shelf.depth/2+.52)).applyAxisAngle(new T.Vector3(0,1,0),shelf.group.rotation.y);p=seat?[seat.group.position.x,0,seat.group.position.z]:[shelf.group.position.x+offset.x,0,shelf.group.position.z+offset.z];faceAngle=seat?faceToward(seat.group.position,shelf.group.position):faceToward({x:p[0],z:p[2]},shelf.group.position);if(seat)seatFurniture=seat;if(!seat)poseOverride='stand'}
   }else if(anchor==='sofa'){
    const selected=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='sofa')[0]:null;
    const sofa=selected||nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='sofa',characterRoom),person.position);
    if(sofa){const offset=new T.Vector3(0,0,-.08).applyAxisAngle(new T.Vector3(0,1,0),sofa.group.rotation.y);p=[sofa.group.position.x+offset.x,0,sofa.group.position.z+offset.z];faceAngle=sofa.group.rotation.y+Math.PI;seatFurniture=sofa}
   }else if(anchor==='table'){
    const selected=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&it.name.includes('餐桌'))[0]:null;
    const table=selected||nearest(furniture(it=>it.name.includes('餐桌'),characterRoom),person.position);
    if(table){const seat=nearestSeat(table.group.position);if(seat&&Math.hypot(seat.group.position.x-table.group.position.x,seat.group.position.z-table.group.position.z)<2.8){p=[seat.group.position.x,0,seat.group.position.z];faceAngle=faceToward(seat.group.position,table.group.position);seatFurniture=seat}else{const offset=new T.Vector3(0,0,-(table.depth/2+.48)).applyAxisAngle(new T.Vector3(0,1,0),table.group.rotation.y);p=[table.group.position.x+offset.x,0,table.group.position.z+offset.z];faceAngle=faceToward({x:p[0],z:p[2]},table.group.position);poseOverride='stand'}}
   }else if(anchor==='chair'){
    const selectedChair=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&['chair','cushion'].includes(furnitureKindForPlaced({name:it.name})),characterRoom)[0]:null;
    const chair=selectedChair||nearest(furniture(it=>['chair','cushion'].includes(furnitureKindForPlaced({name:it.name})),characterRoom),person.position);
    if(chair){p=[chair.group.position.x,0,chair.group.position.z];faceAngle=chair.group.rotation.y;seatFurniture=chair}
   }else if(anchor==='cushion'){
    const cushion=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='cushion',characterRoom)[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='cushion',characterRoom),person.position);
    if(cushion){p=[cushion.group.position.x,0,cushion.group.position.z];faceAngle=cushion.group.rotation.y;seatFurniture=cushion}
   }else if(anchor==='bouquet'){
    const bouquet=furniture(it=>it.name==='捧花摆件')[0];if(bouquet){p=[bouquet.group.position.x,0,bouquet.group.position.z+.9];faceAngle=Math.PI}
   }else if(anchor==='loftDesk'){
    const item=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='loftBed')[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='loftBed',characterRoom),person.position);
    if(item){const seat=nearestSeat(item.group.position);if(seat&&Math.hypot(seat.group.position.x-item.group.position.x,seat.group.position.z-item.group.position.z)<2.6){p=[seat.group.position.x,0,seat.group.position.z];faceAngle=faceToward(seat.group.position,item.group.position);seatFurniture=seat}else{standInFront(item,.58);poseOverride='stand'}}
   }else if(anchor==='bed'){
    if(act==='read')poseOverride='bedRead';else if(act==='rest')poseOverride='bedRest';
    const bed=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&['bed','loftBed'].includes(furnitureKindForPlaced({name:it.name})),characterRoom)[0]:nearest(furniture(it=>['bed','loftBed'].includes(furnitureKindForPlaced({name:it.name})),characterRoom),person.position);
    if(bed){
     const loftBed=String(bed.name||'').includes('上床下桌');sleepingOnLoftBed=loftBed;
     if(loftBed){
      // The loft mattress is elevated; its long axis follows local X rather than local Z.
      const offset=new T.Vector3(.88,2.68,0).applyAxisAngle(new T.Vector3(0,1,0),bed.group.rotation.y);
      p=[bed.group.position.x+offset.x,bed.group.position.y+offset.y,bed.group.position.z+offset.z];faceAngle=bed.group.rotation.y+Math.PI/2;

     }else{
      const half=(Number(bed.depth)||3.42)/2,headBack=2.585,clearance=.16,z=Math.min(half-.2,Math.max(.98,headBack-half+clearance)),mattressY=Math.max(.35,Math.min(1.35,resolveSeatSurfaceY(bed,.92)-bed.group.position.y+.035)),offset=new T.Vector3(0,mattressY,z).applyAxisAngle(new T.Vector3(0,1,0),bed.group.rotation.y);
      p=[bed.group.position.x+offset.x,bed.group.position.y+offset.y,bed.group.position.z+offset.z];faceAngle=bed.group.rotation.y;
      const exitOffset=new T.Vector3(0,0,half+.62).applyAxisAngle(new T.Vector3(0,1,0),bed.group.rotation.y);wakeExitPosition=[bed.group.position.x+exitOffset.x,0,bed.group.position.z+exitOffset.z];
     }
    }else if(act==='sleep'){p=[0,.08,1.35];faceAngle=0;wakeExitPosition=[p[0],0,p[2]+.72]}
   }else if(['sink','piano','washingMachine','stove','shower','bathtub','toilet'].includes(anchor)){
    const kind=anchor;
    const item=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})===kind)[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})===kind,characterRoom),person.position);
    if(item){if(anchor==='piano'){const stool=nearestSeat(item.group.position);if(stool&&Math.hypot(stool.group.position.x-item.group.position.x,stool.group.position.z-item.group.position.z)<2.5){p=[stool.group.position.x,0,stool.group.position.z];faceAngle=faceToward(stool.group.position,item.group.position);seatFurniture=stool}else{standInFront(item,.62);poseOverride='stand'}}else{standInFront(item,.52);if(anchor==='bathtub'||anchor==='toilet')poseOverride='sit'}}
   }else if(anchor==='treadmill'){
    const item=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='treadmill')[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='treadmill',characterRoom),person.position);
    if(item){p=[item.group.position.x,0,item.group.position.z];const consolePoint=new T.Vector3(0,0,-(item.depth/2-.12)).applyAxisAngle(new T.Vector3(0,1,0),item.group.rotation.y);faceAngle=faceToward({x:p[0],z:p[2]},{x:item.group.position.x+consolePoint.x,z:item.group.position.z+consolePoint.z})}
   }else if(anchor==='dumbbellRack'){
    const item=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='dumbbellRack')[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='dumbbellRack',characterRoom),person.position);
    if(item){standInFront(item,.62);poseOverride='stand'}
   }else if(anchor==='combatTrainingRig'){
    const item=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='combatTrainingRig')[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='combatTrainingRig',characterRoom),person.position);
    if(item){standInFront(item,.68);poseOverride='stand'}
   }else if(anchor==='gameConsole'){
    const item=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='gameConsole')[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='gameConsole',characterRoom),person.position);
    if(item){const support=furniture(it=>it.id===item.supportId,characterRoom)[0];if(support){const seat=nearestSeat(support.group.position);if(seat&&Math.hypot(seat.group.position.x-support.group.position.x,seat.group.position.z-support.group.position.z)<2.8){p=[seat.group.position.x,0,seat.group.position.z];faceAngle=faceToward(seat.group.position,item.group.position);seatFurniture=seat}else{const offset=new T.Vector3(0,0,support.depth/2+1.05).applyAxisAngle(new T.Vector3(0,1,0),support.group.rotation.y);p=[support.group.position.x+offset.x,0,support.group.position.z+offset.z];faceAngle=faceToward({x:p[0],z:p[2]},item.group.position);poseOverride='stand'}}else{p=positions.rug;poseOverride='stand'}}
   }else if(anchor==='wallArt'){
    const item=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='wallArt')[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='wallArt',characterRoom),person.position);
    if(item){const normal=item.wallSide==='back'?new T.Vector3(0,0,1):item.wallSide==='front'?new T.Vector3(0,0,-1):item.wallSide==='left'?new T.Vector3(1,0,0):new T.Vector3(-1,0,0);normal.applyAxisAngle(new T.Vector3(0,1,0),item.group.rotation.y);p=[item.group.position.x+normal.x*(item.depth/2+.72),0,item.group.position.z+normal.z*(item.depth/2+.72)];faceAngle=faceToward({x:p[0],z:p[2]},item.group.position)}
   }else if(anchor==='window'){
    const item=furnitureIdOverride?furniture(it=>it.id===furnitureIdOverride&&furnitureKindForPlaced({name:it.name})==='window')[0]:nearest(furniture(it=>furnitureKindForPlaced({name:it.name})==='window',characterRoom),person.position);
    if(item)standInFront(item,.72);else{p=[...positions.window];faceAngle=Math.PI}
   }
   if(act==='chat'){
    const seatItems=furniture(it=>['sofa','chair','cushion'].includes(furnitureKindForPlaced({name:it.name})),characterRoom);
    const ordered=seatItems.map(item=>({item,distance:Math.hypot(item.group.position.x-person.position.x,item.group.position.z-person.position.z)})).sort((a,b)=>a.distance-b.distance);
    const selected=ordered.find(entry=>furnitureIdOverride&&String(entry.item.id)===String(furnitureIdOverride))||ordered[0];
    if(ordered.length){
     const stops=ordered.map(entry=>{const item=entry.item,kind=furnitureKindForPlaced({name:item.name});return {item,x:item.group.position.x,y:0,z:item.group.position.z,faceAngle:kind==='sofa'?item.group.rotation.y+Math.PI:item.group.rotation.y}});
     const startIndex=Math.max(0,stops.findIndex(stop=>stop.item===selected?.item));
     chatSeatRoam={room:characterRoom,stops,index:startIndex,phase:'sit',nextAt:performance.now()+5200+Math.random()*2400};
     const first=stops[startIndex];p=[first.x,first.y,first.z];faceAngle=first.faceAngle;seatFurniture=first.item;
    }else chatSeatRoam=null;
   }else chatSeatRoam=null;
   const requestedPose=act==='idle'?'idle':(act==='wake'?'wake':(poseOverride||meta.pose||'wave'));
   const floorElevation=Number(s.house?.floors?.find(f=>f.id===activeFloorId)?.elevation)||0;p=[p[0],(Number(p[1])||0)+floorElevation,p[2]];
   if(act==='wake'){person.position.set(...p);target.set(...p);wakeStartedAt=performance.now();wakeLookAt=wakeStartedAt+1550;wakeExitTarget=sleepingOnLoftBed?null:(wakeExitPosition||[p[0],0,p[2]+.72])}else target.set(...p);
   pose=requestedPose;activityFacing=faceAngle;if(['sofa','desk','shelf','table','chair','cushion','bouquet','bed','loftDesk','sink','piano','washingMachine','treadmill','dumbbellRack','combatTrainingRig','gameConsole','wallArt','window'].includes(anchor))person.rotation.y=faceAngle;
   basePose=requestedPose;seatedHeight=requestedPose==='sit'?Math.max(.12,Math.min(1.05,resolveSeatSurfaceY(seatFurniture))):0;
   activityTargetY=['sleep','bedRead','bedRest'].includes(requestedPose)?p[1]:0;activityScaleY=requestedPose==='sleep'&&sleepingOnLoftBed?.76:1;
   walkRoute=[];walkIndex=0;walkPauseUntil=0;
   if(act==='walk'){walkRoute=['outside','window','rug','sofa','center'].map(k=>[positions[k][0],floorElevation,positions[k][2]]);walkIndex=0;target.set(...walkRoute[0]);pose='walk';basePose='walk'}
   if(act==='idle'){
    // Idle begins in a canonical neutral pose; the frame loop adds only subtle breathing.
    person.position.y=floorElevation;target.y=floorElevation;activityTargetY=floorElevation;activityScaleY=1;
    rig.position.set(0,0,0);rig.rotation.set(0,0,0);rig.scale.set(1,1,1);
    body.position.set(0,0,0);body.rotation.set(0,0,0);
    pelvis.rotation.set(0,0,0);spine.rotation.set(0,0,0);spineUpper.rotation.set(0,0,0);head.rotation.set(0,0,0);
    legs.forEach(l=>{l.hip.position.x=l.side*.15;l.hip.position.y=-.02;l.hip.rotation.set(0,0,0);l.knee.rotation.set(0,0,0);l.ankle.rotation.set(0,0,0);l.foot.rotation.set(0,0,0);l.toe.rotation.set(0,0,0)});
    arms.forEach(a=>{a.shoulder.rotation.set(0,0,0);a.elbow.rotation.set(0,0,0);a.wrist.rotation.set(0,0,0);a.palm.rotation.set(0,0,0);a.fingers.forEach(f=>{f.base.rotation.set(0,0,0);f.tip.rotation.set(0,0,0)})});
    eyeGroups.forEach(g=>{g.scale.y=1});
    idleNextMove=Infinity;idleNextGesture=Infinity;idleGestureUntil=0;target.copy(person.position);
   }
   const approachDistance=Math.hypot(target.x-person.position.x,target.z-person.position.z);
   if(!['idle','wake','walk'].includes(act)&&approachDistance>.42){pose='walk';target.y=0}
   rig.rotation.y=0;rig.rotation.z=0;rig.position.x=0;rig.position.z=0;
   if(act==='wake')rig.rotation.x=-Math.PI/2;
   rig.scale.set(1,pose==='walk'?1:activityScaleY,1);
   eyeGroups.forEach(g=>{g.scale.y=requestedPose==='sleep'&&pose!=='walk'?.055:1});
   body.position.y=pose==='sit'?-.48:0;legs.forEach(l=>{l.hip.position.x=l.side*.15;l.hip.position.y=pose==='sit'?-.17:pose==='wake'?-.20:-.02;l.hip.rotation.x=pose==='sit'?-1.02:0;l.hip.rotation.z=pose==='sit'?l.side*.035:0;l.knee.rotation.x=pose==='sit'?1.34:0});
   arms.forEach((arm,i)=>{arm.shoulder.rotation.z=(pose==='wave'&&i===1)?-.85:(pose==='sit'?.15:0);arm.elbow.rotation.x=pose==='sit'?-.84:pose==='sleep'?-.98:0});
  }
  function activateHallZone(id){
   const zone=hallScene.zones.find(item=>item.id===id);if(!zone)return;
   const lines={};
   if(id==='exchange'){showExchange();return}
   if(id==='recruitment'){closeCalendar();showRecruitment();document.querySelectorAll('.tool').forEach(b=>b.classList.remove('active'));return}
    if(id==='commissions'){closeCalendar();showGoals('commission');document.querySelectorAll('.tool').forEach(b=>b.classList.remove('active'));return}
   if(id==='food'){shopCategory='食物食材';openTab('商店',true);return}
   if(id==='ranking'){showRanking();return}if(id==='teams'){showDungeon();return}if(id==='entertainment'){showEntertainment();return}say(lines[id]||zone.name);
  }
  // One-finger orbit and two-finger pinch work on iPad; mouse drag and wheel work too.
  const pointers=new Map();let drag=null,pinchStart=0,pinchRadius=radius,pinchCenter=null,pinchAngle=0,doorTap=null,furnitureTap=null,sceneDismissTap=null,inertiaTheta=0,inertiaPhi=0,dragVelocityTheta=0,dragVelocityPhi=0,lastPointerTime=0;
  let selectedFurniture=null,furnitureDrag=null,wallDrag=null,floorVertexDrag=null,wallCreationDrag=null,wallCreationPreview=null,wallCreationToolActive=false,wallDeletionToolActive=false,buildSelectionMode='floor',pendingStairPlacement=null,wallDragRoomId=null,characterTap=null,hallTap=null;
  const floorPlane=new T.Plane(new T.Vector3(0,1,0),0),dragPoint=new T.Vector3(),dragOffset=new T.Vector3();
  const raycaster=new T.Raycaster(),pointerNdc=new T.Vector2(),gestureRight=new T.Vector3(),gestureForward=new T.Vector3();
  const hallInteractionTargets=hall.children.filter(object=>object.userData?.hallFloor||object.userData?.hallAction||object.userData?.roomTarget),hallRaycastTargets=[...hallInteractionTargets,person];
  // Camera gestures are handled by the stage, not the canvas. The canvas itself
  // is click-through so it can never steal taps from the footer or room controls.
  const canvas=renderer.domElement,gestureSurface=stage;
  canvas.style.touchAction='none';canvas.style.pointerEvents='none';
  gestureSurface.style.touchAction='none';
  function clearWallCreationPreview(){if(!wallCreationPreview)return;scene.remove(wallCreationPreview);wallCreationPreview.geometry?.dispose?.();wallCreationPreview.material?.dispose?.();wallCreationPreview=null}
  function constructionGridPoint(roomId,point){const floor=s.house?.floors?.find(item=>item.rooms?.some(room=>room.id===roomId)),room=floor?.rooms?.find(item=>item.id===roomId);if(!floor||!room)return [point[0],point[1]];const bounds=window.ArdayHouseEditor.roomRect(room),surface=floor.floorSurfaces?.find(item=>item.roomId===roomId&&!item.suppressedByUser),poly=surface?.polygon||[],origin=poly.length?{x:Math.min(...poly.map(p=>Number(p[0]))),z:Math.min(...poly.map(p=>Number(p[1])))}:{x:bounds.minX,z:bounds.minZ},step=window.ArdayHouseEditor.floorModuleGrid||1.2;let x=origin.x+Math.round((point[0]-origin.x)/step)*step,z=origin.z+Math.round((point[1]-origin.z)/step)*step;if(Math.abs(x-bounds.minX)<=step*.5)x=bounds.minX;if(Math.abs(x-bounds.maxX)<=step*.5)x=bounds.maxX;if(Math.abs(z-bounds.minZ)<=step*.5)z=bounds.minZ;if(Math.abs(z-bounds.maxZ)<=step*.5)z=bounds.maxZ;return [Number(x.toFixed(4)),Number(z.toFixed(4))]}
  function constructionGridCenterPoint(roomId,point){const floor=s.house?.floors?.find(item=>item.rooms?.some(room=>room.id===roomId)),room=floor?.rooms?.find(item=>item.id===roomId);if(!floor||!room)return [point[0],point[1]];const bounds=window.ArdayHouseEditor.roomRect(room),surface=floor.floorSurfaces?.find(item=>item.roomId===roomId&&!item.suppressedByUser),poly=surface?.polygon||[],origin=poly.length?{x:Math.min(...poly.map(p=>Number(p[0]))),z:Math.min(...poly.map(p=>Number(p[1])))}:{x:bounds.minX,z:bounds.minZ},step=window.ArdayHouseEditor.floorModuleGrid||1.2;return [Number((origin.x+(Math.round((point[0]-origin.x)/step-.5)+.5)*step).toFixed(4)),Number((origin.z+(Math.round((point[1]-origin.z)/step-.5)+.5)*step).toFixed(4))]}
  function constructionWallPoint(roomId,point){const room=s.house?.floors?.flatMap(floor=>floor.rooms||[]).find(item=>item.id===roomId);if(!room)return [point[0],point[1]];const bounds=window.ArdayHouseEditor.roomRect(room),step=window.ArdayHouseEditor.grid||.3,snap=(value,min,max)=>Math.max(min,Math.min(max,min+Math.round((value-min)/step)*step));return [Number(snap(point[0],bounds.minX,bounds.maxX).toFixed(4)),Number(snap(point[1],bounds.minZ,bounds.maxZ).toFixed(4))]}
  function getCustomWallLine(state,point){const start=constructionWallPoint(state.roomId,[state.startPoint.x,state.startPoint.z]),end=constructionWallPoint(state.roomId,[point.x,point.z]);return Math.hypot(end[0]-start[0],end[1]-start[1])<.3?null:{start,end}}
  function getFullRoomDivider(roomId,line){const room=s.house?.floors?.flatMap(floor=>floor.rooms||[]).find(item=>item.id===roomId);if(!room)return null;const b=window.ArdayHouseEditor.roomRect(room),[a,c]=[line.start,line.end],eps=.08;if(Math.abs(a[1]-c[1])<.015&&((Math.abs(a[0]-b.minX)<eps&&Math.abs(c[0]-b.maxX)<eps)||(Math.abs(c[0]-b.minX)<eps&&Math.abs(a[0]-b.maxX)<eps)))return {axis:'z',coordinate:(a[1]+c[1])/2};if(Math.abs(a[0]-c[0])<.015&&((Math.abs(a[1]-b.minZ)<eps&&Math.abs(c[1]-b.maxZ)<eps)||(Math.abs(c[1]-b.minZ)<eps&&Math.abs(a[1]-b.maxZ)<eps)))return {axis:'x',coordinate:(a[0]+c[0])/2};return null}
  function drawWallCreationPreview(state,point){const line=getCustomWallLine(state,point);if(!line){clearWallCreationPreview();return}if(!wallCreationPreview){const geometry=new T.BufferGeometry(),material=new T.LineBasicMaterial({color:0xb45c43,transparent:true,opacity:.95,depthTest:false});wallCreationPreview=new T.Line(geometry,material);wallCreationPreview.renderOrder=1200;scene.add(wallCreationPreview)}wallCreationPreview.geometry.setFromPoints([new T.Vector3(line.start[0],state.root.position.y+.08,line.start[1]),new T.Vector3(line.end[0],state.root.position.y+.08,line.end[1])]);wallCreationPreview.geometry.computeBoundingSphere()}
  function isRaycastHitVisible(hit){for(let node=hit?.object;node;node=node.parent){if(node.visible===false)return false;if(node===scene)break;}return true}
  function handleBuildModePointerDown(e){if(constructionMode!=='build'||roomMode==='hall')return false;stage.querySelector('.house-wall-context-action')?.remove();const visibleRoomIds=new Set([...roomSceneRoots.values()].filter(root=>root.visible).map(root=>root.userData.houseRoomId));
   if(building&&roomMode!=='hall'){
    const buildRoots=[...roomSceneRoots.values()].filter(root=>root.visible),architecturalHits=raycaster.intersectObjects(buildRoots,true).filter(isRaycastHitVisible);
    let wallMesh=null,wallRecord=null,wallHit=null,hitFurniture=false,floorHit=null,floorRoot=null,floorSurfaceId=null;
    for(const hit of architecturalHits){
     let node=hit.object,furnitureNode=false,wallNode=null,floorNode=null;
     while(node){
      if(node.userData?.furnitureKey)furnitureNode=true;
      if(!wallNode&&node.userData?.architecturalSourceWallId)wallNode=node;
      if(!floorNode&&['floor-slab','floor-surface'].includes(node.userData?.architecturalRole))floorNode=node;
      node=node.parent;
     }
     if(furnitureNode){hitFurniture=true;continue}
     const ownerRoot=buildRoots.find(root=>{let parent=hit.object;while(parent&&parent!==root)parent=parent.parent;return parent===root});
     if(wallNode){
      const floor=s.house?.floors?.find(item=>item.rooms?.some(room=>room.id===ownerRoot?.userData.houseRoomId));
      const record=floor?.walls?.find(item=>item.id===wallNode.userData.architecturalSourceWallId);
      if(record&&wallNode.visible!==false&&ownerRoot?.userData?.wallVisibilityRecords?.some(entry=>entry.meshes?.includes(wallNode))){wallMesh=wallNode;wallRecord=record;wallHit=hit;wallDragRoomId=ownerRoot?.userData.houseRoomId;break}
     }
     if(floorNode&&ownerRoot&&!wallHit){floorHit=hit;floorRoot=ownerRoot;floorSurfaceId=floorNode.userData.architecturalId||null;break}
    }
    if(hitFurniture&&!wallMesh&&!pendingStairPlacement){e.preventDefault();return true}
    if(wallCreationToolActive&&(wallHit||floorHit)&&!pendingStairPlacement){
     const hit=wallHit||floorHit,root=buildRoots.find(candidate=>{let parent=hit.object;while(parent&&parent!==candidate)parent=parent.parent;return parent===candidate}),roomId=root?.userData?.houseRoomId;
     if(root&&roomId){
      const floor=s.house?.floors?.find(item=>item.rooms?.some(room=>room.id===roomId)),plane=new T.Plane(new T.Vector3(0,1,0),-Number(root.position.y||floor?.elevation||0));
      wallCreationDrag={pointerId:e.pointerId,roomId,root,plane,startPoint:hit.point.clone(),lastPoint:hit.point.clone(),startX:e.clientX,startY:e.clientY,moved:false};
      activeBuildRoomId=roomId;selectedFloorRoomId=roomId;selectedFloorSlabSelected=false;selectedFloorSurfaceId=null;selectFurniture(null);
      gestureSurface.setPointerCapture(e.pointerId);e.preventDefault();return true;
     }
    }
    if(floorHit&&floorRoot&&wallDeletionToolActive&&!wallMesh){toast('请选择要敲碎的墙体');e.preventDefault();return true}
    if(floorHit&&floorRoot&&(!wallMesh||pendingStairPlacement)){
     if(!wallCreationToolActive)buildSelectionMode='floor';
     selectedCustomWall=null;activeBuildRoomId=floorRoot.userData.houseRoomId;selectedFloorRoomId=floorRoot.userData.houseRoomId;selectedFloorSurfaceId=floorSurfaceId;selectedFloorSlabSelected=true;
     selectFurniture(null);updateResizeHandles();advanceEditTutorial('build-floor-selected');if(pendingStairPlacement){const floor=s.house.floors.find(item=>item.rooms?.some(room=>room.id===floorRoot.userData.houseRoomId)),room=floor?.rooms?.find(item=>item.id===floorRoot.userData.houseRoomId);if(!floor||!room){toast('当前楼层没有可放置楼梯的房间');e.preventDefault();return true}const point=constructionGridCenterPoint(floorRoot.userData.houseRoomId,[floorHit.point.x,floorHit.point.z]),result=arday3D?.houseEditor?.createStaircase?.(floor.id,room.id,[point[0],0,point[1]],1.2,3.6,0);if(!result?.ok){toast(result?.reason||'楼梯放置失败');e.preventDefault();return true}const entity=pendingStairPlacement.entity;s.inventory=s.inventory.filter(item=>item.id!==entity.id);pendingStairPlacement=null;addEvent('你安装了一架室内楼梯','楼梯已连接当前楼层与上层。','player-action');save();renderFloorButtons();updateResizeHandles();toast('楼梯已放置');e.preventDefault();return true}if(wallCreationToolActive){const floor=s.house.floors.find(item=>item.rooms?.some(room=>room.id===floorRoot.userData.houseRoomId)),plane=new T.Plane(new T.Vector3(0,1,0),-Number(floorRoot.position.y||0));wallCreationDrag={pointerId:e.pointerId,roomId:floorRoot.userData.houseRoomId,root:floorRoot,plane,startPoint:floorHit.point.clone(),lastPoint:floorHit.point.clone(),startX:e.clientX,startY:e.clientY,moved:false};gestureSurface.setPointerCapture(e.pointerId);e.preventDefault();return true}e.preventDefault();return true;
    }
if(wallMesh&&wallRecord){
     if(wallDeletionToolActive){const result=arday3D?.houseEditor?.deleteWallSegment?.(wallRecord.id);selectedCustomWall=null;selectedFloorSlabSelected=false;selectedFloorSurfaceId=null;if(!result?.ok)toast(result?.reason||'墙体敲除失败');else toast('墙体已敲碎');updateResizeHandles();e.preventDefault();return true}
     buildSelectionMode='wall';wallCreationToolActive=false;wallCreationButton?.setAttribute('aria-pressed','false');
     selectedFloorSlabSelected=false;selectedFloorSurfaceId=null;
     const side=wallRecord.side,room=s.house.floors.flatMap(f=>f.rooms||[]).find(r=>r.id===wallDragRoomId);activeBuildRoomId=room?.id||activeBuildRoomId;selectedFloorRoomId=room?.id||null;
     if(side==='custom'){
      const line=wallRecord.segments?.[0],start=line?.start,end=line?.end;
      const floor=s.house.floors.find(f=>f.rooms?.some(r=>r.id===room?.id)),root=buildRoots.find(item=>item.userData.houseRoomId===room?.id);
      const plane=new T.Plane(new T.Vector3(0,1,0),-Number(root?.position.y||floor?.elevation||0));
      if(start&&end&&raycaster.ray.intersectPlane(plane,dragPoint)){
       const endpointIndex=Math.hypot(dragPoint.x-start[0],dragPoint.z-start[1])<=Math.hypot(dragPoint.x-end[0],dragPoint.z-end[1])?0:1;
       selectedCustomWall={wallId:wallRecord.id,roomId:room.id};selectedFloorRoomId=room.id;
       pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});wallDrag={pointerId:e.pointerId,roomId:room.id,wallId:wallRecord.id,wallSide:'custom',custom:true,endpointIndex,customStart:start.slice(),customEnd:end.slice(),plane,root,startPoint:dragPoint.clone(),lastUpdate:0,moved:false,lastReject:''};
       arday3D?.houseEditor?.beginGroup?.();selectFurniture(null);gestureSurface.setPointerCapture(e.pointerId);e.preventDefault();return true;
      }
     }else{
      const normal=camera.getWorldDirection(new T.Vector3()).normalize(),plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,wallMesh.getWorldPosition(new T.Vector3()));
      if(raycaster.ray.intersectPlane(plane,dragPoint)){
       const edgeAxis=side==='back'||side==='front'?'z':'x',bounds=window.ArdayHouseEditor.roomRect(room),startEdge=side==='back'?bounds.minZ:side==='front'?bounds.maxZ:side==='left'?bounds.minX:bounds.maxX;
       pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});wallDrag={pointerId:e.pointerId,roomId:room.id,side,wallId:wallRecord.id,wallSide:wallRecord.side,plane,root:wallMesh.parent,startPoint:dragPoint.clone(),startEdge,startBounds:{...bounds},startPolygon:houseFloorSurfacePolygon(room.id),edgeAxis,lastUpdate:0,moved:false,lastReject:''};
       wallDragRoomId=null;arday3D?.houseEditor?.beginGroup?.();selectFurniture(null);gestureSurface.setPointerCapture(e.pointerId);e.preventDefault();return true;
      }
     }
    }
   }return false;}
  function handleFurnishingModePointerDown(e){if(constructionMode!=='decorate')return false;const visibleRoomIds=new Set([...roomSceneRoots.values()].filter(root=>root.visible).map(root=>root.userData.houseRoomId));if(decorating&&!building){
    // Ignore scene occlusion while selecting furniture: a sofa can be covered
    // by another mesh but must remain directly selectable for repositioning.
    const activeFloorRoomIds=new Set((s.house?.floors?.find(floor=>floor.id===activeFloorId)?.rooms||[]).map(room=>room.id));
    const roomFurniture=furnitureRegistry.filter(entry=>activeFloorRoomIds.has(entry.room)&&entry.group?.visible);
    const furnitureHits=raycaster.intersectObjects(roomFurniture.map(entry=>entry.group),true);
    let furniture=null,item=null;
    for(const hit of furnitureHits){
     let node=hit.object;
     while(node&&!node.userData?.furnitureKey)node=node.parent;
     if(node?.userData?.furnitureKey){
      item=roomFurniture.find(entry=>entry.group===node);
      if(item){furniture=node;break}
     }
    }
    // Forgiving whole-object fallback for mesh gaps and narrow collision surfaces.
    if(!item){
     let nearest=Infinity;
     const bounds=new T.Box3(),boxHit=new T.Vector3();
     for(const candidate of roomFurniture){
      candidate.group.updateWorldMatrix(true,true);
      bounds.setFromObject(candidate.group).expandByScalar(.12);
      const point=raycaster.ray.intersectBox(bounds,boxHit);
      if(!point)continue;
      const distance=point.distanceTo(raycaster.ray.origin);
      if(distance<nearest){nearest=distance;item=candidate;furniture=candidate.group}
     }
    }
    if(furniture&&item){
     if(item){
      selectFurniture(item);advanceEditTutorial('decorate-furniture-selected');
      const plane=item.wallAxis?(item.wallSide==='custom'?(()=>{const n=item.wallNormal||[0,1],normal=new T.Vector3(n[0],0,n[1]);return new T.Plane(normal,-normal.dot(furniture.position))})():item.wallSide==='back'||item.wallSide==='front'?new T.Plane(new T.Vector3(0,0,1),-furniture.position.z):new T.Plane(new T.Vector3(1,0,0),-furniture.position.x)):new T.Plane(new T.Vector3(0,1,0),-furniture.position.y);
      if(raycaster.ray.intersectPlane(plane,dragPoint)){
       dragOffset.copy(furniture.position).sub(dragPoint);if(!item.pendingPlacement)arday3D?.houseEditor?.beginGroup?.();furnitureDrag={pointerId:e.pointerId,group:furniture,item,plane,rect:stage.getBoundingClientRect(),startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,lastUpdate:performance.now(),moved:false,initial:furniture.position[item.wallAxis||'x'],offsetX:furniture.position.x-dragPoint.x,offsetZ:furniture.position.z-dragPoint.z,wallOffsetDelta:item.wallAxis&&item.wallSide!=='custom'?wallOffset(item)-((item.wallSide==='back'||item.wallSide==='front'?dragPoint.x:dragPoint.z)-getWallAxisCenter(item.room,item.wallSide,s.house?.floors?.flatMap(f=>f.rooms||[]).find(record=>record.id===item.room))):0,wallYOffset:item.wallAxis?furniture.position.y-dragPoint.y:0};
       gestureSurface.setPointerCapture(e.pointerId);e.preventDefault();return true;
      }
     }
    }
   }return false;}
  function handleNormalStairPointerDown(e){if(constructionMode!=='play'||roomMode==='hall')return false;if(!decorating&&roomMode!=='hall'){const stairHits=raycaster.intersectObjects([...stairSceneRoots.values()].filter(root=>root.visible),true);let stairNode=stairHits[0]?.object;while(stairNode&&!stairNode.userData?.stairId)stairNode=stairNode.parent;if(stairNode?.userData?.stairId){const stair=s.house.stairs.find(x=>x.id===stairNode.userData.stairId),direction=stair?.lowerFloorId===activeFloorId?'up':'down';if(stair)climbStair(stair.id,direction);gestureSurface.setPointerCapture(e.pointerId);e.preventDefault();return}}return false;}
  function handleNormalScenePointerDown(e,hits,activeRoom){if(constructionMode!=='play')return false;const visibleRoomIds=new Set([...roomSceneRoots.values()].filter(root=>root.visible).map(root=>root.userData.houseRoomId));let targetRoom=null,hallAction=null,hallFloorHit=null;
   // Door meshes are scene-root furniture, separate from the active room hierarchy. Raycast them independently so room walls or other room meshes cannot mask their interaction target.
   if(roomMode!=='hall'&&!decorating){const doors=furnitureRegistry.filter(item=>item.isDoor&&item.group?.visible);const doorHits=raycaster.intersectObjects(doors.map(item=>item.group),true);if(doorHits.length){let node=doorHits[0].object;while(node&&!node.userData?.roomTarget)node=node.parent;const door=doors.find(item=>item.group===node);targetRoom=node?.userData?.roomTarget||door?.destination||null;}}
   if(!targetRoom)for(const hit of hits){let node=hit.object;while(node&&node!==activeRoom){if(node.userData?.roomTarget){targetRoom=node.userData.roomTarget;break}if(node.userData?.hallAction){hallAction=node.userData.hallAction;break}if(node.userData?.hallFloor){hallFloorHit=hit;break}node=node.parent}if(targetRoom||hallAction||hallFloorHit)break}
   furnitureTap=null;characterTap=null;
   if(!decorating){
    for(const hit of hits){
     let node=hit.object,foundTarget=null;
     while(node&&node!==activeRoom){
      if(node.userData?.furnitureKey){const item=furnitureRegistry.find(x=>x.id===node.userData.furnitureKey&&(visibleRoomIds.has(x.room)||x.room===roomMode));if(item?.action)foundTarget={type:'furniture',item};break}
      if(node===person){foundTarget={type:'character'};break}
      if(node.userData?.roomTarget){foundTarget={type:'room'};break}
      node=node.parent;
     }
     if(foundTarget){
      if(foundTarget.type==='furniture')furnitureTap={item:foundTarget.item,pointerId:e.pointerId,x:e.clientX,y:e.clientY};
      else if(foundTarget.type==='character')characterTap={pointerId:e.pointerId,x:e.clientX,y:e.clientY};
      break;
     }
    }
   }
   gestureSurface.setPointerCapture(e.pointerId);
   if(targetRoom){doorTap={target:targetRoom,pointerId:e.pointerId,x:e.clientX,y:e.clientY};e.preventDefault();return}
   if(roomMode==='hall'&&(hallAction||hallFloorHit)){
    const point=new T.Vector3();if(hallAction)hallTap={action:hallAction,pointerId:e.pointerId,x:e.clientX,y:e.clientY};else if(raycaster.ray.intersectPlane(floorPlane,point))hallTap={point,pointerId:e.pointerId,x:e.clientX,y:e.clientY};
   }return false;}
  const constructionPointerHandlers={play:{beforeScene:handleNormalStairPointerDown,scene:handleNormalScenePointerDown,pointermove:handleNormalModePointerMove,pointerup:handleNormalModePointerUp},build:{scene:handleBuildModePointerDown,pointermove:handleBuildModePointerMove,pointerup:handleBuildModePointerUp},decorate:{scene:handleFurnishingModePointerDown,pointermove:handleFurnishingModePointerMove,pointerup:handleFurnishingModePointerUp}};
  gestureSurface.addEventListener('pointerdown',e=>{
   if((wallDrag&&wallDrag.pointerId!==e.pointerId)||(floorVertexDrag&&floorVertexDrag.pointerId!==e.pointerId)||(furnitureDrag&&furnitureDrag.pointerId!==e.pointerId)){e.preventDefault();return}
   if(e.target.closest('button,[role="button"],input,select,textarea,a,.calendar-view,.drawer,.decorate-tools,.edit-tutorial,.house-build-action-tools'))return;
   if(e.pointerType==='mouse'&&e.button!==0)return;
   sceneDismissTap=$('drawer').classList.contains('furniture-drawer')&&$('drawer').classList.contains('open')?{pointerId:e.pointerId,x:e.clientX,y:e.clientY}:null;
   const rect=stage.getBoundingClientRect();pointerNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
   raycaster.setFromCamera(pointerNdc,camera);
   if(constructionPointerHandlers[constructionMode]?.beforeScene?.(e))return;
   const activeRoom=roomMode==='hall'?hall:(getActiveHouseRoomRoot()||(roomMode==='bedroom'?bedroom:roomMode==='kitchen'?kitchen:roomMode==='bathroom'?bathroom:living));
   // Arday is attached to the scene root, not to any room group. Include the character explicitly so its meshes can receive tap hits in every room.
   // Movable furniture (including the default doors) is parented to the scene, not the room root.
   // Include visible furniture roots in room raycasts so tapping the actual door mesh can change rooms.
   const roomFurnitureRoots=roomMode==='hall'?[]:furnitureRegistry.filter(item=>item.group?.visible).map(item=>item.group);
   const hits=raycaster.intersectObjects(roomMode==='hall'?hallRaycastTargets:[...activeRoom.children,...roomFurnitureRoots,person],true);
   const visibleRoomIds=new Set([...roomSceneRoots.values()].filter(root=>root.visible).map(root=>root.userData.houseRoomId));
   if(constructionPointerHandlers[constructionMode]?.scene?.(e,hits,activeRoom))return;
   doorTap=null;inertiaTheta=0;inertiaPhi=0;
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size===1){drag={x:e.clientX,y:e.clientY};activeCameraGesture=e.clientX<rect.left+rect.width/2?'orbit':'pan';}try{gestureSurface.setPointerCapture(e.pointerId)}catch(_){}
   if(pointers.size===2){const p=[...pointers.values()];pinchStart=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);pinchRadius=targetRadius;pinchCenter={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2};pinchAngle=Math.atan2(p[1].y-p[0].y,p[1].x-p[0].x)}
   lastPointerTime=e.timeStamp;e.preventDefault();
  });
  function handleBuildModePointerMove(e){if(constructionMode!=='build')return false;if(wallCreationDrag&&wallCreationDrag.pointerId===e.pointerId){const state=wallCreationDrag,rect=stage.getBoundingClientRect();pointerNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointerNdc,camera);const point=raycaster.ray.intersectPlane(state.plane,new T.Vector3());if(point){state.lastPoint=point.clone();if(Math.hypot(e.clientX-state.startX,e.clientY-state.startY)>8)state.moved=true;if(state.moved)drawWallCreationPreview(state,point)}e.preventDefault();return true}if(floorVertexDrag&&floorVertexDrag.pointerId===e.pointerId){
    const now=performance.now();if(now-floorVertexDrag.lastUpdate<(isTouchDevice?28:18)){e.preventDefault();return}floorVertexDrag.lastUpdate=now;
    const rect=stage.getBoundingClientRect();pointerNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointerNdc,camera);
    const point=raycaster.ray.intersectPlane(floorVertexDrag.plane,new T.Vector3());
    if(point){const result=arday3D?.houseEditor?.moveFloorVertex?.(floorVertexDrag.roomId,floorVertexDrag.surfaceId,floorVertexDrag.vertexIndex,[point.x,point.z]);if(result?.ok){floorVertexDrag.moved=true;floorVertexDrag.lastReject=''}else if(result?.reason&&floorVertexDrag.lastReject!==result.reason){floorVertexDrag.lastReject=result.reason;toast(result.reason)}}
    e.preventDefault();return true;
   }
   if(wallDrag&&wallDrag.pointerId===e.pointerId){
    const now=performance.now();if(now-wallDrag.lastUpdate<(isTouchDevice?28:18)){e.preventDefault();return}wallDrag.lastUpdate=now;
    const rect=stage.getBoundingClientRect();pointerNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointerNdc,camera);
    const point=raycaster.ray.intersectPlane(wallDrag.plane,new T.Vector3());
    if(point){const step=window.ArdayHouseEditor.floorModuleGrid||window.ArdayHouseEditor.grid||.3;if(wallDrag.custom){const base=wallDrag.endpointIndex===0?wallDrag.customStart:wallDrag.customEnd,other=wallDrag.endpointIndex===0?wallDrag.customEnd:wallDrag.customStart,dx=Math.round((point.x-wallDrag.startPoint.x)/step)*step,dz=Math.round((point.z-wallDrag.startPoint.z)/step)*step,next=[Math.round((base[0]+dx)/step)*step,Math.round((base[1]+dz)/step)*step];if(Math.hypot(next[0]-base[0],next[1]-base[1])>=step*.49){const start=wallDrag.endpointIndex===0?next:other,end=wallDrag.endpointIndex===0?other:next,result=arday3D.houseEditor.updateWallSegment(wallDrag.wallId,start,end);if(result.ok){wallDrag.moved=true;wallDrag.lastReject=''}else if(wallDrag.lastReject!==result.reason){wallDrag.lastReject=result.reason;toast(result.reason)}}}else{const delta=point[wallDrag.edgeAxis]-wallDrag.startPoint[wallDrag.edgeAxis],target=wallDrag.startEdge+Math.round(delta/step)*step,room=s.house.floors.flatMap(f=>f.rooms||[]).find(r=>r.id===wallDrag.roomId),floor= s.house.floors.find(f=>f.rooms?.some(r=>r.id===wallDrag.roomId)),slab=floor?.floorSlabs?.find(item=>item.roomId===wallDrag.roomId),bounds=wallDrag.floorResize&&slab?{minX:slab.center[0]-slab.size[0]/2,maxX:slab.center[0]+slab.size[0]/2,minZ:slab.center[2]-slab.size[2]/2,maxZ:slab.center[2]+slab.size[2]/2}:window.ArdayHouseEditor.roomRect(room),current=wallDrag.side==='back'?bounds.minZ:wallDrag.side==='front'?bounds.maxZ:wallDrag.side==='left'?bounds.minX:bounds.maxX;if(Math.abs(target-current)>=step*.49){const result=wallDrag.floorResize?arday3D.houseEditor.setFloorSlabEdge(wallDrag.roomId,wallDrag.side,target):arday3D.houseEditor.moveWall(wallDrag.roomId,wallDrag.side,target);if(result.ok){wallDrag.moved=true;wallDrag.lastTarget=target;wallDrag.lastReject=''}else if(wallDrag.lastReject!==result.reason){wallDrag.lastReject=result.reason;toast(result.reason)}}}}
    e.preventDefault();return true;
   }return false;}
  function handleFurnishingModePointerMove(e){if(constructionMode!=='decorate')return false;if(furnitureDrag&&furnitureDrag.pointerId===e.pointerId){
    const now=performance.now();
    if(now-furnitureDrag.lastUpdate<(isTouchDevice?24:16)){e.preventDefault();return}
    furnitureDrag.lastUpdate=now;furnitureDrag.lastX=e.clientX;furnitureDrag.lastY=e.clientY;
    if(Math.hypot(e.clientX-furnitureDrag.startX,e.clientY-furnitureDrag.startY)>8)furnitureDrag.moved=true;
    const rect=furnitureDrag.rect;pointerNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointerNdc,camera);
    const g=furnitureDrag.group,item=furnitureDrag.item;
    if(item.wallAxis){
      const roomGroup=roomSceneRoots.get(item.room)||(item.room==='bedroom'?bedroom:item.room==='kitchen'?kitchen:item.room==='bathroom'?bathroom:living);
      const roomRecord=s.house?.floors?.flatMap(f=>f.rooms||[]).find(record=>record.id===item.room),bounds=roomRecord?window.ArdayHouseEditor.roomRect(roomRecord):roomBounds;
      const candidates=[
       {side:'back',plane:new T.Plane(new T.Vector3(0,0,1),-(bounds.minZ+.31)),visible:()=>isWallFaceVisible(roomGroup,'back')},
       {side:'front',plane:new T.Plane(new T.Vector3(0,0,1),-(bounds.maxZ-.31)),visible:()=>isWallFaceVisible(roomGroup,'front')},
       {side:'left',plane:new T.Plane(new T.Vector3(1,0,0),-(bounds.minX+.24)),visible:()=>isWallFaceVisible(roomGroup,'left')},
       {side:'right',plane:new T.Plane(new T.Vector3(1,0,0),-(bounds.maxX-.24)),visible:()=>isWallFaceVisible(roomGroup,'right')}
      ];
      const wallFloor=s.house?.floors?.find(entry=>entry.rooms?.some(room=>room.id===item.room));
      for(const segment of (wallFloor?.wallSegments||[]).filter(entry=>entry.roomId===item.room&&entry.kind==='custom'&&!entry.suppressedByUser)){
       const a=segment.start,b=segment.end,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<.3)continue;
       const ux=dx/length,uz=dz/length,cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2,nx=-uz,nz=ux,roomCenter=[Number(roomRecord?.origin?.[0])||0,Number(roomRecord?.origin?.[2])||0],sign=(roomCenter[0]-cx)*nx+(roomCenter[1]-cz)*nz>=0?1:-1,normal=new T.Vector3(nx*sign,0,nz*sign),point=new T.Vector3(cx,0,cz).addScaledVector(normal,Number(segment.thickness||.2)/2+.11),plane=new T.Plane(normal,-normal.dot(point));
       candidates.push({side:'custom',wallSegmentId:segment.sourceWallId||segment.id,plane,visible:()=>isWallFaceVisible(roomGroup,'custom'),length,ux,uz,cx,cz,nx:nx*sign,nz:nz*sign});
      }
      let best=null;
      for(const candidate of candidates){
       if(!candidate.visible())continue;
       const point=raycaster.ray.intersectPlane(candidate.plane,new T.Vector3());if(!point)continue;
       const alongX=candidate.side==='back'||candidate.side==='front';
       const center=candidate.side==='custom'?0:getWallAxisCenter(item.room,candidate.side,roomRecord),offset=candidate.side==='custom'?(point.x-candidate.cx)*candidate.ux+(point.z-candidate.cz)*candidate.uz:(alongX?point.x:point.z)-center+furnitureDrag.wallOffsetDelta;
       const half=candidate.side==='custom'?candidate.length/2:(alongX?bounds.maxX-bounds.minX:bounds.maxZ-bounds.minZ)/2,width=item.isDoor?1.24:(Number(item.width)||.35);
       if(Math.abs(offset)>half-width/2-.02)continue;
       if(point.y<.1||point.y>4.7)continue;
       // Filter blocked candidates before distance ranking, so a blocked near wall
       // cannot prevent the pointer from reaching another available wall.
       if(!canPlaceOnWall(item,candidate.side,offset,candidate.wallSegmentId))continue;
       const distance=point.distanceTo(raycaster.ray.origin);
       if(!best||distance<best.distance)best={side:candidate.side,wallSegmentId:candidate.wallSegmentId||null,wallNormal:candidate.side==='custom'?[candidate.nx,candidate.nz]:null,point,offset,distance};
      }
      if(best){
       item.wallSegmentId=best.wallSegmentId;item.wallSide=best.side;item.wallNormal=best.wallNormal;item.wallAxis=best.side==='custom'?'custom':best.side==='back'||best.side==='front'?'x':'z';
       wallTransform(g,best.side,best.offset,Math.max(.05,Math.min(4.5,best.point.y+furnitureDrag.wallYOffset)));
       if(item.pendingPlacement)item.pendingValid=true;
      }
     }else if(raycaster.ray.intersectPlane(furnitureDrag.plane,dragPoint)){
      const rawX=dragPoint.x+furnitureDrag.offsetX,rawZ=dragPoint.z+furnitureDrag.offsetZ;
      if(item){
       const previousSupport=item.supportId,previousAllowSupportOverlap=item.allowSupportOverlap,previousAngle=g.rotation.y;
       let support=null,overlapSupport=null,nx=rawX,nz=rawZ;
       if(item.surfaceType==='tabletop'||['电脑','捧花摆件'].includes(item.name)){
        const snap=findTabletopSnap(item,rawX,rawZ);
        if(snap){support=snap.support;nx=snap.x;nz=snap.z;if(snap.fit<.999){g.scale.multiplyScalar(snap.fit);item.width*=snap.fit;item.depth*=snap.fit;item.footprintScale=(item.footprintScale||1)*snap.fit}}
        else if(previousSupport){
         const old=furnitureRegistry.find(other=>other.id===previousSupport);
         if(old&&window.ArdayFurniturePlacement.rectsOverlap(window.ArdayFurniturePlacement.corners(item,rawX,rawZ,g.rotation.y),window.ArdayFurniturePlacement.corners(old)))overlapSupport=old;
        }
       }
       item.supportId=(support||overlapSupport)?.id||null;item.allowSupportOverlap=!!overlapSupport;
       const nextY=item.surfaceType==='ceiling'?4.45:support?support.group.position.y+support.surfaceY+.015:overlapSupport?overlapSupport.group.position.y+overlapSupport.surfaceY+.015:0;
       if(support)g.rotation.y=support.group.rotation.y;
       if(canPlaceFurniture(item,nx,nz,g.rotation.y)){
        const ox=g.position.x,oy=g.position.y,oz=g.position.z,oa=previousAngle;
        g.position.set(nx,nextY,nz);moveSupportedFurniture(item,ox,oy,oz,oa);if(item.pendingPlacement)item.pendingValid=true;
       }else{item.supportId=previousSupport;item.allowSupportOverlap=previousAllowSupportOverlap;g.rotation.y=previousAngle;if(item.pendingPlacement)item.pendingValid=false;}
      }
     }
    e.preventDefault();return true;
   }return false;}
  function handleNormalModePointerMove(){return false;}
  gestureSurface.addEventListener('pointermove',e=>{
   if(constructionPointerHandlers[constructionMode]?.pointermove?.(e))return;
   if(!pointers.has(e.pointerId))return;
   const old=pointers.get(e.pointerId),dx=e.clientX-old.x,dy=e.clientY-old.y,elapsed=Math.max(8,e.timeStamp-lastPointerTime||16);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size===1&&drag){
    if(activeCameraGesture==='orbit'){targetTheta-=dx*.0065;targetPhi+=dy*.0045;applyCamera();}
    else{
     gestureRight.set(Math.cos(theta),0,-Math.sin(theta));
     gestureForward.set(-Math.sin(theta),0,-Math.cos(theta));
     const scale=targetRadius/Math.max(1,stage.clientHeight);
     if(roomMode==='hall'){hallCameraOffset.addScaledVector(gestureRight,-dx*scale);hallCameraOffset.addScaledVector(gestureForward,dy*scale);}else{cameraTarget.addScaledVector(gestureRight,-dx*scale);cameraTarget.addScaledVector(gestureForward,dy*scale);}
    }
   }
   else if(pointers.size===2){
    const p=[...pointers.values()],d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),center={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2};
    if(pinchStart>0){targetRadius=pinchRadius*pinchStart/Math.max(1,d);applyCamera()}
    if(pinchCenter){
     camera.updateMatrixWorld(true);
     const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);right.y=0;right.normalize();
     const forward=new T.Vector3(-Math.sin(theta),0,-Math.cos(theta));
     const scale=targetRadius/Math.max(1,stage.clientHeight);
     if(roomMode==='hall'){hallCameraOffset.addScaledVector(right,-(center.x-pinchCenter.x)*scale);hallCameraOffset.addScaledVector(forward,(center.y-pinchCenter.y)*scale);}else{cameraTarget.addScaledVector(right,-(center.x-pinchCenter.x)*scale);cameraTarget.addScaledVector(forward,(center.y-pinchCenter.y)*scale);}
     const angle=Math.atan2(p[1].y-p[0].y,p[1].x-p[0].x),deltaAngle=angle-pinchAngle;
     targetTheta-=deltaAngle;pinchAngle=angle;pinchCenter=center;applyCamera();
    }
   }
   lastPointerTime=e.timeStamp;e.preventDefault();
  });
  function handleBuildModePointerUp(e){if(constructionMode!=='build')return false;if(wallCreationDrag&&wallCreationDrag.pointerId===e.pointerId){const state=wallCreationDrag;wallCreationDrag=null;clearWallCreationPreview();pointers.delete(e.pointerId);drag=null;pinchCenter=null;if(e.type==='pointerup'&&state.moved){const rect=stage.getBoundingClientRect();pointerNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointerNdc,camera);const pointerPoint=raycaster.ray.intersectPlane(state.plane,new T.Vector3())||state.lastPoint,line=getCustomWallLine(state,pointerPoint);if(!line){toast('墙段长度至少为 0.3');return true}const divider=getFullRoomDivider(state.roomId,line),result=divider?arday3D?.houseEditor?.splitRoom?.(state.roomId,divider.axis,divider.coordinate):arday3D?.houseEditor?.addWallSegment?.(state.roomId,line.start,line.end);if(!result?.ok){toast(result?.reason||(divider?'房间分割失败':'墙段创建失败'))}else{buildSelectionMode='wall';selectedFloorSlabSelected=false;selectedFloorSurfaceId=null;selectedFloorRoomId=state.roomId;selectedCustomWall=divider?null:{wallId:result.wallId,roomId:state.roomId};if(divider)renderFloorButtons();updateResizeHandles();toast(divider?'房间已分割':'墙段已建成');advanceEditTutorial('build-wall-selected')}}return true}if(floorVertexDrag&&floorVertexDrag.pointerId===e.pointerId){const state=floorVertexDrag;floorVertexDrag=null;pointers.delete(e.pointerId);drag=null;pinchCenter=null;if(e.type==='pointercancel'||!state.moved){arday3D?.houseEditor?.cancelGroup?.();updateResizeHandles();return true}if(e.type==='pointerup'){const floor=s.house?.floors?.find(item=>item.rooms?.some(room=>room.id===state.roomId)),surface=floor?.floorSurfaces?.find(item=>item.id===state.surfaceId),beforeBounds=houseBoundsFromPolygon(state.startPolygon),afterBounds=houseBoundsFromPolygon(surface?.polygon);if(finishPaidFloorExpansion({beforeBounds,afterBounds,beforePolygon:state.startPolygon,afterPolygon:surface?.polygon,title:'地板扩建'}))return true;arday3D?.houseEditor?.endGroup?.();save();updateResizeHandles();toast('地板边界已更新');advanceEditTutorial('build-floor-resized')}return true}
   if(wallDrag&&wallDrag.pointerId===e.pointerId){const state=wallDrag;if(e.type==='pointerup'&&!state.custom&&!state.floorResize){const rect=stage.getBoundingClientRect();pointerNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointerNdc,camera);const point=raycaster.ray.intersectPlane(state.plane,new T.Vector3());if(point){const step=window.ArdayHouseEditor.floorModuleGrid||window.ArdayHouseEditor.grid||.3,target=state.startEdge+Math.round((point[state.edgeAxis]-state.startPoint[state.edgeAxis])/step)*step,room=s.house?.floors?.flatMap(floor=>floor.rooms||[]).find(item=>item.id===state.roomId),bounds=room?window.ArdayHouseEditor.roomRect(room):state.startBounds,current=state.side==='back'?bounds.minZ:state.side==='front'?bounds.maxZ:state.side==='left'?bounds.minX:bounds.maxX;if(Math.abs(target-current)>=step*.49){const result=arday3D?.houseEditor?.moveWall?.(state.roomId,state.side,target);if(result?.ok){state.moved=true;state.lastReject=''}else if(result?.reason){state.lastReject=result.reason}}if(state.moved)state.lastTarget=target}}wallDrag=null;wallDragRoomId=null;pointers.delete(e.pointerId);drag=null;pinchCenter=null;if(e.type==='pointercancel'||!state.moved){arday3D?.houseEditor?.cancelGroup?.();updateResizeHandles();return}if(e.type==='pointerup'&&state.moved){const room=s.house?.floors?.flatMap(floor=>floor.rooms||[]).find(item=>item.id===state.roomId),actualAfterBounds=state.floorResize?houseFloorSlabBounds(state.roomId):(room?window.ArdayHouseEditor.roomRect(room):null),edgeKey=state.side==='back'?'minZ':state.side==='front'?'maxZ':state.side==='left'?'minX':'maxX',afterBounds=state.floorResize?actualAfterBounds:(Number.isFinite(state.lastTarget)?{...state.startBounds,[edgeKey]:state.lastTarget}:actualAfterBounds),afterPolygon=houseFloorSurfacePolygon(state.roomId);if(!state.custom&&finishPaidFloorExpansion({beforeBounds:state.startBounds,afterBounds,beforePolygon:state.startPolygon,afterPolygon,title:state.floorResize?'地板扩建':'房屋扩建',measure:state.floorResize?'polygon':'bounds'}))return true;arday3D?.houseEditor?.endGroup?.();save();updateResizeHandles();toast(state.floorResize?'地板边界已更新':'墙体位置已更新');advanceEditTutorial('build-wall-resized')}else if(e.type==='pointerup'){arday3D?.houseEditor?.cancelGroup?.();advanceEditTutorial('build-wall-selected')}return}return false;}
  function handleFurnishingModePointerUp(e){if(constructionMode!=='decorate')return false;if(furnitureDrag&&furnitureDrag.pointerId===e.pointerId){
    const dragState=furnitureDrag,g=dragState.group,item=furnitureRegistry.find(x=>x.group===g);furnitureDrag=null;
    if(e.type==='pointercancel'&&!dragState.item?.pendingPlacement){arday3D?.houseEditor?.cancelGroup?.();pointers.delete(e.pointerId);drag=null;pinchCenter=null;return}
    if(item){if(item.pendingPlacement){item.pendingValid=item.wallAxis?!!item.pendingValid&&canPlaceOnWall(item,item.wallSide,wallOffset(item)):canPlaceFurniture(item,item.group.position.x,item.group.position.z,item.group.rotation.y);pendingPlacementTools.style.display='flex';toast(item.pendingValid?'位置可用，请确认摆放':'位置无效，请继续移动家具');}else if(dragState.moved){const moved=arday3D?.houseEditor?.moveObject?.(item.id,{x:item.group.position.x,y:item.group.position.y,z:item.group.position.z,rotation:item.group.rotation.y,wallSide:item.wallSide,wallOffset:item.wallAxis?wallOffset(item):undefined});if(!moved?.ok){arday3D?.houseEditor?.cancelGroup?.();toast(moved?.reason||'家具位置无法保存')}else{persistFurniture(item);persistSupportedChildren(item);arday3D?.houseEditor?.endGroup?.();toast(item.name+'位置已保存');advanceEditTutorial('decorate-furniture-moved')}}else{arday3D?.houseEditor?.cancelGroup?.()}}
    pointers.delete(e.pointerId);drag=null;pinchCenter=null;inertiaTheta=0;inertiaPhi=0;
    return true;
   }return false;}
  function handleNormalModePointerUp(e){if(constructionMode!=='play')return false;
   if(doorTap&&doorTap.pointerId===e.pointerId){
    const tap=doorTap,dist=Math.hypot(e.clientX-tap.x,e.clientY-tap.y);doorTap=null;sceneDismissTap=null;
    if(e.type==='pointerup'&&dist<18){
     enterRoomFromDoor(tap.target);
    }
    return;
   }
   if(hallTap&&hallTap.pointerId===e.pointerId){
    const tap=hallTap;hallTap=null;const dist=Math.hypot(e.clientX-tap.x,e.clientY-tap.y);
    if(e.type==='pointerup'&&dist<18){
     if(tap.point){const dx=tap.point.x-hallScene.center.x,dz=tap.point.z-hallScene.center.z,len=Math.hypot(dx,dz),scale=len>hallScene.radius?hallScene.radius/len:1;target.set(hallScene.center.x+dx*scale,0,hallScene.center.z+dz*scale);pose='idleWalk';basePose='idle';idleWalkStartedAt=performance.now();}
     else if(tap.action)activateHallZone(tap.action);
     pointers.delete(e.pointerId);drag=null;pinchCenter=null;inertiaTheta=0;inertiaPhi=0;return;
    }
   }
   if(furnitureTap&&furnitureTap.pointerId===e.pointerId){
    const tap=furnitureTap;furnitureTap=null;sceneDismissTap=null;characterTap=null;
    if(e.type==='pointerup'&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<18){invokeFurnitureAction(tap.item);return}
   }
   if(characterTap&&characterTap.pointerId===e.pointerId){
    const tap=characterTap;characterTap=null;sceneDismissTap=null;
    if(e.type==='pointerup'&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<18){
     const lines=window.ArdayCharacterTapLines;
     arday3D?.showCharacterTap?.();
     if(Array.isArray(lines)&&lines.length)say(lines[Math.floor(Math.random()*lines.length)]);
     return;
    }
   }
   if(sceneDismissTap&&sceneDismissTap.pointerId===e.pointerId){
    const tap=sceneDismissTap;sceneDismissTap=null;
    if(e.type==='pointerup'&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<18)closeFurnitureActions();
   }
   pointers.delete(e.pointerId);
   if(pointers.size===0){drag=null;pinchCenter=null;pinchAngle=0;if(e.type==='pointerup'){inertiaTheta=dragVelocityTheta;inertiaPhi=dragVelocityPhi}dragVelocityTheta=0;dragVelocityPhi=0}
   if(pointers.size===1){const p=[...pointers.values()][0];drag={x:p.x,y:p.y}}
  }
  function endPointer(e){
   const owned=wallDrag?.pointerId===e.pointerId||floorVertexDrag?.pointerId===e.pointerId||wallCreationDrag?.pointerId===e.pointerId||furnitureDrag?.pointerId===e.pointerId||pointers.has(e.pointerId);
   if(!owned)return;
   if(constructionMode==='build'&&handleBuildModePointerUp(e))return;
   if(constructionMode==='decorate'&&handleFurnishingModePointerUp(e))return;
   if(constructionMode==='play'&&handleNormalModePointerUp(e))return;
   pointers.delete(e.pointerId);
   if(pointers.size===0){drag=null;pinchCenter=null;pinchStart=0;pinchAngle=0;inertiaTheta=0;inertiaPhi=0;dragVelocityTheta=0;dragVelocityPhi=0;}
   else if(pointers.size===1){const point=[...pointers.values()][0];drag={x:point.x,y:point.y};pinchCenter=null;pinchStart=0;}
  }
  gestureSurface.addEventListener('pointerup',endPointer);gestureSurface.addEventListener('pointercancel',endPointer);gestureSurface.addEventListener('lostpointercapture',endPointer);
  window.addEventListener('pointerup',e=>{if(pointers.has(e.pointerId))endPointer(e)});
  window.addEventListener('pointercancel',e=>{if(pointers.has(e.pointerId))endPointer(e)});
  gestureSurface.addEventListener('wheel',e=>{
   if(e.target.closest('button,.day-timeline,.calendar-view,.drawer,input,textarea,select'))return;
   targetRadius+=e.deltaY*.012;applyCamera();e.preventDefault();
  },{passive:false});
  const feedbackEffects=[];
  const statNames={energy:'精力',hunger:'食欲',clean:'卫生',fun:'娱乐',agility:'敏捷',strength:'力量',intelligence:'智力',perception:'感知',will:'意志'};
  function showCharacterTap(){
   const group=new T.Group();group.position.copy(person.position);group.position.y+=1.95;scene.add(group);
   const starShape=new T.Shape();
   for(let point=0;point<10;point++){const angle=Math.PI*.5+point*Math.PI/5,radius=point%2?.42:1,x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;if(point===0)starShape.moveTo(x,y);else starShape.lineTo(x,y)}
   starShape.closePath();
   const starGeometry=new T.ShapeGeometry(starShape);
   const palette=[0xffe4a6,0xf4c987,0xd98d68,0xfff2d6,0xe8b879,0xf7dba7,0xc98261];
   for(let i=0;i<7;i++){
    const material=new T.MeshBasicMaterial({color:palette[i],transparent:true,opacity:.96,depthWrite:false,side:T.DoubleSide});
    const star=new T.Mesh(starGeometry,material),angle=i/7*Math.PI*2,radius=.055+(i%2)*.025;
    star.scale.setScalar(i%3===0?.022:.016);star.userData.baseScale=star.scale.x;
    star.position.set(Math.cos(angle)*radius,Math.sin(angle)*(.07+(i%3)*.012),.04+(i%3)*.01);
    star.rotation.z=angle*.28+(i%2?.18:-.18);group.add(star);
   }
   feedbackEffects.push({group,age:0,duration:.78,kind:'tap'});
  }
  function showStatGain(gains){
   const entries=Object.entries(gains||{}).filter(([key,value])=>statNames[key]&&Number(value)>0);if(!entries.length)return;
   entries.slice(0,3).forEach(([key,value],index)=>{
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');
    ctx.fillStyle='rgba(22,34,35,.72)';ctx.beginPath();ctx.roundRect(12,12,488,104,32);ctx.fill();
    ctx.fillStyle='#f4dfad';ctx.font='600 52px "Noto Serif SC",serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(statNames[key]+'  +'+(Math.round(Number(value)*10)/10),256,65);
    const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;
    const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,opacity:.86,depthWrite:false,depthTest:true}));
    sprite.position.copy(person.position);sprite.position.y+=2.35+index*.22;sprite.scale.set(1.45,.36,1);scene.add(sprite);
    feedbackEffects.push({group:sprite,age:0,duration:1.05,kind:'gain',texture});
   });
  }
  function updateFeedbackEffects(dt){
   for(let i=feedbackEffects.length-1;i>=0;i--){
    const effect=feedbackEffects[i];effect.age+=dt;const progress=Math.min(1,effect.age/effect.duration),fade=1-progress;
    effect.group.position.y+=dt*(effect.kind==='tap'?.48:.34);
    if(effect.kind==='tap'){effect.group.rotation.y+=dt*1.8;effect.group.children.forEach((child,j)=>{child.rotation.x+=dt*(1.8+j*.12);child.rotation.z+=dt*(j%2?2.1:-2.1);child.material.opacity=.92*fade;child.scale.setScalar(child.userData.baseScale*(.88+Math.sin(progress*Math.PI)*.12))})}
    else effect.group.material.opacity=.86*fade;
    if(progress>=1){scene.remove(effect.group);effect.group.traverse?.(node=>{if(node.material){if(Array.isArray(node.material))node.material.forEach(m=>m.dispose());else node.material.dispose()}});effect.texture?.dispose();feedbackEffects.splice(i,1)}
   }
  }
  function frame(t){const frameInterval=roomMode==='hall'?1000/30:1000/40;if(t-lastDraw<frameInterval){arday3D.raf=requestAnimationFrame(frame);return}const dt=Math.min(.06,(t-last)/1000);last=t;updateDaylight();moteMaterial.uniforms.uTime.value=t*.001;updateFeedbackEffects(dt);if(decorating)updateResizeHandles();if(pointers.size===0){targetTheta+=inertiaTheta*dt*1000;targetPhi+=inertiaPhi*dt*1000;const damp=Math.exp(-dt*5.2);inertiaTheta*=damp;inertiaPhi*=damp;if(Math.abs(inertiaTheta)<.000002)inertiaTheta=0;if(Math.abs(inertiaPhi)<.000002)inertiaPhi=0;applyCamera()}syncCamera(dt);
   if(roomMode==='hall'){
    const dx=target.x-hallScene.center.x,dz=target.z-hallScene.center.z,len=Math.hypot(dx,dz);if(len>hallScene.radius){const k=hallScene.radius/len;target.x=hallScene.center.x+dx*k;target.z=hallScene.center.z+dz*k;}
    const follow=1-Math.exp(-dt*3);cameraTarget.x+=(person.position.x+hallCameraOffset.x-cameraTarget.x)*follow;cameraTarget.z+=(person.position.z+hallCameraOffset.z-cameraTarget.z)*follow;
   }
   let delta=new T.Vector3(target.x-person.position.x,0,target.z-person.position.z),distance=delta.length(),moving=distance>.075;
   if(activeActivity==='chat'&&chatSeatRoam&&chatSeatRoam.room===roomMode&&chatSeatRoam.stops.length>1){
    const roam=chatSeatRoam;
    if(roam.phase==='sit'&&pose==='sit'&&!moving&&t>=roam.nextAt){
     pose='stand';basePose='stand';target.set(person.position.x,0,person.position.z);
     roam.phase='pause';roam.nextAt=t+1250+Math.random()*550;
    }else if(roam.phase==='pause'&&t>=roam.nextAt){
     roam.index=(roam.index+1)%roam.stops.length;
     const stop=roam.stops[roam.index];target.set(stop.x,0,stop.z);activityFacing=stop.faceAngle;
     pose='walk';basePose='stand';activityTargetY=0;roam.phase='walk';roam.nextAt=0;
    }else if(roam.phase==='walk'&&!moving&&distance<=.075){
     const stop=roam.stops[roam.index];pose='sit';basePose='sit';
     seatedHeight=Math.max(.12,Math.min(1.05,resolveSeatSurfaceY(stop.item)));
     activityTargetY=0;activityFacing=stop.faceAngle;roam.phase='sit';roam.nextAt=t+5200+Math.random()*3000;
    }
   }else if(activeActivity!=='chat')chatSeatRoam=null;

   if(moving){const step=Math.min(distance,(roomMode==='hall'?2.35:pose==='idleWalk'?1.7:1.55)*dt);person.position.add(delta.clone().normalize().multiplyScalar(step));
    if(roomMode==='hall'){const dx=person.position.x-hallScene.center.x,dz=person.position.z-hallScene.center.z,len=Math.hypot(dx,dz);if(len>hallScene.radius){person.position.x=hallScene.center.x+dx/len*hallScene.radius;person.position.z=hallScene.center.z+dz/len*hallScene.radius;target.copy(person.position);}}
   }
   if(stairTraversal&&activeActivity==='stairs'){
    const pathLength=Math.max(.001,Math.hypot(stairTraversal.endX-stairTraversal.startX,stairTraversal.endZ-stairTraversal.startZ));
    const travelled=Math.hypot(person.position.x-stairTraversal.startX,person.position.z-stairTraversal.startZ),progress=Math.max(0,Math.min(1,travelled/pathLength));
    person.position.y=stairTraversal.fromY+(stairTraversal.toY-stairTraversal.fromY)*progress;
    if(!moving&&progress>=.999){person.position.set(stairTraversal.endX,stairTraversal.toY,stairTraversal.endZ);target.copy(person.position);activityTargetY=stairTraversal.toY;stairTraversal=null;activeActivity='idle';basePose='idle';pose='idle';}
   }else person.position.y+=(target.y-person.position.y)*(1-Math.exp(-dt*5));
   if(pose==='walk'&&activeActivity!=='walk'&&activeActivity!=='stairs'&&distance<.42){pose=basePose;target.y=activityTargetY;}
   if(activeActivity==='stairs'&&!stairTraversal&&!moving&&Math.abs(target.y-person.position.y)<.06){person.position.y=target.y;activityTargetY=target.y;activeActivity='idle';basePose='idle';pose='idle';}
   if(pose!=='wake'){const desiredRigX=['sleep','bedRead','bedRest'].includes(pose)?-Math.PI/2:0;rig.rotation.x+=(desiredRigX-rig.rotation.x)*(1-Math.exp(-dt*(moving?4.5:6)));}
   rig.scale.y+=((pose==='walk'?1:activityScaleY)-rig.scale.y)*(1-Math.exp(-dt*5));
   if(pose==='walk'&&activeActivity==='walk'){if(moving)walkPauseUntil=0;else if(!walkPauseUntil)walkPauseUntil=t+650;else if(t>=walkPauseUntil){walkIndex=(walkIndex+1)%walkRoute.length;target.set(...walkRoute[walkIndex]);walkPauseUntil=0;}}
   const roamAllowed=false;
   if(roamAllowed&&pose!=='idleWalk'&&pose!=='wave'&&!moving&&t>idleNextMove){
    const choices=['sofa','table','window','rug','shelf','center','outside','desk'];
    let pick=positions[choices[Math.floor(Math.random()*choices.length)]];
    if(Math.hypot(pick[0]-person.position.x,pick[2]-person.position.z)<1.1)pick=positions.outside;
    target.set(...pick);pose='idleWalk';idleWalkStartedAt=t;
   }
   if(roamAllowed&&pose==='wave'&&idleGestureUntil&&t>idleGestureUntil){pose=basePose;idleGestureUntil=0;idleNextMove=t+350;}
   if(roamAllowed&&pose!=='idleWalk'&&pose!=='wave'&&!moving&&t>idleNextGesture){pose='wave';idleGestureUntil=t+1500;idleNextGesture=t+5500+Math.random()*3500;}
   if(roamAllowed&&pose==='idle'&&!moving&&t>idleNextMove){
    const choices=['sofa','table','window','rug','shelf','center','outside','desk'];
    let pick=positions[choices[Math.floor(Math.random()*choices.length)]];
    if(Math.hypot(pick[0]-person.position.x,pick[2]-person.position.z)<1.25)pick=positions.outside;
    target.set(...pick);pose='idleWalk';idleWalkStartedAt=t;
   }
   if(pose==='idleWalk'&&!moving&&distance<.075&&t>idleWalkStartedAt+350){if(wakeExitLanding){wakeExitLanding=false;pose='idle';target.y=0;}else{pose=basePose;idleNextMove=t+1800+Math.random()*2600;}}
   // Keep the standing idle pose still; run the full animation only for active actions.
    if(activeActivity!=='idle'||moving||pose!=='idle'){
if(moving)phase+=dt*9;
   if(moving){
    // A readable chibi walk cycle: alternating high knee lift, heel recovery,
    // counter-swinging arms and a small vertical body bounce.
    const gaitSpeed=roomMode==='hall'?10.5:9.5;
    phase+=dt*(gaitSpeed-9);
    legs.forEach((l,i)=>{
     const gait=phase+i*Math.PI,stride=Math.sin(gait),swing=Math.max(0,Math.cos(gait)),heelStrike=Math.max(0,-Math.cos(gait));
     l.hip.position.x+=(l.side*(.15+swing*.035)-l.hip.position.x)*.24;
     l.hip.position.y+=(-.02+swing*.035-l.hip.position.y)*.22;
     l.hip.rotation.x=stride*.68;
     l.hip.rotation.z=l.side*(.04+swing*.035);
     l.knee.rotation.x=swing*.88;
     l.ankle.rotation.x+=(-(l.hip.rotation.x+l.knee.rotation.x)*.55-l.ankle.rotation.x)*.32;
     l.foot.rotation.x+=(heelStrike*.32-swing*.30-stride*.045-l.foot.rotation.x)*.42;
     l.toe.rotation.x+=(swing*.44-l.toe.rotation.x)*.38;
    });
    arms.forEach((a,i)=>{
     const armSwing=Math.sin(phase+i*Math.PI);
     a.shoulder.rotation.x=armSwing*.42;
     a.shoulder.rotation.z=a.side*(.075+Math.sin(phase+i*Math.PI)*.055);
     a.elbow.rotation.x=-.16+Math.max(0,-armSwing)*.14;
     a.wrist.rotation.x=armSwing*.11;
     a.fingers.forEach((finger,j)=>{
      finger.base.rotation.x+=(.10+Math.max(0,armSwing+j*.08)*.10-finger.base.rotation.x)*.24;
      finger.tip.rotation.x+=(.14-finger.tip.rotation.x)*.24;
     });
    });
    const bounce=Math.abs(Math.sin(phase*2))*.02;
    rig.position.y+=(bounce-rig.position.y)*.32;
    pelvis.rotation.x+=(Math.sin(phase)*.055-pelvis.rotation.x)*.18;
    pelvis.rotation.z+=(Math.sin(phase)*.035-pelvis.rotation.z)*.18;
    spineUpper.rotation.x+=(-Math.sin(phase)*.035-spineUpper.rotation.x)*.16;
    body.rotation.y=Math.sin(phase)*.045;
    person.rotation.y+=(Math.atan2(delta.x,delta.z)-person.rotation.y)*(1-Math.exp(-dt*8));
   }
   else{
    if(pose!=='sit')rig.position.y+=(0-rig.position.y)*.18;
    if(activeActivity!=='idle'){const turn=Math.atan2(Math.sin(activityFacing-person.rotation.y),Math.cos(activityFacing-person.rotation.y));person.rotation.y+=turn*(1-Math.exp(-dt*7));}
    legs.forEach(l=>{
     const wakeProgress=pose==='wake'?Math.max(0,Math.min(1,(t-wakeStartedAt)/5200)):1;
     const wakeEase=wakeProgress*wakeProgress*(3-2*wakeProgress);
     const hipTarget=pose==='wake'?-.78*(1-wakeEase):pose==='sit'?-1.02:pose==='bedRead'?-.16:pose==='bedRest'?-.08:0;
     const kneeTarget=pose==='wake'?1.02*(1-wakeEase):pose==='sit'?1.34:pose==='bedRead'?.28:pose==='bedRest'?.16:0;
     const hipX=l.side*.15;
     const hipY=pose==='wake'?-.02-.18*(1-wakeEase):pose==='sit'?-.17:-.02;
     const hipSpread=pose==='sit'?l.side*.035:0;
     const ankleTarget=-(hipTarget+kneeTarget)*.58;
     const footTarget=pose==='sit'?.10:pose==='bedRead'?.06:0;
     const toeTarget=pose==='sit'?-.04:0;
     l.hip.position.x+=(hipX-l.hip.position.x)*.12;
     l.hip.position.y+=(hipY-l.hip.position.y)*.1;
     l.hip.rotation.x+=(hipTarget-l.hip.rotation.x)*.1;
     l.hip.rotation.z+=(hipSpread-l.hip.rotation.z)*.12;
     l.knee.rotation.x+=(kneeTarget-l.knee.rotation.x)*.1;
     l.ankle.rotation.x+=(ankleTarget-l.ankle.rotation.x)*.12;
     l.foot.rotation.x+=(footTarget-l.foot.rotation.x)*.12;
     l.toe.rotation.x+=(toeTarget-l.toe.rotation.x)*.12;
    });
    if(activeActivity==='exercise'&&pose==='walk'&&distance<.075){legs.forEach((l,i)=>{const gait=t*.014+i*Math.PI,stride=Math.sin(gait),swing=Math.max(0,Math.cos(gait));l.hip.rotation.x=stride*.34;l.knee.rotation.x=Math.max(0,stride)*.46;l.ankle.rotation.x=-(l.hip.rotation.x+l.knee.rotation.x)*.48;l.foot.rotation.x=swing*.12-stride*.025;l.toe.rotation.x=swing*.24})}
    const reading=activeActivity==='read',writing=activeActivity==='write',eating=activeActivity==='eat'||activeActivity==='food',cooking=activeActivity==='cook',weightTraining=activeActivity==='exercise'&&pose!=='walk',typing=['work','computerWork','program'].includes(activeActivity),gaming=['computerPlay','game'].includes(activeActivity),browsing=activeActivity==='browseWeb',pianoPlaying=activeActivity==='playPiano',hugging=activeActivity==='hug',watching=activeActivity==='watchTV',listening=activeActivity==='listenRecords'||activeActivity==='music',conversing=activeActivity==='chat',drinkingTea=false,inspecting=activeActivity==='bouquet'||activeActivity==='admireFlowers'||activeActivity==='admireDecor'||activeActivity==='admireView',smelling=activeActivity==='smellFlowers',washing=activeActivity==='wash'||activeActivity==='laundry',resting=activeActivity==='rest'||activeActivity==='sitChair';
    arms.forEach((a,i)=>{
     const wakeProgress=pose==='wake'?Math.max(0,Math.min(1,(t-wakeStartedAt)/5200)):1,wakeBrace=pose==='wake'?(1-wakeProgress):0;
     let shoulderX=pose==='wake'?.58*wakeBrace:pose==='sit'?.04:0;
     let elbowX=pose==='wake'?-.92*wakeBrace:pose==='sit'?-.18:0;
     let wristX=0;
     let shoulderZ=pose==='wake'?(i===0?.42:-.42)*wakeBrace:pose==='sit'?.15:0;
     if(pose==='sleep'){shoulderX=.015;elbowX=-.32;wristX=0;shoulderZ=i===0?.055:-.055}
     if(reading){shoulderX=.12+Math.sin(t*.003+i*2.2)*.075;elbowX=-.58+Math.sin(t*.004+i*2.8)*.12;shoulderZ=(i===0?.23:-.18)+Math.sin(t*.002+i)*.025}
     if(typing){shoulderX=.18+Math.sin(t*.012+i*2.5)*.025;elbowX=-.72+Math.sin(t*.01+i)*.035;shoulderZ=i===0?.16:-.16}
     if(cooking){shoulderX=.38+Math.sin(t*.008+i*1.8)*.08;elbowX=-.82+Math.sin(t*.009+i*2)*.08;shoulderZ=i===0?.28:-.24}
     if(weightTraining){shoulderX=.42+Math.sin(t*.012+i*Math.PI)*.1;elbowX=-.92+Math.max(0,Math.sin(t*.012+i*Math.PI))*.28;shoulderZ=i===0?.22:-.22}
     if(gaming){shoulderX=.34+Math.sin(t*.009+i*2.2)*.055;elbowX=-.7+Math.sin(t*.012+i*2)*.08;shoulderZ=i===0?.2:-.2}
     if(browsing){shoulderX=.14+Math.sin(t*.004+i*2)*.035;elbowX=-.5+Math.sin(t*.006+i)*.045;shoulderZ=i===0?.2:-.14}
     if(pianoPlaying){shoulderX=.3+Math.sin(t*.014+i*Math.PI)*.065;elbowX=-.58+Math.sin(t*.017+i*Math.PI)*.1;shoulderZ=i===0?.2:-.2}
     if(hugging){shoulderX=.22+Math.sin(t*.002+i)*.025;elbowX=-.78;shoulderZ=i===0?.48:-.48}
      if(writing){shoulderX=.3+Math.sin(t*.009+i*2.5)*.045;elbowX=-.84+Math.sin(t*.014+i)*.045;shoulderZ=i===0?.24:-.13}
     if(eating){shoulderX=.52+Math.sin(t*.006+i*2.8)*.12;elbowX=-.92+Math.sin(t*.008+i*2.1)*.1;shoulderZ=i===0?.34:-.3}
      if(watching){shoulderX=.04+Math.sin(t*.0018+i)*.025;elbowX=-.22;shoulderZ=i===0?.18:-.18}
      if(listening){shoulderX=.02+Math.sin(t*.0015+i*2)*.035;elbowX=-.3+Math.sin(t*.0012+i)*.035;shoulderZ=i===0?.22:-.2}
      if(conversing){shoulderX=.12+Math.sin(t*.004+i*1.8)*.12;elbowX=-.42+Math.sin(t*.003+i*2)*.12;shoulderZ=i===0?.28:-.24}
      if(drinkingTea&&i===0){shoulderX=.46+Math.sin(t*.0017)*.035;elbowX=-.86;shoulderZ=.34}
      if(inspecting){shoulderX=.18+Math.sin(t*.002+i)*.035;elbowX=-.62;shoulderZ=i===0?.3:-.22}
      if(smelling){shoulderX=.26+Math.sin(t*.003+i)*.04;elbowX=-.78;shoulderZ=i===0?.36:-.28}
      if(washing){shoulderX=.35+Math.sin(t*.007+i*2)*.09;elbowX=-.9+Math.sin(t*.008+i)*.06;shoulderZ=i===0?.3:-.3}
      if(resting){shoulderX=.02+Math.sin(t*.001+i)*.025;elbowX=-.12;shoulderZ=i===0?.08:-.08}
     a.shoulder.rotation.x+=(shoulderX-a.shoulder.rotation.x)*.09;
     a.shoulder.rotation.z+=(shoulderZ-a.shoulder.rotation.z)*.08;
     a.elbow.rotation.x+=(elbowX-a.elbow.rotation.x)*.09;a.wrist.rotation.x+=(wristX-a.wrist.rotation.x)*.12;
     const fingerCurl=pianoPlaying?.18:(eating||cooking||washing)?.34:typing?.10:writing?.16:hugging?.22:.07;
     a.fingers.forEach((finger,j)=>{const flex=fingerCurl+(j===4?.08:0);finger.base.rotation.x+=(flex-finger.base.rotation.x)*.14;finger.tip.rotation.x+=(flex*.72-finger.tip.rotation.x)*.14});
    });
    const torsoLean=pose==='sit'?-.10:writing?-.09:reading?-.07:cooking?-.055:weightTraining?.045:0;
    pelvis.rotation.x+=(torsoLean*.42-pelvis.rotation.x)*.055;spine.rotation.x+=(torsoLean*.34-spine.rotation.x)*.055;spineUpper.rotation.x+=(torsoLean*.24-spineUpper.rotation.x)*.055;spineUpper.rotation.z+=(0-spineUpper.rotation.z)*.08;
    if(pose==='wake'){const progress=Math.max(0,Math.min(1,(t-wakeStartedAt)/5200)),turnSpeed=progress<.28?.85:progress<.72?1.35:2.1;rig.rotation.x+=(0-rig.rotation.x)*(1-Math.exp(-dt*turnSpeed));body.position.y+=(-.16*(1-progress)-body.position.y)*.075;body.rotation.x+=(-.18*(1-progress)-body.rotation.x)*.055;head.rotation.x+=((t>=wakeLookAt?-.08:-.22)-head.rotation.x)*.035;head.rotation.y+=((t>=wakeLookAt?.12:0)-head.rotation.y)*.025;if(progress>=1){basePose='idle';activeActivity='idle';rig.rotation.x=0;body.position.y=0;body.rotation.x=0;if(wakeExitTarget){pose='idleWalk';target.set(wakeExitTarget[0],person.position.y,wakeExitTarget[2]);wakeExitLanding=true;idleWalkStartedAt=t;}else{pose='idle';target.copy(person.position);}wakeExitTarget=null;idleNextMove=t+6500;idleNextGesture=t+8500;}}

    if(writing){head.rotation.x+=(-.13+Math.sin(t*.0018)*.025-head.rotation.x)*.035}
     if(reading&&Math.sin(t*.0011)>.985){head.rotation.y+=(.42-head.rotation.y)*.12;head.rotation.x+=((pose==='bedRead'?.04:-.08)-head.rotation.x)*.12}
     if(gaming){head.rotation.x+=(-.08+Math.sin(t*.002)*.025-head.rotation.x)*.035}
     if(browsing){head.rotation.x+=(-.09+Math.sin(t*.0025)*.02-head.rotation.x)*.035}
     if(pianoPlaying){head.rotation.x+=(-.12+Math.sin(t*.0015)*.025-head.rotation.x)*.035;head.rotation.y+=(Math.sin(t*.0018)*.08-head.rotation.y)*.035}
     if(watching){head.rotation.y+=(Math.sin(t*.0007)*.1-head.rotation.y)*.025;head.rotation.x+=(-.035-head.rotation.x)*.025}
     if(listening){head.rotation.z+=(Math.sin(t*.0011)*.035-head.rotation.z)*.035;head.rotation.x+=(-.055-head.rotation.x)*.025}
     if(conversing){head.rotation.y+=(Math.sin(t*.002)*.18-head.rotation.y)*.045;head.rotation.x+=(Math.sin(t*.0027)*.045-head.rotation.x)*.04}
     if(drinkingTea){head.rotation.x+=(-.08+Math.sin(t*.0017)*.035-head.rotation.x)*.04}
     if(inspecting){head.rotation.x+=(-.16+Math.sin(t*.0015)*.025-head.rotation.x)*.035;head.rotation.y+=(Math.sin(t*.0012)*.12-head.rotation.y)*.035}
     if(smelling){head.rotation.x+=(-.24-head.rotation.x)*.045;head.rotation.y+=(Math.sin(t*.001)*.035-head.rotation.y)*.04}
     if(washing){head.rotation.x+=(-.12+Math.sin(t*.002)*.025-head.rotation.x)*.04}
     if(resting){head.rotation.x+=(Math.sin(t*.001)*.025-head.rotation.x)*.025}
   }
   if(pose==='wave'&&activeActivity!=='idle'){arms[1].shoulder.rotation.x=Math.sin(t*.004)*.22;arms[1].shoulder.rotation.z=-.72+Math.sin(t*.002)*.035;arms[1].elbow.rotation.x=-.85+Math.sin(t*.006)*.22;arms[1].wrist.rotation.z=.12+Math.sin(t*.008)*.16}
   body.rotation.x+=((pose==='bedRead'?-.34:pose==='bedRest'?-.58:0)-body.rotation.x)*.055;
   body.rotation.z+=(0-body.rotation.z)*.08;
   body.rotation.y+=(0-body.rotation.y)*.08;
   if(pose!=='sleep'){
    head.rotation.y+=(0-head.rotation.y)*.08;
    head.rotation.x+=(0-head.rotation.x)*.08;
   }else{
    head.rotation.x*=.94;head.rotation.y*=.94;head.rotation.z*=.94;
   }
   const seatedAndArrived=pose==='sit'&&!moving&&distance<=.075;
   // Seated characters use the measured seat height instead of the standing settle target.
   if(pose==='sit'&&!moving){
    const desiredSeatHeight=seatedAndArrived?seatedHeight:0;
    rig.position.y+=(desiredSeatHeight-rig.position.y)*(1-Math.exp(-dt*10));
   }
   if(pose!=='wake')body.position.y+=((seatedAndArrived?-.48:0)-body.position.y)*.08;
   
   
    }
    if(activeActivity==='idle'&&!moving&&pose==='idle'){
      // Clamp small root-height drift and keep the standing rig on a neutral rest pose.
      person.position.y=target.y;
      rig.position.set(0,0,0);rig.rotation.set(0,0,0);rig.scale.set(1,1,1);
      body.position.set(0,0,0);body.rotation.set(0,0,0);
      bones.forEach(bone=>bone.rotation.set(0,0,0));
      legs.forEach(leg=>{leg.hip.position.x=leg.side*.15;leg.hip.position.y=-.02});
     }
     if(activeActivity==='sleep'&&pose==='sleep'&&!moving)eyeGroups.forEach(g=>{g.scale.y=.055});
   if(t>lastBlink&&activeActivity!=='sleep'){eyeGroups.forEach(g=>{g.scale.y=.12});setTimeout(()=>{if(activeActivity!=='sleep')eyeGroups.forEach(g=>{g.scale.y=1})},90);lastBlink=t+2400+Math.random()*2600;}
    updateFurnitureHotspots();
   // Pose-aware contact grounding complements the character's live projected shadow.
   const contactPose=pose==='sleep'||pose==='sit'?'rest':moving?'move':'stand';
   const contactScale=contactPose==='rest'?(pose==='sleep'?[1.52,.78]:[1.28,.86]):contactPose==='move'?[1.08+Math.abs(Math.sin(phase*2))*.12,.94]:[1,1];
   shadow.scale.set(contactScale[0],contactScale[1],1);
   shadow.material.opacity=contactPose==='rest'?.145:contactPose==='move'?.115:.10;
   shadow.position.y=.018+Math.max(0,rig.position.y+body.position.y)*.012;
   syncLampShadowTarget();if(lampShadow.castShadow){renderer.shadowMap.needsUpdate=true;shadowMapDirty=false}else if(shadowMapDirty){renderer.shadowMap.needsUpdate=true;shadowMapDirty=false}renderer.render(scene,camera);lastDraw=t
   arday3D.raf=requestAnimationFrame(frame)}
  scene.traverse(o=>{
   if(!o.isMesh||o.userData.hallIllustration)return;
   const architecturalRole=o.userData?.architecturalRole;
   if(['wall-segment','floor-surface','ceiling-surface'].includes(architecturalRole)){o.castShadow=false;o.receiveShadow=architecturalRole!=='ceiling-surface'}
   const mats=Array.isArray(o.material)?o.material:[o.material],opaque=mats.every(m=>m&&!m.transparent&&(m.opacity??1)>=.98);
   const excluded=o.userData.furnitureContactShadow||o.userData.inkOutline||o.userData.windowScenery;
   if(!opaque||excluded){o.castShadow=false;o.receiveShadow=false}
   // Room architecture is static: retain floor reception, but avoid re-rendering
   // fixed walls, tiles and built-in scenery into the dynamic shadow map.
   let node=o.parent,insideStaticRoom=false,insideFurniture=false;
   while(node){
    if(node.userData?.furnitureKey){insideFurniture=true;break}
    if([living,bedroom,kitchen,bathroom].includes(node)){insideStaticRoom=true;break}
    node=node.parent;
   }
   if(insideStaticRoom&&!insideFurniture){
    o.castShadow=false;
    o.receiveShadow=opaque&&[living,bedroom,kitchen,bathroom].some(room=>room.userData.floorMesh===o);
   }
  });
  updateDaylight(true);applyInkOutlines(scene);
  function cancelGesture(){if(wallDrag||furnitureDrag||floorVertexDrag||wallCreationDrag){const wallPointer=wallDrag?.pointerId,furniturePointer=furnitureDrag?.pointerId,floorPointer=floorVertexDrag?.pointerId,wallCreatePointer=wallCreationDrag?.pointerId;wallDrag=null;wallDragRoomId=null;wallCreationDrag=null;clearWallCreationPreview();const activeFurnitureDrag=furnitureDrag;furnitureDrag=null;floorVertexDrag=null;[wallPointer,furniturePointer,floorPointer,wallCreatePointer].filter(id=>id!==undefined).forEach(id=>{try{if(gestureSurface.hasPointerCapture(id))gestureSurface.releasePointerCapture(id)}catch(_){}});if(!activeFurnitureDrag?.item?.pendingPlacement)arday3D?.houseEditor?.cancelGroup?.()}pointers.forEach((_,id)=>{try{if(gestureSurface.hasPointerCapture(id))gestureSurface.releasePointerCapture(id)}catch(_){}});pointers.clear();drag=null;doorTap=null;pinchStart=0;inertiaTheta=0;inertiaPhi=0;dragVelocityTheta=0;dragVelocityPhi=0}
  arday3D={scene,camera,renderer,host,kitchen,bedroom,living,fitCameraToHouse,syncRoomVisibility:syncHouseRoomVisibility,cancelGesture,cancelPendingStairPlacement:()=>{const pending=pendingStairPlacement?.entity;if(!pending)return false;if(!s.inventory.some(item=>item.id===pending.id))s.inventory.push({...pending});pendingStairPlacement=null;save();return true},clearEditSelection:()=>{selectFurniture(null);selectedCustomWall=null;selectedFloorRoomId=null;selectedFloorSurfaceId=null;selectedFloorSlabSelected=false;wallCreationDrag=null;wallCreationToolActive=false;wallDeletionToolActive=false;buildSelectionMode='floor';wallCreationButton?.setAttribute('aria-pressed','false');wallDeletionButton?.setAttribute('aria-pressed','false');clearWallCreationPreview();stage.querySelector('.house-wall-context-action')?.remove()},syncEditModeUI:()=>{if(!building){wallCreationToolActive=false;wallDeletionToolActive=false;wallCreationButton?.setAttribute('aria-pressed','false');wallDeletionButton?.setAttribute('aria-pressed','false')}syncFloorSwitchVisibility();updateResizeHandles();const room=getActiveHouseRoomRecord(),root=room&&roomSceneRoots.get(room.id);if(room&&root)applySavedRoomFinishesToRoot(root,room);invalidateShadowMap()},houseEditor:window.ArdayHouseEditor.create(window.ArdayHouseData.migrate(s),s.placed,({house,placed,preview,label,affectedRoomIds,operationLabel})=>{s.house=house;s.placed=placed;window.ArdayHouseData.linkCeilingSurfaces(house);const operation=operationLabel||label;if(preview&&label==='move-object'){}else if(label==='group-commit'&&operation==='move-object')refreshHouseArchitecture(affectedRoomIds);else if(preview&&(label==='move-floor-vertex'||label==='resize-floor-slab-edge'))refreshHouseFloorSurface(affectedRoomIds?.[0]||selectedFloorRoomId);else if(affectedRoomIds?.length&&operation==='resize-room-edge')refreshHouseArchitecture(affectedRoomIds);else if(!preview)refreshHouseArchitecture();if(!preview)save()}),updateActivity,resize,setRoom,setActiveFloor,setFloorDisplayMode,setCeilingDisplayMode,climbStair,showCharacterTap,showStatGain,consumePlacedMeal:id=>{const item=furnitureRegistry.find(x=>x.id===id);if(!item)return false;if(selectedFurniture===item){selectedFurniture=null;rotateFurnitureButton.disabled=true;removeFurnitureButton.disabled=true;refreshDyePalette()}disposeFurnitureResources(item.group);item.group.parent?.remove(item.group);item.button?.remove();furnitureRegistry.splice(furnitureRegistry.indexOf(item),1);s.placed=s.placed.filter(x=>x.id!==id);save();updateFurnitureHotspots();return true},applyRoomFinish:(id)=>{if(roomMode==='hall'||(!id.startsWith('buy-wallpaper-')&&!id.startsWith('buy-floor-')))return false;const room=roomMode,root=getActiveHouseRoomRoot()||(room==='bedroom'?bedroom:room==='kitchen'?kitchen:room==='bathroom'?bathroom:living),finishes=s.roomFinishes||(s.roomFinishes={}),finish=finishes[room]||(finishes[room]={floor:'buy-floor-oak-plank',wallpaper:'buy-wallpaper-warm-white'});if(id.startsWith('buy-wallpaper-')){finish.wallpaper=id;applyWallpaperToRoom(root,id)}else{finish.floor=id;applyFloorToRoom(root,id)}return room} ,getRoom:()=>decorating&&activeBuildRoomId?activeBuildRoomId:roomMode,getSceneRoom:()=>roomMode,getFurnitureById:id=>furnitureRegistry.find(item=>String(item.id)===String(id))||null,selectFurnitureById:id=>{const item=furnitureRegistry.find(x=>x.id===id);if(item)selectFurniture(item)},placeOwnedFurniture:entity=>{if(!entity||typeof entity!=='object'||!entity.id||!entity.name)return false;if(entity.itemId==='buy-furniture-staircase'||entity.id==='buy-furniture-staircase'||entity.name==='室内楼梯'||entity.itemId==='室内楼梯'){if(roomMode==='hall')enterRoomFromDoor('living');if(roomMode==='hall'){toast('请先进入房间');return false}if(constructionMode!=='build')setConstructionMode('build');let floor=s.house?.floors?.find(item=>item.id===activeFloorId),upper=floor&&s.house.floors.find(item=>Number(item.elevation)>Number(floor.elevation)+.05);if(floor&&!upper){const lower=s.house.floors.filter(item=>Number(item.elevation)<Number(floor.elevation)-.05).sort((a,b)=>Number(b.elevation)-Number(a.elevation))[0];if(lower){setActiveFloor(lower.id,'overview');renderFloorButtons();floor=lower;upper=s.house.floors.find(item=>Number(item.elevation)>Number(floor.elevation)+.05)}}if(!floor||!upper){toast('请先增建上层');return false}pendingStairPlacement={entity};toast('点击楼板选择楼梯位置');return true}if(constructionMode!=='decorate')setConstructionMode('decorate');const currentFloor=s.house?.floors?.find(floor=>floor.id===activeFloorId),selectedBuildRoom=currentFloor?.rooms?.find(room=>room.id===activeBuildRoomId),targetRoom=(selectedBuildRoom||currentFloor?.rooms?.find(room=>(room.roomStackId||room.id)===(roomMode==='hall'?'living':roomMode))||currentFloor?.rooms?.[0])?.id||(roomMode==='hall'?'living':roomMode);if(roomMode==='hall')enterRoomFromDoor('living');const item=createOwnedFurniture(entity.name,{...entity,room:targetRoom});if(!item)return false;if(item.pendingPlacement){item.pendingEntity={...entity};s.inventory.push({...entity});}syncHouseRoomVisibility();selectFurniture(item);advanceEditTutorial('decorate-furniture-selected');if(item.pendingPlacement)pendingPlacementTools.style.display='flex';updateFurnitureHotspots();return true},raf:0};
  const decorateTools=document.createElement('div');decorateTools.className='decorate-tools house-build-tools';Object.assign(decorateTools.style,{gap:'5px',maxWidth:'calc(100% - 16px)',flexWrap:'wrap',right:'8px',bottom:'8px'});
  const pendingPlacementTools=document.createElement('div');pendingPlacementTools.className='furniture-placement-confirm';pendingPlacementTools.style.display='none';
  const confirmPlacementButton=document.createElement('button');confirmPlacementButton.type='button';confirmPlacementButton.textContent='确认摆放';
  const cancelPlacementButton=document.createElement('button');cancelPlacementButton.type='button';cancelPlacementButton.textContent='取消';
  Object.assign(pendingPlacementTools.style,{position:'static',transform:'none',zIndex:'auto',display:'none',gap:'8px',padding:'0',borderRadius:'0',background:'transparent',boxShadow:'none',alignItems:'center',marginLeft:'auto'});
  [confirmPlacementButton,cancelPlacementButton].forEach(button=>Object.assign(button.style,{border:'0',borderRadius:'10px',padding:'8px 12px',fontFamily:'inherit',fontSize:'12px',fontWeight:'600',background:button===confirmPlacementButton?'#6d806b':'#e4d8c7',color:button===confirmPlacementButton?'#fff':'#554839',cursor:'pointer',touchAction:'manipulation'}));
  pendingPlacementTools.append(confirmPlacementButton,cancelPlacementButton);Object.assign(pendingPlacementTools.style,{position:'absolute',left:'50%',right:'auto',bottom:'58px',transform:'translateX(-50%)',zIndex:'96',marginLeft:'0'});stage.appendChild(pendingPlacementTools);
  confirmPlacementButton.onclick=()=>{const item=selectedFurniture;if(!item?.pendingPlacement)return;const valid=item.wallAxis?!!item.pendingValid&&canPlaceOnWall(item,item.wallSide,wallOffset(item)):canPlaceFurniture(item,item.group.position.x,item.group.position.z,item.group.rotation.y);if(!valid){toast('这个位置仍与家具或房间边界冲突');return}item.pendingPlacement=false;item.pendingValid=true;s.inventory=s.inventory.filter(entry=>entry.id!==item.id);selectFurniture(item);persistFurniture(item);pendingPlacementTools.style.display='none';save();updateFurnitureHotspots();toast(item.name+'已摆放')};
  cancelPlacementButton.onclick=()=>{const item=selectedFurniture;if(!item?.pendingPlacement)return;s.placed=s.placed.filter(entry=>entry.id!==item.id);disposeFurnitureResources(item.group);item.group.parent?.remove(item.group);item.button?.remove();furnitureRegistry.splice(furnitureRegistry.indexOf(item),1);selectedFurniture=null;pendingPlacementTools.style.display='none';save();render();toast('已取消摆放，物品已放回背包')};
  rotateFurnitureButton.textContent='↻';
  rotateFurnitureButton.setAttribute('aria-label','旋转家具 15 度');
  rotateFurnitureButton.title='旋转 15°';
  let activeBuildRoomId=null;
  const buildActionTools=document.createElement('nav');buildActionTools.className='house-build-action-tools';buildActionTools.hidden=true;buildActionTools.setAttribute('aria-label','楼层与建筑工具');
  const buildFloorSwitch=document.createElement('div');buildFloorSwitch.className='house-build-floor-switch';
  const floorDisplayButton=document.createElement('button');floorDisplayButton.type='button';floorDisplayButton.className='house-build-floor-chip';floorDisplayButton.textContent='◫';floorDisplayButton.title='切换全部楼层/当前楼层显示';floorDisplayButton.setAttribute('aria-label','切换楼层显示');
  floorDisplayButton.onclick=()=>{setFloorDisplayMode(floorDisplayMode==='overview'?'play':'overview');renderBuildFloorSwitch()};
  const createFloorButton=document.createElement('button');createFloorButton.type='button';createFloorButton.className='house-build-floor-chip house-build-floor-add';createFloorButton.textContent='＋';createFloorButton.title='在当前楼层上方增建一层';createFloorButton.setAttribute('aria-label','增建楼层');
  const wallCreationButton=document.createElement('button');wallCreationButton.type='button';wallCreationButton.className='house-build-floor-chip house-build-wall-tool';wallCreationButton.textContent='墙';wallCreationButton.title='在地板上拖动，自由绘制室内墙段';wallCreationButton.setAttribute('aria-label','自由绘制墙体');wallCreationButton.setAttribute('aria-pressed','false');
  wallCreationButton.onclick=()=>{wallCreationToolActive=!wallCreationToolActive;if(wallCreationToolActive)wallDeletionToolActive=false;buildSelectionMode=wallCreationToolActive?'wall':'floor';wallCreationButton.setAttribute('aria-pressed',String(wallCreationToolActive));wallDeletionButton.setAttribute('aria-pressed',String(wallDeletionToolActive));if(wallCreationToolActive){selectedFloorSlabSelected=false;toast('在地板上拖动，放置墙体')}else toast('已退出划墙工具');updateResizeHandles()};
  const wallDeletionButton=document.createElement('button');wallDeletionButton.type='button';wallDeletionButton.className='house-build-floor-chip house-build-wall-delete-tool';wallDeletionButton.textContent='删';wallDeletionButton.title='点击墙体，将其敲碎拆除';wallDeletionButton.setAttribute('aria-label','敲碎墙体');wallDeletionButton.setAttribute('aria-pressed','false');Object.assign(wallDeletionButton.style,{minWidth:'32px',width:'32px',padding:'0'});
  wallDeletionButton.onclick=()=>{wallDeletionToolActive=!wallDeletionToolActive;if(wallDeletionToolActive)wallCreationToolActive=false;buildSelectionMode=wallDeletionToolActive?'wall-delete':'floor';wallDeletionButton.setAttribute('aria-pressed',String(wallDeletionToolActive));wallCreationButton.setAttribute('aria-pressed',String(wallCreationToolActive));if(wallDeletionToolActive){selectedCustomWall=null;selectedFloorSlabSelected=false;toast('点击要敲碎的墙体')}else toast('已退出拆墙工具');updateResizeHandles()};
  function recordHouseConstructionExpense(amount,note){
   if(typeof moneyRecord==='function')moneyRecord('shared','expense',amount,note);
   else{s.moneyLog=Array.isArray(s.moneyLog)?s.moneyLog:[];s.moneyLog.unshift({account:'shared',kind:'expense',amount,note,at:Date.now()});s.moneyLog=s.moneyLog.slice(0,40)}
  }
  function houseBoundsFromPolygon(polygon){if(!Array.isArray(polygon)||polygon.length<3)return null;const xs=polygon.map(point=>Number(point?.[0])).filter(Number.isFinite),zs=polygon.map(point=>Number(point?.[1])).filter(Number.isFinite);if(xs.length<3||zs.length<3)return null;return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)}}
  function houseFloorSurfacePolygon(roomId){const floor=s.house?.floors?.find(item=>item.rooms?.some(room=>room.id===roomId)),room=floor?.rooms?.find(item=>item.id===roomId),surface=floor?.floorSurfaces?.find(item=>item.roomId===roomId||item.sourceSlabId===room?.floorSlabId);return Array.isArray(surface?.polygon)?surface.polygon.map(point=>point.slice()):null}
  function houseFloorSlabBounds(roomId){return houseBoundsFromPolygon(houseFloorSurfacePolygon(roomId))}
  function finishPaidFloorExpansion({beforeBounds,afterBounds,beforePolygon,afterPolygon,title='房屋扩建',measure='polygon'}){const hasPolygon=Array.isArray(beforePolygon)&&beforePolygon.length>=3&&Array.isArray(afterPolygon)&&afterPolygon.length>=3,freeStarterTiles=36,polygonTiles=hasPolygon?window.ArdayHouseEditor.countBillableAddedFloorModules(beforePolygon,afterPolygon,freeStarterTiles):0,boundsTiles=beforeBounds&&afterBounds?window.ArdayHouseEditor.countBillableAddedGridTiles(beforeBounds,afterBounds,freeStarterTiles):0,addedTiles=measure==='bounds'?boundsTiles:(hasPolygon?polygonTiles:boundsTiles),cost=window.ArdayHouseEditor.expansionCost(addedTiles);if(addedTiles<=0||cost<=0)return false;showHousePaymentDialog({title,detail:'新增地板 '+addedTiles+' 格。确认支付后，墙体与地板才会正式保存。',cost,onCancel:()=>{arday3D?.houseEditor?.cancelGroup?.();renderFloorButtons();updateResizeHandles();toast('未支付，房屋扩建已撤销')},onPay:()=>{if((Number(s.money)||0)<cost){arday3D?.houseEditor?.cancelGroup?.();toast('共同账户余额不足，扩建已撤销');return}s.money=Math.max(0,Number(s.money)||0)-cost;recordHouseConstructionExpense(cost,'房屋扩建：新增地板 '+addedTiles+' 格');arday3D?.houseEditor?.endGroup?.();save();render();updateResizeHandles();toast('已支付 ¥'+cost.toLocaleString('zh-CN')+'，新增 '+addedTiles+' 格地板');advanceEditTutorial('build-wall-resized')}});return true}
  function showHousePaymentDialog({title,detail,cost,onPay,onCancel}){
   const overlay=document.createElement('div');overlay.className='house-payment-backdrop';
   const panel=document.createElement('section');panel.className='house-payment-dialog';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title);
   const kicker=document.createElement('small');kicker.textContent='建筑施工结算';
   const heading=document.createElement('h3');heading.textContent=title;
   const description=document.createElement('p');description.textContent=detail;
   const amount=document.createElement('strong');amount.className='house-payment-amount';amount.textContent='¥'+Number(cost).toLocaleString('zh-CN');
   const balance=document.createElement('small');balance.className='house-payment-balance';balance.textContent='共同账户余额  ¥'+Math.max(0,Number(s.money)||0).toLocaleString('zh-CN');
   const actions=document.createElement('div');actions.className='house-payment-actions';
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消';
   const affordable=(Number(s.money)||0)>=Number(cost);
   const pay=document.createElement('button');pay.type='button';pay.className='primary';pay.textContent=affordable?'支付并完成':'余额不足';pay.disabled=!affordable;
   let closed=false;const close=()=>{if(closed)return;closed=true;overlay.remove()};
   cancel.onclick=()=>{close();onCancel?.()};pay.onclick=()=>{if((Number(s.money)||0)<Number(cost)){pay.disabled=true;pay.textContent='余额不足';return}close();onPay?.()};
   overlay.addEventListener('click',event=>{if(event.target===overlay){close();onCancel?.()}});
   actions.append(cancel,pay);panel.append(kicker,heading,description,amount,balance,actions);overlay.appendChild(panel);document.body.appendChild(overlay);cancel.focus();
  }
  function syncFloorSwitchVisibility(){
   const drawerOpen=!!$('drawer')?.classList.contains('open'),calendarOpen=stage.classList.contains('calendar-mode');
   const visible=roomMode!=='hall'&&!drawerOpen&&!calendarOpen;
   buildActionTools.hidden=!visible;createFloorButton.hidden=constructionMode!=='build';wallCreationButton.hidden=constructionMode!=='build';wallDeletionButton.hidden=constructionMode!=='build';floorDisplayButton.hidden=false;
  }
  function renderBuildFloorSwitch(){
   buildFloorSwitch.replaceChildren();
   const floors=(s.house?.floors||[]).slice().sort((a,b)=>Number(a.elevation)-Number(b.elevation));
   floors.forEach((floor,index)=>{
    const button=document.createElement('button');button.type='button';button.className='house-build-floor-chip';button.textContent=['一','二','三','四','五','六','七','八'][index]+'层';button.setAttribute('aria-pressed',String(floor.id===activeFloorId));button.setAttribute('aria-label','切换到'+button.textContent);
    button.onclick=()=>{if(setActiveFloor(floor.id,floorDisplayMode)){renderFloorButtons();updateResizeHandles();syncFloorSwitchVisibility()}};
    buildFloorSwitch.append(button);
   });
   floorDisplayButton.setAttribute('aria-pressed',String(floorDisplayMode==='overview'));syncFloorSwitchVisibility();buildFloorSwitch.append(floorDisplayButton,wallCreationButton,wallDeletionButton,createFloorButton);
  }
  const renderFloorButtons=()=>{
   const floor=s.house?.floors?.find(item=>item.id===activeFloorId),rooms=floor?.rooms||[];
   const preferred=rooms.find(room=>room.id===activeBuildRoomId)||rooms.find(room=>room.id===roomMode)||rooms.find(room=>room.roomStackId===roomMode)||rooms[0];
   activeBuildRoomId=preferred?.id||null;
   renderBuildFloorSwitch();syncHouseRoomVisibility();syncCamera(1);
  };
  const getBuildRoom=()=>s.house?.floors?.find(floor=>floor.id===activeFloorId)?.rooms?.find(room=>room.id===activeBuildRoomId)||s.house?.floors?.find(floor=>floor.id===activeFloorId)?.rooms?.[0]||null;
  createFloorButton.onclick=()=>{
   const floors=s.house?.floors||[];if(floors.length>=8){toast('当前最多支持八层');return}
   const floorCosts=[50000,100000,180000,300000,500000,800000,1200000],cost=floorCosts[Math.min(floors.length-1,floorCosts.length-1)];
   showHousePaymentDialog({title:'增建'+(floors.length+1)+'层',detail:'新增整层建筑结构、楼板与墙体。',cost,onCancel:()=>{},onPay:()=>{
    if((Number(s.money)||0)<cost){toast('共同账户余额不足');return}
    const result=arday3D.houseEditor.createFloor(activeFloorId);if(!result.ok){toast(result.reason);return}
    s.money=Math.max(0,Number(s.money)||0)-cost;recordHouseConstructionExpense(cost,'房屋建造：增建'+(floors.length+1)+'层');
    const top=s.house.floors.slice().sort((a,b)=>Number(b.elevation)-Number(a.elevation))[0];if(top)setActiveFloor(top.id,'overview');
    save();render();renderFloorButtons();updateResizeHandles();toast('已支付 ¥'+cost.toLocaleString('zh-CN')+'，增建完成');
   }});
  };
  buildActionTools.append(buildFloorSwitch);
  // Position the floor selector relative to the actual 3D play surface.
  Object.assign(buildActionTools.style,{position:'absolute',left:'12px',right:'auto',top:'auto',bottom:'12px',transform:'none',zIndex:'120',pointerEvents:'auto',maxWidth:'calc(100% - 24px)'});
  ['position','left','right','top','bottom','transform','z-index'].forEach(property=>{
   const values={position:'absolute',left:'12px',right:'auto',top:'auto',bottom:'12px',transform:'none','z-index':'120'};
   buildActionTools.style.setProperty(property,values[property],'important');
  });
  stage.appendChild(buildActionTools);renderFloorButtons();
  const floorSwitchObserver=new MutationObserver(syncFloorSwitchVisibility);
  floorSwitchObserver.observe(stage,{attributes:true,attributeFilter:['class']});
  floorSwitchObserver.observe($('drawer'),{attributes:true,attributeFilter:['class']});
  syncFloorSwitchVisibility();
  const furnitureContextTools=document.createElement('div');furnitureContextTools.className='house-furniture-context-tools';Object.assign(furnitureContextTools.style,{display:'flex',alignItems:'center',gap:'5px',minHeight:'34px',flexWrap:'wrap'});furnitureContextTools.append(rotateFurnitureButton,removeFurnitureButton);furnitureContextTools.hidden=true;decorateTools.replaceChildren(furnitureContextTools);
  Object.assign(decorateTools.style,{position:'absolute',left:'auto',right:'10px',top:'auto',bottom:'10px',transform:'none',width:'auto',maxWidth:'none',maxHeight:'none',alignItems:'center',justifyContent:'flex-end',flexDirection:'row',flexWrap:'nowrap',gap:'8px',padding:'0',background:'transparent',border:'0',borderRadius:'0',boxShadow:'none',boxSizing:'border-box',overflow:'visible'});
  ['pointer-events','position','background','border','box-shadow','padding','left','right','top','bottom','transform','max-height','overflow-y','z-index'].forEach((property)=>{const values={'pointer-events':'auto','position':'absolute','background':'transparent','border':'0','box-shadow':'none','padding':'0','left':'auto','right':'10px','top':'auto','bottom':'10px','transform':'none','max-height':'none','overflow-y':'visible','z-index':'96'};decorateTools.style.setProperty(property,values[property],'important')});
  stage.appendChild(decorateTools);stage.appendChild(dyePalette);renderFloorButtons();
  const resizeHandleLayer=document.createElement('div');resizeHandleLayer.className='house-resize-handles';Object.assign(resizeHandleLayer.style,{position:'absolute',inset:'0',zIndex:'98',pointerEvents:'none'});
  const resizeHandles={};let selectedCustomWall=null,selectedFloorRoomId=null,selectedFloorSurfaceId=null,selectedFloorSlabSelected=false,lastBuildMode='play';
  const customNodeHandles=[0,1].map(endpointIndex=>{const button=document.createElement('button');button.type='button';button.className='house-node-handle';button.textContent='✥';button.title='拖动墙段节点';button.setAttribute('aria-label',endpointIndex===0?'拖动墙段起点':'拖动墙段终点');Object.assign(button.style,{position:'absolute',width:'34px',height:'34px',padding:'0',display:'none',placeItems:'center',border:'2px solid #fff8ec',borderRadius:'50%',background:'#a35f45',color:'#fff',font:'700 20px/1 sans-serif',boxShadow:'0 2px 8px #33231666',pointerEvents:'auto',touchAction:'none',cursor:'move'});button.addEventListener('pointerdown',event=>{event.preventDefault();event.stopPropagation();const room=s.house.floors.flatMap(f=>f.rooms||[]).find(item=>item.id===selectedCustomWall?.roomId),floor=s.house.floors.find(item=>item.rooms?.some(r=>r.id===room?.id)),wall=floor?.walls?.find(item=>item.id===selectedCustomWall?.wallId),line=wall?.segments?.[0],root=[...roomSceneRoots.values()].find(item=>item.userData.houseRoomId===room?.id);if(!room||!line||!root)return;const plane=new T.Plane(new T.Vector3(0,1,0),-Number(root.position.y||floor.elevation||0));pointerNdc.set(((event.clientX-stage.getBoundingClientRect().left)/stage.clientWidth)*2-1,-((event.clientY-stage.getBoundingClientRect().top)/stage.clientHeight)*2+1);raycaster.setFromCamera(pointerNdc,camera);const point=raycaster.ray.intersectPlane(plane,new T.Vector3());if(!point)return;wallDrag={pointerId:event.pointerId,roomId:room.id,wallId:wall.id,wallSide:'custom',custom:true,endpointIndex,customStart:line.start.slice(),customEnd:line.end.slice(),plane,root,startPoint:point.clone(),lastUpdate:0,moved:false,lastReject:''};arday3D?.houseEditor?.beginGroup?.();pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});gestureSurface.setPointerCapture(event.pointerId)});resizeHandleLayer.appendChild(button);return button});
  const floorVertexHandles=Array.from({length:32},(_,vertexIndex)=>{
   const button=document.createElement('button');button.type='button';button.className='house-floor-vertex-handle';button.textContent='✥';button.title='拖动地板边界顶点';button.setAttribute('aria-label','拖动地板顶点 '+(vertexIndex+1));
   Object.assign(button.style,{position:'absolute',width:'32px',height:'32px',padding:'0',display:'none',placeItems:'center',border:'2px solid #fff8ec',borderRadius:'50%',background:'#9a7655',color:'#fff',font:'700 19px/1 sans-serif',boxShadow:'0 2px 8px #33231666',pointerEvents:'auto',touchAction:'none',cursor:'move'});
   button.addEventListener('pointerdown',event=>{
    if(constructionMode!=='build'||!selectedFloorSlabSelected||!selectedFloorRoomId)return;
    event.preventDefault();event.stopPropagation();
    const roomId=selectedFloorRoomId,floor=s.house.floors.find(item=>item.rooms?.some(room=>room.id===roomId)),room=floor?.rooms?.find(item=>item.id===roomId),surface=floor?.floorSurfaces?.find(item=>item.id===selectedFloorSurfaceId)||floor?.floorSurfaces?.find(item=>item.roomId===roomId||item.sourceSlabId===room?.floorSlabId),root=roomSceneRoots.get(roomId),index=Number(button.dataset.vertexIndex);
    if(!floor||!surface||!root||!Number.isInteger(index))return;
    const plane=new T.Plane(new T.Vector3(0,1,0),-(Number(root.position.y||floor.elevation||0)+.12)),rect=stage.getBoundingClientRect();
    pointerNdc.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointerNdc,camera);
    const point=raycaster.ray.intersectPlane(plane,new T.Vector3());if(!point)return;
    floorVertexDrag={pointerId:event.pointerId,roomId,surfaceId:surface.id,vertexIndex,plane,startPolygon:surface.polygon.map(point=>point.slice()),lastUpdate:0,moved:false,lastReject:''};
    arday3D?.houseEditor?.beginGroup?.();pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});gestureSurface.setPointerCapture(event.pointerId);
   });
   resizeHandleLayer.appendChild(button);return button;
  });
  const roomGrid=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x9b8065,transparent:true,opacity:.42,depthWrite:false}));roomGrid.name='house-edit-grid';roomGrid.visible=false;scene.add(roomGrid);let roomGridKey='';
  ['back','front','left','right'].forEach(side=>{const button=document.createElement('button');button.type='button';button.className='house-resize-handle';button.textContent=side==='back'||side==='front'?'↕':'↔';button.setAttribute('aria-label',side==='back'?'向后调整墙体':side==='front'?'向前调整墙体':side==='left'?'向左调整墙体':'向右调整墙体');Object.assign(button.style,{position:'absolute',width:'38px',height:'38px',padding:'0',display:'none',placeItems:'center',border:'2px solid #fff8ec',borderRadius:'50%',background:'#8b6b4e',color:'#fff',font:'700 24px/1 sans-serif',boxShadow:'0 2px 8px #33231666',pointerEvents:'auto',touchAction:'none',cursor:'ew-resize'});button.addEventListener('pointerdown',event=>{event.preventDefault();event.stopPropagation();const activeRoot=getActiveHouseRoomRoot()||(roomMode==='bedroom'?bedroom:roomMode==='kitchen'?kitchen:roomMode==='bathroom'?bathroom:living),roomId=activeRoot?.userData?.houseRoomId,room=s.house.floors.flatMap(f=>f.rooms||[]).find(item=>item.id===roomId);if(!room)return;const floorRecord=s.house.floors.find(f=>f.rooms?.some(r=>r.id===roomId)),slab=floorRecord?.floorSlabs?.find(item=>item.roomId===roomId),floorSurface=floorRecord?.floorSurfaces?.find(item=>item.roomId===roomId||item.sourceSlabId===room.floorSlabId),floorResize=selectedFloorSlabSelected&&selectedFloorRoomId===roomId&&!!slab&&!slab.suppressedByUser,bounds=floorResize?houseBoundsFromPolygon(floorSurface?.polygon):window.ArdayHouseEditor.roomRect(room),axis=side==='back'||side==='front'?'z':'x',edge=side==='back'?bounds.minZ:side==='front'?bounds.maxZ:side==='left'?bounds.minX:bounds.maxX,center=new T.Vector3((bounds.minX+bounds.maxX)/2,Number(activeRoot.position.y||0)+.12,(bounds.minZ+bounds.maxZ)/2);if(side==='back')center.z=bounds.minZ;if(side==='front')center.z=bounds.maxZ;if(side==='left')center.x=bounds.minX;if(side==='right')center.x=bounds.maxX;const plane=new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()).normalize(),center),rect=stage.getBoundingClientRect();pointerNdc.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointerNdc,camera);const startPoint=raycaster.ray.intersectPlane(plane,new T.Vector3());if(!startPoint)return;wallDrag={pointerId:event.pointerId,roomId,side,floorResize,plane,root:activeRoot,startPoint:startPoint.clone(),startEdge:edge,startBounds:{...bounds},startPolygon:Array.isArray(floorSurface?.polygon)?floorSurface.polygon.map(point=>point.slice()):null,edgeAxis:axis,lastUpdate:0,moved:false,lastReject:''};wallDragRoomId=roomId;arday3D?.houseEditor?.beginGroup?.();pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});gestureSurface.setPointerCapture(event.pointerId);});resizeHandles[side]=button;resizeHandleLayer.appendChild(button)});
  stage.appendChild(resizeHandleLayer);
  function updateResizeHandles(){const currentBuildMode=constructionMode;if(currentBuildMode!==lastBuildMode){selectedCustomWall=null;selectedFloorRoomId=null;selectedFloorSurfaceId=null;selectedFloorSlabSelected=false;lastBuildMode=currentBuildMode}const activeRoot=getActiveHouseRoomRoot()||(roomMode==='bedroom'?bedroom:roomMode==='kitchen'?kitchen:roomMode==='bathroom'?bathroom:living),roomId=activeRoot?.userData?.houseRoomId,room=s.house.floors.flatMap(f=>f.rooms||[]).find(item=>item.id===roomId),enabled=!!building&&roomMode!=='hall'&&!!room&&activeRoot.visible;if(!enabled){Object.values(resizeHandles).forEach(button=>button.style.display='none');customNodeHandles.forEach(button=>button.style.display='none');floorVertexHandles.forEach(button=>button.style.display='none');roomGrid.visible=false;decorateTools.style.setProperty('display',selectedFurniture&&decorating&&!building?'flex':'none','important');furnitureContextTools.hidden=building||!selectedFurniture;syncFloorSwitchVisibility();return}const floor=s.house.floors.find(f=>f.rooms?.some(r=>r.id===room.id)),slab=floor?.floorSlabs?.find(item=>item.roomId===room.id),surface=floor?.floorSurfaces?.find(item=>item.id===selectedFloorSurfaceId)||floor?.floorSurfaces?.find(item=>item.roomId===room.id||item.sourceSlabId===room.floorSlabId),polygon=surface?.polygon||[],floorSelected=selectedFloorSlabSelected&&selectedFloorRoomId===room.id&&!!surface&&!surface.suppressedByUser,b=floorSelected&&polygon.length?{minX:Math.min(...polygon.map(point=>point[0])),maxX:Math.max(...polygon.map(point=>point[0])),minZ:Math.min(...polygon.map(point=>point[1])),maxZ:Math.max(...polygon.map(point=>point[1]))}:window.ArdayHouseEditor.roomRect(room),y=Number(activeRoot.position.y||0)+.12,edgeLines={back:[[b.minX,y,b.minZ],[b.maxX,y,b.minZ]],front:[[b.minX,y,b.maxZ],[b.maxX,y,b.maxZ]],left:[[b.minX,y,b.minZ],[b.minX,y,b.maxZ]],right:[[b.maxX,y,b.minZ],[b.maxX,y,b.maxZ]]},placedHandlePoints=[];for(const side of ['back','front','left','right']){const button=resizeHandles[side];if(floorSelected||!isWallFaceVisible(activeRoot,side)){button.style.display='none';continue}const [a,c]=edgeLines[side],candidates=[.25,.5,.75].map(t=>new T.Vector3(a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,a[2]+(c[2]-a[2])*t).project(camera)).filter(point=>point.z>=-1&&point.z<=1);if(!candidates.length){button.style.display='none';continue}const chosen=candidates.reduce((best,point)=>{const screen=[(point.x+1)*.5*stage.clientWidth,(-point.y+1)*.5*stage.clientHeight],distance=placedHandlePoints.length?Math.min(...placedHandlePoints.map(other=>Math.hypot(screen[0]-other[0],screen[1]-other[1]))):0,score=placedHandlePoints.length?distance:(Math.abs(point.x)<.08?1:0);return !best||score>best.score?{point,screen,score}:best},null);placedHandlePoints.push(chosen.screen);button.style.display='grid';button.style.left=chosen.screen[0]+'px';button.style.top=chosen.screen[1]+'px';button.style.transform='translate(-50%,-50%)'}floorVertexHandles.forEach((button,index)=>{const vertex=polygon[index];if(!floorSelected||!vertex){button.style.display='none';return}button.dataset.vertexIndex=String(index);const p=new T.Vector3(vertex[0],y+.04,vertex[1]).project(camera);if(p.z< -1||p.z>1){button.style.display='none';return}button.style.display='grid';button.style.left=((p.x+1)*.5*stage.clientWidth)+'px';button.style.top=((-p.y+1)*.5*stage.clientHeight)+'px';button.style.transform='translate(-50%,-50%)'});furnitureContextTools.hidden=building||!selectedFurniture;const showContextDock=!!decorating&&!building&&!!selectedFurniture;decorateTools.style.setProperty('display',showContextDock?'flex':'none','important');buildActionTools.hidden=roomMode==='hall'||(constructionMode!=='build'&&(s.house?.floors||[]).length<2);createFloorButton.hidden=constructionMode!=='build';floorDisplayButton.hidden=constructionMode!=='build';roomGrid.visible=!!building;const gridStep=window.ArdayHouseEditor.floorModuleGrid||window.ArdayHouseEditor.grid||.3,gridY=Number(activeRoot.position.y||0)+.018,roomFloorPolygons=(floor?.floorSurfaces||[]).filter(item=>item.roomId===room.id&&!item.suppressedByUser&&Array.isArray(item.polygon)&&item.polygon.length>=3).map(item=>item.polygon),gridPolygons=floorSelected?[polygon]:(roomFloorPolygons.length?roomFloorPolygons:(Array.isArray(room.topologyPolygons)&&room.topologyPolygons.length?room.topologyPolygons:[Array.isArray(room.topologyPolygon)&&room.topologyPolygon.length>=3?room.topologyPolygon:(polygon.length>=3?[polygon]:[[b.minX,b.minZ],[b.maxX,b.minZ],[b.maxX,b.maxZ],[b.minX,b.maxZ]])])),gridKey=JSON.stringify([gridPolygons,gridY,gridStep]);if(gridKey!==roomGridKey){const vertices=[];for(const [a,z] of window.ArdayHouseEditor.gridSegments(gridPolygons,gridStep))vertices.push(a[0],gridY,a[1],z[0],gridY,z[1]);const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));roomGrid.geometry.dispose();roomGrid.geometry=geometry;roomGridKey=gridKey}if(selectedCustomWall?.roomId===room.id){const floor=s.house.floors.find(item=>item.rooms?.some(r=>r.id===room.id)),wall=floor?.walls?.find(item=>item.id===selectedCustomWall.wallId),line=wall?.segments?.[0];if(!line){selectedCustomWall=null;customNodeHandles.forEach(button=>button.style.display='none')}else{[line.start,line.end].forEach((endpoint,index)=>{const p=new T.Vector3(endpoint[0],y+.04,endpoint[1]).project(camera),button=customNodeHandles[index];if(p.z< -1||p.z>1){button.style.display='none';return}button.style.display='grid';button.style.left=((p.x+1)*.5*stage.clientWidth)+'px';button.style.top=((-p.y+1)*.5*stage.clientHeight)+'px';button.style.transform='translate(-50%,-50%)'})}}else customNodeHandles.forEach(button=>button.style.display='none')}
  arday3D?.syncEditModeUI?.();refreshHouseArchitecture();stage.classList.add('three-ready');resize();setRoom('living');updateActivity(s.currentActivity||'idle');
  if(window.ResizeObserver){arday3D.ro=new ResizeObserver(resize);arday3D.ro.observe(stage)}window.addEventListener('resize',resize);
  arday3D.raf=requestAnimationFrame(frame);return true;
 }catch(e){
  console.error('Arday 3D initialization failed:',e);
  if(host&&host.parentNode)host.remove();
  stage.classList.remove('three-ready');
  let status=stage.querySelector('.three-status');
  if(!status){status=document.createElement('div');status.className='three-status';stage.appendChild(status)}
  arday3DError='3D 初始化失败：'+String(e?.message||e||'未知错误').slice(0,120);status.textContent=arday3DError;window.ArdaySceneFallback?.show(stage);
  return false;
 }
}
function updateArday3D(activity=s.activeInteraction?.activity||s.currentActivity||'idle',anchor=s.activeInteraction?.anchor||s.currentActivityAnchor||null,room=s.activeInteraction?.room||s.currentActivityRoom||null,furnitureId=s.activeInteraction?.furnitureId||s.currentActivityFurnitureId||null){
 const stage=$('stage');let mode=stage.classList.contains('hall-mode')?'hall':stage.classList.contains('bathroom-mode')?'bathroom':stage.classList.contains('kitchen-mode')?'kitchen':stage.classList.contains('bedroom-mode')?'bedroom':'living';if(privateRoomKeys.includes(mode)&&!s.roomUnlocks?.[mode]){stage.classList.remove('bedroom-mode','kitchen-mode','bathroom-mode');mode='living'}
 if(arday3D){arday3D.setRoom(mode);if(s.introWakePending){s.introWakePending=false;arday3D.updateActivity('wake',null,'living',null)}else arday3D.updateActivity(activity,anchor,room,furnitureId)}
 else{
  const status=stage.querySelector('.three-status');
  if(status)status.textContent=arday3DError||(arday3DLoading?'3D 引擎加载中…':'3D 场景尚未就绪，正在等待场景初始化。');
 }
}

ensurePersonalGoal(Date.now());applyOffline();ensureSchedule();s.visits++;render();renderCalendar();generateDailyEvents();save();
initArday3D();if(s.activeInteraction)presentActivity(s.activeInteraction.activity,s.activeInteraction.anchor||null,s.activeInteraction.room||null,s.activeInteraction.furnitureId||null);else if(s.introStage==='awakening'){s.introWakePending=true;updateArday3D('wake',null,'living',null)}else updateArday3D();
// Room doors change only the player's viewpoint. Arday's schedule and
// physical location remain controlled by the simulation clock.

const starterGiftDetail='欢迎进入 ARDAY。检测到初始角色 Arday 的生存状态为「濒死」。这份补给是为你的第一次行动准备的。请领取附件，再到背包的「副本道具」分类中，将急救包用于 Arday。另外，家具商店的每个一级分类可任选两件家具免费领取，超过两件后按商品标价购买。';
s.events.forEach(event=>{if(event?.rewardBundle&&event.title==='ARDAY 新手补给：先让他活下来')event.detail=starterGiftDetail});
if(isFreshInstall&&!s.introGiftMailCreated){const gift=addEvent('ARDAY 新手补给：先让他活下来',starterGiftDetail,'system-action');if(gift)gift.rewardBundle={firstAid:2,money:1000};s.introGiftMailCreated=true;}
tick();
function showCurrentScheduleBubble(){const now=new Date(),ev=eventAt(dayKey(now),now.getHours()),activity=normalizeActivity(ev?.activity||s.currentActivity||'idle'),meta=activityMeta[activity]||{},title=ev?.title||meta.title||'自己的时间';say(title==='自己的时间'?'我正在处理自己的事。':'我正在'+title+'。')}
function playIntroSequence(){
 if(s.introNarrationCompleted)return;
 s.introNarrationShown=true;s.introStage='awaiting-first-aid';
 const lines=['你是在一个下雨的晚上，偶然遇见这款 App 的。','它藏在一个冷门论坛的下载链接里，名字叫 ARDAY。页面没有宣传图，只有一行介绍：无限流生存模拟。','评论区却很热闹。有人说，副本深处藏着现实里找不到的东西；有人说，那可能是一个答案，也可能是一个人。','你一直在寻找某样东西。你没有告诉任何人具体是什么，但那条评论让你停了很久。','于是你下载了它。安装完成后，没有注册界面，也没有权限申请。屏幕暗了几秒，再亮起时，只剩下一行字：正在匹配初始角色……','匹配完成。角色：Arday。当前生存状态：濒死。','你愣了一下。你甚至还没开始游戏，他怎么就快要活不下去了？','新手补给已经寄到信箱。请先领取急救包，再到背包里确认是否要对 Arday 使用。'];
 let index=Math.max(0,Math.min(lines.length,Math.floor(Number(s.introNarrationIndex)||0)));
 const bubble=$('dialogue');
 const advance=()=>{
  if(index>=lines.length){s.introNarrationCompleted=true;s.introNarrationIndex=lines.length;if(!Number(s.lastPlayerInteractionAt))s.lastPlayerInteractionAt=Date.now();save();bubble._introAdvance=null;bubble.classList.remove('intro-advance-ready');bubble.style.display='none';bubble.style.pointerEvents='none';return}
  saySystem(lines[index]);index++;s.introNarrationIndex=index;save();
  clearTimeout(dialogueTimer);
  armIntroDialogueAdvance(advance);
 };
 advance();
}
if(!s.introNarrationCompleted&&s.introStage==='awaiting-first-aid')playIntroSequence();else if(s.introStage==='awakening'){startArdayAwakening()}else if(s.introStage==='awaiting-first-contact'||s.introStage==='awaiting-void-explanation'||s.introStage==='awaiting-settle-in')renderChatTopics();else if(s.introStage==='settling-in')resumeSettleInDialogue();else showCurrentScheduleBubble();
 // Catch up immediately when Safari restores a backgrounded or suspended tab.
 function dismissRestoredDungeonBoard(){
  if(s.activeDungeon?.mode!=='board')return;
  window.ArdayDungeonBoardRuntime?.pauseBoard?.();
  $('drawer').classList.remove('open');
  document.querySelectorAll('.tool').forEach(button=>button.classList.remove('active'));
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();updateArday3D();if(s.activeDungeon?.mode==='board'&&$('drawer').classList.contains('open'))showDungeonPending()}else{window.ArdayDungeonBoardRuntime?.pauseBoard?.();if(!skipUnloadSave){s.lastOnlineAt=Date.now();save()}}});
 window.addEventListener('pageshow',()=>{dismissRestoredDungeonBoard();tick();updateArday3D()});
 window.addEventListener('pagehide',()=>{dismissRestoredDungeonBoard();window.ArdayDungeonBoardRuntime?.pauseBoard?.();if(!skipUnloadSave){s.lastOnlineAt=Date.now();save()}});
 setInterval(tick,30000);
 setInterval(()=>{if(s.activeInteraction&&Date.now()>=Number(s.activeInteraction.endsAt||0))finishImmediateInteraction(Date.now())},1000);
 setInterval(()=>{const key=keyAt(Date.now());if(s.calendar?.anchor!==key){ensureScheduleAt(Date.now());save();renderCalendar()}render()},60000);

})();
