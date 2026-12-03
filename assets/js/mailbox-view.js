(()=>{
  function create({state,$,save,refreshTopActions,eventChoices,confirmGameAction,toast}){
    function render(){
      const open=state.events.filter(e=>(e.status==='open'||(e.favorite&&e.category==='letter'))&&['letter','system'].includes(e.category)).sort((a,b)=>(b.created||0)-(a.created||0));
      $('drawer').classList.remove('furniture-drawer','settings-fullscreen','inventory-confirm-modal');$('stage').classList.remove('inventory-confirm-active');
      $('drawer').querySelector('.furniture-close')?.remove();
      $('drawer').classList.remove('exchange-drawer','shop-drawer','profile-expanded');$('choices').className='choices';
      $('drawerTitle').textContent='信箱';$('choices').className='choices events-view';$('choices').innerHTML='';
      const header=document.createElement('div');header.className='mailbox-header';
      const count=document.createElement('div');count.className='mailbox-count';count.textContent=open.length+' 条';header.appendChild(count);
      const clearableSystem=open.filter(e=>e.category==='system'&&!e.rewardBundle);
      if(clearableSystem.length){
        const tools=document.createElement('div');tools.className='mailbox-tools';
        const clear=document.createElement('button');clear.type='button';clear.className='mailbox-clear-system';clear.textContent='一键删除';
        clear.onclick=async()=>{
          const targets=state.events.filter(e=>e.category==='system'&&e.status==='open'&&!e.rewardBundle);
          if(!targets.length)return;
          if(!await confirmGameAction('删除系统提示','将 '+targets.length+' 封系统提示标记为已读并删除？阿尔的来信和新手补给邮件不会受到影响。'))return;
          const removed=new Set(targets.map(e=>e.id));
          state.events=state.events.filter(e=>!removed.has(e.id));
          save();refreshTopActions();render();
          toast('已删除 '+targets.length+' 封系统提示');
        };
        tools.appendChild(clear);header.appendChild(tools);
      }
      $('choices').appendChild(header);
      if(!open.length){const empty=document.createElement('div');empty.className='event-empty mailbox-empty';empty.innerHTML='<span>✧</span><h3>暂无消息</h3>';$('choices').appendChild(empty)}
      open.forEach(e=>{
        const isLetter=e.category==='letter',wrap=document.createElement('div');wrap.className='event-card-wrap';
        const b=document.createElement('button');b.type='button';b.className='choice event-card '+(isLetter?'letter-card':'system-card');
        const top=document.createElement('span');top.className='note-card-top';
        const kindNode=document.createElement('em');kindNode.className='event-kind '+(isLetter?'letter':'system');kindNode.textContent=e.type==='shared-goal-proposal'?'阿尔的邀约':e.type==='relationship-conflict'?'关系事件':isLetter?'阿尔的来信':'系统提示';
        const timeNode=document.createElement('time');timeNode.textContent=new Date(e.created||Date.now()).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});top.append(kindNode,timeNode);
        const titleNode=document.createElement('strong');titleNode.className='note-card-title';titleNode.textContent=e.title;
        const detailNode=document.createElement('small');detailNode.className='note-card-preview';detailNode.textContent=e.detail+(e.goalCondition?' 完成条件：'+e.goalCondition:'');
        const arrow=document.createElement('span');arrow.className='event-arrow';arrow.textContent='↗';b.append(top,titleNode,detailNode,arrow);
        b.onclick=()=>eventChoices(e);wrap.appendChild(b);
        if(isLetter){const star=document.createElement('button');star.type='button';star.className='mail-favorite '+(e.favorite?'is-favorite':'');star.textContent=e.favorite?'★':'☆';star.setAttribute('aria-label',e.favorite?'取消收藏':'收藏信件');star.onclick=event=>{event.stopPropagation();e.favorite=!e.favorite;save();render()};wrap.appendChild(star)}
        $('choices').appendChild(wrap);
      });
      $('drawer').classList.add('open');
    }
    return Object.freeze({render});
  }
  window.ArdayMailboxView={create};
})();