/* Eight-bar score. Lookahead uses audio time, never simulation time or combat RNG. */
window.createRiftSoundscape=audio=>{
  audio||=createRiftAudio();let enabled=true,active=false,held=false,next=0,step=0,mode='menu',pending='menu',scheduled=0,transitions=0;
  try{enabled=localStorage.getItem('neon-rift-music')!=='off';}catch(_){}
  const tempos={menu:78,explore:92,battle:124,boss:144,final:152,dance:160},roots=[38,34,41,36,38,43,34,36];
  const melody=[[12,0,19,0,15,0,14,10,12,0,7,0,10,14,15,0],[12,0,15,19,22,0,19,0,17,0,15,14,10,0,7,0],[7,0,12,0,14,15,0,19,17,0,15,0,14,10,12,0],[12,19,0,15,14,0,10,7,12,0,15,0,19,17,14,0]];
  function phrase(at,scene){
    if(['battle','boss','final','dance'].includes(mode)){combatPhrase(at,scene);return;}
    const bar=Math.floor(step/16)%8,s=step%16,root=roots[bar],beat=60/tempos[mode],bright=scene.route==='relay',glass=scene.route==='prism';
    if(s===0){const third=[3,4,4,4,3,3,4,4][bar];audio.note('pad',root+12,at,.115,-.4);audio.note('pad',root+12+third,at+.018,.065,.35);audio.note('pad',root+19,at+.035,.055,.1);}
    if(s===0||s===8)audio.note('bass',root,at,.1);
    const tune=melody[Math.floor(step/32)%4][s];
    if(tune&&s%2===0){audio.note(glass||bright?'bell':'lead',root+tune+12,at,.085,s%4===0?-.2:.2);if(s%4===0)audio.note('bell',root+tune+12,at+beat*.75,.027,-.45);}
  }
  function combatPhrase(at,scene){
    const bar=Math.floor(step/16)%8,s=step%16,phrase=Math.floor(step/128)%4,boss=['boss','final','dance'].includes(mode),dance=mode==='dance';
    const root=[38,38,34,41,43,43,36,33][bar],third=[3,3,4,4,3,3,4,4][bar],beat=60/tempos[mode];
    const riffs=[[0,0,7,0,0,12,0,7],[0,7,0,12,0,0,7,10],[0,0,12,0,7,0,10,7],[0,7,0,0,12,10,7,0]];
    if(s===0){audio.note('combatPad',root+12,at,.09,-.3);audio.note('combatPad',root+third+12,at+.015,.06,.3);audio.note('combatPad',root+19,at+.032,.045,.1);}
    // Rests and fills alternate across bars; weapons carry the foreground rhythm.
    if(s===0||s===8||boss&&s===10||scene.route==='ion'&&s===7)audio.note('combatKick',0,at,boss?.28:.23);
    if(s===4||s===12)audio.note('combatSnare',0,at,boss?.21:.17,.05);
    if(s%4===2||boss&&s%2===1&&s>=8)audio.note('combatHat',0,at,.055,s%4===2?-.2:.2);
    if(s%2===0&&(s!==6||bar%2===1)){const interval=riffs[(phrase+bar)%4][s/2];audio.note('combatBass',root+interval,at,boss?.2:.16);}
    const phrases=[[0,0,7,0,3,0,0,5],[0,7,0,10,0,7,5,0],[0,0,12,0,10,0,7,0],[7,0,5,3,0,0,2,0]];
    const tune=phrases[(phrase+Math.floor(bar/2))%4][Math.floor(s/2)];
    if(s%2===0&&tune&&(bar%2===1||boss||scene.route==='relay')){const interval=tune===3?third:tune;audio.note('combatLead',root+24+interval,at,boss?.085:.068,s<8?-.18:.18);}
    if(scene.route==='prism'&&s===10)audio.note('combatLead',root+31,at+beat*.25,.04,.3);
    if(boss&&s===15){audio.note('combatSnare',0,at,.09,-.15);if(dance)audio.note('combatKick',0,at,.18);}
    if(scene.health<.3&&(s===0||s===2))audio.note('combatKick',0,at,.12);
  }
  function update(dt,legacy,scene={}){
    const {sound=false,state='menu',boss=false,sector=1,dance=false}=scene;audio.setEnabled(sound);
    const holding=['paused','codex','fault'].includes(state);if(holding&&!held)audio.stop();held=holding;
    const should=enabled&&sound&&!document.hidden&&['menu','playing','intro','route','upgrade','upgrade-exit'].includes(state)&&audio.context&&audio.context.state==='running'&&audio.prefs.music>0&&audio.prefs.master>0;
    if(!should){if(active)audio.stop('music');active=false;return;}
    const now=audio.context.currentTime;pending=state==='playing'?(dance?'dance':boss?(sector>=10?'final':'boss'):'battle'):state==='menu'?'menu':'explore';
    if(!active){active=true;mode=pending;next=now+.04;step=0;transitions++;}
    if(next<now-.1){next=now+.025;step=Math.ceil(step/16)*16;}
    let count=0;while(next<now+.13&&count++<4){if(step%16===0&&mode!==pending){mode=pending;transitions++;}phrase(next,scene);next+=60/tempos[mode]/4;step++;scheduled++;}
  }
  return {update,get enabled(){return enabled;},get stats(){return {mode,pending,active,step,scheduled,transitions,next};},toggle(){enabled=!enabled;if(!enabled){audio.stop('music');active=false;}try{localStorage.setItem('neon-rift-music',enabled?'on':'off');}catch(_){}return enabled;}};
};
