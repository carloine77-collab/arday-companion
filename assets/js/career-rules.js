(()=>{
  function create(getState){
    function poster(title,index=0){const hue=[18,34,205,275,145][index%5],mark=String(title||'职').trim().slice(0,1);return '<div class="career-poster" style="--poster-hue:'+hue+'"><span class="career-poster-kicker">ARDAY JOURNAL / CAREER '+(index+1)+'</span><strong>'+title+'</strong><i>'+mark+'</i><small>AN EVERYDAY PROFESSION</small></div>'}
    function statBreakdown(job){
      const s=getState();
      const values={
        emotion:Math.max(0,Math.min(100,(Number(s.friend)||0)*.45+(Number(s.love)||0)*.25+(100-(Number(s.hate)||0))*.15+(100-(Number(s.bored)||0))*.15)),
        combat:Math.max(0,Math.min(100,Number(s.combat)||0)),
        survival:['energy','hunger','clean','fun'].reduce((sum,key)=>sum+Math.max(0,Math.min(100,Number(s[key])||0)),0)/4
      };
      const weights=job?.weights||{emotion:.45,combat:.40,survival:.15};
      const labels={emotion:'情感',combat:'战斗',survival:'生存'};
      return Object.keys(weights).map(key=>({key,label:labels[key],weight:Math.round(weights[key]*100),value:values[key]||0})).sort((a,b)=>b.weight-a.weight);
    }
    function compositeScore(job=null){return statBreakdown(job).reduce((sum,item)=>sum+item.value*item.weight/100,0)}
    function applicationChance(job,score=compositeScore(job)){return Math.max(.12,Math.min(.94,.55+(score-Number(job.minScore||0))*.012-(Number(job.selectivity)||0)))}
    return Object.freeze({poster,statBreakdown,compositeScore,applicationChance});
  }
  window.ArdayCareerRules={create};
})();