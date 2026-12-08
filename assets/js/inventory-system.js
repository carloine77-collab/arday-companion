(()=>{
  const ingredientUnitPrices={rice:8,egg:3,vegetable:6,tomato:4,oil:5,flour:7,potato:5,beef:16,noodles:8,mushroom:9,tofu:6,bread:6,milk:8,cheese:12,onion:4,carrot:4,garlic:3,chicken:18,corn:6,strawberry:12,butter:9};
  function create(deps){
    const {state,recipes,shopCatalog,ingredientNames,furnitureNameById,getShopFurnitureGroup,getScene,pantryCount,addEvent,toast,save,render,openTab,remember,saySystem,moneyRecord,$,feedback}=deps;
    function addInventoryItem(name,kind='food',id=null){const parts=name.split('·'),now=Date.now(),entity={id:id||('inv-'+now.toString(36)+'-'+Math.random().toString(36).slice(2,8)),name,kind,itemId:kind==='furniture'?parts.shift().trim():name,variant:kind==='furniture'?parts.join('·').trim():'',createdAt:now};if(name.startsWith('成品食物·'))entity.expiresAt=now+6*3600000;state.inventory.push(entity);return entity}
    function addItem(name){return addInventoryItem(name,'food')}
    function expireCookedMeals(now=Date.now()){
      const inv=state.inventory.filter(item=>item?.name?.startsWith('成品食物·')&&Number(item.expiresAt)<=now),placed=(state.placed||[]).filter(item=>item?.name?.startsWith('成品食物·')&&Number(item.expiresAt)<=now);
      if(!inv.length&&!placed.length)return 0;const names=[...inv,...placed].map(item=>item.name.split('·').slice(1).join('·'));state.inventory=state.inventory.filter(item=>!inv.includes(item));
      placed.forEach(item=>{const removed=getScene()?.consumePlacedMeal?.(item.id);if(!removed)state.placed=state.placed.filter(entry=>String(entry.id)!==String(item.id))});
      addEvent('料理已过期',names.slice(0,3).join('、')+(names.length>3?'等':'')+'已超过六小时保鲜时间，已从背包和房间中清理。','system-action');if($('drawer')?.classList.contains('open')&&$('drawerTitle')?.textContent==='背包')openTab('物品',true);return inv.length+placed.length;
    }
    function inventoryOriginalPrice(entity){
      if(Number(entity?.originalPrice)>0)return Number(entity.originalPrice);
      if(entity?.name?.startsWith('成品食物·')){const recipe=Object.values(recipes).find(item=>item.name===entity.name.split('·').slice(1).join('·'));return recipe?Object.entries(recipe.ingredients).reduce((sum,[key,count])=>sum+(ingredientUnitPrices[key]||0)*count,0):0}
      if(entity?.kind==='dungeon-item')return Number(window.ArdayExchangeData?.exchangePrices?.[entity.itemId])||0;
      const exact=entity?.name||'';for(const [label,,id,cost] of shopCatalog['食物食材']||[])if(label.replace(/\s*×\d+$/,'')===exact)return Number(cost)||0;
      const furnitureItems=Object.values(shopCatalog.furnitureCategories||{}).flatMap(groups=>Object.values(groups||{}).flat());
      for(const [display,,id,cost] of furnitureItems)if(display===exact||furnitureNameById[id]===exact)return Number(cost)||0;
      if(exact.includes('地毯')){const rug=furnitureItems.find(([display])=>String(display).includes('地毯'));if(rug)return Number(rug[3])||0}
      return 0;
    }
    function recycleInventoryItem(index){
      const before=feedback?.capture?.();
      const entity=state.inventory[index];if(!entity)return;const original=inventoryOriginalPrice(entity);if(original<=0){toast('该物品暂时无法回收');return}
      const refund=Math.round(original*.3),name=entity.name,isDungeonItem=entity.kind==='dungeon-item';state.inventory.splice(index,1);
      if(isDungeonItem||entity.exchangeCurrency==='points')state.points=(Number(state.points)||0)+refund;else{state.money=(Number(state.money)||0)+refund;moneyRecord('shared','income',refund,'背包回收：'+name)}
      const persisted=save();render();openTab('物品',true);if(feedback&&before)feedback.success('回收',before,persisted);else toast('已回收：'+name);
    }
    function recyclePantryIngredient(key){
      const before=feedback?.capture?.();
      const name=ingredientNames[key],original=ingredientUnitPrices[key];if(!name||!original||pantryCount(key)<=0)return;state.pantry[key]=pantryCount(key)-1;const refund=Math.round(original*.3);state.money=(Number(state.money)||0)+refund;moneyRecord('shared','income',refund,'食材回收：'+name);const persisted=save();render();openTab('物品',true);if(feedback&&before)feedback.success('回收',before,persisted);else toast('已回收：'+name);
    }
    function purchase(id,label,cost){
      const feedbackBefore=feedback?.capture?.();
      const isStarterFurniture=id.startsWith('buy-furniture-')||id.startsWith('buy-bedroom-')||id.startsWith('buy-kitchen-')||id.startsWith('buy-floor-lamp-');
      const starterFurnitureGroup=getShopFurnitureGroup();
      const starterFurnitureCount=Math.max(0,Number(state.starterFurnitureSelections?.[starterFurnitureGroup])||0);
      const starterFurnitureFree=!!(isStarterFurniture&&state.starterFurnitureSelections&&starterFurnitureCount<2);
      const isFloorFinish=id.startsWith('buy-floor-');
      state.unlockedFloorFinishes=Array.isArray(state.unlockedFloorFinishes)?state.unlockedFloorFinishes:[];
      Object.values(state.roomFinishes||{}).forEach(finish=>{const used=finish?.floor;if(typeof used==='string'&&used.startsWith('buy-floor-')&&!state.unlockedFloorFinishes.includes(used))state.unlockedFloorFinishes.push(used)});
      const floorAlreadyOwned=isFloorFinish&&state.unlockedFloorFinishes.includes(id);
      const actualCost=isFloorFinish&&floorAlreadyOwned?0:starterFurnitureFree?0:(Number(cost)||0);
      if(state.money<actualCost){toast('¥不足');return}
      if(id.startsWith('buy-wallpaper-')||isFloorFinish){const scene=getScene();if(!scene?.applyRoomFinish){toast('房间装修系统尚未就绪');return}const room=scene.applyRoomFinish(id);if(!room){toast('请先进入需要装修的房间');return}state.money-=actualCost;if(isFloorFinish&&!state.unlockedFloorFinishes.includes(id))state.unlockedFloorFinishes.push(id);const roomLabel={living:'客厅',bedroom:'卧室',kitchen:'厨房',bathroom:'浴室'}[room]||'当前房间';const surface=isFloorFinish?'地板':'墙面';const firstUnlock=isFloorFinish&&!floorAlreadyOwned;addEvent(firstUnlock?'你解锁了一款地板':'你更换了房间饰面',firstUnlock?label+'已永久解锁。之后可以在商场免费更换，并用于其他房间。':roomLabel+'的'+surface+'已更换为'+label+'，其他房间保持原样。','player-action');remember('purchase',(firstUnlock?'解锁地板：':'房间装修：')+roomLabel+' / '+label,2);saySystem(firstUnlock?'这款地板已经记入收藏。以后想换就换，不用再付钱。':'已经把'+roomLabel+'的'+surface+'换好了。');const persisted=save();render();if(feedback&&feedbackBefore)feedback.success(firstUnlock?'地板已永久解锁':floorAlreadyOwned?'免费更换完成':'装修完成',feedbackBefore,persisted,roomLabel+surface);else toast(firstUnlock?'地板已永久解锁：'+label:floorAlreadyOwned?'免费更换完成：'+label:roomLabel+surface+'装修完成：'+label);openTab('商店',true);return}
      if(id.startsWith('buy-reading-')){
        state.readingBooks=Array.isArray(state.readingBooks)?state.readingBooks:[];
        if(state.readingBooks.includes(id)){toast('这本书已经收藏');return}
        state.money-=actualCost;state.readingBooks.push(id);
        addEvent('你购入了一本书',label+'已加入藏书。','player-action');
        remember('purchase','购入读物：'+label,2);const persisted=save();render();if(feedback&&feedbackBefore)feedback.success('已加入藏书',feedbackBefore,persisted);else toast('已收藏：'+label);openTab('商店',true);return;
      }
      if(id.startsWith('buy-recipe-')){
        const recipeId=id.slice('buy-recipe-'.length);
        if(!recipes[recipeId]){toast('菜谱信息不存在');return}
        if((state.unlockedRecipes||[]).includes(recipeId)){toast('这本菜谱已经收藏');return}
        state.money-=cost;state.unlockedRecipes=state.unlockedRecipes||[];state.unlockedRecipes.push(recipeId);
        addEvent('你购入了一本菜谱',label+'已加入家庭藏书。','player-action');
        remember('purchase','购入菜谱：'+label,2);const persisted=save();render();if(feedback&&feedbackBefore)feedback.success('菜谱已收藏',feedbackBefore,persisted);else toast('已解锁：'+recipes[recipeId].name);openTab('商店',true);return;
      }
      if(id.startsWith('buy-furniture-')||id.startsWith('buy-bedroom-')||id.startsWith('buy-kitchen-')||id.startsWith('buy-floor-lamp-')){
        const furnitureName=furnitureNameById[id];if(!furnitureName){toast('商品信息不存在');return}
        state.money-=actualCost;if(starterFurnitureFree)state.starterFurnitureSelections[starterFurnitureGroup]=starterFurnitureCount+1;const acquired=addInventoryItem(furnitureName,'furniture');if(id==='buy-furniture-staircase')acquired.itemId=id;acquired.originalPrice=starterFurnitureFree?0:(Number(cost)||0);addEvent('你购入了一件家具',starterFurnitureFree?label+'使用新手福利免费获得，已放入物品栏。':label+'已放入物品栏。','player-action');
        remember('purchase',label,2);const persisted=save();render();if(feedback&&feedbackBefore)feedback.success(starterFurnitureFree?'免费获得':'家具已购入',feedbackBefore,persisted);else toast(starterFurnitureFree?'新手福利：本分类首次购买免费':'购入：'+label);return;
      }
      state.money-=cost;
      addEvent('你添置了生活用品',label+'已收入物品栏。','player-action');saySystem('买下了'+label+'。这会给我们的生活带来一点变化。');remember('purchase',label,2);const persisted=save();render();if(feedback&&feedbackBefore)feedback.success('购入成功',feedbackBefore,persisted);else toast('购入：'+label);openTab('商店',true);
    }
    return Object.freeze({addInventoryItem,addItem,expireCookedMeals,inventoryOriginalPrice,recycleInventoryItem,recyclePantryIngredient,purchase,ingredientUnitPrices});
  }
  window.ArdayInventorySystem={create};
})();