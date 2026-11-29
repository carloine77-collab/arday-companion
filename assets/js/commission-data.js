window.ArdayCommissionData = {
  dailySlots: 4,
  freeRerolls: 1,
  combatItemDropChance: 0.25,
  combatItemPool: ['stimulant','focus','enhancer','resolve','reprieve'],
  moduleStats: {
    survival: ['energy','hunger','clean','fun'],
    emotion: ['friend','love'],
    combat: ['agility','strength','intelligence','perception','willpower']
  },
  statLabels: {
    energy:'精力', hunger:'食欲', clean:'卫生', fun:'娱乐',
    friend:'友谊', love:'爱意',
    agility:'敏捷', strength:'力量', intelligence:'智力', perception:'感知', willpower:'意志'
  },
  specialTasks: [
    {id:'field-report',title:'街区核对',detail:'有人托你核对一份街区资料，读完纸质记录并补齐线上信息。',activities:['read','browseWeb'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'neighborhood-supply',title:'邻里帮手',detail:'邻居临时腾不出手，帮忙备好一顿饭并洗净换下的衣物。',activities:['cook','laundry'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'signal-analysis',title:'信号整理',detail:'一段异常信号需要归档，先整理代码，再写下分析记录。',activities:['program','write'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'local-contact',title:'街坊联络',detail:'替附近住户递个消息，和人聊几句后再去街区走一趟。',activities:['chat','walk'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'equipment-check',title:'器材检查',detail:'训练器材需要登记状态，完成一次锻炼并检查电脑资料。',activities:['exercise','computerPlay'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'laundry-care',title:'衣物整理',detail:'有人临时出门，把洗衣机里的衣物取出并整理好洗漱用品。',activities:['laundry','wash'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'desk-proof',title:'书稿校对',detail:'一份短稿需要核对，读完原稿后补写遗漏的段落。',activities:['read','write'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'training-review',title:'训练复盘',detail:'训练记录缺少实测数据，完成一次锻炼并整理电脑档案。',activities:['exercise','computerPlay'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'neighbor-visit',title:'邻里问候',detail:'替住户确认一件小事，先当面问清楚，再去附近看看。',activities:['chat','walk'],target:2,distinctActivities:true,rewardPoints:20},
    {id:'kitchen-close',title:'厨房收尾',detail:'厨房临时需要搭把手，准备一份食物并把台面清理干净。',activities:['cook','wash'],target:2,distinctActivities:true,rewardPoints:20}
  ],
  modules: [
    {id:'survival',label:'生存',mark:'◌',icon:'⌂',tasks:[
      {id:'survival-routine',title:'日常维护',detail:'完成两种不同的日常生活活动。',activities:['eat','food','rest','sleep','wash','cook'],target:2,distinctActivities:true},
      {id:'survival-recovery',title:'状态恢复',detail:'在日常安排中完成一次休息或用餐。',activities:['rest','sleep','eat','food'],target:1},
      {id:'survival-upkeep',title:'生活整理',detail:'完成一次洗漱、烹饪或用餐。',activities:['wash','cook','eat','food'],target:1}
    ]},
    {id:'emotion',label:'情感',mark:'♡',icon:'✧',tasks:[
      {id:'emotion-contact',title:'保持联系',detail:'完成一次聊天、陪伴或共同活动。',activities:['chat','company','hug','food','walk'],target:1},
      {id:'emotion-shared',title:'共享片刻',detail:'完成一次散步、聊天或休闲活动。',activities:['walk','hug','chat','watchTV','listenRecords','music','playPiano','food'],target:1},
      {id:'emotion-mood',title:'情绪调节',detail:'完成一次散步、听音乐或休闲活动。',activities:['admireView','admireDecor','music','watchTV','game','computerPlay','walk','listenRecords'],target:1}
    ]},
    {id:'combat',label:'战斗',mark:'⌁',icon:'⬡',tasks:[
      {id:'combat-study',title:'战斗档案',detail:'点击侧栏战斗标题，查看一次属性记录。',signal:'combat-inspect',target:1},
      {id:'combat-conditioning',title:'出勤检查',detail:'打开组队界面，查看当前可进入的副本。',signal:'dungeon-open',target:1},
      {id:'combat-prep',title:'补给检查',detail:'在背包中打开副本道具分类。',signal:'supply-review',target:1}
    ]}
  ]
};