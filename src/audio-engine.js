/* Local sample bank, separate from combat RNG. Bounded voices and LRU cache. */
window.createRiftAudio=(options={})=>{
  const prefs={master:.6,effects:.6,music:.42};
  try{const saved=JSON.parse(localStorage.getItem('neon-rift-audio-v2')||'{}');for(const k of Object.keys(prefs))if(Number.isFinite(saved[k]))prefs[k]=Math.max(0,Math.min(1,saved[k]));}catch(_){}
  Object.assign(prefs,options.prefs||{});
  let context=options.context,master,effects,music,enabled=false,hidden=false,seed=0x31abc729,cacheBytes=0,peakVoices=0,peakNodes=0,dropped=0,stolen=0,generated=0;
  const voices=new Set(),nodes=new Set(),cache=new Map(),last=new Map(),bags=new Map(),SR=22050,TAU=Math.PI*2;
  const wave=new Float32Array(4096);for(let i=0;i<wave.length;i++)wave[i]=Math.sin(i*TAU/wave.length);
  const sine=phase=>wave[(phase*(4096/TAU)|0)&4095];
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
  const warmQueue=[],warming=new Set();let warmPending=false;
  function prewarm(ids,musical=true){
    if(!enabled||hidden||!master||!prefs.master||options.persist===false)return;
    if(prefs.effects>0)for(const id of ids){const p=window.RiftCombatAudio?.profiles[id];if(!p)continue;for(let v=0;v<6;v++)enqueue(id+v,[p[0],1,1,0,0,'combat',.002,p]);}
    if(musical&&prefs.music>0)for(const n of [45,46,48,49,50,52,53,55,57,58,60,62]){const f=440*Math.pow(2,(n-69)/12);enqueue('music:combatPad:'+n,[2.3,1,1,0,0,'combat',.002,[2.3,f,0,0,0,0,'pad']]);}
    scheduleWarm();
  }
  function enqueue(key,d){if(cache.has(key)||warming.has(key))return;warming.add(key);warmQueue.push({key,d});}
  function scheduleWarm(){
    if(warmPending||!warmQueue.length)return;warmPending=true;
    const schedule=window.requestIdleCallback||((fn)=>setTimeout(()=>fn({timeRemaining:()=>5}),24));
    schedule(deadline=>{warmPending=false;if(!enabled||hidden||!prefs.master||context.state!=='running'){warmQueue.length=0;warming.clear();return;}
      if(deadline.timeRemaining()>3){const item=warmQueue.shift();warming.delete(item.key);buffer(item.key,item.d);}scheduleWarm();});
  }
  // duration, frequency, end frequency, body, noise, material, attack.
  const definitions={
    plasma:[.17,850,190,.58,.15,'fm',.002],wheel:[.27,420,140,.38,.28,'metal',.007],sniper:[.45,165,39,.8,.6,'bass',.001],
    katana:[.19,760,170,.22,.6,'air',.014],heavy:[.32,210,42,.78,.48,'bass',.004],orbit:[.18,620,280,.36,.4,'metal',.006],
    mirror:[.23,1160,490,.5,.12,'glass',.002],spear:[.25,700,210,.42,.24,'fm',.005],laser:[.3,560,140,.42,.32,'fm',.009],
    hitBlade:[.12,230,77,.48,.65,'metal',.001],hitMage:[.15,390,105,.55,.34,'fm',.001],hitMirror:[.14,1220,520,.42,.32,'glass',.001],
    killBlade:[.38,180,38,.7,.6,'metal',.001],killMage:[.42,270,53,.6,.42,'fm',.002],killMirror:[.45,910,190,.48,.36,'glass',.001],
    critical:[.24,1480,900,.36,.14,'glass',.001],dash:[.25,280,55,.3,.5,'air',.025],perfect:[.65,880,1320,.48,.22,'chime',.002],
    parry:[.95,196,784,.65,.45,'chime',.001],block:[.17,920,300,.42,.3,'glass',.001],hurt:[.36,135,52,.72,.35,'bass',.001],
    blast:[.6,100,32,.76,.65,'bass',.001],warning:[.42,146,98,.6,.13,'fm',.035],rupture:[.85,98,33,.8,.5,'metal',.005],
    frost:[.6,1320,590,.45,.42,'glass',.012],heal:[.62,440,880,.35,.08,'chime',.015],drain:[.55,196,392,.46,.25,'fm',.02],
    rage:[.55,147,440,.6,.26,'bass',.008],shield:[.65,392,784,.42,.15,'chime',.012],support:[.75,100,40,.7,.48,'bass',.04],
    pickup:[.095,1320,1760,.3,.02,'chime',.002],ready:[.15,660,880,.25,.01,'chime',.008],ui:[.065,520,660,.28,.04,'glass',.002],
    upgrade:[.85,293.665,587.33,.42,.08,'chime',.008],arrival:[1.25,73.416,55,.63,.27,'bass',.045],
    victory:[1.9,293.665,293.665,.42,.035,'victory',.025],defeat:[1.7,146.832,73.416,.48,.12,'defeat',.028],
    combo:[.32,587.33,880,.32,.06,'chime',.003],drone:[.09,640,260,.3,.18,'fm',.001],gun:[.075,220,66,.45,.45,'metal',.001]
  };
  function init(){
    if(master)return true;
    try{context||=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
      master=context.createGain();effects=context.createGain();music=context.createGain();const compressor=context.createDynamicsCompressor(),high=context.createBiquadFilter(),low=context.createBiquadFilter();
      high.type='highpass';high.frequency.value=30;low.type='lowpass';low.frequency.value=10500;
      compressor.threshold.value=-13;compressor.knee.value=12;compressor.ratio.value=8;compressor.attack.value=.002;compressor.release.value=.14;
      effects.gain.value=prefs.effects;music.gain.value=prefs.music;master.gain.value=enabled&&!hidden?prefs.master:0;
      effects.connect(high);music.connect(high);
      const delay=context.createDelay(.5),echo=context.createGain();delay.delayTime.value=.28;echo.gain.value=.14;music.connect(delay);delay.connect(echo);echo.connect(high);
      high.connect(low);low.connect(compressor);compressor.connect(master);master.connect(options.destination||context.destination);return true;
    }catch(_){return false;}
  }
  function unlock(){if(!enabled||hidden||!init())return false;if(context.state==='suspended'&&context.resume)context.resume().catch(()=>{});return true;}
  function gainTo(node,value,time=.02){if(!node)return;const now=context.currentTime;node.gain.cancelScheduledValues(now);node.gain.setTargetAtTime(value,now,time);}
  function stop(group='all'){
    if(!context)return;const now=context.currentTime;
    for(const v of [...voices])if(group==='all'||v.group===group){v.level.gain.cancelScheduledValues(now);v.level.gain.setTargetAtTime(0,now,.006);try{v.source.stop(now+.03);}catch(_){}voices.delete(v);}
    if(group==='all')last.clear();
  }
  function setEnabled(value){value=!!value;if(value===enabled)return;enabled=value;gainTo(master,enabled&&!hidden?prefs.master:0);if(!enabled)stop();}
  function volume(key,value){if(!(key in prefs))return;prefs[key]=Math.max(0,Math.min(1,+value||0));gainTo(key==='master'?master:key==='effects'?effects:music,key==='master'&&(!enabled||hidden)?0:prefs[key]);if(prefs[key]===0)stop(key==='master'?'all':key==='music'?'music':'effects');try{if(options.persist!==false)localStorage.setItem('neon-rift-audio-v2',JSON.stringify(prefs));}catch(_){}return prefs[key];}
  function buffer(key,d){
    if(cache.has(key)){const b=cache.get(key);cache.delete(key);cache.set(key,b);return b;}
    const [dur,f,end,body,noise,shape,attack]=d,sampleRate=shape==='combat'&&['pad','bass','pluck'].includes(d[7][6])?11025:SR,b=context.createBuffer(1,Math.ceil(dur*sampleRate),sampleRate),data=b.getChannelData(0);let phase=0,low=0,previous=0,frequency=f,decay=1,fm=2.3,transient=1;
    if(shape==='combat'){RiftCombatAudio.render(data,key,d[7],sampleRate,sine);}else{
    const frequencyStep=Math.pow(end/f,1/data.length),decayStep=Math.exp(-5/data.length),fmStep=Math.exp(-8/data.length),transientStep=Math.exp(-150/SR);
    let bits=2166136261;for(const c of key)bits=Math.imul(bits^c.charCodeAt(0),16777619);
    for(let i=0;i<data.length;i++){
      const t=i/SR,u=i/data.length;phase+=TAU*frequency/SR;frequency*=frequencyStep;bits^=bits<<13;bits^=bits>>>17;bits^=bits<<5;const n=(bits>>>0)/2147483648-1;low+=.19*(n-low);
      let tone=sine(phase);
      if(shape==='fm')tone=sine(phase+sine(phase*2)*fm);
      else if(shape==='metal')tone=tone*.58+sine(phase*2.71)*.25+sine(phase*4.13)*.17;
      else if(shape==='glass')tone=tone*.64+sine(phase*2.01)*.21+sine(phase*3.97)*.15;
      else if(shape==='bass')tone=sine(phase+sine(phase*2)*.4)*(1-.2*u);
      else if(shape==='air')tone*=.4;
      else if(shape==='chime')tone=tone*.6+sine(phase*1.5)*.25+sine(phase*2)*.15;
      else if(shape==='victory')tone=(tone+sine(phase*1.259921)*.6+sine(phase*1.5)*.5)/2;
      else if(shape==='defeat')tone=(tone+sine(phase*1.189207)*.5+sine(phase*1.414214)*.3)/1.8;
      else if(shape==='pad')tone=(tone+sine(phase*1.002)*.5+sine(phase*2)*.15)/1.65;
      else if(shape==='pluck')tone=(tone+sine(phase*2)*.35*decay+sine(phase*3)*.16*fm/2.3)/1.5;
      const envelope=Math.min(1,t/attack)*Math.min(1,(dur-t)/.025)*(shape==='pad'?Math.sqrt(Math.max(0,sine(Math.PI*u))):decay);
      const texture=shape==='bass'?low:shape==='air'?n-low:shape==='metal'?n*.4+low*.6:n*.3+low*.7;
      const value=(tone*body+texture*noise+(n-previous)*transient*.12*noise)*1.25;
      data[i]=value/(1+Math.abs(value)*.5)*envelope;previous=n;decay*=decayStep;fm*=fmStep;transient*=transientStep;
    }
    }
    while(cache.size>=96||cacheBytes+data.byteLength>8*1024*1024){const key=cache.keys().next().value;if(key===undefined)break;cacheBytes-=cache.get(key).length*4;cache.delete(key);}
    cache.set(key,b);cacheBytes+=data.byteLength;generated++;return b;
  }
  function voice(sample,{at=context.currentTime,gain=.2,pan=0,rate=1,priority=1,group='effects'}={}){
    if(!enabled||hidden||!prefs.master||!prefs[group]||!master)return false;
    pan=Number.isFinite(pan)?pan:0;rate=Number.isFinite(rate)?Math.max(.5,Math.min(2,rate)):1;gain=Number.isFinite(gain)?gain:.2;
    const now=context.currentTime;for(const v of voices)if(v.end<=now)voices.delete(v);
    // Finishing fades share a second hard cap, including repeated mute/unmute.
    if(nodes.size>=(priority>=3?56:54)){dropped++;return false;}
    const count=[...voices].filter(v=>v.group===group).length;
    if(voices.size>=48||count>=(group==='music'?24:32)){
      const candidates=[...voices].filter(v=>v.priority<priority||v.priority===priority&&priority>0).sort((a,b)=>a.priority-b.priority||a.at-b.at),victim=candidates[0];
      if(!victim){dropped++;return false;}victim.level.gain.setTargetAtTime(0,now,.003);try{victim.source.stop(now+.012);}catch(_){}voices.delete(victim);stolen++;
    }
    const source=context.createBufferSource(),level=context.createGain(),panner=context.createStereoPanner?.();source.buffer=sample;source.playbackRate.value=rate;level.gain.value=gain;
    source.connect(level);if(panner){panner.pan.value=Math.max(-.7,Math.min(.7,pan));level.connect(panner);panner.connect(group==='music'?music:effects);}else level.connect(group==='music'?music:effects);
    const v={source,level,panner,group,priority,at,end:at+sample.duration/rate};voices.add(v);nodes.add(v);peakVoices=Math.max(peakVoices,voices.size);peakNodes=Math.max(peakNodes,nodes.size);
    source.onended=()=>{voices.delete(v);nodes.delete(v);source.disconnect();level.disconnect();panner?.disconnect();};source.start(Math.max(now,at));return true;
  }
  function play(id,{pan=0,power=1,pitch=1,priority=1,gap,at}={}){
    if(!definitions[id]||!enabled||hidden||!prefs.master||!prefs.effects||!unlock())return false;
    power=Number.isFinite(power)?power:1;pitch=Number.isFinite(pitch)?pitch:1;
    const combat=window.RiftCombatAudio?.profiles[id],now=context.currentTime;
    const minGap=gap??({ui:.045,pickup:.09,drone:.18,gun:.095,critical:.14,block:.12,combo:.32}[id]??(id.startsWith('kill')?.15:id.startsWith('hit')?.075:.065));
    if(now-(last.get(id)??-Infinity)<minGap)return false;last.set(id,now);
    let variant,d;
    if(combat){let bag=bags.get(id);if(!bag||!bag.length){const previous=bag?.last;bag=[0,1,2,3,4,5];for(let i=5;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag.at(-1)===previous)[bag[0],bag[5]]=[bag[5],bag[0]];bags.set(id,bag);}variant=bag.pop();bag.last=variant;d=[combat[0],1,1,0,0,'combat',.002,combat];}
    else{variant=Math.floor(random()*3);d=[...definitions[id]];d[1]*=1+(variant-1)*.035;}
    const quiet=['ui','pickup','ready','drone','gun'].includes(id),major=['perfect','parry','arrival','rupture','victory','defeat'].includes(id);
    const level=combat?(quiet?.13:major?.56:.38)*.75:(quiet?.15:major?.48:.3);
    const ok=voice(buffer(id+variant,d),{at,gain:level*Math.min(1.5,Math.max(.25,power)),pan,rate:pitch*(1+(random()-.5)*(combat?.018:.028)),priority:major?3:priority});
    if(ok&&['hurt','perfect','parry','rupture','arrival'].includes(id))duck(id==='parry'?.32:.5,major?.55:.22);return ok;
  }
  function note(instrument,n,at,gain=.12,pan=0){
    if(!enabled||hidden||!prefs.master||!prefs.music||!init())return false;
    const f=440*Math.pow(2,(n-69)/12),types={pad:[2.4,f,f,.5,0,'pad',.15],bass:[.32,f,f,.65,.01,'bass',.004],lead:[.65,f,f,.5,0,'pluck',.004],bell:[.9,f,f,.4,0,'glass',.005],kick:[.28,140,42,.9,.12,'bass',.001],snare:[.18,170,115,.12,.85,'metal',.001],hat:[.06,8000,6500,.05,.65,'air',.001]};
    const combat=window.RiftCombatAudio?.instruments[instrument];if(combat)types[instrument]=[combat[0],1,1,0,0,'combat',.002,[combat[0],['combatPad','combatBass','combatLead'].includes(instrument)?f:combat[1],...combat.slice(2)]];
    if(!types[instrument])return false;return voice(buffer('music:'+instrument+':'+n,types[instrument]),{at,gain,pan,priority:-1,group:'music'});
  }
  function duck(depth=.5,duration=.3){if(!music)return;const now=context.currentTime;music.gain.cancelScheduledValues(now);music.gain.setTargetAtTime(prefs.music*depth,now,.012);music.gain.setTargetAtTime(prefs.music,now+duration,.12);}
  function visibility(){hidden=document.hidden;if(hidden){gainTo(master,0,.006);stop();}else gainTo(master,enabled?prefs.master:0,.03);}
  if(typeof document!=='undefined')document.addEventListener('visibilitychange',visibility);
  return {unlock,play,note,stop,duck,setEnabled,volume,prewarm,get context(){return context;},get prefs(){return {...prefs};},get names(){return Object.keys(definitions);},get stats(){return {voices:voices.size,physicalNodes:nodes.size,peakVoices,peakNodes,dropped,stolen,cache:cache.size,cacheBytes,generated,enabled,hidden};}};
};
