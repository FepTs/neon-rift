/* v0.9.2: battlefield evidence, collected without touching combat RNG or rewards. */
window.RiftCodex=(()=>{
  'use strict';
  const KEY='neon-rift-codex-v1',BACKUP=KEY+'-backup';
  const monsters=[
    {id:'seeker',name:'追猎者',color:'#ff6ca5',role:'近身追击',region:'旧联节点 · 巡检通道',text:"巡检灯以固定节拍扫过地板。它绕开废弃工具，却追逐每一个仍在移动的轮廓；壳体上的出口箭头，早已指向封死的墙。",tip:'持续移动拉开距离，留意它从侧面逼近。'},
    {id:'shooter',name:'棱镜炮手',color:'#b599ff',role:'扇形弹幕',region:'旧联节点 · 安防平台',text:"分束镜后留着旧联节点的徽记。每次开火前，喇叭都会发出两声短鸣。它曾经用这个声音提醒工人停步。",tip:'观察扇形弹幕的间隙，需要时用冲刺穿越。'},
    {id:'charger',name:'突袭者',color:'#ffd280',role:'蓄力冲撞',region:'灯港外缘 · 装卸线',text:"重载牵引架的挂钩已经折断，搬运方向标还牢牢贴在前甲上。蓄力时，金色导向线沿旧装卸轨道铺开。",tip:'它锁定冲锋方向后再横向避开。'},
    {id:'turret',name:'锚定炮台',color:'#b599ff',role:'固定射击',region:'旧联节点 · 闸门基座',text:"多年检修签层层贴在基座上。炮口始终朝向闸门，而闸门的通行灯已经不亮了。",tip:'利用障碍物阻隔火线，绕行时不要停在射击轴线上。'},
    {id:'bomber',name:'陨星祭司',color:'#ffad78',role:'落点轰击',region:'砾炉外围 · 废料清理区',text:"落点标记来自废料清理程序。那些曾被围栏隔开的红圈，现在落在通往宿舍的路上。",tip:'红圈是落点预警；离开圆圈或在命中前冲刺。'},
    {id:'brute',name:'重装撞兽',color:'#ffad78',role:'重甲冲撞',region:'砾炉 · 承压件试验区',text:"试验区的移动压架。每层甲片的材质都不同，内侧还留着工匠更换零件时的粉笔记号。",tip:'留出转向空间，避免被重型冲锋逼进边界。'},
    {id:'weaver',name:'织界者',color:'#b599ff',role:'穿透射线',region:'长库外围 · 光路检修带',text:"校准光束从管线裂口伸出，横穿整条通道。它仍在寻找旧地图上的反射面，那面镜子已随外墙一起脱落。",tip:'射线预警锁定后，离开直线；障碍物未必能保护你。'},
    {id:'splitter',name:'分裂体',color:'#6ccfff',role:'击破分裂',region:'旧联节点 · 模块仓',text:"共享外壳的小型载体。壳体碎裂后，子模块依旧沿各自的路径移动，像一段无法结束的交班。",tip:'击破后仍有小型载体，保持移动并清理残余。'},
    {id:'bulwark',name:'背光盾卫',color:'#6ccfff',role:'正面护盾',region:'复联旧闸 · 通行检查口',text:"正面护盾上粘着临时通行副页。认证接口不再应答，背面的检修缝仍泛着金色微光。",tip:'正面护盾会挡住攻击，绕到金色背缝一侧。'},
    {id:'resonator',name:'谐振体',color:'#6ccfff',role:'共振震波',region:'青庭连接段 · 环路泵站',text:"泵站监测单元用环形脉冲检查管壁。它的测试灯整夜闪烁，舱门外的值守牌已经褪成白色。",tip:'观察震波的扩散方向，冲刺可以穿越危险环。'},
    {id:'warder',name:'护幕织者',color:'#80ffdc',role:'护盾支援',region:'长库外围 · 联动控制室',text:"联动控制室的保护域发生器。附近每个载体的护盾上，都能看见与它相同的一条绿纹。",tip:'优先处理支援源；击破后关联护盾会解除。'},
    {id:'sniper',name:'狙击棱镜',color:'#ff6ca5',role:'远程锁定',region:'旧联节点 · 通道末端',text:"测距光线从通道尽头延伸而来。锁定提示很清楚，停火提示却始终没有出现。",tip:'留意远处锁定线，不要沿同一方向停留。'},
    {id:'keeper',type:'boss',name:'裂隙看守',color:'#ff6ca5',role:'压制 / 过载',region:'旧联节点 · 核心闸室',text:"核心闸室的多联安防架。压制阵列不断点亮，过载时又逐一熄灭。机体下方卡着几页被风扇卷入的救援清单。",tip:'压制期保持生存；过载窗口集中输出。'},
    {id:'colossus',type:'boss',name:'终焉巨像',color:'#ff6ca5',role:'多重阵列 / 审判',region:'旧联节点 · 认证中枢',text:"认证中枢上叠装着数代阵列。每个端口都在重复不同的命令；它们的声音混在一起，最后只剩审判倒计时。",tip:'识别阵列与地面预警；审判变青时可用冲刺盾反。'}
  ];
  const items=RiftArchiveItems,DROP_CHANCE=.035,MAX_COPIES=24;
  const monsterMap=new Map(monsters.map(m=>[m.id,m])),itemMap=new Map(items.map(i=>[i.id,i])),pools=new Map();
  for(const i of items)for(const source of i.sources){if(!pools.has(source))pools.set(source,[]);pools.get(source).push(i);}
  const empty=()=>({version:2,monsters:{},items:{},read:[],nextSerial:1});
  const number=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;
  const serial=n=>'DG-'+String(n).padStart(7,'0');
  function isArchive(raw){
    return [1,2].includes(raw?.version)&&[raw.monsters,raw.items].every(v=>v&&typeof v==='object'&&!Array.isArray(v));
  }
  function validate(raw){
    const d=empty();if(!raw||typeof raw!=='object')return d;
    for(const id of monsterMap.keys()){const v=raw.monsters?.[id];if(v&&number(v.kills,1e9))d.monsters[id]={kills:number(v.kills,1e9),sector:number(v.sector,10)};}
    const used=new Set(),read=new Set(Array.isArray(raw.read)?raw.read:[]);
    d.nextSerial=Math.max(1,number(raw.nextSerial,1e12));
    // Reserve all valid imported numbers before assigning missing or duplicate ones.
    for(const id of itemMap.keys())for(const c of (Array.isArray(raw.items?.[id]?.copies)?raw.items[id].copies:[]))if(/^DG-\d{7,12}$/.test(c?.serial))d.nextSerial=Math.max(d.nextSerial,Number(c.serial.slice(3))+1);
    for(const id of itemMap.keys()){
      const v=raw.items?.[id];if(!v||typeof v!=='object')continue;
      const copies=(Array.isArray(v.copies)?v.copies:[{sector:v.sector}]).slice(-MAX_COPIES),out=[];
      for(let j=0;j<copies.length;j++){
        const c=copies[j];if(!c||typeof c!=='object')continue;
        const code=/^DG-\d{7,12}$/.test(c.serial)&&!used.has(c.serial)?c.serial:serial(d.nextSerial++);
        used.add(code);out.push({serial:code,sector:number(c.sector,10),fragment:number(c.fragment??j,2),wear:number(c.wear??j,3)});
        if(read.has(c.serial)||read.has(id))d.read.push(code);
      }
      if(out.length)d.items[id]={count:Math.max(out.length,number(v.count,1e9)),copies:out};
    }
    return d;
  }
  let data=empty(),storage=true;
  try{localStorage.removeItem('neon-rift-echo-v1');for(const key of [KEY,BACKUP]){const raw=localStorage.getItem(key);if(!raw)continue;try{const parsed=JSON.parse(raw);if(!isArchive(parsed))continue;data=validate(parsed);break;}catch(_){}}}catch(_){storage=false;}
  let sandbox=false,savedData=null,dirty=false,saveElapsed=0,drops=[],noticeTime=0,active=false,tab='monsters',selected='',selectedCopy='',query='',restore,lastBadge=-1;
  let lootSeed=1,runSequence=0;
  function lootRandom(){lootSeed^=lootSeed<<13;lootSeed^=lootSeed>>>17;lootSeed^=lootSeed<<5;return (lootSeed>>>0)/4294967296;}
  function seedLoot(seed){lootSeed=2166136261;for(const c of String(seed)+':archive:'+Date.now()+':'+(++runSequence))lootSeed=Math.imul(lootSeed^c.charCodeAt(0),16777619);lootSeed=lootSeed>>>0||1;}
  const readSet=new Set(data.read);
  const nameOf=(i,r)=>r?.count>=2?i.name:i.unknownName;
  const copiesOf=()=>Object.values(data.items).flatMap(v=>v.copies);
  function save(){if(sandbox)return;dirty=true;updateDock();}
  function flush(){if(sandbox||!dirty)return;try{const raw=JSON.stringify(data);localStorage.setItem(KEY,raw);localStorage.setItem(BACKUP,raw);storage=true;dirty=false;}catch(_){storage=false;}}
  function unread(){return copiesOf().filter(c=>!readSet.has(c.serial)).length;}
  function updateDock(){const count=unread(),badge=document.getElementById('codexUnread');if(badge&&(count!==lastBadge||badge.textContent!==String(count||''))){badge.textContent=count||'';badge.classList.toggle('has-unread',count>0);lastBadge=count;}const home=document.getElementById('codexHomeCount');if(home)home.textContent=`${Object.keys(data.items).length} / ${items.length}`;}
  function notify(text){const el=document.getElementById('codexNotice');if(!el)return;el.textContent=text;el.classList.add('visible');noticeTime=2.4;}
  function collect(drop,quiet=false){
    const item=itemMap.get(drop.id),record=data.items[drop.id]||(data.items[drop.id]={count:0,copies:[]});
    const specimen={serial:serial(data.nextSerial++),sector:drop.sector,fragment:Math.min(2,record.count),wear:drop.wear};
    record.count=Math.min(1e9,record.count+1);record.copies.push(specimen);
    if(record.copies.length>MAX_COPIES){const removed=record.copies.shift().serial;readSet.delete(removed);data.read=data.read.filter(s=>s!==removed);}
    save();if(!quiet){notify(`${specimen.serial} · ${nameOf(item,record)}`);if(typeof CustomEvent==='function')document.dispatchEvent?.(new CustomEvent('rift-archive-collected'));}
  }
  function onKill(e,sector){if(sandbox)return;
    
    const id=e.type==='boss'?(sector===10?'colossus':'keeper'):e.type==='mini'?'splitter':e.type;
    if(!monsterMap.has(id))return;
    const record=data.monsters[id]||(data.monsters[id]={kills:0,sector});record.kills=Math.min(1e9,record.kills+1);dirty=true;
    // Exactly one independent 3.5% check per kill, including bosses and split offspring.
    if(lootRandom()>=DROP_CHANCE)return;
    const pool=pools.get(id),item=pool[Math.floor(lootRandom()*pool.length)];
    if(drops.length>=24)collect(drops.shift(),true);
    drops.push({id:item.id,x:e.x,y:e.y,sector,age:0,wear:Math.floor(lootRandom()*4)});
  }
  function update(dt,p){if(sandbox)return;for(const d of drops){d.age+=dt;if((d.x-p.x)**2+(d.y-p.y)**2<52**2){collect(d);d.taken=true;}}let j=0;for(const d of drops)if(!d.taken)drops[j++]=d;drops.length=j;}
  function effects(dt){saveElapsed+=dt;if(dirty&&saveElapsed>.75){saveElapsed=0;flush();}if(noticeTime>0){noticeTime=Math.max(0,noticeTime-dt);if(!noticeTime)document.getElementById('codexNotice')?.classList.remove('visible');}}
  function recover(){if(sandbox)return;const count=drops.length;for(const d of drops)collect(d,true);drops=[];if(count)notify(`回收袋封存 · ${count} 件`);}
  function drawDrops(c,t){
    if(!drops.length)return;c.save();c.shadowBlur=0;c.textAlign='center';c.font='600 15px "Microsoft YaHei",sans-serif';
    for(const d of drops){const bob=Math.sin(t*2+d.x)*2;c.fillStyle='#0b2530';c.strokeStyle='#d4c292';c.lineWidth=1.5;c.strokeRect(d.x-12,d.y-9+bob,24,18);c.fillRect(d.x-12,d.y-9+bob,24,18);c.fillStyle='#ffe6a6';c.fillRect(d.x-6,d.y-3+bob,4,5);c.fillRect(d.x+2,d.y-3+bob,4,5);c.strokeStyle='#d4c29270';c.beginPath();c.ellipse(d.x,d.y+15,20,5,0,0,Math.PI*2);c.stroke();c.fillStyle='#e4d3a9';c.fillText('遗物',d.x,d.y-19+bob);}c.restore();
  }
  function icon(kind){const paths={tape:'<rect x="7" y="11" width="34" height="26" rx="3"/><circle cx="16" cy="24" r="4"/><circle cx="32" cy="24" r="4"/><path d="m15 37 3-7h12l3 7"/>',shard:'<path d="m14 6 20 7 7 18-19 11L7 29Z"/><path d="m14 6 8 36m12-29L7 29m15-7 8 8"/>',record:'<path d="M12 6h19l7 8v28H12Z"/><path d="M30 6v9h8M18 22h14m-14 6h14m-14 6h8"/>',sample:'<path d="M19 6h10m-8 0v14L12 37q-2 5 3 5h18q5 0 3-5l-9-17V6M17 31h14"/>'};return `<svg viewBox="0 0 48 48" aria-hidden="true">${paths[kind]||paths.record}</svg>`;}
  function open(onClose=()=>{}){
    if(active)return;active=true;tab='monsters';query='';selectedCopy='';selected=monsters.find(m=>data.monsters[m.id])?.id||monsters[0].id;
    const overlay=document.getElementById('overlay'),fragment=document.createDocumentFragment(),scroll=overlay.scrollTop,focus=document.activeElement;
    while(overlay.firstChild)fragment.appendChild(overlay.firstChild);
    restore=()=>{overlay.replaceChildren(fragment);overlay.scrollTop=scroll;active=false;document.body.classList.remove('codex-active');onClose();updateDock();if(focus?.isConnected)focus.focus({preventScroll:true});};
    document.body.classList.add('codex-active');shell();document.getElementById('codexClose').focus({preventScroll:true});
  }
  function shell(){
    document.getElementById('overlay').innerHTML=`<section class="codex-screen"><header class="codex-head"><div><div class="eyebrow">FIELD ARCHIVE / v0.9.5</div><h1>图鉴 · 现场档案</h1></div><button id="codexClose" class="secondary">返回游戏 · Esc</button></header><div class="codex-layout"><aside class="codex-index"><nav class="codex-tabs"><button data-codex-tab="monsters" class="selected">异构体 <span>${Object.keys(data.monsters).length}/${monsters.length}</span></button><button data-codex-tab="items">现场遗物 <span>${Object.keys(data.items).length}/${items.length}</span></button></nav><input id="codexSearch" type="search" placeholder="搜索已辨认的物件或地点" aria-label="搜索图鉴"><div id="codexList" role="list" aria-label="图鉴条目"></div><p class="codex-storage">${storage?'回收舱 / 档案索引在线':'当前无法自动保存；请通过设置导出存档备份。'}</p></aside><article id="codexDetail" class="codex-detail" aria-live="polite"></article></div></section>`;
    document.getElementById('codexClose').onclick=close;
    document.querySelectorAll('[data-codex-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.codexTab;query='';selectedCopy='';document.getElementById('codexSearch').value='';selected=(tab==='items'?items:monsters).find(i=>data[tab][i.id])?.id||(tab==='items'?items:monsters)[0].id;list();detail();document.querySelectorAll('[data-codex-tab]').forEach(el=>el.classList.toggle('selected',el===b));});
    document.getElementById('codexSearch').oninput=e=>{query=e.target.value.toLowerCase();list();};list();detail();
  }
  function list(){
    const all=tab==='items'?items:monsters,visible=all.filter(i=>{
      const r=data[tab][i.id],label=tab==='items'?(r?nameOf(i,r)+' '+(r.count>=3?i.region:''):'未识别封存件'):r?i.name:'未识别信号';
      return (label+' '+(i.kind||i.role)).toLowerCase().includes(query);
    });
    document.getElementById('codexList').dataset.tab=tab;document.getElementById('codexList').innerHTML=visible.map(i=>{
      const r=data[tab][i.id],found=!!r,fresh=tab==='items'&&found&&r.copies.some(c=>!readSet.has(c.serial));
      const title=found?(tab==='items'?nameOf(i,r):i.name):'未识别 · '+(i.kind||i.role);
      const sub=found?(tab==='items'?`${r.copies.at(-1).serial} · ${r.count} 件`:i.role):tab==='items'?'封存位 / ———':'识别信号 / ———';
      return `<button role="listitem" data-entry="${i.id}" class="codex-entry ${found?'':'locked'} ${selected===i.id?'selected':''}" style="--entry-color:${i.color||'#d9c79d'}"><span class="codex-entry-icon">${tab==='items'?icon(i.icon):'<span>◇</span>'}</span><span><b>${title}</b><small>${sub}</small></span>${fresh?'<i class="codex-new">新</i>':''}</button>`;
    }).join('')||'<p class="codex-empty">索引中没有这条记录。</p>';
    document.querySelectorAll('[data-entry]').forEach(b=>b.onclick=()=>{selected=b.dataset.entry;selectedCopy='';detail();list();});
  }
  function detail(){
    const found=data[tab][selected],item=tab==='items'?itemMap.get(selected):monsterMap.get(selected),panel=document.getElementById('codexDetail');
    if(!found){panel.innerHTML=`<div class="eyebrow">${tab==='items'?'SEALED / 封存位空缺':'NO SIGNAL / 无识别信号'}</div><div class="codex-unknown">◇</div><h2>这里还没有回声。</h2><p>回收舱等待接收下一件${tab==='items'?'遗落的物件。':'异构体识别记录。'}</p>`;return;}
    if(tab==='items'){
      const specimen=found.copies.find(c=>c.serial===selectedCopy)||found.copies.at(-1);selectedCopy=specimen.serial;
      if(!readSet.has(specimen.serial)){readSet.add(specimen.serial);data.read.push(specimen.serial);save();}
      const assembled=Array.from({length:Math.min(3,found.count)},(_,n)=>n),wear=['边缘焦黑','留有水渍','压痕密集','封口磨损'][specimen.wear];
      panel.innerHTML=`<div class="eyebrow">RECOVERY LOG / ${item.kind}</div><div class="codex-record-id">${specimen.serial}<span>${wear}</span></div><div class="codex-item-art">${icon(item.icon)}<span>${found.count>=3?item.region:'印记模糊'}</span></div><h2>${nameOf(item,found)}</h2><div class="codex-meta"><span>${found.count>=3?item.speaker:'署名缺失'}</span><span>第 ${specimen.sector} 舱段回收</span><span>同源回收 ${found.count} 件</span></div><label class="codex-copy-picker">封存编号<select id="codexCopy" aria-label="选择同源遗物的独立编号">${[...found.copies].reverse().map(c=>`<option value="${c.serial}" ${c.serial===specimen.serial?'selected':''}>${c.serial} · 片段 ${String(c.fragment+1).padStart(2,'0')}${readSet.has(c.serial)?'':' · 未读'}</option>`).join('')}</select></label><section class="codex-transcript"><div class="eyebrow">本件残留 / FRAGMENT ${String(specimen.fragment+1).padStart(2,'0')}</div><p class="codex-story">${item.fragments[specimen.fragment]}</p></section>${assembled.length>1?`<section class="codex-reconstruction"><h3>并卷记录 <span>${assembled.length} / 3</span></h3>${assembled.filter(n=>n!==specimen.fragment).map(n=>`<div class="codex-fragment"><small>片段 ${String(n+1).padStart(2,'0')}</small><p>${item.fragments[n]}</p></div>`).join('')}</section>`:''}${assembled.length<3?'<div class="codex-missing">—— 断带 / 其余片段缺失 ——</div>':''}`;
      document.getElementById('codexCopy').onchange=e=>{selectedCopy=e.target.value;detail();list();};
    }else{
      const code='AT-'+String(monsters.indexOf(item)+1).padStart(3,'0');
      panel.innerHTML=`<div class="eyebrow">${code} / ${item.role}</div><canvas id="codexCreature" width="420" height="260" aria-label="${item.name}外观"></canvas><h2>${item.name}</h2><div class="codex-meta"><span>已击破 ${found.kills} 次</span></div><section class="codex-tactics"><h3>交战记录</h3><p>${item.tip}</p></section>`;
      const c=document.getElementById('codexCreature').getContext('2d');RiftArt.enemy(c,{x:210,y:130,r:item.type==='boss'?72:42,type:item.type||item.id,colossus:item.id==='colossus',color:item.color,flash:0,slow:0,facing:0,shieldFlash:0},0,0);
    }
  }
  function endSandbox(){if(savedData){data=savedData;savedData=null;}sandbox=false;readSet.clear();for(const s of data.read)readSet.add(s);updateDock();}
  function close(){if(active){const fn=restore;restore=null;fn();}}
  document.addEventListener('keydown',e=>{if(!active||e.ctrlKey||e.altKey||e.metaKey)return;if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return;}e.stopImmediatePropagation();if(e.target instanceof HTMLInputElement||e.code==='Tab'||['Enter','Space','ArrowUp','ArrowDown'].includes(e.code))return;e.preventDefault();},true);
  addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();});
  return {open,close,onKill,update,effects,drawDrops,recover,updateDock,flush,endSandbox,beginRun(seed,test=false){endSandbox();sandbox=test;if(test){savedData=data;data=structuredClone(data);}drops=[];seedLoot(seed);},beginRoom:()=>{drops=[];},get active(){return active;},get stats(){return {monsters:Object.keys(data.monsters).length,items:Object.keys(data.items).length,specimens:Object.values(data.items).reduce((n,r)=>n+r.count,0),unread:unread(),pending:drops.length};},isArchive,export:()=>structuredClone(data),import(raw){data=validate(raw);readSet.clear();for(const s of data.read)readSet.add(s);save();flush();return storage;},get content(){return {monsters,items};}};
})();
