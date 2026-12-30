/* v0.8 战场地形。只管理房间状态、几何和绘制；伤害/音效由 game.js 处理。
 * 参数集中在 balance.js 的 D.battlefield，所有随机数使用本局种子。 */
window.createRiftBattlefield = function(config, random) {
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const field={pylons:[],mode:'stable',inset:0,elapsed:0,warning:false,notified:false};
  field.chooseMode=()=>{const roll=random();return roll<config.stableChance?'stable':roll<(1+config.stableChance)/2?'collapse':'pulse';};
  field.reset=(bounds,boss,obstacles=[])=>{
    Object.assign(field,{pylons:[],mode:'stable',inset:0,elapsed:0,warning:false,notified:false});
    if(boss)return;
    field.mode=field.chooseMode();
    if(random()>=config.pylonChance)return;
    const count=random()<.5?1:2;
    for(let i=0;i<count;i++)for(let attempt=0;attempt<24;attempt++){
      const x=bounds.left+110+random()*(bounds.right-bounds.left-220);
      const y=bounds.top+75+random()*(bounds.bottom-bounds.top-150);
      if(Math.hypot(x-720,y-(bounds.top+bounds.bottom)/2)<100||obstacles.some(o=>Math.hypot(x-o.x,y-o.y)<o.r+48)||field.pylons.some(o=>Math.hypot(x-o.x,y-o.y)<140))continue;
      field.pylons.push({x,y,r:20,hp:config.pylonHits,dead:false,flash:0});break;
    }
  };
  // 优先按指定区域抽取，拥挤时放宽区域限制，始终保留出生安全距离。
  field.spawnPoint=(bounds,type,r,player,enemies,obstacles,avoidPlayer)=>{
    const edge=random()<(type==='turret'?config.turretEdgeChance:config.edgeChance);
    const w=bounds.right-bounds.left-2*r,h=bounds.bottom-bounds.top-2*r;
    for(let i=0;i<32;i++){
      let u=random(),v=random();
      if(i<20){
        if(edge){
          const side=Math.floor(random()*4),depth=random()*Math.min(60,h*.12);
          if(side<2)u=side===0?depth/w:1-depth/w;
          else v=side===2?depth/h:1-depth/h;
        }else{
          u=.14+.72*u;v=.18+.64*v;
        }
      }
      const x=bounds.left+r+w*u,y=bounds.top+r+h*v;
      if(avoidPlayer&&Math.hypot(x-player.x,y-player.y)<=260)continue;
      const overlaps=o=>!o.dead&&Math.hypot(x-o.x,y-o.y)<r+o.r+8;
      if(!obstacles.some(overlaps)&&!field.pylons.some(overlaps)&&!enemies.some(overlaps))return {x,y};
    }
    return null;
  };
  field.summary=()=>`${field.mode==='stable'?'稳定边界':field.mode==='collapse'?'缓慢坍缩':'边界呼吸 · 坍缩后回扩'}${field.pylons.length?' · 能量桩 '+field.pylons.length+' 根':''}`;
  field.update=(dt)=>{
    field.elapsed+=dt;for(const o of field.pylons)o.flash=Math.max(0,o.flash-dt);
    if(field.mode==='stable')return;
    const t=field.elapsed-config.delay;
    field.warning=t>=-config.warning&&t<0;
    field.inset=t<=0?0:field.mode==='collapse'?clamp(t/config.moveSeconds,0,1):(1-Math.cos(Math.min(t/config.moveSeconds,1)*Math.PI))/2;
    if(field.mode==='pulse'&&t>config.moveSeconds)field.inset=(1+Math.cos(Math.min((t-config.moveSeconds)/config.moveSeconds,1)*Math.PI))/2;
    // 完成一次回扩后保持稳定，避免战斗长时间拖延时反复推挤。
  };
  field.bounds=(base)=>({left:base.left+field.inset*config.insetX,right:base.right-field.inset*config.insetX,top:base.top+field.inset*config.insetY,bottom:base.bottom-field.inset*config.insetY});
  field.firstHit=(x1,y1,x2,y2,r,circleEntry)=>{
    let best=null;for(const o of field.pylons){if(o.dead)continue;const t=circleEntry(x1,y1,x2,y2,o.x,o.y,o.r+r);if(t!==Infinity&&(!best||t<best.t))best={o,t};}return best;
  };
  field.hit=o=>{if(o.dead)return false;o.hp--;o.flash=.15;if(o.hp>0)return false;o.dead=true;return true;};
  field.draw=(ctx,base,time)=>{
    const b=field.bounds(base);
    ctx.save();
    if(field.inset>0||field.warning){
      const a=field.warning?.12+.06*Math.sin(time*8):.16;
      ctx.fillStyle=`rgba(182,115,255,${a})`;
      ctx.fillRect(base.left,base.top,b.left-base.left,base.bottom-base.top);ctx.fillRect(b.right,base.top,base.right-b.right,base.bottom-base.top);
      ctx.fillRect(b.left,base.top,b.right-b.left,b.top-base.top);ctx.fillRect(b.left,b.bottom,b.right-b.left,base.bottom-b.bottom);
      ctx.strokeStyle='#c7a5ff';ctx.lineWidth=2;ctx.setLineDash([10,8]);ctx.strokeRect(b.left,b.top,b.right-b.left,b.bottom-b.top);ctx.setLineDash([]);
      ctx.font='bold 15px Segoe UI';ctx.textAlign='center';ctx.fillStyle='#d9caff';ctx.fillText(field.warning?'空间即将收缩':field.mode==='pulse'&&field.elapsed>config.delay+config.moveSeconds?'空间回扩':'边界坍缩',720,b.top+22);
    }
    for(const o of field.pylons){if(o.dead)continue;
      ctx.strokeStyle=o.flash>0?'#ffffff':'#bb9cff';ctx.fillStyle=o.flash>0?'#ffffff':'#6948b688';ctx.lineWidth=2;
      const lift=Math.sin(time*2+o.x)*3;
      ctx.beginPath();ctx.moveTo(o.x,o.y-29+lift);ctx.lineTo(o.x+18,o.y+lift);ctx.lineTo(o.x,o.y+29+lift);ctx.lineTo(o.x-18,o.y+lift);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle='#b599ff55';ctx.beginPath();ctx.ellipse(o.x,o.y+30,30,9,0,0,Math.PI*2);ctx.stroke();
      for(let i=0;i<config.pylonHits;i++){ctx.fillStyle=i<o.hp?'#e2d3ff':'#40324f';ctx.fillRect(o.x-14+i*11,o.y-40,7,4);}
    }
    ctx.restore();
  };
  return field;
};
