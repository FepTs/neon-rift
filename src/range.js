/* 靶场的构筑选择、记录展示及伤害统计。游戏实体与结算仍由 game.js 管理。 */
window.RiftRange=(()=>{
  const D=RiftData,$=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const name=(items,id)=>D.byId(items,id)?.name||id;
  const label=h=>(h.quit?'主动结束':h.won?'胜利':'失败')+' · '+(D.classes[h.classId]?.name||'旧职业')+' · 第 '+h.sector+' 关 · '+h.kills+' 击破';
  function summary(h){
    const b=h.build;
    if(!b)return '<p>旧版记录未保存武器、技能、天赋和遗物。</p>';
    const talents=D.talents.filter(t=>b.talents[t.id]).map(t=>t.name+' ×'+b.talents[t.id]);
    const items=[['战况',[name(D.difficulties,h.difficulty)||'未知难度',h.endedAt?new Date(h.endedAt).toLocaleString('zh-CN'):'','最高连击 '+(h.bestCombo||0),h.cause].filter(Boolean)],['配置',[name(D.arsenal[h.classId],b.weapon),...b.actives.map(x=>name(D.actives,x)),name(D.passives,b.passive)]],
      ['调校',Object.entries(b.modules).map(([k,v])=>name(D.modules[k],v))],
      ['天赋',talents],['遗物',b.order.filter(id=>id.startsWith('@')).map(id=>name(D.relics,id.slice(1)))]];
    return '<div class="pause-upgrade"><b>LV '+b.level+' · '+esc(label(h))+'</b>'+items.map(([k,v])=>'<p>'+k+'　'+esc(v.join(' / ')||'无')+'</p>').join('')+'</div>';
  }
  function plan(h,index,mode,current){
    const loadout=structuredClone(current),b=h?.build;
    let order=[],notice='';
    if(h){
      const cls=h.classId==='engineer'?'warden':h.classId;
      loadout.classId=cls;loadout.difficulty=h.difficulty||current.difficulty;
      if(b){
        loadout.weapons[cls]=b.weapon;loadout.actives=b.actives;loadout.passive=b.passive;loadout.modules=b.modules;
        order=[...b.order];
        notice='已载入原局配置、天赋、强化和遗物。临时增益与击杀成长不继承。';
      }else{
        const cards=h.upgrades||[];
        order=RiftStore.restoreOrder(cards);
        // 旧存档没有武器 ID，按能容纳的强化数选择，平分时优先当前武器。
        const score=w=>cards.reduce((n,x)=>{
          const u=D.byId(D.upgrades, x.id);
          return n+Number(!!u&&(!u.weapon||u.weapon===w)&&(!u.weapons||u.weapons.includes(w))&&!u.excludeWeapons?.includes(w));
        },0);
        for(const w of D.arsenal[cls])if(score(w.id)>score(loadout.weapons[cls]))loadout.weapons[cls]=w.id;
        notice=h.upgrades?'旧记录 · 武器按强化推断，沿用当前技能、调校与天赋，无遗物。':'旧记录缺少强化明细，仅恢复职业和难度。';
        if(h.classId==='engineer')notice+=' 旧职业已映射为'+D.classes.warden.name+'。';
      }
    }
    return {index,mode,loadout,order,notice,note:''};
  }
  // 50 个 100 ms 时间桶，内存占用与命中次数、靶场持续时间无关。
  function meter(){
    const bins=new Float64Array(50);
    let cursor=0,elapsed=0,total=0,recent=0;
    return {
      tick(dt){
        if(!total)return;
        elapsed+=dt;
        while(cursor<Math.floor(elapsed*10)){
          const i=++cursor%bins.length;recent-=bins[i];bins[i]=0;
        }
      },
      hit(amount){total+=amount;recent+=amount;bins[cursor%bins.length]+=amount},
      get seconds(){return elapsed},get total(){return total},
      get average(){return elapsed>0?total/elapsed:0},
      get dps(){return elapsed>0?Math.max(0,recent)/Math.min(5,elapsed):0}
    };
  }
  function editor(plan,history,api){
    const l=plan.loadout,cls=l.classId;
    const setup=[D.classes[cls].name,name(D.arsenal[cls],l.weapons[cls]),...l.actives.map(x=>name(D.actives,x)),name(D.passives,l.passive),
      ...Object.entries(l.modules).map(([slot,id])=>name(D.modules[slot],id)),name(D.difficulties,l.difficulty)];
    $('overlay').innerHTML=`<section id="rangePanel">
      <header><div><div class="eyebrow">NEON RIFT / COMBAT LAB</div><h2>靶场</h2></div><button class="secondary" id="rangeBack">返回整备</button></header>
      <div class="range-config"><label>配置 / 历史记录<select id="rangeSource"><option value="-1">当前配置</option><optgroup label="最近探索 · ${history.length} 局">${history.map((x,i)=>`<option value="${i}">#${i+1}　${esc(label(x))} · ${esc(x.seed)}</option>`).join('')}</optgroup></select></label>
      <div class="range-modes"><button data-mode="single">单体 · 1 靶</button><button data-mode="dense">密集 · 25 靶</button></div></div>
      <div class="range-kit">${esc(setup.join('　/　'))}</div>
      <p class="range-hint">${esc(plan.notice||'沿用当前配置与天赋。可自由叠加强化，前置满足后会出现后续选项。')} <span id="rangeNote"></span></p>
      <div class="range-body"><div class="range-catalog">
        <div class="range-tools"><input type="search" id="rangeSearch" placeholder="搜索名称或效果" aria-label="搜索强化"><select id="rangeFilter" aria-label="强化类型"><option value="">全部强化</option><option value="basic">基础强化</option><option value="mechanism">机制强化</option></select></div>
        <div id="rangeCards"></div></div>
        <aside><div class="range-tools"><b id="rangeCount"></b><button id="rangeClear">清空强化</button></div><div id="rangePicks"></div></aside></div>
      <footer><small>固定靶不反击，生命 10,000，耗尽即回满，无击杀收益。首次命中开始统计，测试不存档。</small><button class="primary" id="rangeStart">开始测试 ↗</button></footer></section>`;
    $('rangeSource').value=plan.index;
    $('rangeSource').onchange=e=>api.load(Number(e.target.value));
    $('rangeStart').onclick=api.launch;$('rangeBack').onclick=api.back;
    const modes=$('rangePanel').querySelectorAll('[data-mode]');
    function mode(value){plan.mode=value;for(const b of modes)b.setAttribute('aria-pressed',b.dataset.mode===value)}
    mode(plan.mode);for(const b of modes)b.onclick=()=>mode(b.dataset.mode);
    let model;
    function list(){
      const query=$('rangeSearch').value.trim().toLowerCase(),pool=$('rangeFilter').value;
      const html=D.upgrades.filter(u=>!u.fallback&&(!pool||u.pool===pool)&&(model.eligible.includes(u)||model.counts[u.id])&&
        [u.name,u.tag,u.desc,u.id].join(' ').toLowerCase().includes(query)).map(u=>{
        const n=model.counts[u.id]||0,ok=model.eligible.includes(u);
        return `<button data-add="${esc(u.id)}" ${ok?'':'disabled'}><b>${esc(u.name)}</b><em>${n} / ${u.max}　${ok?'＋':'满'}</em><small>${esc(u.desc||u.text||u.tag)}</small></button>`;
      }).join('');
      $('rangeCards').innerHTML=html||'<p>没有匹配的可用强化。试试其他关键词或先选择前置强化。</p>';
    }
    function refresh(){
      const top=$('rangeCards').scrollTop;
      model=api.rebuild();list();$('rangeCards').scrollTop=top;
      $('rangeNote').textContent=plan.note;
      $('rangeCount').textContent='已选强化 · '+Object.values(model.counts).reduce((a,b)=>a+b,0);
      $('rangePicks').innerHTML=model.relics.map(id=>`<div>遗物 · ${esc(name(D.relics,id))}</div>`).join('')+
        (Object.entries(model.counts).map(([id,n])=>`<button data-remove="${esc(id)}">${esc(name(D.upgrades,id))}<span>×${n}　−</span></button>`).join('')||'<p>可直接测试基础配置，或点选左侧强化。点击已选项可减级。</p>');
    }
    $('rangeCards').onclick=e=>{const b=e.target.closest('[data-add]');if(!b||b.disabled)return;plan.order.push(b.dataset.add);refresh()};
    $('rangePicks').onclick=e=>{const b=e.target.closest('[data-remove]');if(!b)return;plan.order.splice(plan.order.lastIndexOf(b.dataset.remove),1);refresh()};
    $('rangeClear').onclick=()=>{plan.order=plan.order.filter(id=>id.startsWith('@'));plan.note='';refresh()};
    $('rangeSearch').oninput=list;$('rangeFilter').onchange=list;refresh();
  }
  function spread(targets){
    targets.forEach((e,j)=>{
      e.anchorX=e.x+Math.floor(j/5)*28;
      e.anchorY=e.y+(j%5-2)*32;
      e.phase=j*2.4;
    });
  }
  function move(targets,time,seed=0){
    for(const e of targets){
      const a=time*1.6+e.phase+seed;
      e.x=e.anchorX+Math.cos(a)*32;
      e.y=e.anchorY+Math.sin(a)*56;
    }
  }
  let frames=0, frameStart=0, lastFrame=0;
  function sampleFrame(time){
    if(!frameStart||time-lastFrame>500){frameStart=time;frames=0;}
    lastFrame=time;
    if(time-frameStart>=1000){
      $('previewFps').textContent=Math.round(frames*1000/(time-frameStart))+' FPS';
      frameStart=time;frames=0;
    }
    frames++;
  }
  function previewHud(plan,restart,compare,exit){
    const {preview,effect,mode}=plan;
    const options=preview.enemy?['beam','wave']:[preview.id,preview.reference,null].filter((id,i)=>i!==1||id);
    const modes=['single','dense','moving'],labels={single:'单体',dense:'密集',moving:'移动'};
    const next=options[(options.indexOf(effect)+1)%options.length];
    const label=id=>preview.enemy?(id==='beam'?'织界射线':'震波'):id?name(D.upgrades,id):'底装';
    mount({
      edit(){plan.effect=next;compare()},
      switchMode(){plan.mode=modes[(modes.indexOf(mode)+1)%modes.length];restart()},
      reset:restart,exit
    },mode!=='single');
    frameStart=0;
    $('rangeHud').classList.add('preview');
    const header=document.createElement('header');
    header.innerHTML='<strong>'+esc(label(effect))+' · '+labels[mode]+'</strong><span id="previewFps">— FPS</span>';
    $('rangeHud').prepend(header);
    $('rangeEdit').textContent='换为'+label(next);
    $('rangeToggle').textContent='切至'+labels[modes[(modes.indexOf(mode)+1)%modes.length]];
    $('rangeExit').textContent='退出演示';
    if(preview.enemy){
      $('rangeToggle').hidden=true;
      $('rangeHud').querySelector('div').style.display='none';
    }
  }
  function mount(actions,dense){
    const hud=$('hud');hud.classList.add('in-range');
    const el=document.createElement('section');el.id='rangeHud';
    el.innerHTML=`<div><span>近 5 秒 DPS <b id="rangeDps">0</b></span><span>平均 DPS <b id="rangeAvg">0</b></span><span id="rangeTotal"></span></div>
      <nav><button id="rangeEdit">调整强化</button><button id="rangeToggle">切至${dense?'单体':'密集'}</button><button id="rangeReset">重测</button><button id="rangeExit">退出靶场</button></nav>`;
    hud.append(el);
    $('rangeEdit').onclick=actions.edit;$('rangeToggle').onclick=actions.switchMode;
    $('rangeReset').onclick=actions.reset;$('rangeExit').onclick=actions.exit;
  }
  function unmount(){$('hud').classList.remove('in-range');$('rangeHud')?.remove()}
  function readout(m){
    if(!$('rangeHud'))return;
    // 第一秒只展示总伤，避免首击时极短的分母产生虚高读数。
    $('rangeDps').textContent=m.seconds<1?'—':m.dps.toFixed(1);
    $('rangeAvg').textContent=m.seconds<1?'—':m.average.toFixed(1);
    $('rangeTotal').textContent=m.total?'总伤 '+Math.round(m.total)+' · '+(m.seconds<1?'采样中':m.seconds.toFixed(1)+' s'):'等待命中';
  }
  return {plan,editor,summary,meter,mount,unmount,readout,previewHud,sampleFrame,spread,move};
})();
