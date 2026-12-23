'use strict';
let ongoing=null;
const inCall=i=>ongoing && [ongoing.item.from,ongoing.item.to].includes(i);
const callLabel=m=>m.call.type==='video'?'Video call':'Voice call';
function duration(s){
  return [s>=3600?Math.floor(s/3600)+' hr':'',s>=60?Math.floor(s/60)%60+' min':'',s%60||!s?s%60+' sec'+(s%60===1?'':'s'):''].filter(Boolean).join(' ');
}
function renderCall(side,item,b){
  const outgoing=side===item.from, missed=!outgoing&&!item.call.answered;
  b.classList.add('call-card');
  const card=el('button','call-inner'+(missed?' missed':''));
  const glyph=el('span','call-icon');
  glyph.innerHTML=icon(missed?'PhoneMissed':item.call.type==='video'?'Video':outgoing?'PhoneOutgoing':'PhoneIncoming',17);
  const body=el('span');
  body.append(el('b','',missed?'Missed '+callLabel(item).toLowerCase():callLabel(item)),
    el('span','',missed?'Tap to call back':item.call.answered?duration(item.call.seconds):'No answer'));
  card.append(glyph,body,makeMeta(side,item));
  card.onclick=e=>{e.stopPropagation();startCall(side,item.call.type);};
  b.append(card);
}
function callOptions(side){
  const d=modal('Call options','<div class="screen-menu"></div>');
  for(const [key,label,act] of [['Phone','Voice call',()=>startCall(side,'voice')],['Video','Video call',()=>startCall(side,'video')],['Clock3','Add call record',()=>recordCall(side)]]){
    const b=el('button');b.type='button';b.innerHTML=icon(key)+label;
    b.onclick=()=>{d.close();act();};$('.screen-menu',d).append(b);
  }
}
function startCall(side,type='voice'){
  if(ongoing)return notify('A call is already open.');
  const to=peer(side);
  const item={from:side,to,id:uid(),date:project.date,time:project.times[side],text:'',image:'',receipt:'read',kind:'call',call:{type,answered:false,seconds:0}};
  if(!validAppend(item))return;
  closePanel(side);
  if(views.includes(to))chatWith(to,side);
  ongoing={item,started:0,phones:[side,to].filter(i=>views.includes(i))};
  drawCall();
  ongoing.timeout=setTimeout(finishCall,30000);
  if(compact.matches && views.includes(to))changePreview(to);
}
function drawCall(){
  const {item,phones,started}=ongoing;
  phones.forEach(i=>{
    const incoming=i===item.to, remote=project.profiles[incoming?item.from:item.to];
    const p=openPanel(i,`<div class="live-call">
      <div class="call-heading">${icon(item.call.type==='voice'?'Phone':'Video',15)}${callLabel(item)}</div>
      <strong></strong><div class="elapsed"></div><div class="caller-face"></div>
      <div class="call-buttons"></div></div>`);
    $('strong',p).textContent=remote.name;avatar($('.caller-face',p),remote);
    $('.elapsed',p).textContent=started?'00:00':incoming?'Incoming '+callLabel(item).toLowerCase()+'…':'Ringing…';
    function add(cls,glyph,label,action) {
      const btn=el('button',cls);
      btn.innerHTML='<span>'+icon(glyph,25)+'</span>'+label;
      btn.onclick=action;$('.call-buttons',p).append(btn);
    }
    if(started){
      for(const [name,on,off] of [['Speaker','Volume2','VolumeX'],['Mute','Mic','MicOff']]){
        add('call-switch',on,name,e=>{
          const b=e.currentTarget,flag=b.classList.toggle('on');
          b.setAttribute('aria-pressed',String(flag));$('span',b).innerHTML=icon(flag?off:on,25);
        });
      }
    }
    add('hang-up','Phone',started?'End call':incoming?'Decline':'Cancel',finishCall);
    if(!started && (incoming || phones.length===1)) add('answer','Phone',incoming?'Answer':'Simulate answer',()=>{
      clearTimeout(ongoing.timeout);
      ongoing.started=Date.now();
      drawCall();
      ongoing.interval=setInterval(()=>{
        const s=Math.floor((Date.now()-ongoing.started)/1000);
        const time=[...(s>=3600?[Math.floor(s/3600)]:[]),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');
        phones.forEach(n=>{const timer=$('.elapsed',screens[n]);if(timer)timer.textContent=time;});
      },250);
    });
  });
}
function endSimulation(){
  if(!ongoing)return;
  clearTimeout(ongoing.timeout);clearInterval(ongoing.interval);
  ongoing.phones.forEach(closePanel);
  ongoing=null;
}
function finishCall(){
  if(!ongoing)return;
  const {started,item}=ongoing;
  if(started){item.call.answered=true;item.call.seconds=Math.max(1,Math.floor((Date.now()-started)/1000));}
  endSimulation();appendItem(item,false);
}
function recordCall(side){
  insertDialog(side,null,1,'call');
}
