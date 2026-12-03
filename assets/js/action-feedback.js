(()=>{
  function create({state,toast,render,getSaveError}){
    const pantryNames={rice:'大米',egg:'鸡蛋',vegetable:'蔬菜',tomato:'番茄',oil:'食用油',flour:'面粉',potato:'土豆',beef:'牛肉',noodles:'面条',mushroom:'蘑菇',tofu:'豆腐',bread:'面包',milk:'牛奶',cheese:'奶酪',onion:'洋葱',carrot:'胡萝卜',garlic:'大蒜',chicken:'鸡肉',corn:'玉米',strawberry:'草莓',butter:'黄油'};
    const number=value=>Number.isFinite(Number(value))?Number(value):0;
    const copyCounts=items=>(items||[]).reduce((map,item)=>{const name=String(item?.name||'物品');map[name]=(map[name]||0)+1;return map},{});
    function capture(){
      return {
        snapshot:JSON.parse(JSON.stringify(state)),
        money:number(state.money),personalMoney:number(state.personalMoney),points:number(state.points),
        inventory:copyCounts(state.inventory),pantry:{...(state.pantry||{})},
        attributes:{...(state.attributes||{})},stats:Object.fromEntries(['friend','energy','hunger','clean','fun','love','bored','hate'].map(key=>[key,number(state[key])])),
        streak:number(state.guildTrainingStreak)
      };
    }
    function success(label,before,saved=true,detail=''){
      if(!saved){
        if(before?.snapshot){for(const key of Object.keys(state))delete state[key];Object.assign(state,before.snapshot);try{render?.()}catch(error){console.error('Arday feedback rollback render failed:',error)}}
        const reason=String(getSaveError?.()||'存档写入失败').includes('空间')?'空间不足':'写入失败';
        toast('✕ 存档'+reason+'  已回滚  可重试','error');return false;
      }
      const after=capture(),parts=[],delta=key=>number(after[key])-number(before?.[key]);
      const money=delta('money'),personal=delta('personalMoney'),points=delta('points');
      if(money)parts.push('¥'+(money>0?'+':'')+money.toFixed(money%1?1:0));
      if(personal)parts.push('个人账户¥'+(personal>0?'+':'')+personal.toFixed(personal%1?1:0));
      if(points)parts.push('积分'+(points>0?'+':'')+points);
      for(const name of new Set([...Object.keys(before?.inventory||{}),...Object.keys(after.inventory)])){
        const change=number(after.inventory[name])-number(before?.inventory?.[name]);
        if(change)parts.push(name+(change>0?'×'+change:'−'+Math.abs(change)));
      }
      for(const key of new Set([...Object.keys(before?.pantry||{}),...Object.keys(after.pantry)])){
        const change=number(after.pantry[key])-number(before?.pantry?.[key]);
        if(change)parts.push((pantryNames[key]||key)+(change>0?'×'+change:'−'+Math.abs(change)));
      }
      const names={agility:'敏捷',strength:'力量',intelligence:'智力',perception:'感知',willpower:'意志',energy:'精力',hunger:'食欲',clean:'卫生',fun:'娱乐',friend:'友谊',love:'爱意'};
      for(const key of Object.keys(names)){
        const a=number(after.attributes[key]??after.stats[key]),b=number(before?.attributes?.[key]??before?.stats?.[key]);
        if(a!==b)parts.push(names[key]+(a>b?'+':'')+(a-b));
      }
      if(after.streak!==number(before?.streak))parts.push('连续'+after.streak+'天');
      if(detail)parts.push(String(detail).replace(/[·•|｜/]+/g,' ').replace(/\s+/g,' ').trim());
      const message='✓ '+String(label||'完成')+(parts.length?'  '+parts.join('  '):'')+'  存档✓';
      toast(message,'success');
      return true;
    }
    function failure(reason){toast('✕ '+String(reason||'失败').replace(/[。！!]+$/,''),'error');return false}
    return Object.freeze({capture,success,failure});
  }
  window.ArdayActionFeedback={create};
})();