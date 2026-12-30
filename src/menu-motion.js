/* v0.9：菜单动效独立于战斗循环；只在切页或操作时创建有限粒子。 */
(() => {
  const overlay=document.getElementById('overlay');
  if(!overlay||!window.MutationObserver)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const layer=document.createElement('div');layer.className='menu-fx';layer.setAttribute('aria-hidden','true');document.body.appendChild(layer);
  let previousPanel=null,previousKey='',animations=[];
  function animate(node,frames,options){
    if(!node.animate)return;
    const animation=node.animate(frames,options);animations.push(animation);
    animation.onfinish=()=>{animations=animations.filter(a=>a!==animation);};return animation;
  }
  function enter(){
    const panel=overlay.firstElementChild;
    if(panel===previousPanel)return;
    previousPanel=panel;
    for(const a of animations)a.cancel();animations=[];
    if(!panel){layer.replaceChildren();previousKey='';return;}
    if(!panel.matches('.demo-home,.demo-sheet,.modal,.talent-screen'))return;
    const key=panel.className+':'+(panel.querySelector('h1,h2')?.textContent||'');
    const changed=key!==previousKey;previousKey=key;
    if(changed)overlay.scrollTop=0;
    if(reduced.matches)return;
    // 不等待动画结束再绑定操作；连续点击和键盘选择始终立即响应。
    animate(panel,[{opacity:.25,transform:`translateY(${changed?14:3}px) scale(${changed?.99:1})`},{opacity:1,transform:'none'}],{duration:changed?260:120,easing:'cubic-bezier(.16,1,.3,1)'});
    if(changed){
      const cards=panel.querySelectorAll('.hub-grid>button,.career,.weapon-card,.tactic-columns>section,.achievement,.talent-branch,.cards>.card');
      [...cards].slice(0,12).forEach((card,i)=>animate(card,[{opacity:.2,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:280,delay:Math.min(i,5)*24,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
      const sweep=document.createElement('i');sweep.className='menu-sweep';layer.appendChild(sweep);
      const a=sweep.animate([{opacity:0,transform:'translateX(-100%)'},{opacity:.7,offset:.2},{opacity:0,transform:'translateX(100%)'}],{duration:520,easing:'ease-out'});
      a.onfinish=()=>sweep.remove();setTimeout(()=>sweep.remove(),600);
    }
  }
  new MutationObserver(enter).observe(overlay,{childList:true});
  overlay.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled||reduced.matches||!button.animate)return;
    const rect=button.getBoundingClientRect(),x=event.detail?event.clientX:rect.left+rect.width/2,y=event.detail?event.clientY:rect.top+rect.height/2;
    const color=getComputedStyle(button).getPropertyValue('--accent').trim()||'#80ffdc';
    while(layer.childElementCount>40)layer.firstElementChild.remove();
    for(let i=0;i<7;i++){
      const spark=document.createElement('i');spark.className=i?'menu-spark':'menu-ripple';spark.style.left=x+'px';spark.style.top=y+'px';spark.style.color=color;layer.appendChild(spark);
      const angle=i*Math.PI/3,reach=20+(i%3)*9;
      const a=spark.animate(i?[{opacity:1,transform:'translate(-50%,-50%) scale(1)'},{opacity:0,transform:`translate(calc(-50% + ${Math.cos(angle)*reach}px),calc(-50% + ${Math.sin(angle)*reach}px)) scale(.2)`}]:[{opacity:.7,transform:'translate(-50%,-50%) scale(.2)'},{opacity:0,transform:'translate(-50%,-50%) scale(1.5)'}],{duration:i?360:420,easing:'cubic-bezier(.15,.65,.25,1)'});
      a.onfinish=()=>spark.remove();setTimeout(()=>spark.remove(),500);
    }
  },true);
  reduced.addEventListener('change',()=>{if(reduced.matches){for(const a of animations)a.cancel();animations=[];layer.replaceChildren();}});
})();
