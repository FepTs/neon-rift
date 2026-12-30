// 无尽边境独立试玩。复用职业基础值、按键、音效与主循环，局内状态仅在此闭包中存活。
window.createRiftEndless = ({overlay,classId,seed,seeded,bindingLabel,sfx,toggleSound,exit}) => {
  const cls=RiftData.classes[classId], blade=classId==='blade', mirror=classId==='warden';
  const tau=Math.PI*2, size=1120, gold='#ffd68b', mint='#81ffda', red='#ff7897';
  const zones=[
    ['辉光林海','#5de9bd','回春泉','恢复 30% 生命'],
    ['熔星矿脉','#ff996d','熔核','引爆周围敌人'],
    ['冰镜群岛','#74caff','霜眼','冻结敌群 5 秒'],
    ['暮色遗城','#bf9aff','星碑','额外获得一次强化']
  ];
  const parity=Math.floor(seeded(seed+'/terrain')()*2);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const polar=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d});
  const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
  overlay.innerHTML=`<div class="frontier"><canvas></canvas><button class="front-pause">Ⅱ 暂停</button><div class="front-menu"></div></div>`;
  const root=overlay.firstChild,canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  const dialog=root.lastChild,button=root.querySelector('button'),keys=new Set();
  const chunks=new Map(),used=new Map();
  let mode,last=0,w,h,width,height,random,p,time,kills,found,level,xp,next,spawn,elite,freeze,notice,until,
    foes,shots,gems,effects,area,choices,forced,dirty=true;
  const cards=[
    ['星芒分裂','每次攻击额外射出一枚追踪星芒',4,()=>p.split++],
    ['残影爆破','冲刺起点留下延时爆弹，叠加扩大爆炸范围',4,()=>p.bomb++],
    ['卫星环带','增加一颗环绕自身的切割卫星',5,()=>p.orbit++],
    ['聚能风暴','每 5 秒向四周发射一轮穿透弹',4,()=>p.storm++],
    ['回收磁场','拾取半径 +90，恢复 20 生命',4,()=>{p.reach+=90;heal(20)}],
    ['推进增压','移动速度 +8%，冲刺冷却缩短 12%',4,()=>{p.speed*=1.08;p.cool*=.88}],
    ['光子加速','攻击速度 +18%',7,()=>p.rate/=1.18],
    ['核心过载','所有攻击伤害 +25%',Infinity,()=>p.power*=1.25],
    ['星核震裂','立即释放全屏冲击，恢复脉冲与冲刺充能',Infinity,()=>{blast(p,Math.hypot(w,h),180,mint);p.cd=p.skill=0}],
    ['装甲生长','生命上限 +25，恢复 50 生命',Infinity,()=>{p.max+=25;heal(50)}],
    ['脉冲增幅','主动脉冲半径 +35，冷却缩短 12%',6,()=>{p.radius+=35;p.recharge*=.88}]
  ];
  function reset(){
    random=seeded(seed+'/frontier');chunks.clear();used.clear();keys.clear();
    time=kills=found=xp=spawn=freeze=until=forced=0;elite=45;level=1;next=8;
    foes=[];shots=[];gems=[];effects=[];
    p={x:0,y:0,hp:cls.hp,max:cls.hp,speed:cls.speed,rate:cls.rate,power:1,reach:155,
      angle:0,walk:0,dash:0,cd:0,cool:1.65,ifr:0,attack:0,skill:0,recharge:9,radius:300,
      orbit:0,bomb:0,split:0,storm:0,wave:0,levels:cards.map(()=>0)};
    explore();
  }
  // 坐标确定区域内容。仅保留相邻九块，离开后再返回仍是同一地形。
  function explore(){
    const col=Math.round(p.x/size),row=Math.round(p.y/size);
    if(area&&area.col===col&&area.row===row&&chunks.size)return;
    for(const [k,z] of chunks)if(Math.abs(z.col-col)>1||Math.abs(z.row-row)>1)chunks.delete(k);
    for(let i=col-1;i<=col+1;i++)for(let j=row-1;j<=row+1;j++){
      const id=i+','+j;
      if(chunks.has(id))continue;
      const roll=seeded(seed+'/region/'+id),x=i*size,y=j*size;
      // 横纵邻块从不同的场景组抽取，连续行进一定能越过场景边界。
      const type=((i+j+parity)&1)+2*Math.floor(roll()*2);
      const node={x:x+(roll()-.5)*580,y:y+(roll()-.5)*580};
      if(!i&&!j)Object.assign(node,{x:310,y:-95});
      const marks=Array.from({length:36},()=>({x:x+(roll()-.5)*size,y:y+(roll()-.5)*size,r:6+roll()*33,a:roll()*tau}));
      const crystals=[];
      for(let k=0;k<2;k++){
        const center=polar(node,roll()*tau,225+roll()*75);
        for(let q=0;q<3;q++)crystals.push({...polar(center,q*tau/3,72),id:id+'/'+k+'/'+q});
      }
      chunks.set(id,{id,col:i,row:j,x,y,type,node,marks,crystals});
    }
    area=chunks.get(col+','+row);
  }
  function message(text){notice=text;until=time+2.3}
  function heal(n){p.hp=Math.min(p.max,p.hp+n)}
  function ring(o,r,color,life=.38,bomb=false){
    if(effects.length<100)effects.push({x:o.x,y:o.y,r,color,life,left:life,bomb});
  }
  function hurt(e,damage){
    if(e.hp<=0)return;
    e.hp-= damage*p.power;e.flash=.09;
    if(e.hp>0)return;
    kills++;ring(e,e.r*2.3,e.color,.22);
    const value=e.elite?14:2;
    if(gems.length>=180)xp+=gems.shift().value;
    gems.push({x:e.x,y:e.y,value});
    if(e.elite){forced++;heal(20);message('巡猎者击破 · 强化 +1')}
  }
  function blast(o,r,dmg,color){
    ring(o,r,color,.48);
    for(const e of foes)if(dist(o,e)<r+e.r)hurt(e,dmg);
    shots=shots.filter(b=>!b.enemy||dist(o,b)>r);
    sfx('blast',{power:.55,gap:.12});
  }
  // 冲刺击碎晶簇，冲击波逐个引爆邻近晶体。与地标共用限时记录。
  function fracture(o,r){
    for(const z of chunks.values()){
      if(Math.abs(z.x-o.x)>size/2+r+100||Math.abs(z.y-o.y)>size/2+r+100)continue;
      for(const gem of z.crystals){
        if(used.has(gem.id)||dist(o,gem)>r)continue;
        used.set(gem.id,time+30);
        effects.push({...gem,left:.14,life:.14,r:26,color:gold,chain:true});
      }
    }
  }
  function touchNode(){
    for(const z of chunks.values()){
      if((used.get(z.id)||0)>time||dist(p,z.node)>58)continue;
      used.set(z.id,time+90);found++;xp+=4;
      if(z.type===0)heal(p.max*.3);
      if(z.type===1)blast(z.node,530,260,gold);
      if(z.type===2)freeze=time+5;
      if(z.type===3)forced++;
      ring(z.node,140,zones[z.type][1]);message(zones[z.type].slice(2).join(' · '));
      sfx('upgrade',{power:.45});
    }
  }
  function spawnFoe(big){
    const a=random()*tau,point=polar(p,a,Math.min(w*.53/Math.abs(Math.cos(a)),h*.53/Math.abs(Math.sin(a)))+36);
    const type=big?3:random()<.63?0:random()<.5?1:2;
    const hp=[19,13,33,380][type]*(1+time/100)**1.4;
    foes.push({...point,type,elite:big,hp,max:hp,r:[15,11,18,34][type],color:[red,gold,'#c9a4ff','#ff596f'][type],
      speed:Math.min(235,[85,155,70,89][type]+time*.27),timer:1+random(),flash:0,cut:0});
  }
  function shoot(o,a,damage,enemy=false,target=null,pierce=false){
    if(shots.length>=260)return;
    shots.push({x:o.x,y:o.y,a,damage,enemy,target,hit:pierce?new Set():null,life:enemy?3.2:1.1});
  }
  function attack(){
    let target=null,d=cls.range;
    for(const e of foes){
      const gap=dist(p,e)-e.r;
      if(e.hp>0&&gap<=d){d=gap;target=e}
    }
    if(!target)return;
    p.attack=p.rate;p.angle=Math.atan2(target.y-p.y,target.x-p.x);
    if(blade){
      for(const e of foes)if(dist(p,e)<cls.range+e.r)hurt(e,cls.damage);
      ring(p,cls.range,cls.color,.22);
    }
    else shoot(p,p.angle,cls.damage,false,target,mirror);
    for(let i=0;i<p.split;i++)shoot(p,p.angle+(i%2?1:-1)*(.55+.25*i),cls.damage*.6,false,target);
  }
  function damage(n){
    if(p.ifr>0)return;
    p.hp=Math.max(0,p.hp-n);p.ifr=.65;ring(p,64,red);
    sfx('hurt',{power:.5,gap:.2});
  }
  function direction(){
    const held=(a,b)=>Number(keys.has(a)||keys.has(b));
    const x=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),y=held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
    if(x||y)p.walk=Math.atan2(y,x);
    return x||y;
  }
  function move(dt){
    const moving=direction();
    if(p.dash>0){
      const step=Math.min(p.dash,RiftData.combat.dashSpeed[classId]*dt);
      p.dash-=step;Object.assign(p,polar(p,p.dir,step));
      fracture(p,44);
      if(blade)for(const e of foes)if(!e.slashed&&dist(p,e)<e.r+45){hurt(e,cls.dashDamage);e.slashed=true}
    }else if(moving)Object.assign(p,polar(p,p.walk,dt*p.speed));
    explore();touchNode();
  }
  function update(dt){
    time+=dt;spawn-=dt;
    for(const [id,t] of used)if(t<=time)used.delete(id);
    for(const key of ['cd','ifr','skill','attack','wave'])p[key]=Math.max(0,p[key]-dt);
    move(dt);
    if(spawn<=0&&foes.length<115){
      const n=Math.min(115-foes.length,3+Math.floor(time/25));
      for(let i=0;i<n;i++)spawnFoe(false);
      spawn=Math.max(.42,1.45-time*.006);
    }
    if(time>=elite&&foes.length<120){spawnFoe(true);elite+=45;message('巡猎者入侵 · 击破获得强化')}
    if(!p.attack)attack();
    if(p.storm&&!p.wave){
      const n=8+p.storm*4;
      for(let i=0;i<n;i++)shoot(p,i*tau/n,26,false,null,true);
      p.wave=5;
    }
    for(const e of foes){
      if(e.hp<=0)continue;
      e.cut-=dt;e.flash-=dt;
      if(p.orbit&&e.cut<=0&&Math.abs(dist(p,e)-92)<e.r+11)
        for(let j=0;j<p.orbit;j++)if(dist(polar(p,time*3+j*tau/p.orbit,92),e)<e.r+11){hurt(e,31);e.cut=.25;break}
      if(time<freeze||e.hp<=0)continue;
      const a=Math.atan2(p.y-e.y,p.x-e.x),d=dist(p,e);
      if(e.type!==2||d>285){
        const speed=e.elite&&d>480?Math.max(e.speed,p.speed*1.25):e.speed;
        e.x+=Math.cos(a)*speed*dt;e.y+=Math.sin(a)*speed*dt;
      }
      if(e.type>=2&&(e.timer-=dt)<=0){
        const n=e.elite?12:1;
        for(let j=0;j<n;j++)shoot(e,a+j*tau/n,12,true);
        e.timer=e.elite?1.6:2.9;
      }
      if(d<e.r+11)damage(e.elite?28:14);
    }
    for(const b of shots){
      b.life-=dt;
      if(b.target?.hp>0){
        const a=Math.atan2(b.target.y-b.y,b.target.x-b.x)-b.a;
        b.a+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*10);
      }
      const step=(b.enemy?210:710)*dt;
      b.x+=Math.cos(b.a)*step;b.y+=Math.sin(b.a)*step;
      if(b.enemy){if(dist(p,b)<16){damage(b.damage);b.life=0}continue}
      for(const e of foes)if(e.hp>0&&Math.abs(e.x-b.x)<e.r+5&&dist(e,b)<e.r+5&&!b.hit?.has(e)){
        hurt(e,b.damage);b.target=null;
        if(!b.hit){b.life=0;break}
        b.hit.add(e);
      }
    }
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i];
      if((f.left-=dt)>0)continue;
      if(f.bomb)blast(f,f.r,95,gold);
      if(f.chain){blast(f,155,65,gold);fracture(f,155)}
    }
    effects=effects.filter(f=>f.left>0);
    foes=foes.filter(e=>e.hp>0&&dist(p,e)<1900);
    shots=shots.filter(b=>b.life>0);
    gems=gems.filter(g=>{
      const d=dist(p,g);
      if(d<21){xp+=g.value;return false}
      if(d<p.reach){const t=Math.min(1,dt*10);g.x+=(p.x-g.x)*t;g.y+=(p.y-g.y)*t}
      return d<1900;
    });
    if(p.hp<=0)return show('over');
    if(xp>=next||forced){
      if(forced)forced--;else {xp-=next;level++;next=Math.min(90,next+4)}
      show('upgrade');
    }
  }

  function circle(o,r,color,fill=false,start=0,end=tau){
    ctx.beginPath();ctx.arc(o.x,o.y,r,start,end);
    if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.stroke()}
  }
  function shape(o,r,n,a,color,fill){
    ctx.beginPath();
    for(let i=0;i<n;i++){
      const t=a+tau*i/n;
      ctx.lineTo(o.x+r*Math.cos(t),o.y+r*Math.sin(t));
    }
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=color;ctx.stroke();
  }
  function label(text,x,y,color='#ebfcff',font=15,align='center'){
    ctx.fillStyle=color;ctx.font='600 '+font+'px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign=align;ctx.fillText(text,x,y);
  }
  function rect(x,y,width,height,color){ctx.fillStyle=color;ctx.fillRect(x,y,width,height)}
  function landscape(z){
    const {type,node,marks}=z,[name,c,title]=zones[type];
    if(Math.abs(p.x-z.x)>w/2+size*.75||Math.abs(p.y-z.y)>h/2+size*.75)return;
    const light=ctx.createRadialGradient(z.x,z.y,0,z.x,z.y,size*.72);
    light.addColorStop(0,c+'2e');light.addColorStop(1,c+'00');
    rect(z.x-820,z.y-820,1640,1640,light);
    for(const m of marks){
      if(Math.abs(m.x-p.x)>w/2+120||Math.abs(m.y-p.y)>h/2+120)continue;
      ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.a);
      const origin={x:0,y:0};
      if(type===0){
        for(let i=0;i<5;i++){
          ctx.rotate(tau/5);ctx.beginPath();ctx.ellipse(0,m.r,.32*m.r,m.r,0,0,tau);
          ctx.strokeStyle=c+'30';ctx.stroke();ctx.fillStyle=c+'09';ctx.fill();
        }
      }else if(type===1){
        shape(origin,m.r,6,0,c+'37','#180f1c70');
        shape(origin,m.r*.62,6,0,c+'4e',c+'0b');
        rect(-1,-m.r*1.6,2,m.r*1.8,c+'60');
      }else if(type===2){
        ctx.scale(.55,1.55);shape(origin,m.r,4,0,c+'48',c+'12');
        shape(origin,m.r*.63,3,1.57,c+'37',c+'12');
      }else{
        ctx.strokeStyle=c+'3a';ctx.strokeRect(-m.r,-m.r,m.r*2,m.r*2);
        circle(origin,m.r*.8,c+'40',false,0,4.7);
        rect(0,0,2,m.r*2,c+'48');
      }
      ctx.restore();
    }
    for(const gem of z.crystals)if(!used.has(gem.id)){
      circle(gem,18,'#ffd68b55',false,time,time+4.7);
      shape(gem,12,4,Math.PI/4,gold,'#654025');
      shape(gem,7,4,time,gold,gold);
    }
    const wait=(used.get(z.id)||0)-time;
    ctx.lineWidth=2;
    for(let i=0;i<3;i++){
      const a=time*.45+tau*i/3;
      circle(node,54,c+'aa',false,a,a+1.65);
      circle(node,65,c+'45',false,-a,-a+1.35);
    }
    if(wait>0)label(Math.ceil(wait)+'s',node.x,node.y+6,c);
    else{
      shape(node,37,4,time*.5,c,c+'22');shape(node,21,4,-time*.5,'#ffffff',c);
      circle(node,7,'#ffffff',true);label(title,node.x,node.y+88,c,17);
    }
    ctx.lineWidth=1;
  }
  function draw(){
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    rect(0,0,w,h,'#060f1d');
    ctx.save();ctx.translate(w/2-p.x,h/2-p.y);
    ctx.lineWidth=1;
    for(const z of chunks.values())landscape(z);
    for(let x=Math.floor((p.x-w/2)/80)*80;x<p.x+w/2;x+=80)
      for(let y=Math.floor((p.y-h/2)/80)*80;y<p.y+h/2;y+=80){
        rect(x-3,y,7,1,'#aedef929');rect(x,y-3,1,7,'#aedef929');
        rect(x+Math.sin(y*3)*32,y+Math.cos(x)*32,1.8,1.8,'#c7efff66');
      }
    for(const g of gems)shape(g,g.value>2?10:5,4,0,'#d5fff9',g.value>2?gold:mint);
    for(const f of effects){
      ctx.globalAlpha=f.bomb?1:f.left/f.life;
      ctx.lineWidth=3;
      circle(f,f.r*(f.bomb?f.left/f.life:1-(f.left/f.life)**3),f.color);
      if(f.bomb)circle(f,9,gold,true);
    }
    ctx.globalAlpha=1;
    for(const e of foes){
      const c=freeze>time?'#75e8ff':e.color,a=Math.atan2(p.y-e.y,p.x-e.x);
      ctx.lineWidth=2;shape(e,e.r,[4,3,6,8][e.type],a,c,e.flash>0?'#ffffff':'#261728');
      shape(e,e.r*.55,3,a,c,c+'78');
      if(e.elite){shape(e,43,4,time,c,c+'11');rect(e.x-40,e.y-53,80*e.hp/e.max,4,c)}
    }
    for(const b of shots){
      const c=b.enemy?red:cls.color;
      ctx.strokeStyle=c;ctx.lineWidth=b.enemy?4:3;
      ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-Math.cos(b.a)*15,b.y-Math.sin(b.a)*15);ctx.stroke();
      circle(b,b.enemy?5:3,'#fff',true);
    }
    ctx.lineWidth=2;
    for(let i=0;i<p.orbit;i++)shape(polar(p,time*3+i*tau/p.orbit,92),11,4,time*5,'#fff',gold);
    const c=cls.color,a=p.dash?p.dir:p.angle;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(a);
    ctx.beginPath();ctx.moveTo(35,0);ctx.lineTo(-23,-19);ctx.lineTo(-12,0);ctx.lineTo(-23,19);
    ctx.closePath();ctx.fillStyle=c+'55';ctx.fill();ctx.strokeStyle=c;ctx.stroke();
    rect(p.dash?-125:-32,-2,p.dash?110:17,4,c);ctx.restore();
    circle(p,11,'#091525',true);circle(p,11,c);circle(p,5,'#fff',true);
    for(let i=0;i<3;i++)circle(p,16,c,false,time*2+i*tau/3,time*2+i*tau/3+1.35);
    if(p.ifr>0)circle(p,34,'#ffffffaa');
    rect(p.x-23,p.y+32,46,3,'#355261');rect(p.x-23,p.y+32,46*(1-p.cd/p.cool),3,mint);
    ctx.restore();
    // 局部雷达只标注尚可使用的地标，朝上为北。
    const map={x:w-92,y:h-92};
    circle(map,70,'#03101de0',true);circle(map,70,'#86d4eb65');circle(map,35,'#86d4eb30');
    for(const z of chunks.values()){
      const dot={x:map.x+(z.node.x-p.x)*.043,y:map.y+(z.node.y-p.y)*.043};
      if(dist(dot,map)<66&&!(used.get(z.id)>time))shape(dot,5,4,0,'#fff',zones[z.type][1]);
    }
    circle(map,4,'#fff',true);
    rect(16,16,252,96,'#061320d9');rect(16,16,3,96,zones[area.type][1]);
    label(zones[area.type][0]+'   /   '+area.id,32,43,zones[area.type][1],18,'left');
    label('LV '+level+'     '+Math.ceil(p.hp)+' / '+p.max+' HP',32,69,'#eaffff',15,'left');
    rect(32,79,215,7,'#304657');rect(32,79,215*p.hp/p.max,7,mint);
    rect(32,93,215,4,'#304657');rect(32,93,215*Math.min(1,xp/next),4,gold);
    label(clock(time)+'     击破 '+kills+'     探索 '+found,w/2,40,'#effaff',18);
    if(time<until)label(notice,w/2,83,gold,17);
    label(bindingLabel('dash')+'  冲刺 '+(p.cd?p.cd.toFixed(1):'就绪')+'      '+bindingLabel('skill')+'  脉冲 '+(p.skill?p.skill.toFixed(1):'就绪'),w/2,h-31,mint,16);
  }

  function show(nextMode){
    mode=nextMode;dirty=true;last=0;
    button.hidden=mode!=='play';dialog.hidden=mode==='play';
    if(mode==='play'){dialog.replaceChildren();return}
    const start=mode==='start',up=mode==='upgrade',paused=mode==='pause';
    if(!up)keys.clear();
    if(up){
      const pool=cards.map((_,i)=>i).filter(i=>p.levels[i]<cards[i][2]);
      choices=Array.from({length:3},()=>pool.splice(Math.floor(random()*pool.length),1)[0]);
    }
    const heading=start?'无尽边境':up?'选择强化':paused?'探索暂停':'信号中断';
    const stats=clock(time)+'　击破 '+kills+'　激活地标 '+found+'　LV '+level;
    dialog.innerHTML=`<section><small>∞　FRONTIER　 /　 DEMO</small><h2>${heading}</h2>
      <p>${start?cls.name+' · 独立试装　自动攻击，拾取晶体升级。每 45 秒有巡猎者入侵。':stats}</p>
      ${start?`<div class="front-legend">${zones.map(([n,c,t,d])=>`<div style="--zone:${c}"><b>◇ ${n} · ${t}</b>${d}</div>`).join('')}</div>
      <p>冲刺撞碎金色晶簇可连锁引爆。跟随雷达靠近地标，激活后 90 秒恢复。<br>${['up','left','down','right'].map(bindingLabel).join(' / ')} 移动　${bindingLabel('dash')} 冲刺　${bindingLabel('skill')} 震荡清弹　${bindingLabel('pause')} 暂停</p>
      <p>仅使用当前职业的基础属性与试玩攻击。局内强化独立，不写入远征进度。</p>` : ''}
      ${up?`<div class="front-cards" role="group">${choices.map((i,j)=>`<button data-idx="${j}"><small>${bindingLabel('pick'+(j+1))}　/　LV ${p.levels[i]+1}</small><b>${cards[i][0]}</b>${cards[i][1]}</button>`).join('')}</div><button class="front-back">返回主页</button>`:
      `<button class="primary">${paused?'继续探索':start?'启程 ↗':'再次出发'}</button> <button class="front-back">返回主页</button>`}</section>`;
    if(up)dialog.querySelectorAll('[data-idx]').forEach((b,j)=>b.onclick=()=>pick(j));
    else{
      dialog.querySelector('.primary').onclick=()=>{if(mode==='over')reset();show('play')};
    }
    dialog.querySelector('.front-back').onclick=exit;
  }
  function pick(j){
    const i=choices[j];p.levels[i]++;cards[i][3]();sfx('upgrade');show('play');
  }
  function pause(){keys.clear();if(mode==='play')show('pause')}
  function key(code,down,repeat){
    if(!code)return false;
    if(!down){keys.delete(code);return true}
    if(repeat)return true;
    if(code==='KeyM'){toggleSound();return true}
    if(code==='Escape'){
      if(mode==='play')pause();
      else if(mode==='pause')show('play');
      else if(mode!=='upgrade')exit();
      return true;
    }
    if(mode==='upgrade'&&/^Digit[123]$/.test(code))pick(+code.at(-1)-1);
    else if(mode==='play'){
      keys.add(code);
      if(code==='Space'&&!p.cd){
        direction();
        p.cd=p.cool;p.dir=p.walk;p.dash=mirror?170:250;p.ifr=Math.max(p.ifr,.26);
        for(const e of foes)e.slashed=false;
        if(p.bomb)ring(p,115+45*p.bomb,gold,.55,true);
        sfx('dash');
      }
      if(code==='KeyJ'&&!p.skill){p.skill=p.recharge;blast(p,p.radius,110,mint)}
    }else return false;
    return true;
  }
  function frame(now){
    if(canvas.clientWidth!==width||canvas.clientHeight!==height){
      const cw=canvas.clientWidth,ch=canvas.clientHeight;
      if(!cw||!ch)return;
      width=cw;height=ch;
      const scale=Math.min(1,1920/cw,1080/ch);
      canvas.width=Math.round(cw*scale);canvas.height=Math.round(ch*scale);
      const zoom=Math.min(cw/1050,ch/660);
      w=cw/zoom;h=ch/zoom;dirty=true;
    }
    if(mode!=='play'&&!dirty)return;
    let dt=last?Math.min(.08,(now-last)/1000):0;last=now;
    while(mode==='play'&&dt>0){const step=Math.min(dt,1/60);update(step);dt-=step}
    draw();dirty=false;
  }
  button.onclick=pause;
  reset();show('start');
  return {frame,key,pause};
};