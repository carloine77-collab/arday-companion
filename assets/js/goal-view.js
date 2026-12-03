(()=>{
  function create(deps){
    const {state,$,ensurePersonalGoal,commissionSystem,grantEntertainmentBalloonCommissionChance,save,render,toast,feedback}=deps;
    function show(tab='personal'){
  ensurePersonalGoal();
  const active=['commission','special','personal','shared','archive'].includes(tab)?tab:'personal';
  const nav=['commission','special'].includes(active)?'<nav class="commission-tabs goal-tabs"><button data-goal-tab="commission" class="'+(active==='commission'?'active':'')+'">日常委托</button><button data-goal-tab="special" class="'+(active==='special'?'active':'')+'">特殊委托</button></nav>':'<nav class="commission-tabs goal-tabs goal-tabs-three"><button data-goal-tab="personal" class="'+(active==='personal'?'active':'')+'">个人目标 <i>'+state.personalGoals.length+'/2</i></button><button data-goal-tab="shared" class="'+(active==='shared'?'active':'')+'">共同目标 <i>'+state.sharedGoals.length+'/2</i></button><button data-goal-tab="archive" class="'+(active==='archive'?'active':'')+'">目标归档 <i>'+state.goalArchive.length+'</i></button></nav>';
  $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded','furniture-drawer');$('drawerTitle').textContent=['commission','special'].includes(active)?'委托':'目标';$('choices').className='choices commission-view';
  let content='';
  if(active==='commission'){
   const board=commissionSystem.getBoard(),claimed=board.tasks.filter(task=>task.claimed).length;
   const cards=board.tasks.map((task,index)=>{
    const progress=commissionSystem.getProgress(task),ready=progress>=task.target,canReroll=!task.claimed&&progress===0&&board.rerolls<1;
    const reward=task.module==='combat'?'随机战斗属性 +1 · 25% 概率获得补给':'随机属性 +1';
    const action=task.claimed?'已领取':ready?'领取奖励':progress+'/'+task.target+' · 进行中';
    return '<article class="commission-card commission-'+task.module+'"><div class="commission-card-top"><span class="commission-module"><i>'+task.moduleMark+'</i>'+task.moduleLabel+'</span><span class="commission-card-code">TASK / '+String(index+1).padStart(2,'0')+'</span></div><div class="commission-card-title"><h3>'+task.title+'</h3><span class="commission-slot">'+(task.slot==='bonus'?'随机事务':'日常事务')+'</span></div><div class="commission-art commission-art-'+task.module+'" aria-hidden="true"><i></i><b></b><span></span><em></em></div><div class="commission-progress"><div class="commission-progress-track"><i style="width:'+Math.round(progress/task.target*100)+'%"></i></div><b>'+String(progress).padStart(2,'0')+' / '+String(task.target).padStart(2,'0')+'</b></div><div class="commission-card-foot"><small><span>REWARD</span>'+reward+'</small><div class="commission-actions"><button type="button" data-commission-reroll="'+task.id+'" '+(canReroll?'':'disabled')+'>更换</button><button type="button" class="commission-claim" data-commission-claim="'+task.id+'" '+(ready&&!task.claimed?'':'disabled')+'>'+action+'</button></div></div></article>';
   }).join('');
   content='<section class="commission-masthead"><div class="commission-masthead-copy"><span class="commission-kicker">ARDAY / FIELD OPERATIONS</span><h2>委托终端</h2><p>'+board.day.replace(/-/g,'.')+' <i>·</i> DAILY TASK REGISTER</p></div><div class="commission-seal"><span>完成进度</span><b>'+String(claimed).padStart(2,'0')+'</b><small>/ '+String(board.tasks.length).padStart(2,'0')+'</small><i></i></div><div class="commission-masthead-index">AO—04 / SYS.ONLINE</div></section><div class="commission-board-meta"><span><i></i>'+claimed+' / 4 已归档</span><span>刷新额度 '+(board.rerolls<1?'01':'00')+' / 01</span></div><div class="commission-grid">'+cards+'</div>';
  }else if(active==='special'){
   const tasks=commissionSystem.getSpecialBoard(),cards=tasks.map((task,index)=>{
    const progress=commissionSystem.getSpecialProgress(task),ready=progress>=task.target,done=task.status==='completed';
    return '<article class="commission-card commission-special"><div class="commission-card-top"><span class="commission-module"><i>✦</i>探索发现</span><span class="commission-card-code">FIELD / '+String(index+1).padStart(2,'0')+'</span></div><div class="commission-card-title"><h3>'+task.title+'</h3><span class="commission-slot">'+(done?'已结案':'特殊委托')+'</span></div><div class="commission-art commission-art-special" aria-hidden="true"><i></i><b></b><span></span><em></em></div><p class="special-commission-detail">'+task.detail+'</p><div class="commission-progress"><div class="commission-progress-track"><i style="width:'+Math.round(progress/task.target*100)+'%"></i></div><b>'+String(progress).padStart(2,'0')+' / '+String(task.target).padStart(2,'0')+'</b></div><div class="commission-card-foot"><small><span>REWARD</span>随机战斗属性 +1 · 积分 +'+(task.rewardPoints||20)+'</small><div class="commission-actions"><button type="button" class="commission-claim" data-special-claim="'+task.id+'" '+(ready&&!done?'':'disabled')+'>'+(done?'已结案':ready?'领取奖励':'进行中')+'</button></div></div></article>';
   }).join('');
   content='<section class="commission-masthead"><div class="commission-masthead-copy"><span class="commission-kicker">ARDAY / FIELD DISCOVERY</span><h2>特殊委托</h2><p>FIELD TASKS <i>·</i> FOUND DURING OUTINGS</p></div><div class="commission-seal"><span>已发现</span><b>'+String(tasks.length).padStart(2,'0')+'</b><small>项</small><i></i></div><div class="commission-masthead-index">AO—05 / FIELD.LOG</div></section><div class="commission-grid">'+(cards||'<div class="special-commission-empty">尚未发现特殊委托</div>')+'</div>';
  }else if(active==='personal'){
   const cards=state.personalGoals.map((g,index)=>{
    const progress=Math.min(g.target,Math.max(0,Number(g.progress)||0)),pct=Math.round(progress/g.target*100);
    return '<article class="goal-card goal-personal"><div class="goal-card-art"><span>'+(g.icon||'◇')+'</span><i>0'+(index+1)+'</i></div><div class="goal-card-main"><small>PERSONAL / IN PROGRESS</small><h3>'+g.title+'</h3><p class="goal-condition"><b>完成条件</b>'+(g.condition||'按照目标进度完成对应活动。')+'</p><div class="goal-progress-track"><i style="width:'+pct+'%"></i></div><div class="goal-progress-label"><strong>'+progress+' / '+g.target+'</strong><span>'+g.unit+'</span></div></div></article>';
   }).join('');
   content='<section class="goal-board-head"><span>ARDAY / PERSONAL LOG</span><strong>个人目标</strong><small>'+state.personalGoals.length+' / 2 项进行中</small></section><div class="goal-card-list">'+(cards||'<div class="goal-empty">暂时没有可用目标</div>')+'</div>';
  }else if(active==='shared'){
   const cards=state.sharedGoals.map((g,index)=>{
    const progress=Math.min(g.target,Math.max(0,Number(g.progress)||0)),pct=Math.round(progress/g.target*100);
    return '<article class="goal-card goal-shared"><div class="goal-card-art"><span>'+(g.icon||'⌁')+'</span><i>0'+(index+1)+'</i></div><div class="goal-card-main"><small>TOGETHER / ACCEPTED</small><h3>'+g.title+'</h3><p class="goal-condition"><b>完成条件</b>'+(g.condition||'按照目标进度完成对应活动。')+'</p><div class="goal-progress-track"><i style="width:'+pct+'%"></i></div><div class="goal-progress-label"><strong>'+progress+' / '+g.target+'</strong><span>'+g.unit+'</span></div></div></article>';
   }).join('');
   const pending=state.events.filter(e=>e.status==='open'&&e.type==='shared-goal-proposal').length;
   content='<section class="goal-board-head goal-board-shared"><span>ARDAY / TOGETHER</span><strong>共同目标</strong><small>'+state.sharedGoals.length+' / 2 项已同意'+(pending?' · '+pending+' 封待回复邀约':'')+'</small></section><div class="goal-card-list">'+(cards||'<div class="goal-empty">尚无共同目标</div>')+'</div>';
  }else{
   const cards=state.goalArchive.map((g,index)=>{
    const reward=g.reward||{};const scope=g.scope==='shared'?'共同目标':'个人目标';
    const rewardText=reward.label?reward.label+(reward.amount?' '+(reward.delta<0?'-':'+')+reward.amount:''):'历史记录未保存奖励';
    const date=g.completedAt?new Date(g.completedAt).toLocaleDateString('zh-CN'):'—';
    return '<article class="goal-card '+(g.scope==='shared'?'goal-shared':'goal-personal')+'"><div class="goal-card-art"><span>✓</span><i>'+String(index+1).padStart(2,'0')+'</i></div><div class="goal-card-main"><small>COMPLETED / '+scope+'</small><h3>'+g.title+'</h3><p class="goal-condition"><b>完成时间</b>'+date+'</p><div class="goal-progress-label"><strong>奖励</strong><span>'+rewardText+'</span></div></div></article>';
   }).join('');
   content='<section class="goal-board-head"><span>ARDAY / GOAL ARCHIVE</span><strong>目标归档</strong><small>'+state.goalArchive.length+' 项已完成</small></section><div class="goal-card-list">'+(cards||'<div class="goal-empty">还没有完成的目标</div>')+'</div>';
  }
  $('choices').innerHTML=nav+content;
  $('choices').querySelectorAll('[data-goal-tab]').forEach(button=>button.onclick=()=>show(button.dataset.goalTab));
  $('choices').querySelectorAll('[data-commission-reroll]').forEach(button=>button.onclick=()=>{
   const before=feedback?.capture?.();const result=commissionSystem.reroll(button.dataset.commissionReroll);
   if(!result.ok){toast(result.reason||'暂时无法更换');return}
   const persisted=save();show('commission');if(feedback&&before)feedback.success('委托已更换',before,persisted);else toast('已更换一项委托');
  });
  $('choices').querySelectorAll('[data-special-claim]').forEach(button=>button.onclick=()=>{
   const before=feedback?.capture?.();const result=commissionSystem.claimSpecial(button.dataset.specialClaim);
   if(!result.ok){toast(result.reason||'特殊委托尚未完成');return}
   const persisted=save();render();show('special');if(feedback&&before)feedback.success('特殊委托完成',before,persisted,(result.statLabel?result.statLabel+' +1 · ':'')+'积分 +'+result.points);else toast('特殊委托完成：'+(result.statLabel?result.statLabel+' +1 · ':'')+'积分 +'+result.points);
  });
  $('choices').querySelectorAll('[data-commission-claim]').forEach(button=>button.onclick=()=>{
   const before=feedback?.capture?.();const result=commissionSystem.claim(button.dataset.commissionClaim);
   if(!result.ok){toast(result.reason||'委托尚未完成');return}
   const balloonChances=grantEntertainmentBalloonCommissionChance();
   const persisted=save();render();show('commission');
   const reward=result.statLabel+' +'+result.amount+(result.itemName?' · '+result.itemName:'')+(result.fallbackPoints?' · 积分 +'+result.fallbackPoints:'');
   if(feedback&&before)feedback.success('委托奖励已领取',before,persisted,reward+' · 吹气球机会 +1（今日剩余 '+balloonChances+' 次）');else toast('委托完成：'+reward+' · 吹气球机会 +1（今日剩余 '+balloonChances+' 次）');
  });
  $('drawer').classList.add('open');
 }
    return Object.freeze({show});
  }
  window.ArdayGoalView={create};
})();