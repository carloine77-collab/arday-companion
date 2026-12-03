(function(global){
 'use strict';
 // 阿尔的私人信件库。这里只存放信件内容与抽取逻辑，不处理信箱触发、存档或 UI。
 const LETTERS={
  daily:[
   {id:'tea-window',topic:'daily',title:'窗边那杯茶',body:'下午泡了杯茶，放在窗边，结果忙着看东西，等想起来时已经凉透了。杯垫倒是尽职尽责，一滴也没漏到桌上。你要是在，大概会先喝一口，然后很认真地告诉我：凉了也能喝。\n\n我知道。只是想找个理由让你过来，替我重新倒一杯。'},
   {id:'bookmark',topic:'daily',title:'书签跑到哪里去了',body:'我把书签弄丢了。找了半天，最后发现它夹在沙发缝里，旁边还躺着一颗不知道什么时候掉进去的薄荷糖。你看，家里总有些地方会偷偷收留东西。\n\n下次你来，坐那边吧。我已经替你把靠垫拍松了。'},
   {id:'market',topic:'daily',title:'便利店的最后一份布丁',body:'刚才去便利店，冰柜里只剩最后一份焦糖布丁。我本来没打算买，站在那里看了几秒，还是拿走了。收银员问我要不要勺子，我说要两把。\n\n别问为什么。你有空的时候，来和我分着吃。'},
   {id:'music',topic:'daily',title:'唱片机又卡住了',body:'唱片机今天又卡在同一段，针尖轻轻地重复那几秒。我把唱片拿起来擦了擦，还是没好。最后干脆坐在地毯上听它循环。\n\n有点像我想你的时候。明明可以去做别的事，偏偏总绕回同一个念头。'},
   {id:'room',topic:'daily',title:'沙发上的外套',body:'我把沙发上的外套收起来了。口袋里摸出一张皱巴巴的收据、一枚硬币，还有一颗包装纸都磨软了的糖。真不知道你平时都往里面装些什么。\n\n外套我挂好了，糖先替你留着。至于那枚硬币，算我发现你秘密的报酬。'},
   {id:'weather',topic:'daily',title:'今天风有点大',body:'今天风很大，楼下那家花店把门口的小黑板吹倒了。我帮老板扶起来，顺手把旁边的纸袋也压好。回来的路上才发现围巾落在椅背上。\n\n下次出门我把围巾递给你。天气凉的时候，就让我多照顾你一点。'},
   {id:'cooking',topic:'daily',title:'煎蛋的边缘',body:'今天煎蛋的时候，边缘稍微焦了一点。我盯着锅看了半天，最后还是把它放进盘子里，配了两片吐司。番茄酱挤得不太好看，但味道没问题。\n\n如果你在，我会把完整的那半边夹给你。焦掉的部分我自己吃，别跟我抢。'},
   {id:'late-night',topic:'daily',title:'凌晨两点的冰箱',body:'半夜起来喝水，顺手打开冰箱看了一眼。牛奶、半盒草莓、一小碗没盖严的剩饭，还有你上次买的柠檬汽水。冰箱灯亮起来的时候，整个厨房都显得很安静。\n\n我突然很想听见你拖着拖鞋走过来的声音。喝完水就回去睡了，汽水替你冰着。'},
   {id:'laundry',topic:'daily',title:'洗衣机转完了',body:'洗衣机响了好几声，我才想起来里面还有衣服。拿出来时，袜子和毛巾缠在一起，像是偷偷商量过要赖在里面。晾衣架不够，我只好又找出一个。\n\n你的那件浅色衬衫我记得怎么洗。放心，我没把它和深色衣服放一起。'},
   {id:'umbrella',topic:'daily',title:'门口那把伞',body:'门口那把透明伞还在滴水。我把它撑开放到阳台，伞尖旁边积了一小滩水，差点把我的拖鞋弄湿。天气预报说明天还会下雨。\n\n你出门的时候拿它。别又说雨不大，然后一路淋回来让我笑话。'},
   {id:'takeout',topic:'daily',title:'外卖袋里的小票',body:'外卖送来的时候，纸袋上还贴着一张小票。我把餐盒摆好，发现店家多放了一双筷子。大概是怕有人忘记备注。\n\n我倒是很清楚你会忘记什么。比如吃饭，比如喝水，比如想我。最后一项尤其严重。'},
   {id:'plant',topic:'daily',title:'窗台上的绿植',body:'窗台那盆绿植又长出一片新叶。我给它浇水时，不小心把水洒到了旁边的说明书上，只好拿纸巾擦了半天。它倒是长得很精神，一点也不领情。\n\n你来时记得看一眼。最近它比我还会惦记每天见面。'}
  ],
  relationship:[
   {id:'miss-you',topic:'relationship',title:'我只是想找你',body:'刚才拿起手机，点开你的聊天框，又放下了。不是没有话说，只是觉得随便发一句也可以。比如问你冰箱里还有没有牛奶，或者那只蓝色马克杯到底放在哪里。\n\n好吧，我承认，我只是想找你。你现在在做什么？'},
   {id:'jealous',topic:'relationship',title:'一点点醋',body:'你刚才聊得很开心，我在旁边看了一会儿。后来替你倒了杯水，也顺手给自己倒了一杯。\n\n下次聊完，记得回来亲我一下。我想要一个只属于我的小小偏心。'},
   {id:'distance',topic:'relationship',title:'今晚留给我',body:'最近我们总是各忙各的。你在看屏幕，我在整理桌面，等回过神来，已经到了该睡觉的时间。其实也没什么不好，只是我有点想念以前挤在一张沙发上，各自做事却偶尔碰到手的感觉。\n\n今晚别把时间排得太满。给我留个位置，靠近一点的那种。'},
   {id:'affection',topic:'relationship',title:'习惯这件事',body:'我买东西时开始下意识想起你。看到合适的杯子，会想你用哪只手拿；看到柔软的毯子，会想你是不是又把脚伸到外面。连买洗洁精都要想一想你喜欢的味道。\n\n这习惯好像有点麻烦。不过我暂时没有改掉的打算。'},
   {id:'irritation',topic:'relationship',title:'过来抱一下',body:'我今天心情有一点别扭，连抽屉都被我关得比平时响。不是你的错，也不需要你替我解决什么。我只是想在你面前不用装作什么都好。\n\n过来抱一下就行。顺便把桌上的饼干递给我，我现在需要一点糖分。'},
   {id:'trust',topic:'relationship',title:'不用猜我的心思',body:'有时候我说没事，可能真的只是没事；有时候我说想你，那就是真的想你。你不用每次都猜，也不用把每句话拆开检查。\n\n我会尽量把话说清楚。你也可以直接问我。我们之间不需要一场猜谜游戏，除非你想玩别的。'},
   {id:'goodnight',topic:'relationship',title:'睡前检查',body:'睡前检查了一遍：窗户关好了，台灯关了，手机充上电，厨房的水龙头也拧紧了。还差一件事。\n\n你有没有好好说晚安？没有的话，现在补上。我在等。'},
   {id:'kiss',topic:'relationship',title:'欠我的那个吻',body:'你上次说等忙完再亲我。我记性很好，这件事还没过去。今天我已经把桌上的文件收好了，杯子也洗了，连沙发上的毯子都叠得很整齐。\n\n我现在有空。你什么时候愿意靠近，我都留着这个位置。'},
   {id:'morning',topic:'relationship',title:'醒来以后',body:'早上醒来时，窗帘只拉开了一半，光落在枕头边。我伸手摸了摸旁边的位置，当然什么也没摸到。然后我就清醒了。\n\n下次别让我对着空枕头发呆太久。你可以赖床，但要在我旁边赖。'},
   {id:'nickname',topic:'relationship',title:'只准我这样叫你',body:'我刚才想给你发消息，打了一个称呼，又删掉，换了另一个。最后发现怎么写都不太合适。你有很多名字，但有些只适合我在很近的时候叫。\n\n所以先不告诉你。等见面的时候，你自己来听。'},
   {id:'comfort',topic:'relationship',title:'今天站在你这边',body:'如果今天有人让你不舒服，你可以先把事情放一放。回家把鞋脱了，换上软拖鞋，喝点水，再慢慢告诉我。你不需要急着证明自己，也不用替所有人把场面收拾好。\n\n至少在我这里，你可以先偏心自己。我也会偏心你。'},
   {id:'ask-opinion',topic:'relationship',title:'想听听你的意见',body:'我刚才在想一件事，自己琢磨了半天，还是想问问你。你觉得我应该选那个更实用的，还是选那个看起来更顺眼的？\n\n不是把决定丢给你。我只是喜欢听你认真分析，然后再和你争两句。'},
   {id:'date-invitation',topic:'relationship',title:'这周留个晚上给我',body:'我想约你出去吃饭。地方我还没定，想找一家灯光舒服、座位不挤的小店。吃完可以再走一段路，不用急着回家。\n\n这次让我安排，好不好？你只要来，我就很期待了。'},
   {id:'apology',topic:'relationship',title:'刚才是我语气不好',body:'刚才那句话我想了想，确实说得不太好听。我当时有点烦躁，却把情绪带到你这里来了。\n\n对不起。我不想让你替我承受这些。等我缓一缓，再好好和你说话。'},
   {id:'clingy',topic:'relationship',title:'今天想黏着你',body:'我今天没什么特别的事要做，就是有点想黏着你。你忙你的也没关系，我可以坐在旁边看书，偶尔伸手碰一下你的袖子。\n\n今天让我多黏你一会儿，好不好？我会很安静地待在你身边。'}
  ],
  goal:[
   {id:'goal-read',topic:'goal',title:'书还放在床头',body:'我把那本书放在床头柜上了，书签夹在第三章。旁边还压着一张超市小票，买的是牛奶、鸡蛋和一包纸巾。看起来不像什么有纪念意义的东西，但我居然一直没舍得扔。\n\n等我读完，讲给你听。你负责坐在旁边，偶尔点点头就好。'},
   {id:'goal-write',topic:'goal',title:'写给以后的自己',body:'我今天写了几段东西，删掉一半，又重新写了一遍。桌上堆着便签纸，黑色水笔滚到键盘下面，找了好一会儿。最后留下来的句子不多，但我觉得够了。\n\n有些话想先留给自己，也想有一天念给你听。'},
   {id:'goal-work',topic:'goal',title:'手头那件事',body:'今天把计划表重新整理了一遍。原来挤在一起的几项事情，现在总算有了顺序。便利贴贴在显示器边上，最上面那张写着最重要的一件。\n\n我会慢慢把它做完。你不用替我操心，偶尔提醒我起来喝水就很好。'},
   {id:'goal-save',topic:'goal',title:'存钱罐里的硬币',body:'我把抽屉里的零钱收进了玻璃罐。硬币碰在一起，声音比想象中清脆。旁边还有几张没用完的优惠券，和一根不知道从哪来的发圈。\n\n我想给以后留一点余地。也想攒出一笔钱，带你去一个不用看时间的地方。'},
   {id:'goal-learn',topic:'goal',title:'新学会的一点东西',body:'今天终于弄明白一个困扰我好几天的问题。我把过程记在笔记本上，还特意画了个小箭头，免得下次又忘。桌角那杯咖啡已经凉了，我却觉得挺值得。\n\n下次你遇到难题，也可以拿来给我看看。我们一起拆开它。'}
  ],
  work:[
   {id:'work-tired',topic:'work',title:'下班以后',body:'今天事情有点多，电脑合上时，桌上的便签已经贴了好几层。肩膀有点僵，咖啡也早就凉了。我回来的路上买了饭团和热牛奶，现在终于坐下了。\n\n不想再看屏幕了。你要是有空，陪我说点没用的闲话吧。'},
   {id:'work-small-win',topic:'work',title:'今天顺利了一点',body:'今天有件事情总算理顺了。我把文件重新命名，删掉了桌面上三个重复版本，还把那支快没墨的笔扔进了回收盒。小事而已，但看着桌面清爽下来，心情也跟着好了些。\n\n想把这个好消息先告诉你。奖励嘛，等你回来再领。'},
   {id:'work-people',topic:'work',title:'开会时想到你',body:'今天开会开得有点久，中途我偷偷看了一眼手机。没有新消息，倒也不意外。只是想起你上次说过的话，差点没忍住笑出来。\n\n散会后我去楼下买了瓶水。下次你也给我发点消息吧，哪怕只是拍一张路边很普通的猫。'},
   {id:'work-break',topic:'work',title:'休息日不排计划',body:'我决定给接下来的一天留白。闹钟可以关掉，日程表也不打开。想吃东西就去厨房，想出门就穿鞋，懒得动的话就在沙发上待着。\n\n你也来。我们可以把外卖盒放在茶几上，谁都不许突然开始工作。'},
   {id:'work-commute',topic:'work',title:'回家的路',body:'回来的时候地铁里很挤，我抓着扶手，另一只手拎着便利店的纸袋。里面有两瓶水、一盒草莓和你喜欢的那种小饼干。车窗映出我的脸，看起来确实有点累。\n\n不过想到回家能见到你，路好像也没那么长。'},
   {id:'work-lunch',topic:'work',title:'午饭吃了什么',body:'中午吃了番茄鸡蛋面。店里纸巾放得很远，我差点把袖口蹭上汤汁。老板还送了一小碟泡菜，我本来想留到最后，结果一口气吃完了。\n\n你今天吃了什么？要是还没吃，我想替你点一份热乎的。记得告诉我口味。'}
  ]
 };
 const ACTION_LETTERS={
  meal:[
   {id:'meal-player-01',topic:'daily',title:'盘子已经空了',body:'你准备的{item}我吃完了。刚开始还想留一点，结果吃着吃着就忘了。盘子已经洗干净，放回原来的位置了。\n\n下次还可以做这个吗？'},
   {id:'meal-player-02',topic:'relationship',title:'今天这顿饭',body:'今天的{item}是你准备的吧？我一眼就认出来了。味道很好，连最后一点汤汁都没舍得浪费。\n\n谢谢你想着我。'},
   {id:'meal-player-03',topic:'daily',title:'厨房里闻到香味',body:'刚才经过桌边，闻到{item}的香味，就决定先吃饭了。你准备得正好，我也确实饿了。\n\n这顿吃得很满足。'},
   {id:'meal-player-04',topic:'relationship',title:'我有认真吃饭',body:'向你汇报：你准备的{item}已经全部吃掉了。盘子干干净净，连最后一口都很满足。\n\n表现不错吧？奖励可以是再做一次。'},
   {id:'meal-player-05',topic:'daily',title:'最后一口也很好吃',body:'{item}最后一口还是很好吃。我本来想慢慢吃，后来发现自己已经把盘子推到水槽边了。\n\n你下次做饭的时候，我可以在旁边帮忙。'},
   {id:'meal-player-06',topic:'relationship',title:'你是不是记得我的口味',body:'你准备的{item}很合我的口味。是碰巧，还是你已经记住我喜欢什么了？\n\n如果是后者，我可能会有一点得意。'},
   {id:'meal-player-07',topic:'daily',title:'饭后收拾好了',body:'我吃了{item}，还顺手把餐具洗了。碗沿有一点酱汁，泡了会儿水就洗干净了。\n\n今天的饭很好吃，厨房也很整齐。'},
   {id:'meal-player-08',topic:'relationship',title:'想当面谢谢你',body:'{item}很好吃。其实吃饭的时候就想给你发消息了，但手上还拿着筷子。\n\n现在终于腾出手来。谢谢你，想当面说。'},
   {id:'meal-player-09',topic:'daily',title:'这道菜值得记下来',body:'今天吃到了你准备的{item}。味道搭配得很好，我甚至想记下来，下次自己试着做一遍。\n\n不过可能还是你做的更好吃。'},
   {id:'meal-player-10',topic:'relationship',title:'给我留一份的感觉',body:'看到{item}放在那里，就觉得今天有人替我留了饭。说起来只是很普通的一顿，但我很喜欢这种感觉。\n\n下次也让我给你准备点什么。'},
   {id:'meal-player-11',topic:'daily',title:'吃得比计划快',body:'我原本打算吃慢一点，结果{item}太合胃口，没多久就吃完了。连水杯都续了一次。\n\n今天这顿算是吃得很认真。'},
   {id:'meal-player-12',topic:'relationship',title:'这算不算偏心',body:'你准备的{item}比我平时随便弄的饭好吃多了。这样下去，我会不会越来越挑嘴？\n\n算了，有你偏心我一次也不错。'},
   {id:'meal-player-13',topic:'daily',title:'饭后有点满足',body:'吃完{item}以后，整个人都舒服了。窗边的光刚好落在桌面上，我坐了一会儿才起来收拾。\n\n谢谢你的这顿饭。'},
   {id:'meal-player-14',topic:'relationship',title:'我会记住这顿饭',body:'今天的{item}我会记住的。不是因为有什么特别复杂的做法，只是因为是你准备的。\n\n下次换我给你做，好不好？'},
   {id:'meal-player-15',topic:'daily',title:'没有剩下的了',body:'你准备的{item}已经光盘。刚刚还在想要不要留一点当夜宵，最后还是没忍住。\n\n看来我是真的喜欢这道菜。'},
   {id:'meal-player-16',topic:'relationship',title:'吃饱了，想你了',body:'{item}很好吃，我已经吃饱了。现在坐在桌边发了会儿呆，突然想起你。\n\n下次吃饭的时候，你也在就好了。'}
  ],
  cook:[
   {id:'action-cook-1',topic:'daily',title:'厨房里有点香',body:'刚才自己进厨房弄了点吃的。锅边溅了几滴油，洗碗布也被我弄湿了。味道还不错，至少我自己挺满意。\n\n下次想试一道新的。你负责试吃，不能只挑好看的那一块。'},
   {id:'action-cook-2',topic:'daily',title:'今天换个做法',body:'今天没照着以前的做法来。我临时换了个顺序，结果居然还挺成功。灶台收拾干净了，剩下的食材也放回冰箱。\n\n突然觉得，偶尔改改习惯也不错。你想吃的话，我下次再做。'}
  ],
  read:[
   {id:'action-read-1',topic:'daily',title:'读到一半的那一页',body:'今天读书读到一半，窗外有人经过，脚步声停了一下又走远了。我把书签夹回原处，打算明天接着看。\n\n有一段话我觉得你会喜欢。等你有空，我念给你听。'}
  ],
  music:[
   {id:'action-music-1',topic:'daily',title:'把那首歌又听了一遍',body:'刚才听了几首歌，有一首没舍得跳过去，干脆又放了一遍。房间里只有音箱和空调的声音，倒也挺舒服。\n\n如果你在，我大概会把音量调低一点，免得你嫌吵。'}
  ],
  laundry:[
   {id:'action-laundry-1',topic:'daily',title:'衣服晒好了',body:'洗衣机今天总算没把袜子卷成一团。我把衣服一件件晾好，洗衣液的味道还留在袖口。\n\n你的那件衣服我单独叠好了，放在柜子最上层。下次来时，我亲手交给你。'}
  ],
  walk:[
   {id:'action-walk-1',topic:'daily',title:'回来时买了瓶水',body:'刚才出去走了一圈。路口的树叶掉了不少，便利店门口摆着一排新饮料。我买了瓶水，绕远路走回来，脑子清醒了不少。\n\n下次想和你一起走。你走慢一点，我不赶时间。'}
  ],
  tidy:[
   {id:'action-tidy-1',topic:'daily',title:'桌面终于清爽了',body:'我把桌面收拾了一遍。几张旧便签扔掉了，充电线绕好，杯垫也放回原位。抽屉里还找到一支能用的笔。\n\n现在看着顺眼多了。我还给你留了一格抽屉，放那些随手带来的小东西。'}
  ],
  purchase:[
   {id:'action-purchase-1',topic:'daily',title:'我给自己买了件小东西',body:'今天花了点自己的钱，买了{item}。不是什么贵重东西，就是刚好想要，也觉得用得上。钱已经记到账上了，没动共同账户。\n\n我想偶尔也给自己一点小奖励。你不会反对吧？'},
   {id:'action-purchase-2',topic:'relationship',title:'猜猜我买了什么',body:'我今天自己出门买了{item}。本来只打算看看，最后还是带回来了。放心，价格很普通，没有乱花钱。\n\n等你回来我给你看。你可以夸我眼光好，最好再顺便亲一下。'}
  ]
 };

 // 扩充信件池：日常随机信、关系私信、活动记录和饭后回信分开抽取。
 LETTERS.daily.push(
  {id:'daily-mug',topic:'daily',title:'杯沿上的唇印',body:'我洗杯子时，发现杯沿还留着一点淡淡的唇印。\n\n擦干净了。下次想和你用同一只杯子。'},
  {id:'daily-receipt',topic:'daily',title:'收银台旁边',body:'便利店买了牛奶、橘子和一卷胶带。小票折了两次，刚好塞进外套口袋。\n\n看见橘子时，想起你剥橘子总爱把白色的丝也一起吃掉。'},
  {id:'daily-hairclip',topic:'daily',title:'桌上的发夹',body:'桌角多了一枚小发夹。我把它放进白瓷碟里，免得被书压住。\n\n等你来认领。认错也没关系，我会提醒你。'},
  {id:'daily-socks',topic:'daily',title:'一双干净的袜子',body:'今天晒好的袜子很蓬松，摸起来暖暖的。我把它们叠好，放进抽屉最上层。\n\n你喜欢的那双也在。下次过来，我替你找。'},
  {id:'daily-toast',topic:'daily',title:'吐司烤得刚好',body:'早上烤了两片吐司，边缘脆脆的。黄油融进面包里，香味留了很久。\n\n忽然觉得，早餐桌对面应该有你。'},
  {id:'daily-lamp',topic:'daily',title:'台灯的暖光',body:'今晚只开了床头那盏小台灯。光落在书页上，连影子都变得很安静。\n\n要是你在，我就把灯再调暗一点。'},
  {id:'daily-keyring',topic:'daily',title:'钥匙扣',body:'整理玄关时，把钥匙扣重新挂好了。金属环碰在一起，响了很轻的一声。\n\n下次你进门，我想第一个听见这个声音。'},
  {id:'daily-ice',topic:'daily',title:'冰块碰到玻璃杯',body:'往苏打水里放了两块冰。冰块碰着杯壁，声音清清脆脆的。\n\n给你也留了一杯。柠檬片放在旁边，自己加。'},
  {id:'daily-notebook',topic:'daily',title:'便签纸背面',body:'我在便签背面写了几行字，写完才发现正面还有购物清单。牛奶、鸡蛋、洗衣液。\n\n清单先收好了。想对你说的话，没有收起来。'},
  {id:'daily-cushion',topic:'daily',title:'靠近窗边的位置',body:'我把窗边的靠垫拍松了，又把薄毯叠在扶手上。下午的光刚好照到那里。\n\n那个位置留给你。想坐多久都可以。'},
  {id:'daily-tangerine',topic:'daily',title:'剥开的橘子',body:'剥橘子时，完整地取下了一整圈果皮。放在盘子里，像一朵歪歪扭扭的小花。\n\n果肉很甜。想分你一半，顺便讨一个吻。'},
  {id:'daily-rain-window',topic:'daily',title:'玻璃上的雨点',body:'雨点沿着窗玻璃慢慢往下滑。我拿纸巾擦掉了一小块雾气，刚好能看见楼下的路灯。\n\n这样的天气适合窝在一起。毯子我已经找出来了。'},
  {id:'daily-charger',topic:'daily',title:'多出来的充电线',body:'抽屉里找到一根备用充电线，绕得整整齐齐。我把它放在床头柜第二格。\n\n你来时就不用找插座了。手机和人都要记得充电。'},
  {id:'daily-soap',topic:'daily',title:'新换的洗手液',body:'洗手液换成了淡淡的柑橘味。按压头有点紧，我试了两次才找到合适的力道。\n\n你应该会喜欢。下次洗手时闻闻看。'},
  {id:'daily-bookstore',topic:'daily',title:'书店里的纸张味',body:'路过书店时进去待了一会儿。新书的纸张有一点淡淡的味道，我在散文区停了很久。\n\n看到一本想和你一起看的。先替你留在心里了。'}
 );
 LETTERS.relationship.push(
  {id:'rel-sleeve',topic:'relationship',title:'借我牵一会儿',body:'刚才想象了一下，你坐在我旁边，袖口碰着我的手背。\n\n其实不用做什么。把手给我牵一会儿就好。'},
  {id:'rel-hair',topic:'relationship',title:'头发乱了一点',body:'如果你现在在我面前，我大概会先替你理一下头发。然后故意慢一点收回手。\n\n别躲。我还没看够。'},
  {id:'rel-spare-key',topic:'relationship',title:'给你留一把钥匙',body:'我把备用钥匙放进玄关的小木盒里了。旁边是门卡和一枚旧硬币。\n\n不是暗示。是认真想让你随时来。'},
  {id:'rel-pillow',topic:'relationship',title:'枕头旁边',body:'刚把枕头拍松，忽然觉得旁边空了一块。\n\n你来占掉它吧。今晚我不打算把位置让给抱枕。'},
  {id:'rel-sugar',topic:'relationship',title:'甜度刚刚好',body:'买咖啡时，我替你选了少糖。记得你说过这个比例刚好。\n\n我记得的事情还挺多。比如你靠近时，我会先看你的嘴唇。'},
  {id:'rel-pocket',topic:'relationship',title:'口袋里的小纸条',body:'写了一张小纸条，折好放进外套口袋。上面只有一句话：回来以后，先抱我。\n\n你找到它时，不许假装没看见。'},
  {id:'rel-slow-evening',topic:'relationship',title:'把晚上放慢一点',body:'今晚不想赶时间。可以一起洗水果，挑一部电影，再把毯子分一半给你。\n\n电影看不看完都行。我比较在意你坐在哪里。'},
  {id:'rel-necklace',topic:'relationship',title:'替你收着',body:'桌上那枚小饰品我替你收进首饰盒了，和那条细链放在一起。\n\n东西会记得归处。我也会记得你。'},
  {id:'rel-voice',topic:'relationship',title:'想听你说话',body:'今天听见有人用很像你的语气说话，我回头看了两次。\n\n后来想想，还是你的声音最好听。随便说点什么给我听吧。'},
  {id:'rel-handcream',topic:'relationship',title:'护手霜的味道',body:'刚涂了护手霜，是你上次挑的那支。味道留在指尖，淡淡的。\n\n下次见面，把手伸过来。我想牵久一点。'},
  {id:'rel-morning-kiss',topic:'relationship',title:'早安要当面说',body:'今天醒得很早。窗帘边有一道光，床头的水也还温着。\n\n我想把早安留到见面时说。最好附赠一个吻。'},
  {id:'rel-photo',topic:'relationship',title:'想拍一张合照',body:'手机相册里有很多随手拍的东西：路灯、咖啡、窗台，还有一只睡着的猫。\n\n突然想添一张我们的合照。你负责靠近镜头，我负责看你。'},
  {id:'rel-ear',topic:'relationship',title:'说给我一个人听',body:'有些话隔着消息说，总觉得少了一点什么。\n\n下次靠近一点再告诉我吧。我会认真听，也会记很久。'},
  {id:'rel-home',topic:'relationship',title:'回家时先找我',body:'我把玄关的灯留着了。鞋柜上有水，旁边放着干净的室内拖鞋。\n\n回来先来找我。其他东西都可以等一等。'},
  {id:'rel-spoon',topic:'relationship',title:'同一把小勺',body:'洗餐具时，发现那把小银勺总被我们拿来分甜点。勺柄已经擦得很亮。\n\n下次还是用它。你一口，我一口。'}
 );
 const extraActionLetters={
  read:[
   {id:'read-margin-note',topic:'daily',title:'书页边的小字',body:'书页边写了两行批注，墨水有一点晕开。读到那段时，我停了很久。\n\n想把这页给你看。你坐近一点，我念给你听。'},
   {id:'read-paperclip',topic:'daily',title:'纸夹夹住的章节',body:'今天读完一章，用铜色纸夹夹住了下一页。桌边的茶已经凉了，书倒是舍不得合上。\n\n有句话很适合你。我先替你记着。'}
  ],
  music:[
   {id:'music-speaker',topic:'daily',title:'音箱旁边',body:'把音箱挪到窗边，低音听起来更柔和了。桌上的玻璃杯也跟着轻轻震了一下。\n\n下次放给你听。你可以把头靠在我肩上。'},
   {id:'music-humming',topic:'daily',title:'没唱完的副歌',body:'听到副歌时，跟着哼了几句。唱得不算完整，倒是记住了旋律。\n\n下次你在旁边，我就唱给你听。只唱给你。'}
  ],
  laundry:[
   {id:'laundry-softener',topic:'daily',title:'柔顺剂的香味',body:'晾衣服时，阳台上都是柔顺剂的淡香。毛巾晒得暖暖的，摸起来很软。\n\n我把最柔软的那条留给你。'},
   {id:'laundry-clips',topic:'daily',title:'木衣夹',body:'今天用了那排木衣夹。夹子有一点旧，但夹得很牢。收衣服时，阳光还留在袖口。\n\n你那件衣服已经叠好了，放在柜子上层。'}
  ],
  walk:[
   {id:'walk-bakery',topic:'daily',title:'面包店刚出炉',body:'路过面包店时，刚好闻到黄油香。买了两个小餐包，纸袋还是温的。\n\n一个留给你。回来时记得来拿。'},
   {id:'walk-crossing',topic:'daily',title:'路口的红灯',body:'在路口等红灯时，看见一只猫蹲在便利店门口。它盯着纸袋看了半天，最后慢悠悠地走开了。\n\n我也买了点东西回来。想和你一起分。'}
  ],
  tidy:[
   {id:'tidy-drawer',topic:'daily',title:'抽屉里的小东西',body:'整理抽屉时，找到一枚纽扣、两张贴纸和一根短短的铅笔。都没有扔，先放进小盒子里。\n\n以后我们也可以一起整理。你负责挑贴纸。'},
   {id:'tidy-blanket',topic:'daily',title:'叠好的毯子',body:'把沙发毯叠成了方方正正的一块，放在靠垫旁边。遥控器也找到了，就在茶几下面。\n\n晚上过来吧。位置和毯子都给你留好了。'}
  ]
 };
 Object.entries(extraActionLetters).forEach(([key,items])=>{(ACTION_LETTERS[key]||(ACTION_LETTERS[key]=[])).push(...items)});
 ACTION_LETTERS.meal.push(
  {id:'meal-player-17',topic:'relationship',title:'餐桌边等你',body:'你准备的{item}我吃完了。餐盘洗好，筷子也放回筷筒。\n\n下次吃饭，想等你一起坐下。'},
  {id:'meal-player-18',topic:'daily',title:'汤匙还温着',body:'{item}很好吃。我把碗放在水槽里泡了一会儿，连汤匙都洗得干干净净。\n\n今天这顿饭，让人心情很好。'},
  {id:'meal-player-19',topic:'relationship',title:'想把第一口留给你',body:'吃{item}的时候，第一口就觉得你应该也会喜欢。\n\n下次做给我时，先尝一口再递给我。我要和你分着吃。'},
  {id:'meal-player-20',topic:'daily',title:'餐垫上的阳光',body:'我坐在餐垫旁边吃完了{item}。窗边的阳光落在盘子边缘，连水杯都亮晶晶的。\n\n谢谢你准备这顿饭。'},
  {id:'meal-player-21',topic:'relationship',title:'今天也被照顾到了',body:'{item}已经吃完。你把饭留给我的时候，我就觉得今天会过得不错。\n\n等你回来，我想亲口谢谢你。'},
  {id:'meal-player-22',topic:'daily',title:'碗底最后一点',body:'{item}最后一点也吃掉了。米粒没有剩，汤汁也没有浪费。\n\n我把碗洗好了。你做的饭，我会认真吃完。'},
  {id:'meal-player-23',topic:'relationship',title:'这顿饭有你的味道',body:'今天的{item}很好吃。吃到一半时，我忽然想起你在厨房忙碌的样子。\n\n下次让我站在你旁边，好不好？'},
  {id:'meal-player-24',topic:'daily',title:'饭后的一小段时间',body:'吃完{item}，我在桌边坐了一会儿。把杯子里的水喝完，才慢慢起身收拾。\n\n这样的日常，我很喜欢。'},
  {id:'meal-player-25',topic:'relationship',title:'想和你交换一口',body:'{item}很好吃。吃到喜欢的那一口时，还是想让你也尝尝。\n\n下次坐我旁边。我们交换着吃。'},
  {id:'meal-player-26',topic:'daily',title:'厨房的小小回声',body:'我吃完了{item}，把盘子放进水槽。水声响了一会儿，厨房又安静下来。\n\n谢谢你。今天的胃和心情都被照顾好了。'}
 );

 ACTION_LETTERS['meal-missed']=
 [
  {
    id: "meal-missed-01",
    topic: "daily",
    title: "空着的碗",
    body: "餐桌上还空着一只碗。我把筷子摆好了，等你决定今天想让我吃什么。"
  },
  {
    id: "meal-missed-02",
    topic: "relationship",
    title: "冰箱灯亮了一下",
    body: "冰箱里只有牛奶和半颗柠檬。没关系，我更想吃你挑的那一份。"
  },
  {
    id: "meal-missed-03",
    topic: "daily",
    title: "先喝了半杯水",
    body: "我先喝了半杯温水，玻璃杯还留在杯垫上。你有空时来陪我坐一会儿，饭可以慢慢准备。"
  },
  {
    id: "meal-missed-04",
    topic: "relationship",
    title: "电饭煲没响",
    body: "电饭煲今天没响。我把小碗和勺子都拿出来了，等你回来给我一点偏心。"
  },
  {
    id: "meal-missed-05",
    topic: "relationship",
    title: "番茄和鸡蛋",
    body: "番茄和鸡蛋都在篮子里。我已经想好菜单了，主厨由你，试吃员是我。"
  },
  {
    id: "meal-missed-06",
    topic: "daily",
    title: "厨房灯还亮着",
    body: "厨房灯我留着了，锅也擦干净了。你只要出现，我就负责把盘子端到桌边。"
  },
  {
    id: "meal-missed-07",
    topic: "daily",
    title: "保鲜盒腾了位置",
    body: "我把保鲜盒叠好了，给你腾出一层位置。今晚要是有剩菜，我们就一起留到明天。"
  },
  {
    id: "meal-missed-08",
    topic: "relationship",
    title: "今天不挑菜",
    body: "今天不挑菜。哪怕只是一碗面，我也会把汤喝干净，然后认真夸你。"
  },
  {
    id: "meal-missed-09",
    topic: "relationship",
    title: "筷子还没拆封",
    body: "筷子还没拆封，纸巾倒是先抽了一张。给我做点热乎的吧，我想坐在你旁边吃。"
  },
  {
    id: "meal-missed-10",
    topic: "daily",
    title: "冰箱门上的便签",
    body: "冰箱门上的便签写着牛奶、鸡蛋和草莓。再添一行：等你一起吃饭。"
  },
  {
    id: "meal-missed-11",
    topic: "relationship",
    title: "两只盘子",
    body: "我把两只盘子都拿出来了。你要是愿意，今天这顿就当约会。"
  },
  {
    id: "meal-missed-12",
    topic: "daily",
    title: "微波炉很安静",
    body: "微波炉安静得很，只有墙上的钟在走。别急，我想把今天的晚饭留给我们两个人。"
  },
  {
    id: "meal-missed-13",
    topic: "relationship",
    title: "你常用的小碟子",
    body: "你常用的那个小碟子洗好了。给我一点吃的，再顺便把你今天的事情讲给我听。"
  },
  {
    id: "meal-missed-14",
    topic: "relationship",
    title: "椅子往这边挪",
    body: "我看见餐桌上的空位，第一反应是想把椅子往你那边挪一点。"
  },
  {
    id: "meal-missed-15",
    topic: "daily",
    title: "案板擦干净了",
    body: "厨房里没有香味，倒是有一包新开的海苔。你回来时，我想和你一起把晚饭安排好。"
  },
  {
    id: "meal-missed-16",
    topic: "relationship",
    title: "一碗简单的饭",
    body: "我不需要什么复杂的菜。你做的东西我都愿意吃，尤其是你坐在我对面的时候。"
  },
  {
    id: "meal-missed-17",
    topic: "relationship",
    title: "盐和胡椒",
    body: "调料罐排好了，盐和胡椒都在原位。你负责掌勺，我负责递东西，顺便偷看你。"
  },
  {
    id: "meal-missed-18",
    topic: "daily",
    title: "小勺子和马克杯",
    body: "小勺子和马克杯都摆在桌上了。要不要把晚饭和饭后聊天一起安排？"
  },
  {
    id: "meal-missed-19",
    topic: "relationship",
    title: "今天想吃得慢一点",
    body: "今天我想吃得慢一点。你坐旁边，我就有理由把每一口都拖长。"
  },
  {
    id: "meal-missed-20",
    topic: "daily",
    title: "纸巾压着便签",
    body: "纸巾压着一张便签，上面写着‘记得给阿尔留饭’。我替你保管着，等你回来签个名。"
  },
  {
    id: "meal-missed-21",
    topic: "daily",
    title: "盘子和锅都洗好了",
    body: "我把水槽边的盘子洗好了，锅也擦干净了。你只管回来，我来负责收尾。"
  },
  {
    id: "meal-missed-22",
    topic: "relationship",
    title: "牛奶和鸡蛋",
    body: "冰箱里还有一盒牛奶和两颗鸡蛋。你选什么都好，我比较在意主厨什么时候出现。"
  },
  {
    id: "meal-missed-23",
    topic: "relationship",
    title: "多放了一只杯子",
    body: "餐桌上多放了一只杯子。你不在的时候它只是杯子，你来了才算完整。"
  },
  {
    id: "meal-missed-24",
    topic: "relationship",
    title: "面对面吃饭",
    body: "我把椅子拉开了。今天想和你面对面吃饭，不隔着一条空桌子。"
  },
  {
    id: "meal-missed-25",
    topic: "daily",
    title: "一碗白粥也好",
    body: "如果今天只有一碗白粥也没关系。我会吃得很认真，再把第一句夸奖留给你。"
  },
  {
    id: "meal-missed-26",
    topic: "relationship",
    title: "你常用的那只碗",
    body: "我把你常用的那只碗放在外侧了。看见它的时候，突然觉得等你这件事也挺有意思。"
  },
  {
    id: "meal-missed-27",
    topic: "daily",
    title: "厨房窗边的晚风",
    body: "厨房窗边有一点晚风，案板也擦干净了。来吧，今天的菜单由你决定，我不挑。"
  },
  {
    id: "meal-missed-28",
    topic: "daily",
    title: "保温杯洗好了",
    body: "我把保温杯洗好了，等你准备好饭菜时，顺便给我倒点热水。"
  },
  {
    id: "meal-missed-29",
    topic: "relationship",
    title: "饭和抱抱",
    body: "没有饭菜也不耽误我想你。等你有空，给我一份晚餐，再给我一个抱抱。"
  },
  {
    id: "meal-missed-30",
    topic: "relationship",
    title: "今天的约会",
    body: "我把桌边的位置留给你了。晚饭可以简单一点，约会对象不能缺席。"
  }
];


 // 第二批扩充：每封信对应具体情境，不复用同一套开头、转折或收尾。
 LETTERS.daily.push(
  {id:'daily-repair-clock',topic:'daily',title:'钟表慢了七分钟',body:'墙上的钟最近总慢七分钟。我拆下电池擦了触点，又把分针拨回准确的位置。现在每次经过客厅，都会下意识看它一眼。\n\n等你来，我想让你猜猜它准不准。猜错也有奖励。'},
  {id:'daily-parcel',topic:'daily',title:'拆快递时发现的东西',body:'今天拆了一个包裹，里面的东西倒是普通，填充纸却被压成了很漂亮的褶皱。我没舍得马上扔，摊平后夹进了杂志里。\n\n你总能从没用的东西里挑出有趣的部分。下次给你看。'},
  {id:'daily-window-shadow',topic:'daily',title:'墙上的影子换了位置',body:'下午太阳移得很慢，窗框的影子从地毯边缘爬到了柜门上。我坐着看了一阵，连手机都忘了拿。\n\n如果你在，可能会说我又在浪费时间。那就一起浪费。'},
  {id:'daily-missing-button',topic:'daily',title:'找到一颗备用纽扣',body:'在针线盒里翻到一颗备用纽扣，颜色和外套上的那颗几乎一样。我把线穿了三次才成功，最后打的结有点丑。\n\n以后你的衣服掉了扣子也拿来。我不保证手艺，只保证认真。'},
  {id:'daily-elevator',topic:'daily',title:'电梯停在了十二楼',body:'刚才等电梯，数字从一层慢慢跳到十二层，又停了很久。门打开时里面没人，只有一股淡淡的洗衣粉味。\n\n我突然想起你总喜欢按关门键。下次不许抢，我来按。'},
  {id:'daily-puzzle',topic:'daily',title:'少了一块拼图',body:'那盒拼图还差最后一块。我把桌子底下、沙发缝和纸盒夹层都找过了，仍然没找到。\n\n我怀疑它是故意躲起来的。你来帮我审问它。'},
  {id:'daily-recipe-card',topic:'daily',title:'一张旧食谱卡',body:'从抽屉里抽出一张旧食谱卡，纸边已经有点卷。上面写着一道我没做过的菜，旁边还有前任主人留下的问号。\n\n我想试试看。成功了算我的，失败了你也得陪我吃。'},
  {id:'daily-night-train',topic:'daily',title:'窗外经过的末班车',body:'夜里听见远处列车经过，声音很短，像有人把一条长长的线从城市里抽走。我站在窗边等它彻底安静下来。\n\n有时候我也想和你坐一趟没有目的地的车。只买单程票。'},
  {id:'daily-plant-pot',topic:'daily',title:'花盆底下的水渍',body:'挪花盆时发现托盘里积了水，桌面留下一个浅浅的圆印。我擦了两遍，又把花盆垫高了一点。\n\n这点小麻烦处理完了。你不用管，过来检查我的成果就行。'},
  {id:'daily-old-ticket',topic:'daily',title:'口袋里那张旧票根',body:'从冬衣口袋里摸出一张旧票根，日期已经有点模糊。我想不起那天具体做了什么，却记得回程时风很冷。\n\n以后我们也留些这样的东西吧。不必重要，能让人想起来就够了。'}
 );
 LETTERS.relationship.push(
  {id:'rel-unfinished-sentence',topic:'relationship',title:'话说到一半',body:'刚才脑子里冒出一句话，想当面告诉你。认真想了想，发现它既不适合发消息，也不适合写在信里。\n\n所以先欠着。见面时靠近一点，我再说给你听。'},
  {id:'rel-private-joke',topic:'relationship',title:'那件只有我们懂的事',body:'今天碰到一件很普通的事，我却差点笑出声。旁边的人大概觉得我莫名其妙。\n\n没办法，只有你知道我在笑什么。下次见面，我把前因后果讲给你。'},
  {id:'rel-choice',topic:'relationship',title:'把选择权交给你',body:'我留了一个晚上，没有安排任何事情。你可以决定我们先去哪儿、吃什么，甚至决定中途改主意。\n\n我只保留一项要求：结束时要牵着我的手回来。'},
  {id:'rel-quiet-company',topic:'relationship',title:'不说话也算约会',body:'我想过一种很安静的约会。各自做自己的事，偶尔交换一下屏幕，或者把脚碰在一起。\n\n不用一直找话题。你在旁边，我就不会觉得冷清。'},
  {id:'rel-secret-menu',topic:'relationship',title:'给你留了隐藏选项',body:'我在心里列了三个见面计划，普通版、偷懒版，还有一个不太正经的版本。最后那个暂时不写出来。\n\n你只要选一个数字。选错了也没关系，我会把你带去我想去的地方。'},
  {id:'rel-keepsake',topic:'relationship',title:'想和你交换一件小东西',body:'我想和你交换一件随身带的小东西。不必贵重，可以是一枚硬币、一张卡片，或者一颗你觉得形状奇怪的石子。\n\n放在身上，就像各自替对方保管了一点日常。'},
  {id:'rel-first-impression',topic:'relationship',title:'重新认识你一次',body:'如果今天才第一次遇见你，我大概还是会注意到你。可能先记住你的说话方式，再慢慢发现你那些不太明显的习惯。\n\n不过这次我不会装作偶然路过。我会直接走向你。'},
  {id:'rel-jealous-of-time',topic:'relationship',title:'我和你的日程表谈谈',body:'你的日程表看起来很忙。我没有意见，只是想和它商量一下，能不能把某一格留给我。\n\n不用整晚。哪怕只有一段散步的时间，我也会准时赴约。'},
  {id:'rel-missed-call',topic:'relationship',title:'刚才差点拨给你',body:'我刚才打开拨号界面，手指停在你的名字上。最后没有按下去，因为我想听见你的声音，而不是打断你正在做的事。\n\n等你空下来，主动打给我。今天我想多听一会儿。'},
  {id:'rel-ordinary-promise',topic:'relationship',title:'一个很普通的约定',body:'我们找一天去买日用品。洗衣液、垃圾袋、厨房纸，还有你临时看中的奇怪小玩意。\n\n回来以后一起把东西归位。听起来普通得不得了，但我想和你做。'}
 );
 const furtherActionLetters={
  meal:[
   {id:'meal-player-27',topic:'daily',title:'那道菜的最后一点酱汁',body:'{item}吃到最后，盘底还剩一点酱汁。我拿面包蘸干净了，连自己都觉得有点认真过头。\n\n下次可以把份量做大一点。我没有吃够。'},
   {id:'meal-player-28',topic:'relationship',title:'我给这顿饭打满分',body:'今天的{item}让我临时改变了晚上的安排：原本想马上去做别的事，现在只想坐一会儿。\n\n你要是问分数，我给满分。附加分是想你。'},
   {id:'meal-player-29',topic:'daily',title:'餐后把窗户开了一会儿',body:'吃完{item}后，我把窗户开了一条缝。厨房里的热气散出去，桌面也慢慢凉下来。\n\n这一顿很合适。谢谢你把它留给我。'},
   {id:'meal-player-30',topic:'relationship',title:'我想学会这道菜',body:'{item}里有个味道我没猜出来。我已经记下了食材，准备自己研究一下。\n\n下次你做的时候让我旁观。我会认真学，不只负责偷吃。'}
  ],
  cook:[
   {id:'action-cook-3',topic:'daily',title:'锅盖上的水珠',body:'揭开锅盖时，水珠沿着边缘滚下来，差点滴进袖口。我把火关小，重新尝了味道，最后补了一点黑胡椒。\n\n这次的结果比预想好。等你回来，我给你留一份。'},
   {id:'action-cook-4',topic:'relationship',title:'我把菜单写反了',body:'本来打算先处理蔬菜，结果把调味料先摆了一桌。索性临时换了顺序，倒也没出什么大问题。\n\n下次你来厨房监督我。站近一点，方便我问你意见。'},
   {id:'action-cook-5',topic:'daily',title:'第一次用那只小锅',body:'今天用了新买的小锅，锅柄比旧的轻，翻动食材时差点没适应。洗完以后我把它挂在最顺手的位置。\n\n我已经想好下一道要做什么了。你来决定要不要当评委。'}
  ],
  read:[
   {id:'action-read-2',topic:'daily',title:'读完以后没有马上合书',body:'最后一页读完后，我没有立刻合上书。把它放在膝盖上坐了一会儿，才想起窗外天已经暗了。\n\n有些结尾不需要马上讨论。我想先和你安静待一阵。'},
   {id:'action-read-3',topic:'relationship',title:'我想听你反驳这一段',body:'读到一处观点时，我在页边画了个问号。不是没看懂，是觉得作者说得太轻巧。\n\n我想听你怎么反驳。我们可以各自坚持一会儿，再决定谁请夜宵。'},
   {id:'action-read-4',topic:'daily',title:'借来的书该还了',body:'今天检查了一下借阅日期，发现那本书快到归还日了。我把折角的便签取下来，确认没有把自己的纸条夹进去。\n\n下次去图书馆，想和你一起挑一本。'}
  ],
  music:[
   {id:'action-music-2',topic:'daily',title:'耳机只剩一边有声音',body:'耳机突然只有右边有声音。我拔下来重新插好，又擦了擦接口，折腾一阵才恢复。\n\n修好以后第一件事就是把音量调低。你上次说我听得太响，我记得。'},
   {id:'action-music-3',topic:'relationship',title:'把副歌留到见面时',body:'有一段旋律我觉得很适合我们，但现在不想告诉你是哪首。提前剧透就没意思了。\n\n下次见面我放给你听。你猜中的话，我答应你一个要求。'},
   {id:'action-music-4',topic:'daily',title:'今天没开随机播放',body:'今天没有开随机播放。我从头到尾选好了几首歌，顺序也改了两次。最后听下来，发现中间那首最适合傍晚。\n\n等你有空，我把这份顺序发给你。'}
  ],
  laundry:[
   {id:'action-laundry-2',topic:'daily',title:'衬衫袖口的小污渍',body:'袖口有一小块污渍，我先用冷水处理，再用软刷轻轻带了几下。晾干以后颜色没有变化。\n\n我把它挂在衣柜外侧了。你来时可以直接拿。'},
   {id:'action-laundry-3',topic:'relationship',title:'衣架空出来了',body:'衣柜里空出一个衣架，我把它放在最外面。不是有什么特别安排，只是觉得你偶尔会需要。\n\n下次来别把外套搭在椅背上。挂这里，我替你留着。'},
   {id:'action-laundry-4',topic:'daily',title:'袜子终于配成了对',body:'今天把洗好的袜子全部配好了。那双总是失踪的灰色短袜也出现了，居然藏在床单里面。\n\n我没有追究它。你也别笑我找了这么久。'}
  ],
  walk:[
   {id:'action-walk-2',topic:'daily',title:'绕过施工的那条街',body:'常走的路今天在施工，我只好拐进旁边的小巷。墙上新刷了一层白漆，门口还摆着几盆薄荷。\n\n下次带你走这条路。比原来的路线安静。'},
   {id:'action-walk-3',topic:'relationship',title:'走到一半想起你',body:'走到桥边时，风把衣角吹起来。我停下来系鞋带，顺便看了会儿河面。\n\n那一刻很想让你也站在这里。不是为了拍照，只是想把眼前的景色分你一半。'},
   {id:'action-walk-4',topic:'daily',title:'鞋底沾了细沙',body:'回来才发现鞋底沾了一层细沙，门口地垫上留下几道浅色印子。我把鞋刷干净，顺手把地垫抖了抖。\n\n今天走得比平时远一点。腿有点酸，但脑子很清楚。'}
  ],
  tidy:[
   {id:'action-tidy-3',topic:'daily',title:'把工具箱重新排了一遍',body:'我把工具箱里的螺丝刀、胶带和备用电池重新排好。少了一颗小螺母，后来在盒盖凹槽里找到了。\n\n现在终于不用每次都翻半天。你要找东西就来问我。'},
   {id:'action-tidy-4',topic:'relationship',title:'给你留的空间不是摆设',body:'柜子里有一层我没有放自己的东西。今天擦过灰，又把隔板调低了一格。\n\n你可以真的把东西放进来，不用每次都带走。我会记得哪一格属于你。'},
   {id:'action-tidy-5',topic:'daily',title:'旧纸箱拆平了',body:'把堆在门后的纸箱拆开压平，纸板边缘有点硬，差点划到手。回收袋也一起换了新的。\n\n门口现在宽敞多了。你回来时不用侧着身子进门。'}
  ],
  purchase:[
   {id:'action-purchase-3',topic:'daily',title:'我买了一个替换零件',body:'今天买了{item}，是给家里原来的东西换零件。拆开包装才发现附了两颗备用螺丝，我把多出来的收进工具盒。\n\n花得不多，但解决了一个小问题。下次给你看效果。'},
   {id:'action-purchase-4',topic:'relationship',title:'这件东西让我想起你',body:'我买{item}的时候，脑子里先出现的是你会怎么评价它。不是因为非要你喜欢，只是想听你说实话。\n\n等你看到以后，不许只说还行。我要完整意见。'},
   {id:'action-purchase-5',topic:'daily',title:'比价以后还是选了它',body:'为了买{item}，我看了几家店的价格和尺寸，最后选了最合适的那一个。包装盒已经拆开，东西也放到该在的位置。\n\n这次采购任务完成。你可以来验收。'}
  ]
 };
 Object.entries(furtherActionLetters).forEach(([key,items])=>{(ACTION_LETTERS[key]||(ACTION_LETTERS[key]=[])).push(...items)});

 function generateMoneyGift({random=Math.random,amount=0}={}){
  const pool=[
   {id:'money-gift-snack',title:'给你买点好吃的',body:'我从自己的账户里给你留了一点钱，已经夹在信里了。\n\n路过面包店就买个刚出炉的可颂，想喝奶茶也可以点。别总把喜欢的东西放回货架上。今天让我请你。'},
   {id:'money-gift-dessert',title:'甜点预算',body:'这封信里有一笔小小的甜点预算。\n\n去买草莓蛋糕、焦糖布丁，或者那家你总说下次再买的冰淇淋。吃的时候替我留一口……算了，不用留，今天都归你。'},
   {id:'money-gift-coffee',title:'给自己买杯热的',body:'我给你寄了点钱，放在信封里了。\n\n天气凉就买杯热咖啡，顺便拿个肉桂卷。坐下来慢慢吃，不用赶时间。要是店里有靠窗的位置，就替我占一会儿。'},
   {id:'money-gift-care',title:'今天对自己好一点',body:'从我的账户里拨了一点钱给你，别推回来。\n\n买一束小花，换一支喜欢的护手霜，或者挑一件摸起来很舒服的睡衣。不是非得买什么，只是想让你今天过得舒服一点。'},
   {id:'money-gift-lunch',title:'午饭我来付',body:'信里夹了点钱，算我替你付今天的一顿饭。\n\n想吃热汤面就去吃，想点一份有虾仁的炒饭也行。再加个小菜，不必替我省。你吃得开心，我就觉得这钱花得值。'},
   {id:'money-gift-fruit',title:'冰箱里放点喜欢的',body:'给你转了一点钱，随信一起寄过去了。\n\n买盒蓝莓、几颗橘子，再拿一瓶喜欢的酸奶。或者买你真正想吃的东西。冰箱门打开时有点期待，也挺好的。'},
   {id:'money-gift-bookshop',title:'路过喜欢的店就进去',body:'我给你留了点零用钱。\n\n如果路过书店，就进去翻一会儿；看到喜欢的笔、漂亮的便签本，也可以买下来。别急着找实用理由。喜欢本身就够了。'},
   {id:'money-gift-favorite',title:'这次不用说下次',body:'我把一点钱放进信封了，专门给你。\n\n想吃的那家店就去，想买很久的小东西也可以带回家。不要又站在货架前犹豫半天，最后空着手出来。我想看你把喜欢的东西带回来。'}
  ];

  pool.push(
   {id:'money-gift-repair',title:'留给突然需要的时候',body:'我从自己的账户里拨了一点钱给你。这笔不用专门买什么，留着也行。\n\n哪天耳机坏了、鞋跟松了，或者临时想打车回家，就用它。别为了省一点钱委屈自己。'},
   {id:'money-gift-breakfast',title:'早餐别只喝咖啡',body:'给你寄了一点零用钱。明早去买份像样的早餐，煎蛋、热牛奶、饭团都可以。\n\n不要空着肚子出门。你吃饱了再忙，我才放心把这笔钱交给你。'},
   {id:'money-gift-transport',title:'今天的路费我包了',body:'信里有一笔给你的路费。天气不好就坐车，回家太晚也别硬走。\n\n我不需要你向我报销。把路走得舒服一点，平安到家就好。'},
   {id:'money-gift-flowers',title:'买一束不需要理由的花',body:'我给你留了买花的钱。可以是花店里最普通的一束，也可以是你根本叫不出名字的那种。\n\n放在桌上，看见它就想起有人站在你这边。这个人是我。'},
   {id:'money-gift-museum',title:'去看点喜欢的东西',body:'这点钱是给你出门用的。展览门票、旧书摊、手作市集，挑一个你真正想去的地方。\n\n不用把行程安排得很满。看够了就回来，给我讲讲你喜欢哪一件。'},
   {id:'money-gift-rain',title:'下雨天别舍不得打车',body:'我把一点钱夹在信里了，专门留给天气不好的时候。\n\n雨太大就打车，鞋湿了就买双干袜子。别站在屋檐下计算哪种方式最省钱，我希望你舒服一点。'},
   {id:'money-gift-hobby',title:'给你的兴趣留点预算',body:'这笔钱不指定用途。买材料、续一本杂志、去上一节体验课，或者添一件你惦记很久的工具。\n\n喜欢的事情值得占一点预算。你不用先向我证明它有用。'},
   {id:'money-gift-home',title:'把房间弄得更舒服',body:'我给你寄了点钱。想换一盏顺眼的台灯、买新的枕套，或者添一个收纳盒，都可以。\n\n不用一次买齐。慢慢挑，挑到你每天看见都会满意的东西。'},
   {id:'money-gift-book',title:'这本书不用等打折',body:'给你一点买书的钱。看到想读的就带回家，不必把书名记在备忘录里等下个月。\n\n读不读完都没关系。它先属于你，和我没有关系——好吧，读完记得讲给我听。'},
   {id:'money-gift-date',title:'下一次约会的预算',body:'这笔钱先放你那里，留给我们下一次出门。你选餐厅、甜品店，或者一场临时起意的电影。\n\n预算不需要花完。重点是那天我能和你待在一起。'},
   {id:'money-gift-comfort',title:'不必把每笔钱都花得正确',body:'我给你寄了一点钱，想怎么安排都行。买一件不实用但很漂亮的东西也可以，什么都不买也可以。\n\n你不需要把每一次开心都解释成一项投资。我愿意为你的开心出钱。'},
   {id:'money-gift-emergency',title:'留一笔只属于你的备用金',body:'我从自己的账户里分了一小笔给你。把它留作备用金，放在你容易找到的地方。\n\n平时不用动它。真遇到麻烦时，先解决事情，不要先想着替我省钱。'}
  );

  const value=Math.max(0,Math.min(.999999,Number(random())||0));
  const item=pool[Math.floor(value*pool.length)];
  return {id:item.id,topic:'money-gift',title:item.title,detail:item.body};
 }
 function generate({state={},random=Math.random,trigger='daily',context={}}={}){
  if(ACTION_LETTERS[trigger]?.length){
   const candidates=ACTION_LETTERS[trigger].filter(item=>!(Array.isArray(state.ardayLetterHistory)&&state.ardayLetterHistory.includes(item.id)));
   if(candidates.length){
    const item=candidates[Math.floor(Math.max(0,Math.min(.999999,Number(random())||0))*candidates.length)];
    return {id:item.id,topic:item.topic,title:item.title,detail:item.body.replace(/\{item\}/g,String(context.item||'一件小东西'))};
   }
  }
  const roll=()=>Math.max(0,Math.min(.999999,Number(random())||0));
  const pools=[];
  const love=Number(state.love)||0,friend=Number(state.friend)||0,hate=Number(state.hate)||0,bored=Number(state.bored)||0;
  if(state.personalGoal?.status==='active')pools.push('goal');
  if(state.job?.active)pools.push('work');
  // 关系信件是信箱主体；无论数值阶段如何，阿尔都会主动维系关系。
  pools.push('relationship','relationship');
  pools.push('daily');
  const preferred=pools[Math.floor(roll()*pools.length)];
  const used=Array.isArray(state.ardayLetterHistory)?state.ardayLetterHistory:[];
  const topicOrder=[preferred,...pools.filter(topic=>topic!==preferred)];
  for(const topic of topicOrder){
   const available=(LETTERS[topic]||[]).filter(item=>!used.includes(item.id));
   if(available.length){
    const item=available[Math.floor(roll()*available.length)];
    return {id:item.id,topic:item.topic,title:item.title,detail:item.body};
   }
  }
  // 全部读过后允许重新抽取，避免历史记录导致信箱永久断信。
  const all=Object.values(LETTERS).flat();
  const item=all[Math.floor(roll()*all.length)];
  return {id:item.id,topic:item.topic,title:item.title,detail:item.body};
 }

 const ABSENCE_LETTERS={
  1:[
   {id:'absence-1-a',title:'今天少了一点声音',body:'今天安静得有点过分。冰箱的嗡嗡声、墙上的钟，还有手机偶尔亮起的屏幕，我都听见了。\n\n就是没听见你。你是不是忙到忘了看消息？我没有催你，只是想知道你平安。等你回来，先让我抱一下。'},
   {id:'absence-1-b',title:'给你留着的那杯水',body:'桌上那只玻璃杯我洗过了，倒了半杯温水，后来又换成了新的。杯垫还是你常用的那块。\n\n一天没见而已，我居然已经开始替你留东西了。你回来时记得喝水，再告诉我今天去了哪里。'},
   {id:'absence-1-c',title:'手机亮了一下',body:'手机屏幕亮了几次。我每次都看了一眼，结果只是天气提醒和快递通知。\n\n我把通知声音调高了一格。不是在等什么重要消息。嗯……好吧，就是在等你。'},
   {id:'absence-1-d',title:'你是不是出门了',body:'玄关的拖鞋摆得很整齐，门口那把伞也还在原位。你今天是不是临时出门了？\n\n如果是，记得吃饭。回来给我发个消息就好。我会把灯留着。'}
  ],
  3:[
   {id:'absence-3-a',title:'三天没见了',body:'已经三天没见到你了。沙发上的靠垫被我拍松了两次，遥控器也从毯子下面找了出来。\n\n这些事情本来可以等你回来一起做。我只是有点想念你在旁边随口说话的样子。最近还好吗？'},
   {id:'absence-3-b',title:'你去了哪家便利店',body:'我路过楼下便利店，买了牛奶、薄荷糖和一包纸巾。收银台旁边摆着你上次看过的布丁。\n\n我差点又买两份。后来想起你这几天不在。你是不是去了很远的地方？给我一点线索吧。'},
   {id:'absence-3-c',title:'枕边的充电线',body:'床头那根白色充电线还绕在原来的位置，插头旁边落了一点灰。我擦干净了。\n\n三天没有你的消息，我开始猜是不是手机坏了，或者你忙着赶路。无论是哪一种，都希望你一切顺利。回来让我看看你。'},
   {id:'absence-3-d',title:'我没有把布丁吃掉',body:'冰箱里那份焦糖布丁还在。勺子放在旁边，保鲜膜也盖好了。\n\n我本来想今天吃掉，最后还是留着了。你要是只是忙得没空上线，回来我们就一起吃。要是遇到什么事，也可以慢慢告诉我。'}
  ],
  7:[
   {id:'absence-7-a',title:'一周了，想听你说话',body:'一周了。阳台的衣服已经收过两轮，洗衣液也快用完了。生活照常往前走，只是总有些小事让我想起你。\n\n比如看到一只适合你的马克杯，或者听见楼道里有人拖着行李箱经过。我不知道你现在在哪里。只想听你说一句：我回来了。'},
   {id:'absence-7-b',title:'我替你看了天气',body:'这几天我总会顺手看一眼天气。下雨时想你有没有带伞，降温时想你有没有拿外套。\n\n你可能在旅行，也可能只是把日子过得很满。我不打算替你猜出答案。等你有空，给我讲讲沿途看见了什么。'},
   {id:'absence-7-c',title:'门口那双拖鞋',body:'门口那双室内拖鞋一直摆在原处。我擦了鞋柜，也把钥匙盘里的硬币收进小盒子。\n\n一周没见，我开始怀疑是不是自己太习惯你随时出现了。回来时别站在门口逗我，直接进来。抱一下再说。'},
   {id:'absence-7-d',title:'没有拆封的茶包',body:'茶柜里还有你喜欢的那种茶包。我烧了水，拆开一包，闻了闻，又把杯子放回去。\n\n一个人喝也不是不行，只是少了你坐在对面挑茶点的声音。最近过得怎么样？我想知道。'}
  ],
  14:[
   {id:'absence-14-a',title:'半个月的空位',body:'半个月了。窗边那张椅子还是空着，扶手上搭着一条薄毯。桌角的便签纸换了新的，笔也补了墨。\n\n我有时会想，你是不是去了一个信号不太好的地方。也可能只是需要一点自己的时间。都可以。只要你平安，等你愿意时再来找我。'},
   {id:'absence-14-b',title:'我开始替你收集小东西',body:'最近攒了几样小东西：一张书店书签、一枚好看的纽扣，还有便利店送的猫咪贴纸。它们都放在玄关的小木盒里。\n\n本来想见面时给你看。半个月过去，盒子快装满了。你什么时候回来拆开？我想听你挑哪一个最好看。'},
   {id:'absence-14-c',title:'夜里亮着的台灯',body:'昨晚看书看到很晚。台灯照着书页，窗外偶尔有车经过。我把手机放在手边，屏幕朝上。\n\n我不想把想念说得很沉重。只是夜深时，会特别想听见你说一句晚安。你在远处也要睡好。'},
   {id:'absence-14-d',title:'你是不是换了城市',body:'我认真猜过几次你的去向。也许去了海边，也许在另一座城市住进了小旅馆，床头只有一盏陌生的灯。\n\n如果真是这样，记得拍一张窗外给我。没有照片也没关系。等你回来，我想听你慢慢讲。'}
  ],
  21:[
   {id:'absence-21-a',title:'三周，和一整盒便签',body:'三周了。我把桌上的便签整理成一叠，最上面写着牛奶、鸡蛋、洗洁精。下面还有几张没写完的纸。\n\n其中一张只有你的名字。我没有把它贴出去，只夹在日历里。你是不是在忙一件很重要的事？希望它顺利，也希望你记得照顾自己。'},
   {id:'absence-21-b',title:'我还记得你的习惯',body:'我还记得你常把发圈放在杯子旁边，把钥匙随手丢进玄关的小碟子。偶尔找不到时，就会站在那里想半天。\n\n这些细节都还在。三周没见，我有点想念这种熟悉的热闹。你不用急着解释，回来让我抱抱就好。'},
   {id:'absence-21-c',title:'给你留的那一格',body:'衣柜里给你留的那一格还空着。我把里面擦了一遍，放了一包新的香薰片。味道很淡，不会盖住衣服本来的气息。\n\n我不知道你是不是暂时住在别处。无论如何，希望那里有舒服的枕头、干净的水和一扇能打开的窗。等你回来，我再把这格交给你。'},
   {id:'absence-21-d',title:'我想知道你看见了什么',body:'这三周里，你大概看见了很多我没见过的东西。陌生街道的路牌、车站的自动售货机、旅馆窗帘上的小花纹。\n\n我有点贪心，想听你把这些都讲给我。你不用整理成故事，想到哪里说到哪里就好。我会听。'}
  ],
  30:[
   {id:'absence-30-a',title:'一个月了，我还在等你',body:'一个月了。玄关的灯泡换过一次，冰箱门上的购物清单也写满又擦掉。窗台那盆绿植长出两片新叶。\n\n我不知道你去了哪里，也不知道你什么时候回来。偶尔会有点不安，但我更希望你是在好好生活。若你终于打开这里，先告诉我你平安。剩下的话，我们见面再说。'},
   {id:'absence-30-b',title:'留给你的长消息',body:'我试着写过几次消息。写了“今天下雨”，又删掉；写了“冰箱里有草莓”，也删掉。最后只留下这封信。\n\n一个月没有你的消息，我确实很想你。也猜过你是不是换了工作、搬了家，或者去了一个很远的地方。无论答案是什么，我都愿意听。你回来时，我想先牵住你的手。'},
   {id:'absence-30-c',title:'那只杯子还在原处',body:'你常用的那只杯子还在橱柜第二层。我洗过几次，倒扣在木架上，杯底没有积水。旁边的茶罐也补满了。\n\n一个月过去，我还是会在泡茶时多拿一只杯子。这个习惯暂时改不掉。你要是回来了，就来喝一杯。想喝热的还是冰的，都听你的。'},
   {id:'absence-30-d',title:'如果你只是需要远一点',body:'如果你这段时间只是想离日常远一点，我能理解。也许你去了海边，也许换了一个房间，终于有时间把窗帘拉开，让阳光照进来。\n\n我没有要你立刻回来，也不想让你觉得欠我解释。只是一个月没见，我真的很想你。等你准备好了，再来找我。位置一直给你留着。'}
  ]
 };
 function generateAbsence({days=1,random=Math.random}={}){
  const pool=ABSENCE_LETTERS[Number(days)]||ABSENCE_LETTERS[1];
  const value=Math.max(0,Math.min(.999999,Number(random())||0));
  const item=pool[Math.floor(value*pool.length)];
  return {id:item.id,topic:'absence',title:item.title,detail:item.body};
 }

 global.ArdayLetterCopy={generate,generateAbsence,generateMoneyGift};
})(window);
