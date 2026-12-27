(function(){

"use strict";

window.StudioModules.register({

 id:"extension",

 version:"1.0.0",

 changes:[
  "新增工程统计中心",
  "新增分镜时长一致性检查",
  "新增缺失场次与重复场次提示",
  "新增四类资产数量统计",
  "新增统计报告导出"
 ],

 install:function(studio){

  const get=id=>document.getElementById(id);

  const count=text=>Array.from(
   String(text||"")
  ).length;

  const value=id=>get(id)?.value||"";

  function durationText(seconds){

   const minutes=Math.floor(seconds/60);

   const remain=Number(
    (seconds-minutes*60).toFixed(2)
   );

   return minutes+"分"+remain+"秒";
  }

  function analyze(){

   const scenes=studio.getScenes();

   const assets=studio.getAssets();

   const script=studio.getScript();

   const full=studio.getFullText();

   const codes=new Map();

   const groups=new Map();

   const durations=[];

   const incomplete=[];

   const unknown=[];

   let totalShots=0;

   let declaredSeconds=0;

   let actualSeconds=0;

   let recognizedDurations=0;

   for(const scene of scenes){

    const text=scene.body||"";

    const code=scene.code||"未编号";

    const shotCount=Number(scene.n)||0;

    totalShots+=shotCount;

    codes.set(
     code,
     (codes.get(code)||0)+1
    );

    const idMatch=code.match(
     /^(\d+)([-_—–.])(\d+)$/
    );

    if(idMatch){

     const prefix=idMatch[1]+idMatch[2];

     if(!groups.has(prefix)){

      groups.set(prefix,{
       width:idMatch[3].length,
       values:new Set()
      });
     }

     groups.get(prefix).values.add(
      Number(idMatch[3])
     );
    }

    const duration=text.match(
     /时长[：:]\s*(\d+(?:\.\d+)?)\s*秒/
    );

    const expected=duration
      ?Number(duration[1])
      :null;

    if(expected!==null){
     declaredSeconds+=expected;
    }

    const matches=Array.from(

     text.matchAll(
      /\[\s*镜头\s*\d+\s*\]\s*(\d+(?:\.\d+)?)\s*(?:s|秒)/gi
     )

    );

    const actual=matches.reduce(
     (sum,m)=>sum+Number(m[1]),
     0
    );

    actualSeconds+=actual;

    recognizedDurations+=matches.length;

    if(
     expected===null||
     matches.length!==shotCount
    ){

     unknown.push(code);

    }else if(Math.abs(expected-actual)>0.01){

     durations.push(

      code+
      "：标注 "+expected+
      " 秒 / 实际 "+
      Number(actual.toFixed(2))+
      " 秒"

     );
    }

    if(
     !scene.complete||
     !text.includes("【镜头脚本序列】")||
     !text.includes("【台词】")
    ){
     incomplete.push(code);
    }
   }

   const missing=[];

   for(const [prefix,item] of groups){

    const nums=Array.from(item.values)
     .sort((a,b)=>a-b);

    for(let i=1;i<nums.length;i++){

     const gap=nums[i]-nums[i-1];

     if(gap>200){

      missing.push(
       prefix+nums[i-1]+
       " 至 "+
       prefix+nums[i]+
       " 存在较大编号间隔"
      );

      continue;
     }

     for(
      let k=nums[i-1]+1;
      k<nums[i];
      k++
     ){

      missing.push(
       prefix+
       String(k).padStart(item.width,"0")
      );
     }
    }
   }

   const duplicates=[];

   for(const [code,n] of codes){

    if(n>1){

     duplicates.push(
      code+"（"+n+"次）"
     );
    }
   }

   const assetCount={

    char:0,
    scene:0,
    prop:0,
    monster:0

   };

   assets.forEach(a=>{

    if(
     Object.prototype.hasOwnProperty.call(
      assetCount,a.cat
     )
    ){
     assetCount[a.cat]++;
    }

   });

   const rawBoxes=document.querySelectorAll(
    "#batches textarea"
   );

   let rawChars=0;

   rawBoxes.forEach(t=>{
    rawChars+=count(t.value);
   });

   const refCount=document.querySelectorAll(
    "#refs .ref"
   ).length;

   const imageCount=document.querySelectorAll(
    "#gallery img"
   ).length;

   return{

    rawChars,

    scriptChars:count(script),

    storyboardChars:count(full),

    sceneCount:scenes.length,

    totalShots,

    declaredSeconds:Number(
     declaredSeconds.toFixed(2)
    ),

    actualSeconds:Number(
     actualSeconds.toFixed(2)
    ),

    recognizedDurations,

    missing,

    duplicates,

    incomplete,

    durations,

    unknown,

    assetCount,

    refCount,

    imageCount

   };
  }

  function createNode(tag,text){

   const n=document.createElement(tag);

   if(text!==undefined){
    n.textContent=text;
   }

   return n;
  }

  function drawReport(){

   const data=analyze();

   let dialog=get("projectStatsDialog");

   if(!dialog){

    dialog=createNode("dialog");

    dialog.id="projectStatsDialog";

    dialog.style.cssText=
     "width:860px;"+
     "max-width:94vw;"+
     "max-height:88vh;"+
     "background:#111a29;"+
     "color:#e2e8f0;"+
     "border:1px solid #3d5375;"+
     "border-radius:16px;"+
     "padding:22px;"+
     "overflow:auto;";

    document.body.append(dialog);
   }

   dialog.replaceChildren();

   const title=createNode(
    "h2",
    "📊 工程统计中心"
   );

   title.style.marginTop="0";

   dialog.append(title);

   const subtitle=createNode(
    "p",
    "工作台 V"+studio.getVersion()+
    " · 工程数据实时分析"
   );

   subtitle.style.color="#94a3b8";

   dialog.append(subtitle);

   const reportLines=[];

   function addSection(name){

    const h=createNode("h3",name);

    h.style.cssText=
     "color:#93c5fd;"+
     "margin:20px 0 10px;";

    dialog.append(h);

    reportLines.push(
     "\n【"+name+"】"
    );
   }

   function addGrid(items){

    const container=createNode("div");

    container.style.cssText=
     "display:grid;"+
     "grid-template-columns:"+
     "repeat(auto-fit,minmax(165px,1fr));"+
     "gap:10px;";

    items.forEach(item=>{

     const card=createNode("div");

     card.style.cssText=
      "background:#19263b;"+
      "border:1px solid #304361;"+
      "border-radius:10px;"+
      "padding:14px;";

     const label=createNode(
      "div",item[0]
     );

     label.style.cssText=
      "color:#9fb0ca;"+
      "font-size:12px;";

     const number=createNode(
      "div",String(item[1])
     );

     number.style.cssText=
      "font-size:23px;"+
      "font-weight:700;"+
      "margin-top:7px;"+
      "color:"+(item[2]||"#6ee7b7");

     card.append(label,number);

     container.append(card);

     reportLines.push(
      item[0]+"："+item[1]
     );

    });

    dialog.append(container);
   }

   function checkRow(label,items){

    const row=createNode("div");

    row.style.cssText=
     "background:#162135;"+
     "border:1px solid #2f405b;"+
     "padding:10px;"+
     "border-radius:7px;"+
     "margin-bottom:7px;"+
     "line-height:1.8;";

    const status=createNode(
     "strong",

     (items.length?"⚠️ ":"✅ ")+
     label+"："+items.length+" 项"

    );

    status.style.color=items.length
     ?"#fbbf24"
     :"#6ee7b7";

    row.append(status);

    if(items.length){

     const list=createNode(
      "div",
      items.join("、")
     );

     list.style.cssText=
      "margin-top:6px;"+
      "color:#fca5a5;"+
      "overflow-wrap:anywhere;";

     row.append(list);
    }

    dialog.append(row);

    reportLines.push(
     label+"："+
     (items.length?items.join("、"):"无")
    );
   }

   addSection("剧本与分镜统计");

   addGrid([

    ["原始混合文本",data.rawChars+" 字"],

    ["纯净剧本",data.scriptChars+" 字"],

    ["纯净分镜",data.storyboardChars+" 字"],

    ["分镜场次数量",data.sceneCount+" 场"],

    ["镜头总数量",data.totalShots+" 镜"],

    ["标注总时长",data.declaredSeconds+" 秒"],

    ["可识别镜头总时长",data.actualSeconds+" 秒"],

    [
     "换算视频时长",
     durationText(data.actualSeconds),
     "#93c5fd"
    ]

   ]);

   addSection("分镜完整性检查");

   checkRow(
    "编号间缺失场次",
    data.missing
   );

   checkRow(
    "当前列表重复场次",
    data.duplicates
   );

   checkRow(
    "疑似不完整分镜",
    data.incomplete
   );

   checkRow(
    "镜头时长不一致",
    data.durations
   );

   checkRow(
    "时长无法完整识别",
    data.unknown
   );

   addSection("资产数量统计");

   addGrid([

    ["人物资产",data.assetCount.char],

    ["场景资产",data.assetCount.scene],

    ["道具资产",data.assetCount.prop],

    ["怪物资产",data.assetCount.monster],

    ["参考垫图",data.refCount],

    ["当前画廊图片",data.imageCount]

   ]);

   const tip=createNode(

    "p",

    "提示：统计基于当前已解析分镜。" +
    "开启去重时，已过滤的重复场次不会计入重复统计。" +
    "缺失检查只判断同集编号之间的缺口，" +
    "不推断首尾是否存在未导入场次。"

   );

   tip.style.cssText=
    "font-size:12px;"+
    "color:#94a3b8;"+
    "line-height:1.8;";

   dialog.append(tip);

   const footer=createNode("div");

   footer.style.cssText=
    "display:flex;"+
    "gap:8px;"+
    "justify-content:flex-end;"+
    "margin-top:20px;";

   const save=studio.button(

    "💾 导出统计报告",

    function(){

     const text=[

      "AI漫剧导演工作台",

      "工程统计报告",

      "生成时间："+
      new Date().toLocaleString(),

      ...reportLines,

      "",

      tip.textContent

     ].join("\n");

     const blob=new Blob(

      ["\uFEFF"+text],

      {type:"text/plain;charset=utf-8"}

     );

     const a=createNode("a");

     a.href=URL.createObjectURL(blob);

     a.download="工程统计报告.txt";

     document.body.append(a);

     a.click();
     a.remove();

     setTimeout(
      ()=>URL.revokeObjectURL(a.href),
      5000
     );

    },

    "green"

   );

   const refresh=studio.button(

    "刷新统计",

    drawReport,

    "blue"

   );

   const close=studio.button(

    "关闭",

    ()=>dialog.close()

   );

   footer.append(save,refresh,close);

   dialog.append(footer);

   if(!dialog.open){
    dialog.showModal();
   }
  }

  studio.addHeaderButton(

   "studioProjectStatistics",

   "📊 工程统计",

   drawReport,

   "green"

  );

  studio.notify(
   "工程统计模块 V1.0.0 加载成功"
  );

 }

});

})();