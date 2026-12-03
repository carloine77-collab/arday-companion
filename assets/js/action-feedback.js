(()=>{
  function create({state,toast}){
    const number=value=>Number.isFinite(Number(value))?Number(value):0;
    function capture(){
      return {
        money:number(state.money),personalMoney:number(state.personalMoney),points:number(state.points),
        inventory:Array.isArray(state.inventory)?state.inventory.map(item=>({name:item?.name||'物品',kind:item?.kind||''})):[],
        pantry:{...(state.pantry||{})},
        attributes:{...(state.attributes||{})},
        stats:Object.fromEntries(['friend','energy','hunger','clean','fun','love','bored','hate'].map(key=>[key,number(state[key])])),
        streak:number(state.guildTrainingStreak)
      };
    }
    function success(label,before,saved=true,detail=''){
      const parts=[],after=capture(),delta=(key)=>number(after[key])-number(before?.[key]);
      const money=delta('money'),personal=delta('personalMoney'),points=delta('points');
      if(money)parts.push('¥'+(money>0?'+':'')+money.toFixed(money%1?1:0));
      if(personal)parts.push('个人账户 ¥'+(personal>0?'+':'')+personal.toFixed(personal%1?1:0));
      if(points)parts.push('积分 '+(points>0?'+':'')+points);
      const names=new Set([...before?.inventory||[],...after.inventory].map(item=>item.name));
      for(const name of names){
        const a=after.inventory.filter(item=>item.name===name).length,b=(before?.inventory||[]).filter(item=>item.name===name).length;
        if(a!==b)parts.push(name+(a>b?' ×'+(a-b):' −'+(b-a)));
      }
      const statNames={agility:'敏捷',strength:'力量',intelligence:'智力',perception:'感知',willpower:'意志',energy:'精力',hunger:'食欲',clean:'卫生',fun:'娱乐',friend:'友谊',love:'爱意'};
      Object.keys(statNames).forEach(key=>{
        const a=number(after.attributes[key]??after.stats[key]),b=number(before?.attributes?.[key]??before?.stats?.[key]);
        if(a!==b)parts.push(statNames[key]+' '+(a>b?'+':'')+(a-b));
      });
      if(after.streak!==number(before?.streak))parts.push('连续训练 '+after.streak+' 天');
      if(detail)parts.push(detail);
      parts.push(saved?'已保存':'保存失败');
      toast(label+' · '+(parts.length?parts.join(' · '):'操作已完成')+(saved?'':'，本次变化尚未写入存档'),saved?'success':'error');
      return !!saved;
    }
    function failure(reason){toast(reason||'操作失败','error');return false}
    return Object.freeze({capture,success,failure});
  }
  window.ArdayActionFeedback={create};
})();