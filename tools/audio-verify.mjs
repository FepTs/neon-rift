import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'docs/audio-qa');fs.mkdirSync(out,{recursive:true});
const {chromium}=await import(pathToFileURL(process.env.RIFT_PLAYWRIGHT||path.join(process.env.TEMP,'rift-qa-deps/node_modules/playwright-core/index.mjs')));
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
const src=fs.readFileSync(path.join(root,'src/game.js'),'utf8');
const hooks=`
  const audioEvents=[];const qaPlay=audio.play;audio.play=(id,options)=>{audioEvents.push(id);return qaPlay(id,options);};
  window.__audioQA={audio,soundscape,events:audioEvents,toggleSound,
    init(id='mage',weapon='standard'){store.beginSandbox();store.data.settings.sound=true;store.data.unlocks.push('classes:'+id,'weapons:'+id+':'+weapon);loadout.weapons[id]=weapon;start('AUDIO-QA',id,'standard',true);state='playing';run.upgradeQueue=[];pendingLevels=0;roomIntro=null;$('overlay').innerHTML='';enemies=[];hostile=[];gems=[];audioEvents.length=0;},
    probe(){p.skillCd=0;p.skillTime=0;activeSkill();p.dashTime=0;p.dashCharges=1;dash();const e=spawnEnemy('brute',p.x+75,p.y,false,false);e.age=1;e.hp=e.maxHp=1e6;if(p.weaponId==='orbit'){e.x=p.x+orbitWeaponStats().radius;updateOrbitWeapon(1/120);}else attack();damageEnemy(e,10,'basic',true);kill(e);p.dashTime=0;p.invuln=0;damagePlayer(1);gems.push({x:p.x,y:p.y,value:1,life:0});update(1/120);},
    snapshot(){return JSON.stringify({p,run,enemies,bullets,gems,next:rng()},(k,v)=>v instanceof Set?[...v]:v);},sound(value){store.data.settings.sound=value;audio.setEnabled(value);},
    pause(){state='paused';},resume(){state='playing';},frame:()=>advanceFrame(performance.now()),get state(){return state;}
  };
`;
await page.route('**/src/game.js',r=>r.fulfill({contentType:'text/javascript',body:src.replaceAll('requestAnimationFrame(frame);','').replace('  menu();if(store.message)',hooks+'  menu();if(store.message)')}));
const server=http.createServer((req,res)=>{let file;try{file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}catch{res.writeHead(400).end();return;}if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403).end();return;}if(file===root)file=path.join(root,'index.html');fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream');res.end(data);});});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
await page.goto('http://127.0.0.1:'+server.address().port);
const defaultVolumes=await page.evaluate(()=>__audioQA.audio.prefs);assert.deepEqual(defaultVolumes,{master:.6,effects:.6,music:.42});
let lobbyPreserved=null;if(process.env.RIFT_AUDIO_BASELINE){const previousScore=fs.readFileSync(path.join(process.env.RIFT_AUDIO_BASELINE,'soundscape.js'),'utf8');
lobbyPreserved=await page.evaluate(oldSource=>{const current=createRiftSoundscape;function trace(factory){const calls=[],context={state:'running',currentTime:0},core={context,prefs:{master:1,music:1},setEnabled(){},stop(){},note(...args){calls.push(args);}};localStorage.removeItem('neon-rift-music');const music=factory(core);for(let i=0;i<600;i++){context.currentTime=i*.05;music.update(.05,null,{sound:true,state:'menu'});}return JSON.stringify(calls);}const after=trace(current);(0,eval)(oldSource);const before=trace(createRiftSoundscape);window.createRiftSoundscape=current;return before===after;},previousScore);assert.equal(lobbyPreserved,true,'Lobby composition stays identical');}
const variantRotation=await page.evaluate(async()=>{const ctx=new OfflineAudioContext(2,3*22050,22050),buffers=[],create=ctx.createBufferSource.bind(ctx);ctx.createBufferSource=()=>{const source=create(),start=source.start.bind(source);source.start=(...args)=>{buffers.push(source.buffer);start(...args);};return source;};const core=createRiftAudio({context:ctx,persist:false});core.setEnabled(true);for(let i=0;i<24;i++)core.play('hitBlade',{gap:0,at:i*.1});await ctx.startRendering();return {groups:[0,6,12,18].map(i=>new Set(buffers.slice(i,i+6)).size),consecutive:buffers.some((b,i)=>i>0&&b===buffers[i-1])};});assert.deepEqual(variantRotation,{groups:[6,6,6,6],consecutive:false});

// Offline sound montage verifies every effect, not merely the nine weapons.
const effects=await page.evaluate(async()=>{
  const names=createRiftAudio({persist:false}).names,result=[];
  for(const id of names){const ctx=new OfflineAudioContext(2,Math.ceil(2.1*22050),22050),core=createRiftAudio({context:ctx,persist:false});core.setEnabled(true);core.play(id);const b=await ctx.startRendering();let peak=0,sum=0,dc=0;const data=b.getChannelData(0);for(const v of data){peak=Math.max(peak,Math.abs(v));sum+=v*v;dc+=v;}result.push({id,peak,rms:Math.sqrt(sum/data.length),dc:dc/data.length,samples:Array.from(data)});}
  return result;
});
for(const e of effects){assert.ok(e.peak>.002&&e.peak<.99,e.id+' audible without clipping (peak '+e.peak+')');assert.ok(Math.abs(e.dc)<.003,e.id+' DC offset');e.hash=crypto.createHash('sha256').update(Buffer.from(new Float32Array(e.samples).buffer)).digest('hex');}
const weapons=['plasma','wheel','sniper','katana','heavy','orbit','mirror','spear','laser'];assert.equal(new Set(effects.filter(e=>weapons.includes(e.id)).map(e=>e.hash)).size,9);
function wav(channels,rate){const frames=channels[0].length,n=channels.length,b=Buffer.alloc(44+frames*n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(n,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*n*2,28);b.writeUInt16LE(n*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(frames*n*2,40);for(let i=0;i<frames;i++)for(let c=0;c<n;c++)b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,channels[c][i]))*32767),44+(i*n+c)*2);return b;}
const montage=[];for(const id of weapons){const e=effects.find(e=>e.id===id);montage.push(...e.samples.slice(0,22050));}fs.writeFileSync(path.join(out,'weapons-preview.wav'),wav([montage],22050));
// Advance the real offline audio clock in 80 ms intervals while rendering the score.
const score=await page.evaluate(async()=>{
  localStorage.removeItem('neon-rift-music');const duration=24,ctx=new OfflineAudioContext(2,duration*22050,22050);
  const wrapped={get currentTime(){return ctx.currentTime;},get state(){return 'running';},destination:ctx.destination};
  for(const key of ['createGain','createBiquadFilter','createDynamicsCompressor','createBuffer','createBufferSource','createStereoPanner','createDelay'])wrapped[key]=ctx[key].bind(ctx);
  const core=createRiftAudio({context:wrapped,persist:false}),music=createRiftSoundscape(core);core.setEnabled(true);core.unlock();
  const times=Array.from({length:Math.floor((duration-.25)/.08)},(_,i)=>.02+i*.08),waits=times.map(t=>ctx.suspend(t)),render=ctx.startRendering(),modes=new Set(),costs=[];
  for(let i=0;i<times.length;i++){await waits[i];const t=ctx.currentTime,scene=t<3?{state:'menu'}:t<6?{state:'intro'}:t<10?{state:'playing'}:t<14?{state:'playing',boss:true,sector:6}:t<18?{state:'playing',boss:true,sector:10}:t<22?{state:'playing',boss:true,sector:10,dance:true}:{state:'over'};
    const start=performance.now();music.update(.08,null,{sound:true,health:.7,...scene});costs.push(performance.now()-start);modes.add(music.stats.mode);
    if(i%9===0&&t>=4&&t<21)core.play(['plasma','katana','mirror'][Math.floor(i/9)%3]);if(i===90)core.play('perfect');if(i===190)core.play('parry');if(i===275)core.play('victory');await ctx.resume();}
  const rendered=await render;return {channels:[...Array(2)].map((_,i)=>Array.from(rendered.getChannelData(i))),modes:[...modes],stats:core.stats,music:music.stats,maxScheduleMs:Math.max(...costs),meanScheduleMs:costs.reduce((a,b)=>a+b)/costs.length};
});
fs.writeFileSync(path.join(out,'score-preview.wav'),wav(score.channels,22050));
let scorePeak=0;for(const c of score.channels)for(const v of c)scorePeak=Math.max(scorePeak,Math.abs(v));assert.ok(scorePeak>.05&&scorePeak<.99);assert.ok(score.stats.peakVoices<=48);assert.ok(score.stats.peakNodes<=56);assert.ok(score.stats.cache<=96&&score.stats.cacheBytes<=8*1024*1024);assert.equal(score.stats.physicalNodes,0);assert.deepEqual(score.modes,['menu','explore','battle','boss','final','dance']);
const integrated=[];
for(const[id,weapon,expected]of [['mage','standard','plasma'],['mage','special','wheel'],['mage','sniper','sniper'],['blade','standard','katana'],['blade','special','heavy'],['blade','orbit','orbit'],['warden','standard','mirror'],['warden','special','spear'],['warden','laser','laser']]){
  const events=await page.evaluate(([id,weapon])=>{__audioQA.init(id,weapon);__audioQA.probe();return [...__audioQA.events];},[id,weapon]);if(expected)assert.ok(events.includes(expected),id+' '+weapon+' fire event');assert.ok(events.includes('critical')&&events.includes('hurt')&&events.includes('pickup'),id+' actual hit/hurt/pickup');assert.equal(await page.evaluate(()=>__audioQA.state),'playing');
  const audible=await page.evaluate(()=>__audioQA.snapshot());const muted=await page.evaluate(([id,weapon])=>{__audioQA.init(id,weapon);__audioQA.sound(false);__audioQA.probe();return __audioQA.snapshot();},[id,weapon]);assert.equal(audible,muted,id+' '+weapon+' sound on/off preserves combat state and next RNG');
  integrated.push({id,weapon,events:[...new Set(events)],soundOnOffIdentical:true});await page.waitForTimeout(60);
}
await page.evaluate(()=>__audioQA.sound(true));
await page.evaluate(()=>{__audioQA.pause();__audioQA.frame();});assert.equal(await page.evaluate(()=>__audioQA.soundscape.stats.active),false);await page.waitForTimeout(80);
assert.equal(await page.evaluate(()=>__audioQA.audio.stats.voices),0,'Pause leaves no music or SFX backlog');
assert.equal(await page.evaluate(()=>{const played=__audioQA.audio.play('ui');__audioQA.frame();return played&&__audioQA.audio.stats.voices>0;}),true,'Paused settings retain intentional UI sounds');await page.waitForTimeout(100);
const warmBefore=await page.evaluate(()=>__audioQA.audio.stats.generated);await page.evaluate(()=>__audioQA.audio.prewarm(['frost'],false));await page.waitForTimeout(1500);assert.ok(await page.evaluate(()=>__audioQA.audio.stats.generated)>=warmBefore+6,'Idle prewarm builds six variants');assert.equal(await page.evaluate(()=>__audioQA.audio.stats.physicalNodes),0,'Prewarm never starts audio sources');
await page.evaluate(()=>{__audioQA.toggleSound();__audioQA.frame();});assert.equal(await page.evaluate(()=>__audioQA.audio.stats.enabled),false);
await page.evaluate(()=>{__audioQA.toggleSound();__audioQA.audio.volume('master',0);});assert.equal(await page.evaluate(()=>__audioQA.audio.play('parry')),false);
await page.evaluate(()=>{__audioQA.audio.volume('master',.7);__audioQA.audio.volume('effects',.6);__audioQA.audio.volume('music',.4);});
const stress=await page.evaluate(()=>{const core=__audioQA.audio,t=performance.now();for(let i=0;i<1000;i++)core.play(i%10===0?'parry':'hitBlade',{gap:0});return {ms:performance.now()-t,...core.stats};});assert.ok(stress.peakVoices<=48&&stress.peakNodes<=56&&stress.dropped>0);await page.waitForTimeout(1200);assert.equal(await page.evaluate(()=>__audioQA.audio.stats.physicalNodes),0,'Nodes disconnect after the saturated burst');
await page.reload();assert.deepEqual(await page.evaluate(()=>__audioQA.audio.prefs),{master:.7,effects:.6,music:.4});
const layouts=[];for(const width of [1920,1440,1024,768,390]){await page.setViewportSize({width,height:900});await page.locator('#settingsOpen').click();const result=await page.locator('.audio-controls').evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth,font:parseFloat(getComputedStyle(el.querySelector('label')).fontSize)}));assert.ok(result.scroll<=result.width+1&&result.font>=16);layouts.push({viewport:width,...result});await page.screenshot({path:path.join(out,'settings-'+width+'.png')});await page.locator('#sheetBack').click();}
// Browser backgrounding invokes production visibility handling and clears voices.
await page.evaluate(()=>{__audioQA.audio.setEnabled(true);__audioQA.audio.play('parry');Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});assert.equal(await page.evaluate(()=>__audioQA.audio.stats.voices),0);assert.equal(await page.evaluate(()=>__audioQA.audio.play('hurt')),false);
await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
assert.deepEqual(errors,[]);const report={passed:true,effects:effects.map(({samples,...e})=>e),weaponsDistinct:true,lobbyPreserved,defaultVolumes,variantRotation,score:{peak:scorePeak,modes:score.modes,stats:score.stats,maxScheduleMs:score.maxScheduleMs,meanScheduleMs:score.meanScheduleMs},integrated,stress,layouts,volumePersistence:true,idlePrewarm:true,pauseMuteVisibility:true,errors,note:'Offline rendering and headless desktop checks; real-device listening and mobile FPS are not inferred.'};fs.writeFileSync(path.join(out,'audio-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({...report,effects:effects.length,integrated:integrated.length},null,2));await browser.close();server.close();
