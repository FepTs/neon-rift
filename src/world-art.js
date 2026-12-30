/* All art uses its own deterministic hash. Never consumes the combat RNG. */
window.RiftArt = (() => {
  'use strict';
  const TAU=Math.PI*2,cache=new Map();
  const themes=[
    {name:'星港遗址',sub:'THE LAST LIGHT',ink:'#081a25',edge:'#70dfd7',haze:'#184d5c'},
    {name:'紫晶圣所',sub:'CHAMBER OF ECHOES',ink:'#151228',edge:'#b7a1ff',haze:'#3c285e'},
    {name:'沉没天穹',sub:'BENEATH THE SKY',ink:'#081a2b',edge:'#71c8ff',haze:'#16425e'},
    {name:'熔星铸庭',sub:'THE DYING SUN',ink:'#24161d',edge:'#efad78',haze:'#542734'},
    {name:'终焉王座',sub:'NO STAR RETURNS',ink:'#210e21',edge:'#ed82b8',haze:'#4d1d47'}
  ];
  let quality='auto',cost=0,menuThemeIndex=-1;
  const menuThemes=[themes[0],themes[4],themes[1],themes[2],themes[3]];
  function chooseMenuTheme(){const previous=menuThemeIndex;let next=Math.floor(Math.random()*(menuThemes.length-(previous<0?0:1)));if(previous>=0&&next>=previous)next++;menuThemeIndex=next;return menuThemes[next].name;}
  try{const value=localStorage.getItem('neon-rift-graphics');if(['auto','low','high'].includes(value))quality=value;}catch(_){}
  function setQuality(value){if(['auto','low','high'].includes(value)){quality=value;try{localStorage.setItem('neon-rift-graphics',value);}catch(_){}}}
  const detail=()=>quality==='low'?.5:quality==='high'?1:cost>10?.5:.75;
  // Precomputed flow lines + a small, capped-rate animated canvas. No combat RNG.
  const flow=(()=>{
    let seed=Date.now()>>>0;
    const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
    const paths=Array.from({length:168},(_,i)=>{
      const phase=random()*Math.PI*2,start=300+random()*260,twist=1.4+random()*1.4,points=new Float32Array(256);
      for(let j=0;j<128;j++){const f=j/127,r=start*(1-f)+24,a=phase+f*twist;points[j*2]=965+Math.cos(a)*r*1.25+Math.sin(f*8+phase)*16;points[j*2+1]=425+Math.sin(a)*r*.64;}
      return {points,offset:random()*128,speed:7+random()*15,layer:i%3};
    });
    const stars=Array.from({length:80},()=>({x:random()*1440,y:random()*900,depth:.3+random(),phase:random()*6}));
    const surface=document.createElement('canvas');surface.width=960;surface.height=600;const g=surface.getContext('2d');
    const spark=document.createElement('canvas');spark.width=spark.height=32;const sg=spark.getContext('2d'),light=sg.createRadialGradient(16,16,0,16,16,16);light.addColorStop(0,'#e8ffffc0');light.addColorStop(.15,'#91e6df50');light.addColorStop(1,'#91e6df00');sg.fillStyle=light;sg.fillRect(0,0,32,32);
    let pointerX=0,pointerY=0,parallaxX=0,parallaxY=0;
    addEventListener('pointermove',e=>{pointerX=(e.clientX/Math.max(1,innerWidth)-.5)*26;pointerY=(e.clientY/Math.max(1,innerHeight)-.5)*18;},{passive:true});
    let last=-Infinity,lastKey='',frames=0,count=0,targetFps=60;
    const heads=new Float32Array(paths.length*2);
    const point=(p,f,axis)=>{const j=Math.min(126,Math.floor(f)),mix=f-j;return p.points[j*2+axis]+(p.points[(j+1)*2+axis]-p.points[j*2+axis])*mix;};
    function draw(c,t,T,menu,budget){
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,rate=quality==='low'?30:60,key=T.name+menu+budget+reduced;
      targetFps=reduced?0:rate;
      const renderTime=reduced?0:t;
      if(key!==lastKey||Math.abs(renderTime-last)>=1/rate-.001){
        const step=Number.isFinite(last)?Math.min(.1,Math.abs(renderTime-last)):1/60;
        last=renderTime;lastKey=key;frames++;count=menu?Math.round(paths.length*budget):0;
        g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,960,600);g.scale(2/3,2/3);g.lineCap='round';
        const time=reduced?0:t;
        if(menu&&!reduced){const blend=1-Math.exp(-5*step);parallaxX+=(pointerX-parallaxX)*blend;parallaxY+=(pointerY-parallaxY)*blend;g.translate(parallaxX,parallaxY);}
        for(let i=0;i<count;i++){const p=paths[i],head=(p.offset+time*p.speed)%127;heads[i*2]=point(p,head,0);heads[i*2+1]=point(p,head,1);}
        // Each layer is one path and one stroke, rather than per-particle shadows.
        for(let layer=0;layer<3;layer++){
          g.beginPath();g.strokeStyle=[T.edge,'#958ce7','#addad9'][layer];g.globalAlpha=[.32,.21,.13][layer];g.lineWidth=[1.2,1,2.5][layer];
          for(let i=0;i<count;i++){const p=paths[i];if(p.layer!==layer)continue;const head=(p.offset+time*p.speed)%127,tail=Math.max(0,head-12);g.moveTo(point(p,tail,0),point(p,tail,1));for(let j=Math.ceil(tail);j<=Math.floor(head);j++)g.lineTo(p.points[j*2],p.points[j*2+1]);g.lineTo(heads[i*2],heads[i*2+1]);}
          g.stroke();
        }
        g.fillStyle=T.edge;g.globalAlpha=.58;g.beginPath();
        for(let i=0;i<count;i++){const x=heads[i*2],y=heads[i*2+1];g.moveTo(x+1.2,y);g.arc(x,y,1.2,0,Math.PI*2);}g.fill();
        g.globalAlpha=.6;for(let i=0;i<count;i+=7)g.drawImage(spark,heads[i*2]-9,heads[i*2+1]-9,18,18);
        g.globalAlpha=.3;g.fillStyle='#acd5e2';
        for(let i=0;i<(menu?60:20);i++){const p=stars[i],x=(p.x+time*p.depth*9)%1440,y=(p.y-time*p.depth*4+9000)%900;g.fillRect(x,y,p.depth>1?1.6:1,p.depth>1?1.6:1);}
        // Quiet scan sweeps give the void depth, while the left stays readable.
        if(menu){g.globalAlpha=.06;g.strokeStyle=T.edge;g.lineWidth=1;for(let i=0;i<3;i++){g.beginPath();g.ellipse(965,425,260+i*75,140+i*45,-.22+Math.sin(time*.03)*.04,time*.04+i*2,time*.04+i*2+.6);g.stroke();}}
        g.globalAlpha=1;
      }
      c.drawImage(surface,0,0,1440,900);
    }
    return {draw,get stats(){return {streams:count,updates:frames,width:960,height:600,targetFps};}};
  })();
  const poly=(c,x,y,r,n,a=0)=>{c.beginPath();for(let i=0;i<n;i++){const q=a+i*TAU/n;c.lineTo(x+Math.cos(q)*r,y+Math.sin(q)*r);}c.closePath();};
  const line=(c,x,y,X,Y)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();};
  function image(key,w,h,paint){
    if(cache.has(key))return cache.get(key);
    const s=document.createElement('canvas');s.width=w;s.height=h;paint(s.getContext('2d'));cache.set(key,s);
    if(cache.size>6)cache.delete(cache.keys().next().value);return s;
  }
  function theme(sector=1,boss=false){return themes[boss?4:Math.floor((sector-1)/2)%4];}
  function sky(c,t,sector,boss,menu,width,height){
    const T=menu?menuThemes[Math.max(0,menuThemeIndex)]:theme(sector,boss),base=image('void:'+T.name,1440,900,g=>{
      g.fillStyle='#030811';g.fillRect(0,0,1440,900);
      const neb=g.createRadialGradient(965,430,20,965,430,650);neb.addColorStop(0,T.haze+'70');neb.addColorStop(.5,T.haze+'20');neb.addColorStop(1,'#03081100');g.fillStyle=neb;g.fillRect(0,0,1440,900);
    });
    c.save();const fit=Math.max(width/1440,height/900);c.translate((width-1440*fit)/2,(height-900*fit)/2);c.scale(fit,fit);c.drawImage(base,0,0);
    flow.draw(c,t,T,menu,detail());c.restore();
  }
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const rich=()=>!reduce.matches&&detail()>.5;
  const ink='#080f1e',white='#ecffff';
  const hash=i=>{const v=Math.sin(421.13*i+3.7)*13241.31;return v-Math.floor(v)};
  function surface(w,h,paint){
    const s=document.createElement('canvas');s.width=w;s.height=h;
    paint(s.getContext('2d'));return s;
  }
  function path(c,p,fill,edge,width=1){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
  }
  function arc(c,r,color,width=1,a=0,b=TAU){
    c.beginPath();c.arc(0,0,r,a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function ticks(c,r,n,len,color){
    c.save();c.beginPath();
    for(let i=0;i<n;i++){
      c.moveTo(r,0);c.lineTo(r+(i%5?len*.35:len),0);c.rotate(TAU/n);
    }
    c.strokeStyle=color;c.lineWidth=1;c.stroke();c.restore();
  }

  // 单张甲板缓存，无论经过多少关都不保留上一张。缩圈时按可用高度裁切。
  let deck,deckKey;
  function paintDeck(c,b,T,sector,boss){
    const h=b.bottom-b.top,y=b.top+h/2,edge=T.edge;
    const kind=boss?4:Math.floor((sector-1)/2)%4;
    c.fillStyle='#030711';c.fillRect(42,b.bottom,1356,15);
    c.save();c.beginPath();c.rect(30,b.top,1380,h);c.clip();
    c.fillStyle=T.ink;c.fillRect(30,b.top,1380,h);
    c.translate(720,y);
    glow(c,0,0,670,T.haze+'85');
    c.fillStyle='#02091770';c.fillRect(-690,-h/2,1380,h);
    for(let i=0;i<820;i++){
      c.fillStyle=i%6?'#cbebff26':edge+'44';c.fillRect(hash(i)*1380-690,(hash(i+6)-.5)*h,1.25,1.25);
    }
    // 独立的地面图腾，中心让给角色和弹幕。
    c.save();
    if(kind===0){
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        for(const x of [312,337,483,496]){
          path(c,[x,-350,x,-122,x-57,-65,x-57,65,x,122,x,350],null,edge+'22');
        }
        for(let j=0;j<32;j++){
          c.fillStyle=edge+(j%4?'23':'50');c.fillRect(313,j*20-310,j%4?6:15,2);
        }
        for(let j=-1;j<=1;j++)
          path(c,[356+j*23,-16,340+j*23,0,356+j*23,16],null,edge+'44',4);
        c.restore();
      }
      ticks(c,212,120,14,edge+'47');
      for(const r of [74,80,173,207,229])arc(c,r,edge+'2a');
      for(let i=0;i<6;i++){
        c.rotate(TAU/6);
        path(c,[85,-44,160,-87,160,87,85,44,117,0],edge+'06',edge+'24');
      }
    }else if(kind===1){
      for(let i=0;i<12;i++){
        c.rotate(TAU/12);
        path(c,[59,0,167,43,336,0,167,-43],edge+'08',edge+'39');
        path(c,[59,0,167,-43,136,0,336,0],null,edge+'30');
        path(c,[188,45,399,107,186,57],edge+'1a');
      }
    }else if(kind===2){
      c.rotate(-.16);glow(c,0,0,207,'#18a4d93c');
      arc(c,155,edge+'4a',3);
      c.scale(1,.36);
      for(let i=0;i<11;i++)arc(c,197+i*i*4,edge+'2a',i%3?2:6);
      ticks(c,575,200,33,edge+'60');
    }else if(kind===3){
      glow(c,0,0,320,'#f968264c');
      for(let i=0;i<16;i++){
        c.rotate(TAU/16);
        path(c,[82,0,191,-48,329,-44,208,13,102,19],ink+'88',edge+'39');
        path(c,[84,0,191,-48,329,-44],null,'#ff8d424a',2);
        path(c,[116,-2,212,-30,171,-11],edge+'25');
      }
    }else{
      glow(c,0,0,360,'#db237452');
      c.fillStyle='#0d0a1c';c.beginPath();c.arc(0,0,118,0,TAU);c.fill();
      for(const r of [117,121,145,224,231])arc(c,r,edge+'50',1.5);
      ticks(c,126,120,16,edge+'50');
      for(let i=0;i<12;i++){
        c.rotate(TAU/12);
        path(c,[147,0,215,39,i%3?270:478,0,215,-39],edge+'0a',edge+'39');
        path(c,[147,0,215,12,245,0,215,-12],edge+'1c');
      }
    }
    c.restore();
    // 角部装甲与轨道灯。仅在边缘使用较亮的颜色。
    for(const sx of [-1,1])for(const sy of [-1,1]){
      c.save();c.scale(sx,sy);c.translate(-690,-h/2);
      path(c,[0,0,505,0,474,11,197,11,171,26,74,26,28,72,28,180,0,210],ink,edge+'62');
      path(c,[7,7,131,7,80,16,16,80],edge+'22',edge+'75');
      for(let i=0;i<11;i++){
        c.fillStyle=edge+'80';c.fillRect(11,85+i*8,7,3);
      }
      glow(c,146,9,75,edge+'32');c.fillStyle=edge;c.fillRect(96,6,100,2);
      c.restore();
    }
    c.fillStyle=edge+'76';c.font='bold 13px Consolas,monospace';
    c.textAlign='center';c.fillText('NR   /   '+String(sector).padStart(2,'0')+'    ·    '+T.sub,0,h/2-14);
    c.restore();
  }
  function floor(c,b,t,sector,boss){
    const key=sector+'/'+boss+'/'+b.top+'/'+b.bottom,T=theme(sector,boss);
    if(key!==deckKey){
      deck=surface(1440,900,g=>paintDeck(g,b,T,sector,boss));deckKey=key;
    }
    c.drawImage(deck,0,0);
    if(!rich())return;
    c.save();c.translate(720,(b.top+b.bottom)/2);
    const r=Math.min(246,(b.bottom-b.top)*.43);
    for(let i=0;i<4;i++){
      const a=t*.13+i*TAU/4;
      arc(c,r,T.edge+'32',2,a,a+.55);arc(c,r-7,T.edge+'4a',1,-a,-a+.18);
    }
    c.restore();
  }

  function paintBoss(c,e,t){
    const color=e.slow>0?'#6ccfff':e.color,r=e.r;
    c.save();c.shadowBlur=0;c.fillStyle='#00000060';c.beginPath();c.ellipse(e.x+3,e.y+r*.6,r*1.13,r*.65,0,0,TAU);c.fill();
    c.translate(e.x,e.y);c.rotate(e.colossus?0:t*.04);c.strokeStyle=color;c.lineWidth=2;c.fillStyle=e.flash>0?'#eaffff':'#13202e';
    if(e.colossus){
      // 认证中枢：冠冕、面甲和展开的多代阵列，保持固定朝向便于读取预警。
      const light=e.flash>0?'#ffffff':color,plate=e.flash>0?'#fff5fa':'#273047';
      c.lineJoin='round';c.lineWidth=2;
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        c.fillStyle='#101a2e';c.strokeStyle='#866580';c.beginPath();c.moveTo(r*.26,-r*.57);c.lineTo(r*.82,-r*.82);c.lineTo(r*1.12,-r*.53);c.lineTo(r*.94,r*.48);c.lineTo(r*.45,r*.78);c.lineTo(r*.35,r*.28);c.closePath();c.fill();c.stroke();
        c.fillStyle=plate;c.strokeStyle=light;c.beginPath();c.moveTo(r*.46,-r*.48);c.lineTo(r*.91,-r*.65);c.lineTo(r*.79,-r*.17);c.lineTo(r*.48,r*.02);c.closePath();c.fill();c.stroke();
        c.fillStyle='#34364d';c.strokeStyle='#b18b9d';c.beginPath();c.moveTo(r*.49,r*.08);c.lineTo(r*.86,-r*.05);c.lineTo(r*.79,r*.48);c.lineTo(r*.47,r*.63);c.closePath();c.fill();c.stroke();
        c.strokeStyle='#ffb7d0';c.lineWidth=1.4;line(c,r*.56,-r*.37,r*.78,-r*.46);line(c,r*.56,r*.24,r*.76,r*.14);
        for(let i=0;i<3;i++){const y=(-.35+i*.25)*r;c.fillStyle=i===1?'#ffe3d2':light;poly(c,r*.72,y,r*.035,4,0);c.fill();}
        c.restore();
      }
      c.fillStyle='#141a2f';c.strokeStyle='#bd91aa';c.lineWidth=2.2;c.beginPath();c.moveTo(0,-r*.94);c.lineTo(r*.5,-r*.52);c.lineTo(r*.42,r*.44);c.lineTo(0,r*.88);c.lineTo(-r*.42,r*.44);c.lineTo(-r*.5,-r*.52);c.closePath();c.fill();c.stroke();
      c.fillStyle='#414053';c.strokeStyle=light;c.beginPath();c.moveTo(-r*.49,-r*.57);c.lineTo(-r*.35,-r*.93);c.lineTo(-r*.2,-r*.69);c.lineTo(0,-r*1.04);c.lineTo(r*.2,-r*.69);c.lineTo(r*.35,-r*.93);c.lineTo(r*.49,-r*.57);c.lineTo(0,-r*.4);c.closePath();c.fill();c.stroke();
      c.fillStyle='#1b263b';c.strokeStyle='#e6b4cc';c.beginPath();c.moveTo(-r*.34,-r*.38);c.lineTo(0,-r*.53);c.lineTo(r*.34,-r*.38);c.lineTo(r*.3,r*.14);c.lineTo(0,r*.37);c.lineTo(-r*.3,r*.14);c.closePath();c.fill();c.stroke();
      c.fillStyle=light;c.beginPath();c.moveTo(-r*.28,-r*.22);c.lineTo(0,-r*.12);c.lineTo(r*.28,-r*.22);c.lineTo(r*.2,-r*.04);c.lineTo(0,r*.04);c.lineTo(-r*.2,-r*.04);c.closePath();c.fill();
      c.strokeStyle='#fff0f9';c.lineWidth=1.5;line(c,-r*.2,-r*.17,0,-r*.1);line(c,0,-r*.1,r*.2,-r*.17);
      c.fillStyle='#35243e';c.strokeStyle=light;c.beginPath();c.moveTo(-r*.22,r*.4);c.lineTo(0,r*.27);c.lineTo(r*.22,r*.4);c.lineTo(0,r*.7);c.closePath();c.fill();c.stroke();
      c.fillStyle='#ffe5f1';poly(c,0,r*.47,r*.105,4,Math.PI/4);c.fill();
      c.strokeStyle='#f9bfd4';c.globalAlpha=.55;c.lineWidth=1;for(const side of [-1,1]){line(c,side*r*.25,r*.48,side*r*.41,r*.68);line(c,side*r*.15,-r*.65,side*r*.15,-r*.85);}c.globalAlpha=1;
    }else{
      for(let i=0;i<6;i++){
        c.save();c.rotate(i*TAU/6);c.beginPath();c.moveTo(r*.46,-r*.21);c.lineTo(r*.94,-r*.36);c.lineTo(r*1.08,-r*.13);c.lineTo(r*.92,r*.22);c.lineTo(r*.55,r*.18);c.closePath();c.fillStyle=e.flash>0?'#fff':i%2?'#413247':'#253248';c.fill();c.stroke();c.strokeStyle=color+'70';line(c,r*.65,-r*.09,r*.94,-r*.13);c.restore();
      }
      poly(c,0,0,r*.64,6,Math.PI/6);c.fillStyle='#0b1123';c.fill();c.stroke();poly(c,0,0,r*.43,6,-t*.12);c.stroke();
      const gl=c.createRadialGradient(0,0,2,0,0,r*.4);gl.addColorStop(0,'#fff0ff');gl.addColorStop(.23,color);gl.addColorStop(1,color+'00');c.fillStyle=gl;c.fillRect(-r*.4,-r*.4,r*.8,r*.8);
      c.fillStyle='#fce8ff';poly(c,0,0,r*.16,4,Math.PI/4);c.fill();c.strokeStyle='#fbd8ef';c.lineWidth=2;arc(c,r*.28,'#fbd8ef',2);
      for(let i=0;i<3;i++){c.save();c.rotate(i*TAU/3);c.strokeStyle=color+'a0';c.lineWidth=2;line(c,r*.85,0,r*1.28,0);c.fillStyle=color;poly(c,r*1.3,0,5,3,0);c.fill();c.restore();}
    }
    c.restore();
  }
  // 终焉首领朝向固定，特写时直接绘制，常规战斗复用纹理。
  const bossSprites=new Map();
  function boss(c,e,t,reveal){
    if(!e.colossus||reveal){paintBoss(c,e,t);return}
    const key=[e.r,e.color,e.flash>0,e.slow>0].join(':');
    let sprite=bossSprites.get(key);
    const size=Math.ceil((e.r+48)*2);
    if(!sprite){
      sprite=surface(Math.ceil(size*1.5),Math.ceil(size*1.5),g=>{
        g.scale(1.5,1.5);g.translate(size/2,size/2);
        paintBoss(g,{...e,x:0,y:0},0);
      });
      if(bossSprites.size>=8)bossSprites.delete(bossSprites.keys().next().value);
      bossSprites.set(key,sprite);
    }
    c.save();c.shadowBlur=0;c.translate(e.x,e.y);
    c.drawImage(sprite,-size/2,-size/2,size,size);c.restore();
  }

  // 用统一的 100 单位直径绘制切面装甲。缓存仅包含静态部件，朝向、盾与锁定状态逐帧读取。
  const sprites=new Map();
  function shell(c,type,color,flash){
    const steel=flash?'#fffafa':'#35435e',face=flash?white:color,shade=flash?'#b7c8dc':'#152135';
    c.lineJoin='round';c.lineCap='round';
    const plate=(pts,fill=steel,edge=face,w=4)=>path(c,pts,fill,edge,w);
    const strip=(pts,w=4,tint=face)=>path(c,pts,null,tint,w);
    function pair(draw){draw();c.save();c.scale(1,-1);draw();c.restore()}
    function repeat(n,draw){c.save();for(let i=0;i<n;i++){draw();c.rotate(TAU/n)}c.restore()}
    function lens(r){
      plate([-r,0,0,-r,r,0,0,r],ink,face,5);
      plate([-r*.56,0,0,-r*.56,r*.56,0,0,r*.56],white,null);
    }
    glow(c,0,0,72,color+'43');
    switch(type){
      case 'dummy':
        arc(c,44,face,4);arc(c,31,shade,9);arc(c,17,face,5);
        repeat(4,()=>strip([34,0,50,0],6,white));
        plate([-9,0,0,-9,9,0,0,9],face,null);break;
      case 'mini':
        plate([-38,-39,55,0,-38,39,-15,0],face,white,4);
        plate([-24,-17,21,0,-24,17],ink,null);break;
      case 'seeker':
        pair(()=>{
          plate([-55,-48,11,-30,54,0,-16,0],shade);
          plate([-55,-48,11,-30,23,-14],face,null);
          strip([-43,-10,-19,-3],6);
        });
        plate([-25,0,0,-19,41,0,0,19],face,null);strip([-5,0,17,0],7,white);break;
      case 'splitter':
        pair(()=>{
          plate([-47,-5,-28,-40,3,-52,48,-15,31,-5],shade);
          plate([-28,-40,3,-52,24,-28,-12,-16],steel,null);
          strip([-12,-24,5,-14,18,-23],6,white);
        });break;
      case 'shooter':
        pair(()=>{
          plate([-44,-18,-20,-49,13,-42,42,-26,3,-8],shade);
          plate([-20,-49,13,-42,-9,-23],face,null);
          strip([5,-15,47,-24],7);
        });
        plate([-29,0,0,-24,35,-7,51,0,35,7,0,24],ink);lens(15);break;
      case 'sniper':
        pair(()=>{
          plate([-56,-32,-3,-39,32,-18,67,-12,-20,-9],shade);
          strip([-35,-30,-9,-29,14,-19],5,white);
        });
        strip([-28,0,67,0],5);lens(22);break;
      case 'turret':
        repeat(4,()=>{
          plate([22,24,24,-24,49,-36,49,36],shade);
          strip([40,-18,40,18],6);
        });
        arc(c,29,face,9);plate([1,-13,57,-13,57,13,1,13],steel);
        strip([22,0,54,0],5,white);lens(18);break;
      case 'brute':
      case 'charger':{
        const heavy=type==='brute';
        plate([-49,0,-27,-33,20,-32,47,0,20,32,-27,33],shade);
        pair(()=>{
          plate(heavy?[-39,-24,-25,-48,23,-48,46,-30,57,-15,9,-23,-14,-11]:
            [-49,-27,-21,-44,8,-36,64,-15,9,-20,-15,-6]);
          plate([-24,-42,10,-35,49,-19,5,-24],face,null);
          if(heavy)for(let j=-2;j<2;j++)strip([j*10,-42,j*10+6,-32],4,ink);
        });
        strip([-17,-11,-6,0,-17,11],5);strip([2,-12,16,0,2,12],7,white);break;
      }
      case 'bulwark':
        plate([-42,-20,-9,-37,35,-27,35,27,-9,37,-42,20],shade);
        pair(()=>{
          plate([-7,-50,23,-43,49,-16,49,0,22,0,10,-27]);
          strip([-2,-43,13,-35,35,-8],4,white);
        });
        strip([-44,-17,-44,17],9,'#ffd280');lens(13);break;
      case 'weaver':
        pair(()=>{
          plate([-53,-14,-23,-45,10,-51,51,-22,10,-27,-17,-17],shade);
          strip([-19,-35,4,-40,22,-32],4,white);
        });
        strip([-47,0,52,0],4);lens(22);break;
      case 'resonator':
        repeat(3,()=>{
          plate([18,-14,33,-21,41,0,33,21,18,14],shade);
          arc(c,50,face,6,-.72,.72);arc(c,31,white,3,-.39,.39);
        });lens(12);break;
      case 'warder':
        repeat(3,()=>{
          plate([18,-21,27,-39,53,0,27,39,18,21,30,0],shade);
          strip([36,-14,44,0,36,14],4,white);
        });
        strip([-16,0,16,0],10,white);strip([0,-16,0,16],10,white);break;
      case 'bomber':
        repeat(3,()=>{
          plate([8,-28,34,-18,55,0,34,18,8,28],shade);
          plate([27,-9,44,0,27,9],face,null);
        });arc(c,20,face,5);arc(c,8,white,8);break;
    }
  }
  function enemy(c,e,a,t,reveal){
    if(e.type==='boss'||e.colossus){
      boss(c,e,t,reveal);return;
    }
    const r=e.r,type=e.dummy?'dummy':e.type,color=e.slow>0?'#6ccfff':e.color;
    const key=type+color+(e.flash>0);
    let sprite=sprites.get(key);
    if(!sprite){
      sprite=surface(132,132,g=>{g.translate(66,66);g.scale(.9,.9);shell(g,type,color,e.flash>0)});
      if(sprites.size>=40)sprites.delete(sprites.keys().next().value);
      sprites.set(key,sprite);
    }
    const rush=e.chargePending||e.charge>0;
    if(type==='dummy')a=0;
    else if(type==='bulwark')a=e.facing;
    else if(e.locked||rush)a=e.lockAngle;
    else if(type==='resonator'||type==='bomber')a=rich()?t*.48:0;
    else if(type==='warder')a=0;
    c.save();c.shadowBlur=0;c.translate(e.x,e.y);c.rotate(a);
    const size=r*132/45;
    c.drawImage(sprite,-size/2,-size/2,size,size);
    if(type==='bulwark'){
      const angle=RiftData.combat.shieldAngle*Math.PI/360;
      arc(c,r+10,e.shieldFlash>0?'#fff':'#6ccfff',e.shieldFlash>0?6:3,-angle,angle);
      path(c,[-r-9,-5,-r-4,0,-r-9,5],null,'#ffd280',2);
    }
    if(rush||e.locked){
      const f=e.charge>0?1:1-(e.locked?e.timer/.85:e.telegraph/(type==='brute'?.95:.65));
      for(const side of [-1,1]){
        const x=r*(1.5-.55*f),y=side*r*.65;
        path(c,[x-6,y-5,x,y,x-6,y+5],null,white,1.7);
      }
    }else if(e.timer<.45&&type!=='seeker'&&type!=='mini'&&type!=='splitter'&&type!=='brute'&&type!=='charger'){
      arc(c,r*.45,white,2,-Math.PI/2,TAU*(1-e.timer/.45)-Math.PI/2);
    }
    c.restore();
  }

  // 立体六边形仍以原障碍物的半径和转角为准。同一路线只需一张材质。
  let block,blockTint;
  function obstacle(c,o,t,accent){
    if(accent!==blockTint||!block){
      blockTint=accent;
      block=surface(144,144,g=>{
        g.translate(72,72);
        glow(g,0,0,72,'#000009ba');
        for(let i=0;i<6;i++){
          g.rotate(TAU/6);
          path(g,[0,0,52,-30,52,30],i%2?'#142938':'#1e3245','#688299',1.6);
          path(g,[34,-19,48,-27,48,27,34,19],i%2?'#263e50':'#344558',ink,2);
          path(g,[0,0,32,-19,32,19],'#0b1625');
          if(i%2)path(g,[43,-11,43,11],null,accent,3);
        }
        glow(g,0,0,31,accent+'40');
        path(g,[-18,0,0,-20,18,0,0,20],ink,accent+'b0',2);
        path(g,[-8,0,0,-10,8,0,0,10],accent+'90');
      });
    }
    c.save();c.translate(o.x,o.y);c.rotate(o.angle);
    const r=o.r*1.2;
    c.drawImage(block,-r,-r,r*2,r*2);c.restore();
  }
  // 所有职业共用同一条判定边界。缺口处保留暗色底圈，亮弧中心线始终在实际半径上。
  function energyCore(c,r,t,safe){
    const a=reduce.matches?-.75:t*1.65,light=safe?'#7bffeb':'#ffcf65';
    const w=Math.min(2,r*.32);
    c.save();c.shadowBlur=0;c.lineCap='round';
    arc(c,r,'#06101e',w+1.8);
    c.fillStyle=r<=3?(safe?'#40c8b9':'#efab20'):(safe?'#127d8070':'#0a142464');c.fill();
    arc(c,r,safe?'#358984':'#916839',w*.68);
    arc(c,r,light,w,a,a+TAU*.75);
    arc(c,r,safe?'#f2fffe':'#fff5c0',w,a+TAU*.65,a+TAU*.75);
    c.fillStyle=safe?'#ccffff':'#fff4bd';
    c.beginPath();c.arc(0,0,Math.min(1.6,r*.32),0,TAU);c.fill();
    c.restore();
  }

  // 只烘焙固定形状的光迹。长度和朝向在绘制时变换，强化层数不增加纹理数量。
  const shotCache=new Map();
  function shotSprite(kind,color){
    const key=kind+color;
    if(shotCache.has(key))return shotCache.get(key);
    const s=surface(240,64,c=>{
      c.scale(2,2);c.translate(96,16);
      const tail=c.createLinearGradient(-94,0,0,0);
      tail.addColorStop(0,color+'00');tail.addColorStop(.7,color+'58');tail.addColorStop(1,color+'bc');
      path(c,[-94,0,-6,-6,3,0,-6,6],tail);
      path(c,[-73,0,-3,-1.7,3,0,-3,1.7],'#f0ffffc0');
      glow(c,0,0,15,color+'a8');
      if(kind==='star'){
        path(c,[9,0,2,2,0,8,-2,2,-10,0,-2,-2,0,-8,2,-2],white,color,1.2);
      }else if(kind==='spear'){
        path(c,[-21,-6,13,0,-21,6,-12,0],color,white,1);
        path(c,[-36,-5,-21,0,-36,5],null,color,1.6);
      }else if(kind==='sniper'){
        path(c,[-16,0,0,-5,10,0,0,5],white,color,1.6);
        path(c,[-65,-6,-14,-3,-2,0,-14,3,-65,6],null,color,1);
      }else if(kind==='mirror'){
        path(c,[-12,0,0,-6,8,0,0,6],color,white,1);
        path(c,[-8,0,0,-3,4,0,0,3],ink);
      }else{
        path(c,[-17,0,-3,-4,6,0,-3,4],color,white,1.2);
      }
    });
    if(shotCache.size>=24)shotCache.delete(shotCache.keys().next().value);
    shotCache.set(key,s);return s;
  }
  function projectile(c,b,t){
    const kind=b.micro?'star':b.mirrorHoming?'mirror':b.spear||b.companion==='lance'?'spear':b.sniper?'sniper':'bolt';
    const color=b.returned?'#ffd280':b.color;
    const power=Math.min(5,b.vfx||1);
    const length=b.sniper?1:kind==='spear' ? .73 : b.micro ? .34 : b.drone ? .24 : .37+.05*power;
    const height=b.empowered||b.empoweredSpear?1.45:b.drone?b.r/5:b.micro ? .77 : .9+power*.06;
    c.save();c.shadowBlur=0;c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx));
    c.drawImage(shotSprite(kind,color),-96*length,-16*height,120*length,32*height);
    if(b.wheel){
      c.rotate((b.returned?-1:1)*(reduce.matches?0:t*11));
      for(let i=0;i<3;i++){
        c.rotate(TAU/3);arc(c,10,color,2.4,0,1.45);
        path(c,[10,0,13,5,7,3],white);
      }
    }
    c.restore();
  }

  function avatar(c,id,color,t,detail=true,moving=0){
    // 冲刺残像绘成两道细刃，避免密集重叠时盖住子弹。
    if(!detail){
      c.save();c.shadowBlur=0;
      path(c,[-17,-12,7,-9,14,0,7,9,-17,12,-3,6,4,0,-3,-6],color);
      c.restore();return;
    }
    if(moving>0&&rich()){
      c.save();c.shadowBlur=0;
      for(const side of [-1,1]){
        const y=side*8,end=-23-moving*(16+4*Math.sin(t*22+side));
        path(c,[-10,y-4,end,y,-10,y+4],color+'54');
        path(c,[-12,y,end+5,y],null,color,1.3);
      }
      c.restore();
    }
    c.save();c.shadowBlur=0;
    c.fillStyle='#050a15';c.strokeStyle=color;c.lineWidth=1.25;
    // Top-down pilot: split cloak, layered shoulder armor, luminous visor.
    c.beginPath();c.moveTo(9,-10);c.lineTo(-7,-15);c.lineTo(-25,-11-Math.sin(t*10)*moving*3);c.lineTo(-19,-2);c.lineTo(-27,9+Math.sin(t*10)*moving*3);c.lineTo(-6,14);c.lineTo(10,9);c.closePath();c.fill();c.stroke();
    c.fillStyle=id==='blade'?'#493549':id==='warden'?'#35334c':'#17434b';poly(c,0,0,13,6,Math.PI/6);c.fill();
    c.fillStyle='#8aa6af';c.fillRect(0,-12,9,5);c.fillRect(0,7,9,5);c.fillStyle='#162635';poly(c,7,0,9,6,0);c.fill();c.strokeStyle='#b7d0da';c.stroke();
    c.strokeStyle=color;c.lineWidth=3;line(c,11,-5,14,0);line(c,14,0,11,5);c.fillStyle='#f1ffff';c.fillRect(12,-2,3,4);
    c.strokeStyle=color+'90';c.lineWidth=1;line(c,-7,-8,-18,-7);line(c,-7,8,-18,7);
    if(id==='blade'){c.fillStyle='#c4d7dd';c.beginPath();c.moveTo(0,-15);c.lineTo(39,-22);c.lineTo(17,-13);c.lineTo(2,-11);c.closePath();c.fill();c.strokeStyle='#ffe9ab';c.lineWidth=1;line(c,4,-15,39,-22);c.fillStyle=color;c.fillRect(0,-18,4,9);}
    else if(id==='warden'){c.fillStyle='#1d2943';c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(9,12);c.lineTo(24,8);c.lineTo(29,15);c.lineTo(21,24);c.lineTo(9,21);c.closePath();c.fill();c.stroke();c.strokeStyle='#e7daff';line(c,16,15,24,15);}
    else{c.strokeStyle='#91bdbb';c.lineWidth=3;line(c,-1,15,25,15);c.strokeStyle=color;c.lineWidth=1.5;poly(c,29,15,8,4,t);c.stroke();c.fillStyle='#eaffff';poly(c,29,15,3,4,t);c.fill();}
    c.restore();
    // 保留原角色持物和面罩，用两片随移动摆动的披风区分职业。
    c.save();c.shadowBlur=0;
    for(const side of [-1,1]){
      const end=(id==='blade'?-31:id==='warden'?-20:-26);
      const y=side*(10+(rich()?moving*Math.sin(t*11+side)*3:0));
      path(c,[-2,side*3,-8,side*13,end,y,-15,side*2],id==='blade'?'#46233f':id==='warden'?'#292748':'#114448',color,1);
      path(c,[-6,side*6,-11,side*10,end+4,y],null,color+'b0',1.5);
    }
    c.restore();
  }
  // 只复用一个有上限的事件队列。命中碎光、击破碎片和冲刺切线均按游戏时间衰减。
  const events=[];
  function emit(type,x,y,color,angle=0){
    const max=type==='boss'?1.35:type==='hit'?.17:type==='dash'?.28:.4;
    if(events.length>=40)events.shift();
    events.push({type,x,y,color,angle,max,life:max});
  }
  function update(dt){
    let n=0;
    for(const e of events)if((e.life-=dt)>0)events[n++]=e;
    events.length=n;
  }
  function fx(c,calm){
    if(!events.length)return;
    const full=!calm&&rich();
    c.save();c.shadowBlur=0;
    for(const e of events){
      const left=e.life/e.max,u=1-left*left;
      c.save();c.translate(e.x,e.y);c.rotate(e.angle);
      c.globalAlpha=left*(full?.92:.48);
      if(e.type==='dash'){
        for(const side of [-1,1]){
          const y=side*(12+u*11);
          path(c,[-20*u,y,11,y-3,18+u*54,y,11,y+3],e.color);
        }
      }else if(e.type==='cast'){
        for(let j=0;j<6;j++){
          c.rotate(TAU/6);
          arc(c,12+u*75,e.color,1+left*2,0,.77);
        }
      }else{
        const boss=e.type==='boss',hit=e.type==='hit',n=full?(boss?20:hit?3:7):3;
        if(!hit)arc(c,8+u*(boss?300:40),e.color,left*2);
        c.beginPath();
        for(let i=0;i<n;i++){
          const angle=hit?(i-1)*.65:i*TAU/n+u*.24,x=Math.cos(angle),y=Math.sin(angle);
          const d=4+u*(boss?290:hit?20:44)*(.64+.17*(i%4)),len=left*(boss?43:hit?9:13);
          c.moveTo(d*x,d*y);c.lineTo((d+len)*x,(d+len)*y);
        }
        c.strokeStyle=hit&&left>.65?white:e.color;c.lineWidth=boss?3:1.7;c.stroke();
      }
      c.restore();
    }
    c.restore();
  }
  function reset(){events.length=0;deck=deckKey=null}
  function portrait(id='mage',color='#80ffdc'){
    const blade=id==='blade',warden=id==='warden';
    return `<svg class="pilot-portrait" viewBox="0 0 240 310" aria-hidden="true"><defs><linearGradient id="cloak-${id}" x2=".8" y2="1"><stop stop-color="#3a5664"/><stop offset="1" stop-color="#0b1424"/></linearGradient><radialGradient id="aura-${id}"><stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><circle cx="123" cy="134" r="115" fill="url(#aura-${id})"/><g fill="none" stroke="${color}" opacity=".35"><circle cx="121" cy="121" r="82"/><path d="M121 20v22m0 158v22M20 121h23m157 0h23M49 49l16 16m113 113 16 16"/><circle cx="121" cy="121" r="96" stroke-dasharray="2 9"/></g><path d="M90 111 61 167 42 287l61-18 17 26 25-26 50 18-19-118-27-58Z" fill="url(#cloak-${id})" stroke="#557184"/><path d="m77 150-10 115 33-33 21 48 18-48 33 33-13-116" fill="#102232" stroke="${color}" stroke-opacity=".45"/><path d="m79 130-20 16 12 34 25-14m51-36 26 16-12 34-24-14" fill="#455d6b" stroke="#9db3bc"/><path d="m88 135 8-27h49l11 27-35 45Z" fill="#18303c" stroke="#79909c"/><path d="m85 70 14-26 27-9 29 18 8 29-10 35-30 14-29-18Z" fill="#0d192b" stroke="#8798a5"/><path d="m93 74 8-18 25-6 25 13 5 16-8 20-25 11-26-16Z" fill="#152b39"/><path d="m98 80 26 7 26-11-5 16-21 9-23-8Z" fill="${color}"/><path d="m105 83 20 4 16-7" fill="none" stroke="#efffff" stroke-width="2"/><path d="m119 122 4 20 9-19" fill="${color}"/><path d="M83 191v-26m75 26v-26" stroke="${color}" stroke-width="3"/>${blade?'<path d="m170 218 40-175-7-15-52 175Z" fill="#afc1cc" stroke="#f7e9bd"/><path d="m146 204 34 11m-26-3-9 31" stroke="#d5b490" stroke-width="5"/>':warden?`<path d="m158 161 50 13-6 58-37 23-26-46Z" fill="#192d46" stroke="${color}" stroke-width="2"/><path d="m160 181 30 9-9 31-18-17Z" fill="none" stroke="${color}"/>`:`<path d="m55 245 9-124" stroke="#91a9b8" stroke-width="5"/><path d="m65 96 15 25-15 25-15-25Z" fill="#122c3c" stroke="${color}" stroke-width="2"/><circle cx="65" cy="121" r="5" fill="${color}"/>`}<path d="m97 262-5 34h19l6-21m22-13 8 34h-18l-4-21" fill="#102033" stroke="#68818f"/></svg>`;
  }
  return {sky,floor,obstacle,avatar,energyCore,projectile,enemy,emit,update,fx,portrait,theme,chooseMenuTheme,get menuTheme(){return menuThemes[Math.max(0,menuThemeIndex)].name;},reset,get quality(){return quality;},setQuality,setCost:value=>{cost=value;},get detail(){return detail();},get flowStats(){return flow.stats;},get cacheSize(){return cache.size;}};
})();
