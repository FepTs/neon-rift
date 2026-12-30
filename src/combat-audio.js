/* Combat foley: impact, friction, resonant material and air are separate layers.
 * Six authored variations per event. No shared sweep/beep template or combat RNG. */
window.RiftCombatAudio=(()=>{
  // duration, body Hz, body level, contact level, resonance Hz, tail, material.
  const profiles={
    plasma:[.18,185,.35,.46,570,.11,'energy'],wheel:[.24,0,0,.5,410,.12,'swing'],sniper:[.43,76,.7,.75,290,.15,'cannon'],
    katana:[.17,0,0,.65,630,.06,'swing'],heavy:[.3,64,.65,.64,230,.13,'steel'],orbit:[.16,0,0,.4,470,.07,'steel'],
    mirror:[.19,130,.1,.2,1030,.13,'crystal'],spear:[.2,140,.18,.42,780,.08,'steel'],laser:[.25,95,.25,.52,310,.17,'energy'],
    hitBlade:[.13,92,.23,.58,520,.07,'steel'],hitMage:[.12,125,.22,.53,360,.06,'energy'],hitMirror:[.15,0,0,.28,1170,.07,'crystal'],
    killBlade:[.23,65,.42,.48,340,.08,'debris'],killMage:[.24,63,.42,.5,280,.07,'debris'],killMirror:[.25,85,.2,.38,920,.11,'crystal'],
    critical:[.13,112,.22,.34,1690,.045,'steel'],dash:[.26,45,.15,.54,0,0,'air'],perfect:[.4,80,.25,.26,620,.2,'crystal'],
    parry:[.52,78,.48,.72,690,.3,'steel'],block:[.13,0,0,.28,790,.07,'steel'],hurt:[.29,68,.38,.55,180,.09,'debris'],
    blast:[.52,54,.7,.76,190,.19,'cannon'],warning:[.27,110,.22,.14,0,0,'alarm'],rupture:[.72,47,.65,.62,320,.22,'cannon'],
    frost:[.37,0,0,.38,940,.22,'crystal'],heal:[.33,0,0,.08,510,.18,'water'],drain:[.38,120,.28,.34,330,.18,'energy'],
    rage:[.39,62,.45,.38,220,.16,'steel'],shield:[.38,90,.22,.22,740,.23,'crystal'],support:[.45,57,.58,.52,210,.16,'cannon'],
    combo:[.14,85,.22,.22,720,.075,'steel'],drone:[.105,0,0,.32,390,.05,'energy'],gun:[.11,120,.24,.5,610,.035,'mechanical']
  };
  const instruments={combatPad:[2.3,0,0,0,0,0,'pad'],combatBass:[.31,0,0,0,0,0,'bass'],combatLead:[.62,0,0,0,0,0,'pluck'],combatKick:[.24,54,.8,.12,0,0,'kick'],combatSnare:[.19,180,.14,.65,0,0,'snare'],combatHat:[.065,0,0,.36,0,0,'hat']};
  function render(data,key,profile,sr,sine){
    const [dur,bodyHz,bodyGain,contactGain,ringHz,tail,material]=profile,len=data.length;
    const variant=Number(key.at(-1))||0,v=variant%6,body=bodyHz*(1+(v-2.5)*.019),ring=ringHz*(1+(v-2.5)*.012);
    let seed=2166136261;for(const c of key)seed=Math.imul(seed^c.charCodeAt(0),16777619);
    let pink=0,mid=0,bassNoise=0,phase=0,decayFast=1,decayBody=1,decayTail=1,subPhase=0;
    const fastStep=Math.exp(-1/(sr*(material==='swing'?.07:material==='cannon'?.085:.028))),bodyStep=Math.exp(-1/(sr*(material==='cannon'?.14:.075))),tailStep=Math.exp(-1/(sr*Math.max(.012,tail)));
    const phases=[0,0,0],modes=material==='crystal'?[1,1.483,2.137]:[1,2.173,3.117],modeLevels=[1,.48,.23];
    const tonal=['pad','bass','pluck'].includes(material),frequency=profile[1];let warmPhase=0;
    for(let i=0;i<len;i++){
      const t=i/sr,u=i/len;seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;const white=(seed>>>0)/2147483648-1;
      pink+=.09*(white-pink);mid+=.38*(white-mid);bassNoise+=.024*(white-bassNoise);
      const grain=mid-pink,air=white-mid;let sample=0;
      if(tonal){
        warmPhase+=Math.PI*2*frequency/sr;
        const fundamental=sine(warmPhase),triangle=fundamental-.111*sine(warmPhase*3)+.04*sine(warmPhase*5);
        if(material==='pad')sample=(triangle*.25+sine(warmPhase*1.0018)*.16+sine(warmPhase*2)*.04+pink*.012)*Math.min(1,t/.16)*Math.max(0,sine(Math.PI*u));
        if(material==='bass')sample=(triangle*.58+sine(warmPhase*2)*.1)*Math.min(1,t/.004)*decayBody;
        if(material==='pluck')sample=(fundamental*.42+sine(warmPhase*2)*.13*decayFast+sine(warmPhase*3)*.035)*Math.min(1,t/.006)*Math.exp(-t*7);
      }else{
        const pitchDrop=material==='cannon'||material==='kick'?1+.75*decayFast:1+.045*decayFast;
        phase+=Math.PI*2*body*pitchDrop/sr;subPhase+=Math.PI*2*body*.502/sr;
        const bodyEnvelope=material==='alarm'?Math.max(0,sine(t*2*Math.PI*7))**2:decayBody;
        sample=(sine(phase)*.8+sine(subPhase)*.2)*bodyGain*bodyEnvelope;
        let contact=(grain*1.1+air*.22)*contactGain*decayFast;
        if(material==='air'||material==='swing')contact=(grain*.95+air*.12)*contactGain*Math.sin(Math.PI*Math.min(1,t/(dur*.82)))**1.4*(.8+.2*sine(t*2*Math.PI*(19+v*3)));
        if(material==='cannon'||material==='debris')contact=(pink*.7+bassNoise*1.3+grain*.4)*contactGain*decayFast;
        if(material==='mechanical')contact=(grain*1.4+air*.22)*contactGain*decayFast;
        if(material==='hat')contact=air*contactGain*decayFast;
        if(material==='snare')contact=(air*.7+grain*.8)*contactGain*decayFast;
        if(material==='water')contact=grain*contactGain*decayFast;
        sample+=contact;
        if(ring){let resonance=0;for(let m=0;m<3;m++){phases[m]+=Math.PI*2*ring*modes[m]/sr;resonance+=sine(phases[m])*modeLevels[m]*(m===0?1:decayFast);}
          const ringLevel=material==='steel'?.16:material==='crystal'?.19:material==='water'?.17:.085;
          sample+=resonance*ringLevel*decayTail*(material==='swing'?Math.min(1,t/.025):1);
        }
        // A delayed breech, recoil or scattered fragment adds depth without chirping.
        if(['mechanical','cannon','debris'].includes(material)&&t>.045){const dt=t-.045;sample+=(grain*.3+sine(dt*2*Math.PI*(270+v*19))*.12)*Math.exp(-dt*70);}
        if(material==='energy')sample+=grain*.12*sine(t*2*Math.PI*(90+v*7))*decayTail;
      }
      const envelope=Math.min(1,t/.0015)*Math.min(1,(dur-t)/.018);data[i]=sample/(1+Math.abs(sample)*.55)*envelope;
      decayFast*=fastStep;decayBody*=bodyStep;decayTail*=tailStep;
    }
  }
  return {profiles,instruments,render};
})();
