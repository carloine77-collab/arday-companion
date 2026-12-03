(()=>{
  function create({state,itemCatalog,prices,addDungeonItem,addInventoryItem,toast,addEvent,remember,save,render,feedback}){
    function effectText(item){
      const labels={energy:'精力',agility:'敏捷',strength:'力量',intelligence:'智力',perception:'感知',willpower:'意志'};
      const details=Object.entries(item.effects||{}).map(([key,value])=>(labels[key]||key)+' +'+value);
      if(item.lifeSave)details.push('抵挡致命风险 ×'+(item.protectionCharges||1));
      if(item.difficultyReduction)details.push('副本难度 -'+item.difficultyReduction);
      if(item.maliceReduction)details.push('恶意值 -'+item.maliceReduction);
      if(item.chance)details.push('成功概率 +'+item.chance+'%');
      return details.join('　/　');
    }
    function purchaseItem(id){
      const feedbackBefore=feedback?.capture?.();
      const item=itemCatalog[id],price=Number(prices[id]);
      if(!item||!Number.isFinite(price)||price<=0){toast('兑换商品不存在');return false}
      if(state.activeDungeon){toast('副本进行中无法兑换');return false}
      if((Number(state.points)||0)<price){toast('积分不足，还差 '+(price-(Number(state.points)||0))+' 积分');return false}
      const entity=addDungeonItem(id);if(!entity){toast('兑换失败');return false}
      state.points-=price;addEvent('兑换战斗物资',item.name+'已放入背包。','player-action');remember('purchase','积分兑换：'+item.name,2);
      const persisted=save();render();if(feedback&&feedbackBefore)feedback.success('兑换成功',feedbackBefore,persisted,item.name);else toast('兑换成功：'+item.name);return true;
    }
    function purchaseTrainingFurniture(){
      const feedbackBefore=feedback?.capture?.();
      const price=180;
      if(state.activeDungeon){toast('副本进行中无法兑换');return false}
      if((Number(state.points)||0)<price){toast('积分不足，还差 '+(price-(Number(state.points)||0))+' 积分');return false}
      const entity=addInventoryItem('力量敏捷训练架','furniture');
      if(!entity){toast('兑换失败');return false}
      entity.originalPrice=price;entity.exchangePrice=price;entity.exchangeCurrency='points';state.points-=price;
      addEvent('兑换训练器材','力量敏捷训练架已放入背包，可摆放并加入日程。','player-action');remember('purchase','积分兑换：力量敏捷训练架',2);
      const persisted=save();render();if(feedback&&feedbackBefore)feedback.success('器材兑换成功',feedbackBefore,persisted,'力量敏捷训练架');else toast('兑换成功：力量敏捷训练架');return true;
    }
    return Object.freeze({effectText,purchaseItem,purchaseTrainingFurniture});
  }
  window.ArdayExchangeSystem={create};
})();