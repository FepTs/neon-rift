/* 辉光低分辨率合成，弹体和主体保持全分辨率。 */
window.createRiftCanvasRenderer=canvas=>{
  const main=canvas.getContext('2d',{alpha:false}),surface=document.createElement('canvas'),light=surface.getContext('2d'),blurSurface=document.createElement('canvas'),blurContext=blurSurface.getContext('2d');
  const glowScale=.375;
  let blur=0,color='#000',emissions=0;
  const stack=[],bound=new Map(),overrides=new Map();
  const paths=new Set(['beginPath','closePath','moveTo','lineTo','arc','arcTo','ellipse','rect','roundRect','bezierCurveTo','quadraticCurveTo']);
  const transforms=new Set(['translate','rotate','scale','transform','setTransform','resetTransform']);
  const styles=['strokeStyle','fillStyle','lineWidth','lineCap','lineJoin','miterLimit','globalAlpha','lineDashOffset'];
  const context=new Proxy(main,{
    get(target,key){
      if(overrides.has(key))return overrides.get(key);
      if(key==='shadowBlur')return blur;if(key==='shadowColor')return color;
      if(typeof target[key]!=='function')return target[key];if(bound.has(key))return bound.get(key);
      let fn;
      if(key==='save')fn=()=>{stack.push([blur,color]);target.save();light.save();};
      else if(key==='restore')fn=()=>{const saved=stack.pop();if(saved)[blur,color]=saved;target.restore();light.restore();};
      else if(key==='setTransform'||key==='resetTransform')fn=(...args)=>{target[key](...args);const t=target.getTransform();light.setTransform(t.a*glowScale,t.b*glowScale,t.c*glowScale,t.d*glowScale,t.e*glowScale,t.f*glowScale);};
      else if(paths.has(key)||transforms.has(key)||key==='setLineDash')fn=(...args)=>{target[key](...args);light[key](...args);};
      else if(key==='stroke'||key==='fill')fn=(...args)=>{
        target[key](...args);
        if(blur>0){for(const style of styles)light[style]=target[style];light.strokeStyle=light.fillStyle=color;light.globalCompositeOperation='source-over';light[key](...args);emissions++;}
      };
      else fn=target[key].bind(target);bound.set(key,fn);return fn;
    },
    set(target,key,value){if(typeof value==='function'){overrides.set(key,value);return true;}if(key==='shadowBlur'){blur=value;return true;}if(key==='shadowColor'){color=value;return true;}target[key]=value;return true;}
  });
  function begin(){
    const w=Math.max(1,Math.ceil(canvas.width*glowScale)),h=Math.max(1,Math.ceil(canvas.height*glowScale));
    if(surface.width!==w||surface.height!==h){surface.width=blurSurface.width=w;surface.height=blurSurface.height=h;}
    light.save();light.setTransform(1,0,0,1,0,0);light.clearRect(0,0,surface.width,surface.height);light.restore();
    const t=main.getTransform();if(t)light.setTransform(t.a*glowScale,t.b*glowScale,t.c*glowScale,t.d*glowScale,t.e*glowScale,t.f*glowScale);emissions=0;
  }
  function composite(monochrome=false){
    if(!emissions)return;
    main.save();main.setTransform(1,0,0,1,0,0);main.globalAlpha=.52;main.globalCompositeOperation='lighter';
    // 保持屏幕上的模糊半径，低分辨率仅用于辉光。
    blurContext.clearRect(0,0,blurSurface.width,blurSurface.height);
    blurContext.filter=`blur(${10*glowScale*(canvas.width/(canvas.clientWidth||canvas.width))}px)${monochrome?' grayscale(1)':''}`;blurContext.drawImage(surface,0,0);blurContext.filter='none';
    main.drawImage(blurSurface,0,0,canvas.width,canvas.height);main.restore();
  }
  function bulletGroups(groups,outlined){
    main.save();light.save();light.globalCompositeOperation='source-over';light.globalAlpha=.7;
    if(outlined){main.strokeStyle='#170e24';main.lineWidth=2;}
    for(const group of groups){
      const shape=new Path2D();for(const b of group){shape.moveTo(b.x+b.r,b.y);shape.arc(b.x,b.y,b.r,0,Math.PI*2);}
      if(outlined)main.stroke(shape);main.fillStyle=group.color;main.fill(shape);
      light.fillStyle=group.color;light.fill(shape);emissions++;
    }
    main.restore();light.restore();
  }
  function reset(){stack.length=0;blur=0;color='#000';surface.width=blurSurface.width=Math.max(1,Math.ceil(canvas.width*glowScale));surface.height=blurSurface.height=Math.max(1,Math.ceil(canvas.height*glowScale));}
  return {context,begin,composite,reset,bulletGroups,get emissions(){return emissions;}};
};
window.createRiftRenderCache=()=>{
  const cache=new Map(),TAU=Math.PI*2;
  const make=(key,width,height,paint)=>{
    let item=cache.get(key);if(item)return item;
    const canvas=document.createElement('canvas'),d=2; // 双倍精度，独立于主画布，不降低分辨率。
    canvas.width=Math.ceil(width*d);canvas.height=Math.ceil(height*d);
    const c=canvas.getContext('2d');c.scale(d,d);paint(c);
    item={canvas,width,height};cache.set(key,item);
    if(cache.size>96)cache.delete(cache.keys().next().value); // Keep a tighter memory ceiling for H5 devices.
    return item;
  };
  function polygon(c,r,n){c.beginPath();for(let i=0;i<n;i++){const a=i*TAU/n;i?c.lineTo(Math.cos(a)*r,Math.sin(a)*r):c.moveTo(r,0);}c.closePath();}
  function gem(ctx,x,y,r,angle,color){
    const side=48,image=make(`gem:${r}:${color}`,side,side,c=>{c.translate(24,24);c.shadowBlur=16;c.shadowColor=color;c.fillStyle=color;polygon(c,r,4);c.fill();});
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(image.canvas,-24,-24,side,side);ctx.restore();
  }
  function line(ctx,x,y,tx,ty,color,width,blur=20){
    const length=Math.hypot(tx-x,ty-y);if(!length)return;
    const pad=blur*2+width,base=200,h=pad*2;
    const image=make(`line:${color}:${width}:${blur}`,base+pad*2,h,c=>{c.shadowBlur=blur*2;c.shadowColor=color;c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(pad,pad);c.lineTo(pad+base,pad);c.stroke();});
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(ty-y,tx-x));
    // 两端保持原尺寸，只拉伸中段，光晕不会随着刀光长度变宽。
    const d=2;ctx.drawImage(image.canvas,0,0,pad*d,h*d,-pad,-pad,pad,h);
    ctx.drawImage(image.canvas,pad*d,0,base*d,h*d,0,-pad,length,h);
    ctx.drawImage(image.canvas,(pad+base)*d,0,pad*d,h*d,length,-pad,pad,h);ctx.restore();
  }
  return {gem,line,get size(){return cache.size;}};
};
