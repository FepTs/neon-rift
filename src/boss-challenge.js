/* 独立的竖向首领挑战：不访问远征存档、角色或强化。 */
window.createBossChallenge=({overlay,onExit,getClears,getUnlocks=()=>[],onClear})=>{
  const D=RiftData,W=480,H=720,BX=240,BY=112,BOSS_HIT_RADIUS=65,PLAYER_HIT_RADIUS=3,defs={keeper:{name:'棱隙哨卫',subtitle:'交错扇幕',hp:1400,color:'#f4a2d9'},astral:{name:'虚星司仪',subtitle:'星轨折光',hp:1500,color:'#b8a0ff'},clock:{name:'逆刻钟匠',subtitle:'逆转钟面',hp:1750,color:'#f5b7ff'},colossus:{name:'星渊裁决',subtitle:'双重环阵',hp:1650,color:'#ff7f9f'},sphere:{name:'浑天绝构',subtitle:'升维打击',hp:1850,color:'#83cfff'}};
  const MAIN_SHOT_DAMAGE=1.2,WING_SHOT_DAMAGE=2*D.finalWingmen.damage+(2-MAIN_SHOT_DAMAGE)*3/.1*D.finalWingmen.shotInterval/2;
  const background=document.createElement('canvas'),clockFace=document.createElement('canvas');
  // 背景只在显示尺寸或像素密度变化时重绘，平时直接复用。
  function rebuildBackground(width,height){background.width=width;background.height=height;const c=background.getContext('2d');c.setTransform(width/W,0,0,height/H,0,0);const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#0c142b');g.addColorStop(.55,'#080f20');g.addColorStop(1,'#111329');c.fillStyle=g;c.fillRect(0,0,W,H);c.strokeStyle='#5fb6b815';c.lineWidth=1;for(let x=0;x<=W;x+=48){c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke();}for(let y=0;y<=H;y+=48){c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}for(let i=0;i<100;i++){const x=12+(i*191)%456,y=12+(i*313)%696;c.fillStyle=i%7===0?'#a9fff055':'#9eaeea24';c.fillRect(x,y,i%7===0?2:1,i%7===0?2:1);}c.strokeStyle='#90f5e824';c.beginPath();c.arc(W/2,H*.38,140,0,Math.PI*2);c.arc(W/2,H*.38,185,0,Math.PI*2);c.stroke();}
  let raf=0,last=0,keys=new Set(),game=null,canvas,ctx,resizeObserver=null,swapped=false,shiftHeld=false;
  const bossY=()=>game?.id==='clock'?H/2:BY;
  const CLOCK_MINUTE_SPEED=.35,CLOCK_HOUR_SPEED=CLOCK_MINUTE_SPEED/12,CLOCK_FACE_RADIUS=Math.hypot(W/2,H/2)*.84+12,CLOCK_MINUTE_LENGTH=CLOCK_FACE_RADIUS+39,CLOCK_HOUR_LENGTH=(CLOCK_FACE_RADIUS-12)*.45,CLOCK_FACE_SIZE=Math.ceil(CLOCK_FACE_RADIUS*2+24),CLOCK_HAND_SPACING=9,CLOCK_HAND_BULLET_RADIUS=4;
  const clockHands=t=>[{angle:-Math.PI/2-t*CLOCK_HOUR_SPEED,length:CLOCK_HOUR_LENGTH,color:'#ffe3a0'},{angle:-Math.PI/2-t*CLOCK_MINUTE_SPEED,length:CLOCK_MINUTE_LENGTH,color:'#bbf8ff'}];
  function rebuildClockFace(width,height){const size=CLOCK_FACE_SIZE,radius=CLOCK_FACE_RADIUS;clockFace.width=Math.max(1,Math.round(size*width/W));clockFace.height=Math.max(1,Math.round(size*height/H));const c=clockFace.getContext('2d');c.setTransform(clockFace.width/size,0,0,clockFace.height/size,0,0);c.translate(size/2,size/2);c.strokeStyle='#c8b0f780';c.fillStyle='#0e182ba8';c.lineWidth=2;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.fill();c.stroke();c.strokeStyle='#f5d29766';c.lineWidth=1;c.beginPath();c.arc(0,0,radius-12,0,Math.PI*2);c.arc(0,0,radius-52,0,Math.PI*2);c.stroke();c.textAlign='center';c.textBaseline='middle';c.font='bold 40px Georgia,serif';const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];for(let i=0;i<60;i++){const a=i*Math.PI/30-Math.PI/2,r=radius-(i%5===0?22:18);c.strokeStyle=i%5===0?'#ffe4b4bb':'#b9dfe066';c.lineWidth=i%5===0?2:1;c.beginPath();c.moveTo(Math.cos(a)*r,Math.sin(a)*r);c.lineTo(Math.cos(a)*(radius-14),Math.sin(a)*(radius-14));c.stroke();}c.strokeStyle='#fbe3b970';c.lineWidth=1.5;c.lineJoin='round';for(let i=0;i<12;i++){const a=i*Math.PI/6-Math.PI/2;c.strokeText(numerals[i],Math.cos(a)*(radius-105),Math.sin(a)*(radius-105));}}
  function clockHandHit(x,y,t,dt,oldX=x,oldY=y){const steps=Math.max(1,Math.ceil(CLOCK_MINUTE_SPEED*dt/.015));for(let i=0;i<=steps;i++){const f=i/steps,dx=oldX+(x-oldX)*f-BX,dy=oldY+(y-oldY)*f-H/2;for(const hand of clockHands(t-dt+dt*f)){const ux=Math.cos(hand.angle),uy=Math.sin(hand.angle),count=Math.ceil(hand.length/CLOCK_HAND_SPACING),index=Math.max(0,Math.min(count,Math.round((dx*ux+dy*uy)/hand.length*count))),distance=hand.length*index/count,ex=dx-ux*distance,ey=dy-uy*distance;if(ex*ex+ey*ey<(PLAYER_HIT_RADIUS+CLOCK_HAND_BULLET_RADIUS)**2)return true;}}return false;}
  function drawClockHands(t){ctx.save();for(const hand of clockHands(t)){const ux=Math.cos(hand.angle),uy=Math.sin(hand.angle),count=Math.ceil(hand.length/CLOCK_HAND_SPACING);ctx.fillStyle=hand.color;ctx.shadowColor=hand.color;ctx.shadowBlur=8;ctx.beginPath();for(let i=0;i<=count;i++){const distance=hand.length*i/count,x=BX+ux*distance,y=H/2+uy*distance;ctx.moveTo(x+CLOCK_HAND_BULLET_RADIUS,y);ctx.arc(x,y,CLOCK_HAND_BULLET_RADIUS,0,Math.PI*2);}ctx.fill();}ctx.restore();}
  const onKey=e=>{if(!game)return;const code=e.key==='Shift'?(e.location===2?'ShiftRight':e.location===1?'ShiftLeft':e.code==='ShiftRight'?'ShiftRight':'ShiftLeft'):e.code;shiftHeld=!!e.shiftKey;const valid=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space','Escape','KeyR'];if(!valid.includes(code))return;e.preventDefault();e.stopImmediatePropagation();if(e.type==='keydown'){if(code==='KeyR'){if(!e.repeat&&game.status==='playing'&&game.id)start(game.id);return;}if(!e.repeat&&['won','lost'].includes(game.status)&&['ShiftLeft','ShiftRight','Space'].includes(code)){continueAfterResult();return;}if(!e.repeat&&code==='Escape')togglePause();keys.add(code);}else keys.delete(code);};
  // 两座星空舞台共用离屏底图，星云、星尘和光晕只在建图时绘制。
  const TAU=Math.PI*2;
  function paintSky(c,eclipse){
    c.save();
    c.translate(BX,H/2);
    c.fillStyle=eclipse?'#100c20':'#060f21';
    c.fillRect(-BX,-H/2,W,H);
    function halo(x,y,r,stops){
      const gradient=c.createRadialGradient(x,y,0,x,y,r);
      for(const [at,color] of stops)gradient.addColorStop(at,color);
      c.fillStyle=gradient;
      c.fillRect(x-r,y-r,r*2,r*2);
    }
    let seed=743;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    c.globalCompositeOperation='lighter';
    for(let i=0;i<160;i++){
      const x=random()*W-BX,y=-x*1.3+Math.sin(x*.02)*55+(random()-.5)*180;
      const tint=eclipse?(i%2?'#ad2242':'#5635a0'):(i%2?'#157fa5':'#5535ab');
      halo(x,y,25+random()*105,[[0,tint+'0b'],[1,tint+'00']]);
    }
    for(let i=0;i<850;i++){
      const x=random()*W-BX,y=random()*H-H/2,s=.35+random();
      c.fillStyle=i%4?'#aedaff52':'#ffe2cd82';
      c.fillRect(x,y,s,s);
      if(i%43===0){
        halo(x,y,9,[[0,'#95cdff40'],[1,'#95cdff00']]);
        c.fillRect(x-3,y,7,.6);c.fillRect(x,y-5,.6,11);
      }
    }
    c.globalCompositeOperation='source-over';
    if(eclipse){
      halo(0,0,265,[[0,'#060519'],[.39,'#12091e'],[.42,'#592338'],[.43,'#ffa47f'],[.44,'#c04a52'],[.50,'#80234a88'],[1,'#70123800']]);
      c.rotate(-.27);
      // 吸积盘的远侧被暗星遮挡。
      for(let i=0;i<105;i++){
        const r=125+random()*230,a=random()*Math.PI;
        c.strokeStyle=i%4?'#ff83651a':'#ffd59738';
        c.lineWidth=.4+random();
        c.beginPath();c.ellipse(0,0,r,r*.116,0,a,a+random()*1.3);c.stroke();
        if(r>180){
          c.beginPath();c.ellipse(0,0,r,r*.116,0,Math.PI,Math.PI+Math.acos(114/r));c.stroke();
          c.beginPath();c.ellipse(0,0,r,r*.116,0,TAU-Math.acos(114/r),TAU);c.stroke();
        }
      }
    }else{
      halo(0,0,350,[[0,'#27629f88'],[.49,'#06122aa0'],[.57,'#20427599'],[.60,'#369ccb88'],[.61,'#297ac24a'],[1,'#13286100']]);
      c.strokeStyle='#9adeff45';
      for(const r of [210,214,310,327]){
        c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
      }
      c.beginPath();
      for(let i=0;i<180;i++){
        c.rotate(TAU/180);c.moveTo(310,0);c.lineTo(i%5?314:324,0);
      }
      c.stroke();
    }
    c.restore();
  }

  function drawEclipse(t){
    ctx.save();ctx.translate(BX,H/2);
    ctx.lineJoin='round';
    for(const outer of [true,false]){
      const r=outer?268:172,n=outer?18:12,step=TAU/n;
      ctx.save();ctx.rotate(outer?t*.075:-t*.12);
      ctx.strokeStyle=outer?'#ff849964':'#ffbf886e';
      ctx.fillStyle=outer?'#bd36591c':'#ff704517';
      ctx.beginPath();
      for(let i=0;i<n;i++){
        ctx.rotate(step);
        ctx.moveTo(r+10,0);ctx.arc(0,0,r+10,0,step-.045);
        ctx.arc(0,0,r,step-.08,.035,true);ctx.closePath();
        ctx.moveTo(r-6,0);ctx.lineTo(r+5,-6);ctx.lineTo(r+24,0);ctx.lineTo(r+5,6);ctx.closePath();
        ctx.moveTo(r-12,0);ctx.lineTo(r-(i%3?22:43),0);
        ctx.moveTo(r-7,0);ctx.arc(0,0,r-7,0,step);
      }
      ctx.fill();ctx.stroke();
      ctx.setLineDash([1,6]);ctx.lineWidth=5;
      ctx.beginPath();ctx.arc(0,0,r+16,0,TAU);ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawArmillary(t){
    ctx.save();ctx.translate(BX,H/2);
    ctx.rotate(-.36);
    // 正交投影经纬线，远半球用更暗的线色。
    const r=210;
    ctx.strokeStyle='#79caff30';ctx.beginPath();
    for(let i=-4;i<=4;i++){
      const a=i*Math.PI/10,w=r*Math.cos(a);
      ctx.moveTo(-w,r*Math.sin(a));ctx.lineTo(w,r*Math.sin(a));
    }
    ctx.stroke();
    for(let i=0;i<16;i++){
      const a=i*TAU/16+t*.2;
      ctx.strokeStyle=Math.sin(a)>0?'#87ddff40':'#7199ff1e';
      ctx.beginPath();ctx.ellipse(0,0,r*Math.abs(Math.cos(a)),r,0,-Math.PI/2,Math.PI/2,Math.cos(a)<0);ctx.stroke();
    }
    for(let i=0;i<3;i++){
      const radius=243+i*22;
      ctx.save();
      ctx.rotate(i*Math.PI/3+t*(i===1?-.11:.08));
      ctx.scale(1,.39+.16*Math.sin(t*.32+i*2));
      ctx.rotate(t*.16);
      ctx.strokeStyle=['#76e4ff85','#c49aff88','#84acff85'][i];
      ctx.lineWidth=2;
      for(const offset of [0,9]){
        ctx.beginPath();ctx.arc(0,0,radius+offset,0,TAU);ctx.stroke();
      }
      ctx.beginPath();
      for(let j=0;j<72;j++){
        ctx.rotate(TAU/72);
        ctx.moveTo(radius,0);ctx.lineTo(radius+(j%6?4:14),0);
        if(j%18===0){
          ctx.moveTo(radius-18,0);ctx.lineTo(radius+5,-9);ctx.lineTo(radius+27,0);ctx.lineTo(radius+5,9);ctx.closePath();
        }
      }
      ctx.stroke();ctx.restore();
    }
    ctx.restore();
  }
  function resizeCanvas(){if(!canvas||!ctx)return;const ratio=window.devicePixelRatio||1,width=Math.max(1,Math.round(canvas.clientWidth*ratio)),height=Math.max(1,Math.round(canvas.clientHeight*ratio));if(!canvas.clientWidth||!canvas.clientHeight)return;if(canvas.width===width&&canvas.height===height&&background.width===width&&background.height===height)return;canvas.width=width;canvas.height=height;ctx.setTransform(width/W,0,0,height/H,0,0);rebuildBackground(width,height);if(game.id==='colossus'||game.id==='sphere')paintSky(background.getContext('2d'),game.id==='colossus');rebuildClockFace(width,height);draw();}
  const blur=()=>{keys.clear();shiftHeld=false;if(game&&game.status==='playing'){game.status='paused';draw();}};
  window.addEventListener('keydown',onKey,true);window.addEventListener('keyup',onKey,true);window.addEventListener('blur',blur);window.addEventListener('resize',resizeCanvas);
  function close(){shiftHeld=false;resizeObserver?.disconnect();resizeObserver=null;cancelAnimationFrame(raf);window.removeEventListener('keydown',onKey,true);window.removeEventListener('keyup',onKey,true);window.removeEventListener('blur',blur);window.removeEventListener('resize',resizeCanvas);keys.clear();game=null;onExit();}
  function isUnlocked(id){const order=Object.keys(defs),index=order.indexOf(id),clears=getClears();return index>=0&&(index===0||clears.includes(id)||getUnlocks().includes(id)||clears.includes(order[index-1]));}
  function refreshBossButtons(){overlay.querySelectorAll('[data-challenge-boss]').forEach(b=>{const enabled=isUnlocked(b.dataset.challengeBoss);b.disabled=!enabled;b.querySelector('small').textContent=enabled?defs[b.dataset.challengeBoss].subtitle:'击败上一位首领解锁';});}
  function start(id){if(id&&!isUnlocked(id))return;resizeObserver?.disconnect();resizeObserver=null;cancelAnimationFrame(raf);keys.clear();shiftHeld=false;const d=defs[id]||{name:'请选择首领',subtitle:'从左侧选择一位首领开始挑战',hp:1,color:'#8ecfc5'};game={id,def:d,status:id?'playing':'waiting',hp:d.hp,lives:3,x:240,y:610,invuln:id?2:0,time:0,shotClock:0,wingClock:0,patternClock:.5,pattern:0,volley:0,shots:[],bullets:[],grazes:0};overlay.innerHTML=`<div class="challenge-layout${swapped?' is-swapped':''}"><div class="challenge-body"><aside class="challenge-panel"><div class="challenge-panel-top"><span class="eyebrow">NEON RIFT / BOSS CHALLENGE</span><h2>首领挑战</h2><p class="challenge-subtitle">独立弹幕试炼 · 三列星流与追踪僚机</p></div><div class="challenge-selector"><span class="challenge-label">选择首领</span><div class="challenge-bosses">${Object.entries(defs).map(([key,boss])=>`<button class="challenge-boss${key===id?' selected':''}" data-challenge-boss="${key}" aria-pressed="${key===id}" ${isUnlocked(key)?'':'disabled'}><b>${boss.name}</b><small>${isUnlocked(key)?boss.subtitle:'击败上一位首领解锁'}</small></button>`).join('')}</div></div><div class="challenge-readout"><span class="challenge-label">当前战况</span><h3>${d.name}</h3><p>${d.subtitle}</p><div id="challengeStats"></div></div><div class="challenge-controls"><span class="challenge-label">操作</span><p>方向键 / WASD 移动<br>左 Shift / 右 Shift 低速<br>Esc 暂停 · R 重开</p><small>发光核心为碰撞判定。受击后无敌 2 秒，弹幕保留。</small></div><div class="challenge-actions"><button class="secondary" id="challengeSwap">切换左右布局</button><button class="secondary" id="challengeRetry" ${id?'':'disabled'}>重新挑战</button><button class="secondary" id="challengeExit">返回主页面</button></div></aside><div class="challenge-stage"><canvas id="challengeCanvas" width="${W}" height="${H}" aria-label="首领弹幕挑战战场"></canvas><div class="challenge-result" id="challengeResult" hidden role="status" aria-live="polite"><div class="challenge-result-card"><span class="challenge-result-label" id="challengeResultLabel"></span><h3 id="challengeResultTitle"></h3><p id="challengeResultHint"></p><button class="secondary" id="challengeContinue"></button></div></div></div></div></div>`;canvas=document.getElementById('challengeCanvas');ctx=canvas.getContext('2d');resizeCanvas();if(typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(resizeCanvas);resizeObserver.observe(canvas);}overlay.querySelectorAll('[data-challenge-boss]').forEach(b=>b.onclick=()=>start(b.dataset.challengeBoss));document.getElementById('challengeExit').onclick=close;document.getElementById('challengeRetry').onclick=()=>start(id);document.getElementById('challengeContinue').onclick=continueAfterResult;document.getElementById('challengeSwap').onclick=()=>{swapped=!swapped;overlay.querySelector('.challenge-layout').classList.toggle('is-swapped',swapped);};last=0;draw();raf=requestAnimationFrame(frame);}
  function bullet(a,speed,color,r=4,x=BX,y=BY,curve=0){if(game.bullets.length>=1100)return null;const b={x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,color,r,curve};game.bullets.push(b);return b;}
  // 球面点的真实三维旋转投影，出现即为有效弹幕。
  function sphereShell(phase){const g=game,count=600,goldenAngle=Math.PI*(3-Math.sqrt(5));for(let i=0;i<count;i++){if(g.bullets.length>=1000)return;const y=1-2*(i+.5)/count,r=Math.sqrt(1-y*y),theta=i*goldenAngle;g.bullets.push({x:W/2,y:360,vx:0,vy:0,r:3.6,color:i%2?'#8bdfff':'#c6a8ff',sphere:{x:r*Math.cos(theta),y,z:r*Math.sin(theta),phase},age:0,life:Infinity});}}
  function pattern(){const g=game,aim=Math.atan2(g.y-bossY(),g.x-BX);
    if(g.id==='sphere'){sphereShell(g.pattern%3);g.patternClock=Infinity;}
    else if(g.id==='clock'){for(const side of [-1,1]){const a=side*g.time*4.6875+(side<0?Math.PI:0);bullet(a,120,side<0?'#ffd3ef':'#b5baff',4,BX+side*10,bossY());}g.patternClock+=.06;}
    else if(g.id==='keeper'){
      if(g.keeperFanAt==null){g.keeperFanAt=g.time;g.keeperSpiralAt=g.time;g.keeperFanVolley=0;g.keeperSpiralVolley=0;}
      if(g.time+1e-9>=g.keeperFanAt){const n=g.keeperFanVolley++;for(let i=-4;i<=4;i++)bullet(aim+i*.13125,150+(n%3)*16,i%2?'#8ce8ff':'#f5a3e4',4);g.keeperFanAt+=.336;}
      if(g.time+1e-9>=g.keeperSpiralAt){const n=g.keeperSpiralVolley++;for(let arm=0;arm<4;arm++)bullet(n*.24+arm*Math.PI/2,130,'#d7b5ff',5);g.keeperSpiralAt+=.068;}
      g.patternClock=Math.max(.000001,Math.min(g.keeperFanAt,g.keeperSpiralAt)-g.time);
    }else if(g.id==='colossus'){
      if(g.colossusRingAt==null){g.colossusRingAt=g.time;g.colossusFanAt=g.time;g.colossusRingVolley=0;g.colossusFanVolley=0;}
      if(g.time+1e-9>=g.colossusRingAt){const n=g.colossusRingVolley++;for(let i=0;i<36;i++)bullet(i*Math.PI*2/36+n*.11,105+(n%2)*45,'#82cfff',5);g.colossusRingAt+=.38;}
      if(g.time+1e-9>=g.colossusFanAt){const n=g.colossusFanVolley++;for(let k=0;k<8;k++)bullet(Math.PI/2+Math.sin(n*.29+k*Math.PI/4)*1.15,210,'#d3a0ff',4,BX+Math.sin(k*Math.PI/4)*45,BY);g.colossusFanAt+=.1;}
      g.patternClock=Math.max(.000001,Math.min(g.colossusRingAt,g.colossusFanAt)-g.time);
    }else if(g.id==='astral'){
      const n=g.volley++;
      if(g.pattern%2===0){for(let i=0;i<4;i++){const x=60+i*120;bullet(Math.PI/2+Math.sin(n*.3+i)*.22,130,'#b1ecff',4,x,95);}g.patternClock=.144;}
      else{for(let i=0;i<24;i++)bullet(i*Math.PI*2/24+n*.15,180+(i%3)*30,'#caa2ff',4);for(let i=-2;i<=2;i++)bullet(aim+i*.12,240,'#a7fff0',3);g.patternClock=.32;}
    }
  }
  function togglePause(){if(!game||!['playing','paused'].includes(game.status))return;game.status=game.status==='playing'?'paused':'playing';keys.clear();shiftHeld=false;last=0;draw();}
  function nextBoss(){const order=Object.keys(defs),index=order.indexOf(game.id);return index>=0?order[index+1]:null;}
  function continueAfterResult(){if(!game||!['won','lost'].includes(game.status))return;const next=game.status==='won'?nextBoss():null;start(next||game.id);}
  function finish(won){if(!game||game.status!=='playing')return;game.status=won?'won':'lost';if(won)game.defeatAt=performance.now();keys.clear();shiftHeld=false;if(won){onClear(game.id);refreshBossButtons();}const next=won?nextBoss():null,result=document.getElementById('challengeResult');result.hidden=false;result.classList.toggle('is-victory',won);document.getElementById('challengeResultLabel').textContent=won?'CHALLENGE COMPLETE':'SIGNAL LOST';document.getElementById('challengeResultTitle').textContent=won?'挑战成功':'挑战结束';document.getElementById('challengeResultHint').textContent=won?(next?'下一位：'+defs[next].name:'已完成全部挑战'):'调整节奏，再试一次';document.getElementById('challengeContinue').textContent=(next?'挑战下一关':'重新挑战')+' · Shift / 空格';draw();}
  function update(dt){const g=game;if(!g||g.status!=='playing')return;g.time+=dt;g.invuln=Math.max(0,g.invuln-dt);g.bossHitFlash=Math.max(0,(g.bossHitFlash||0)-dt);const oldX=g.x,oldY=g.y,focus=shiftHeld||keys.has('ShiftLeft')||keys.has('ShiftRight'),dx=+(keys.has('ArrowRight')||keys.has('KeyD'))-+(keys.has('ArrowLeft')||keys.has('KeyA')),dy=+(keys.has('ArrowDown')||keys.has('KeyS'))-+(keys.has('ArrowUp')||keys.has('KeyW')),norm=Math.hypot(dx,dy)||1,speed=focus?135:230;g.x=Math.max(12,Math.min(W-12,g.x+dx/norm*speed*dt));g.y=Math.max(28,Math.min(H-12,g.y+dy/norm*speed*dt));if(g.id==='clock'&&clockHandHit(g.x,g.y,g.time,dt,oldX,oldY)){g.lives=0;finish(false);return;}
    g.shotClock-=dt;if(g.shotClock<=0){g.shotClock+=.1;for(const offset of [-12,0,12])g.shots.push({x:g.x+offset,y:g.y-(offset===0?22:12),kind:offset===0?'center':'side'});}
    g.wingClock-=dt;if(g.wingClock<=0){g.wingClock+=D.finalWingmen.shotInterval;for(const side of [-1,1])g.shots.push({x:g.x+side*D.finalWingmen.offset,y:g.y+5,kind:'wing'});}
    for(const s of g.shots){if(s.kind==='wing'){const dx=BX-s.x,dy=bossY()-s.y,d=Math.hypot(dx,dy)||1;s.x+=dx/d*D.finalWingmen.speed*dt;s.y+=dy/d*D.finalWingmen.speed*dt;}else s.y-=650*dt;if(Math.hypot(s.x-BX,s.y-bossY())<BOSS_HIT_RADIUS){s.y=-50;g.bossHitFlash=.18;g.hp-=s.kind==='wing'?WING_SHOT_DAMAGE:MAIN_SHOT_DAMAGE;}}g.shots=g.shots.filter(s=>s.y>-20&&s.y<H+20&&s.x>-20&&s.x<W+20);if(g.hp<=0){finish(true);return;}
    if(g.id==='astral'){const next=Math.floor(g.time/9);if(next!==g.pattern){g.pattern=next;g.volley=0;g.patternClock=.3;}}g.patternClock-=dt;while(g.patternClock<=0)pattern();
    for(const b of g.bullets){if(b.sphere){b.age+=dt;const q=b.sphere,t=b.age,a=t*(q.phase===1?-.20:.20),v=t*(q.phase===2?.14:.10),x=q.x*Math.cos(a)-q.z*Math.sin(a),z=q.x*Math.sin(a)+q.z*Math.cos(a),y=q.y*Math.cos(v)-z*Math.sin(v),depth=q.y*Math.sin(v)+z*Math.cos(v),growth=Math.min(1,t/5),radius=400*growth*growth*(3-2*growth)+(t>5?20*Math.sin((t-5)*.55):0),perspective=1/(1-depth*.18);b.x=W/2+x*radius*perspective;b.y=360+y*radius*perspective;b.depth=depth;b.life-=dt;}else{if(b.delay){b.age+=dt;if(b.age<b.delay)continue;}if(b.curve){const a=b.curve*dt,c=Math.cos(a),s=Math.sin(a),vx=b.vx*c-b.vy*s;b.vy=b.vx*s+b.vy*c;b.vx=vx;}b.x+=b.vx*dt;b.y+=b.vy*dt;}if(b.delay&&b.age<b.delay)continue;const distance=Math.hypot(b.x-g.x,b.y-g.y);if(g.invuln<=0&&distance<b.r+PLAYER_HIT_RADIUS){g.lives--;g.invuln=2;if(g.lives<=0)finish(false);break;}if(!b.grazed&&distance<b.r+17){b.grazed=true;g.grazes++;}}g.bullets=g.bullets.filter(b=>b.sphere?b.life>0:!b.expired&&b.x>-30&&b.x<W+30&&b.y>-30&&b.y<H+30);
  }
  function draw(){if(!game||!ctx)return;const g=game;ctx.drawImage(background,0,0,W,H);ctx.save();ctx.beginPath();ctx.rect(8,8,W-16,H-16);ctx.clip();if(g.id==='colossus')drawEclipse(g.time);if(g.id==='sphere')drawArmillary(g.time);if(g.id==='clock')ctx.drawImage(clockFace,BX-CLOCK_FACE_SIZE/2,H/2-CLOCK_FACE_SIZE/2,CLOCK_FACE_SIZE,CLOCK_FACE_SIZE);if(g.id==='clock')drawClockHands(g.time);ctx.strokeStyle=g.def.color;ctx.lineWidth=2;ctx.strokeRect(8,8,W-16,H-16);if(g.id){ctx.fillStyle='#243248';ctx.fillRect(20,20,W-40,6);ctx.fillStyle=g.def.color;ctx.fillRect(20,20,(W-40)*Math.max(0,g.hp/g.def.hp),6);}
    if(g.id&&g.status!=='won'){ctx.save();ctx.globalAlpha=.35+(g.bossHitFlash||0)*2;ctx.strokeStyle=g.def.color;ctx.lineWidth=1.25;ctx.setLineDash([5,7]);ctx.beginPath();ctx.arc(BX,bossY(),BOSS_HIT_RADIUS,0,Math.PI*2);ctx.stroke();ctx.restore();}
    if(g.id&&g.status!=='won')drawChallengeBoss(g);
    if(g.status==='won')drawBossDefeat(g);
    for(const s of g.shots){ctx.fillStyle=s.kind==='wing'?'#b1fff3':s.kind==='center'?'#edffff':'#8df4e5';const w=s.kind==='center'?5:s.kind==='wing'?2.5:3;ctx.fillRect(s.x-w/2,s.y-(s.kind==='center'?12:8),w,s.kind==='center'?17:12);}for(const b of g.bullets){const warning=b.delay&&b.age<b.delay;ctx.globalAlpha=warning?.25+.3*(b.age/b.delay):1;ctx.fillStyle=b.color;ctx.beginPath();ctx.arc(b.x,b.y,warning?b.r*1.5:b.r,0,Math.PI*2);ctx.fill();if(warning){ctx.strokeStyle=b.color;ctx.lineWidth=1;ctx.stroke();}else{ctx.fillStyle='#ffffffaa';ctx.beginPath();ctx.arc(b.x,b.y,Math.max(1,b.r*.35),0,Math.PI*2);ctx.fill();}}ctx.globalAlpha=1;ctx.restore();
    const flash=g.invuln<=0||Math.floor(g.invuln*10)%2===0;ctx.save();ctx.globalAlpha=flash?.55:.15;ctx.strokeStyle='#b4fff4';ctx.fillStyle='#85dcd955';ctx.lineWidth=1.2;for(const side of [-1,1]){ctx.save();ctx.translate(g.x+side*D.finalWingmen.offset,g.y+5);ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(-5,5);ctx.lineTo(0,2);ctx.lineTo(5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}ctx.restore();ctx.save();ctx.translate(g.x,g.y);ctx.rotate(-Math.PI/2);ctx.scale(.7,.7);ctx.globalAlpha=flash?1:.25;RiftArt.avatar(ctx,'mage','#80ffdc',g.time,true,0);ctx.restore();ctx.save();ctx.translate(g.x,g.y);RiftArt.energyCore(ctx,PLAYER_HIT_RADIUS,g.time,g.invuln>0);ctx.restore();
    if(g.status==='waiting'){ctx.fillStyle='#b3d8d5';ctx.textAlign='center';ctx.font='18px sans-serif';ctx.fillText('选择左侧首领开始挑战',W/2,H*.47);ctx.textAlign='start';}else if(g.status==='paused'){ctx.fillStyle='#030714c9';ctx.fillRect(0,0,W,H);ctx.fillStyle='#efffff';ctx.textAlign='center';ctx.font='bold 28px sans-serif';ctx.fillText('已暂停',W/2,H/2);ctx.font='16px sans-serif';ctx.fillText('按 Esc 继续',W/2,H/2+34);ctx.textAlign='start';}const info=document.getElementById('challengeStats');if(info)info.textContent=`生命 ${g.lives}　擦弹 ${g.grazes}`;
  }
  function drawChallengeBoss(g){
    const t=g.time,colors={keeper:['#f4a2d9','#5a335e'],astral:['#c7adff','#392859'],clock:['#ffe0a4','#503a55'],colossus:['#8acfff','#332648'],sphere:['#a7f3ff','#183856']},[light,shade]=colors[g.id];
    ctx.save();ctx.translate(BX,bossY());ctx.lineJoin='round';ctx.strokeStyle=light;ctx.fillStyle=shade;ctx.lineWidth=2;
    const polygon=(points,fill=true)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill)ctx.fill();ctx.stroke();};
    const ring=(r,alpha=1)=>{ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;};
    const star=(n,outer,inner,rot=0)=>{const p=[];for(let i=0;i<n*2;i++){const a=rot+i*Math.PI/n,r=i%2?inner:outer;p.push([Math.cos(a)*r,Math.sin(a)*r]);}polygon(p);};
    if(g.id==='keeper'){
      polygon([[0,-31],[24,-12],[20,15],[0,31],[-20,15],[-24,-12]]);ctx.strokeStyle='#fcd8f2';polygon([[0,-17],[13,0],[0,17],[-13,0]],false);ctx.fillStyle='#fff0fc';ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2);ctx.fill();
    }else if(g.id==='astral'){
      ctx.save();ctx.rotate(t*.35);ring(44,.45);star(6,37,22,-Math.PI/2);ctx.restore();ctx.save();ctx.rotate(-t*.6);ctx.strokeStyle='#f2d8ff';star(4,27,13,0);ctx.restore();ctx.fillStyle='#e8dcff';ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.fill();for(let i=0;i<4;i++){const a=t*.7+i*Math.PI/2;ctx.fillRect(Math.cos(a)*46-2,Math.sin(a)*46-2,4,4);}
    }else if(g.id==='clock'){
      ctx.save();ctx.rotate(-t*.15);ring(44,.8);ring(36,.5);for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(Math.cos(a)*36,Math.sin(a)*36);ctx.lineTo(Math.cos(a)*43,Math.sin(a)*43);ctx.stroke();}ctx.restore();ctx.save();ctx.rotate(t*.22);star(8,34,26,0);ctx.restore();ctx.strokeStyle='#ffe7bd';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-15,0);ctx.lineTo(15,0);ctx.moveTo(0,-18);ctx.lineTo(0,18);ctx.stroke();ctx.fillStyle='#fff3d5';ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();
    }else if(g.id==='colossus'){
      ctx.shadowColor='#8ecbff';ctx.shadowBlur=8;polygon([[0,-49],[19,-36],[36,-42],[43,-19],[34,4],[45,19],[27,38],[0,48],[-27,38],[-45,19],[-34,4],[-43,-19],[-36,-42],[-19,-36]]);ctx.shadowBlur=0;ctx.strokeStyle='#d2b8ff';ctx.save();ctx.rotate(t*.27);ring(52,.55);star(6,41,27,-Math.PI/2);ctx.restore();ctx.strokeStyle='#9be4ff';polygon([[0,-32],[20,-15],[16,15],[0,29],[-16,15],[-20,-15]]);ctx.fillStyle='#dafbff';star(4,15,7,Math.PI/4);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();
    }else{
      ctx.shadowColor='#8eeaff';ctx.shadowBlur=10;ctx.save();ctx.rotate(t*.2);ring(57,.7);ctx.scale(1,.38);ring(57,.8);ctx.restore();ctx.save();ctx.rotate(-t*.37+1);ctx.scale(1,.44);ring(52,.65);ctx.restore();ctx.shadowBlur=0;ctx.save();ctx.rotate(t*.18);star(12,43,31,0);ctx.restore();ctx.strokeStyle='#d5d0ff';ctx.save();ctx.rotate(-t*.31);star(6,32,21,Math.PI/6);ctx.restore();ctx.fillStyle='#559ab0';ctx.beginPath();ctx.arc(0,0,20,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#d0faff';ctx.beginPath();ctx.ellipse(0,0,19,8,t*.4,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#e5ffff';ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.fill();for(let i=0;i<8;i++){const a=t*.45+i*Math.PI/4;ctx.beginPath();ctx.arc(Math.cos(a)*51,Math.sin(a)*51,2.2,0,Math.PI*2);ctx.fill();}
    }
    ctx.restore();
  }
  function drawBossDefeat(g){const t=(performance.now()-g.defeatAt)/1000;if(t<0||t>1.1)return;const fade=Math.max(0,1-t/1.1),y=bossY();ctx.save();ctx.globalAlpha=fade;ctx.strokeStyle=g.def.color;ctx.fillStyle=g.def.color;ctx.lineWidth=2+4*fade;ctx.shadowColor=g.def.color;ctx.shadowBlur=14*fade;ctx.beginPath();ctx.arc(BX,y,20+t*125,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=fade*.55;ctx.beginPath();ctx.arc(BX,y,8+t*75,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=fade;for(let i=0;i<28;i++){const a=i*2.399963,dist=12+t*(55+(i%7)*16),x=BX+Math.cos(a)*dist,py=y+Math.sin(a)*dist,r=1.5+(i%3);ctx.beginPath();ctx.arc(x,py,r,0,Math.PI*2);ctx.fill();}ctx.restore();}
  function frame(now){if(!game)return;const dt=last?Math.min(.05,(now-last)/1000):0;last=now;for(let remaining=dt;remaining>0;){const step=Math.min(1/120,remaining);update(step);remaining-=step;}draw();raf=requestAnimationFrame(frame);}
  start(null);return {close,snapshot:()=>game?{id:game.id,status:game.status,hp:game.hp,lives:game.lives,invuln:game.invuln,x:game.x,y:game.y,bossX:BX,bossY:bossY(),bullets:game.bullets.length,shots:game.shots.length,time:game.time}:null};
};
