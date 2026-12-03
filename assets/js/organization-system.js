(()=>{
  function create(deps){
    const {state,factions,itemCatalog,keyAt,dayKey,clamp,save,remember,say,toast,ensureScheduleAt,writeBlockForKey,render,presentActivity,renderCalendar,$,addDungeonItem,addEvent,feedback}=deps;
    function isGuildMember(){return factions.some(f=>f.id===state.factionMembership)}
    function grantGuildTrainingAttribute(at=Date.now()){
      const feedbackBefore=feedback?.capture?.();
      if(!isGuildMember())return {ok:false,reason:'只有组织成员才能训练'};
      const day=keyAt(at);if(state.guildTrainingDate===day)return {ok:false,reason:'今天已经完成每日训练'};
      const keys=['agility','strength','intelligence','perception','willpower'],labels={agility:'敏捷',strength:'力量',intelligence:'智力',perception:'感知',willpower:'意志'};
      const eligible=keys.filter(key=>Number(state.attributes[key])<100);
      if(!eligible.length){state.guildTrainingPending=null;save();return {ok:false,reason:'战斗属性已达到上限'}}
      const key=eligible[Math.floor(Math.random()*eligible.length)];
      let remaining=5,primaryGain=Math.min(remaining,100-Number(state.attributes[key]));
      state.attributes[key]=clamp(Number(state.attributes[key])+primaryGain);remaining-=primaryGain;
      const gains={[key]:primaryGain};
      while(remaining>0){const others=keys.filter(name=>Number(state.attributes[name])<100);if(!others.length)break;const next=others[Math.floor(Math.random()*others.length)];state.attributes[next]=clamp(Number(state.attributes[next])+1);gains[next]=(gains[next]||0)+1;remaining--}
      state.guildTrainingDate=day;state.guildTrainingPending=null;
      const last=String(state.guildTrainingLastDate||''),yesterday=new Date(day+'T00:00:00');yesterday.setDate(yesterday.getDate()-1);
      const yesterdayKey=dayKey(yesterday);
      state.guildTrainingStreak=last===yesterdayKey?Math.max(0,Number(state.guildTrainingStreak)||0)+1:1;
      state.guildTrainingLastDate=day;state.combat=Math.round(keys.reduce((sum,name)=>sum+(Number(state.attributes[name])||0),0)/keys.length);
      const summary=keys.filter(name=>gains[name]).map(name=>labels[name]+' +'+gains[name]).join('、');
      remember('guild-training','完成每日训练：'+summary,1);
      say('训练结束了。今天的训练成果：'+summary+'。连续打卡 '+state.guildTrainingStreak+' 天。');
      const persisted=save();if(feedback&&feedbackBefore)feedback.success('每日训练完成',feedbackBefore,persisted,summary);return {ok:true,key,gains,streak:state.guildTrainingStreak,saved:persisted};
    }
    function beginGuildDailyTraining(at=Date.now()){
      if(!isGuildMember()){toast('只有组织成员才能参加每日训练');return false}
      const now=new Date(at),day=keyAt(at);
      if(now.getHours()!==7){toast('每日训练仅在 07:00–08:00 开放');return false}
      if(state.guildTrainingDate===day||state.guildTrainingPending?.day===day){toast('今天已经参加过每日训练');return false}
      if(state.activeDungeon){toast('副本进行中，暂时无法训练');return false}
      ensureScheduleAt(at);
      const finish=new Date(at);finish.setHours(8,0,0,0);
      writeBlockForKey(day,7,8,{title:'每日训练',kind:'guild-training',activity:'guildTraining',guildTraining:true,source:'player',plannedAt:at});
      state.guildTrainingPending={day,startedAt:at,completesAt:finish.getTime()};
      state.currentActivity='guildTraining';state.currentActivityAnchor='desk';state.currentActivityRoom='living';state.currentActivityFurnitureId=null;
      save();render();presentActivity('guildTraining','desk','living',null);
      if($('stage')?.classList.contains('calendar-mode'))renderCalendar();
      toast('每日训练已开始，08:00 结算属性');return true;
    }
    function combatTrainingDailyCount(at=Date.now()){
      const progress=state.combatTrainingProgress;
      return progress?.day===keyAt(at)?Math.max(0,Math.min(3,Math.floor(Number(progress.count)||0))):0;
    }
    function grantCombatTrainingAttribute(at=Date.now()){
      const feedbackBefore=feedback?.capture?.();
      const day=keyAt(at),count=combatTrainingDailyCount(at);
      if(count>=3)return {ok:false,reason:'今天的训练额度已用完'};
      const eligible=['strength','agility'].filter(key=>Number(state.attributes?.[key])<100);
      if(!eligible.length)return {ok:false,reason:'力量与敏捷均已达到上限'};
      const key=eligible[Math.floor(Math.random()*eligible.length)];
      state.attributes[key]=Math.min(100,(Number(state.attributes[key])||0)+1);
      state.combat=Math.round(['agility','strength','intelligence','perception','willpower'].reduce((sum,name)=>sum+(Number(state.attributes[name])||0),0)/5);
      state.combatTrainingProgress={day,count:count+1};
      const label=key==='strength'?'力量':'敏捷';
      remember('combat-training','完成力量敏捷训练：'+label+' +1',1);
      say('今天的训练有了结果。'+label+'提高了 1 点。还剩 '+(2-count)+' 次训练额度。');
      const persisted=save();if(feedback&&feedbackBefore)feedback.success('力量敏捷训练完成',feedbackBefore,persisted,label+' +1');
      return {ok:true,key,count:count+1,saved:persisted};
    }
    function tapWoodenFish(){
      const feedbackBefore=feedback?.capture?.();
      const reward=Math.round((.5+Math.random())*10)/10;
      state.money=Number(((Number(state.money)||0)+reward).toFixed(1));
      const persisted=save();render();if(feedback&&feedbackBefore)feedback.success('木鱼奖励',feedbackBefore,persisted);else toast('木鱼响了一声，获得 ¥'+reward.toFixed(1));return reward;
    }
    function organizationWeekKey(date=new Date()){const d=new Date(date);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
    function createOrganizationMaterialStock(guildId,week){
      const basicIds=['stimulant','focus','enhancer','resolve','reprieve','renewal','grace','hex'];
      const products=basicIds.map(id=>{const item=itemCatalog[id];return {id,name:item.name,icon:item.icon||'✦',type:item.type}});
      let seed=Array.from(String(guildId)+'|'+String(week)).reduce((value,ch)=>((value*31)+ch.charCodeAt(0))>>>0,2166136261);
      const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
      for(let i=products.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[products[i],products[j]]=[products[j],products[i]]}
      return products.slice(0,4);
    }
    function grantOrganizationMaterial(item){if(!item||!itemCatalog[item.id])return false;return !!addDungeonItem(item.id)}
    function updateOrganizationContributionCompliance(at=Date.now()){
      const member=state.factionMembership;if(!member||member==='anomaly-bureau'||!factions.some(f=>f.id===member))return;
      const todayDate=new Date(at);todayDate.setHours(0,0,0,0);const today=keyAt(todayDate);
      if(!state.guildContributionComplianceDay){state.guildContributionComplianceDay=today;return}
      const parse=key=>{const [y,m,d]=String(key).split('-').map(Number);return new Date(y,m-1,d)};
      let cursor=parse(state.guildContributionComplianceDay);const end=new Date(todayDate);end.setDate(end.getDate()-1);const windowStart=new Date(end);windowStart.setDate(windowStart.getDate()-6);if(cursor<windowStart)cursor=windowStart;
      while(cursor<=end){
        const key=keyAt(cursor),week=organizationWeekKey(cursor);if(state.guildContributionComplianceWeek!==week){state.guildContributionComplianceWeek=week;state.guildContributionMisses=0}
        const dailyDue=Math.ceil(Math.max(0,Number(state.lastDungeonResult?.points)||0)*.2);
        if(dailyDue>0&&state.guildContributionDay!==key){state.guildContributionMisses=(Number(state.guildContributionMisses)||0)+1;state.guildContributionMissedDates=Array.isArray(state.guildContributionMissedDates)?state.guildContributionMissedDates:[];state.guildContributionMissedDates.push(key);state.guildContributionMissedDates=state.guildContributionMissedDates.slice(-28)}
        state.guildContributionComplianceDay=key;cursor.setDate(cursor.getDate()+1);
        if(Number(state.guildContributionMisses)>=4){const faction=factions.find(x=>x.id===member);state.factionMembership=null;state.guildExpelledAt=key;state.guildExpelledFrom=member;addEvent('组织资格终止','因本周累计四次未提交组织贡献，你已被'+(faction?.name||'所属组织')+'除名。','daily');save();return}
      }
    }
    return Object.freeze({isGuildMember,grantGuildTrainingAttribute,beginGuildDailyTraining,combatTrainingDailyCount,grantCombatTrainingAttribute,tapWoodenFish,organizationWeekKey,createOrganizationMaterialStock,grantOrganizationMaterial,updateOrganizationContributionCompliance});
  }
  window.ArdayOrganizationSystem={create};
})();