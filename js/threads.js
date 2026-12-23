'use strict';

// Each conversation is stored once. A phone filters the pair by its own visibility flags.
const replyTo = [null,null,null], draftCache = new Map(), inserts = [null,null,null];
const peer = side => project.peers[side];
const samePair = (item,a,b) => item.from===a && item.to===b || item.from===b && item.to===a;
const pairMessages = (a,b) => project.messages.filter(m => samePair(m,a,b));
const visibleMessages = (a,b) => pairMessages(a,b).filter(m => !m.hiddenFor?.includes(a));
const stamp = item => item.date + 'T' + item.time;
const itemById = id => project.messages.find(m=>m.id===id);
const chatTime = time => displayTime(time).replace(' AM',' a.m.').replace(' PM',' p.m.');
function upgradeProject(p) {
  if (p.profiles.length===2) p.profiles.push({name:'Jamie Lee',status:'online',photo:''});
  if (p.times.length===2) p.times.push(p.times[0]);
  if (p.screens.length===2) p.screens.push({theme:'light',wallpaper:'cream'});
  p.screens.forEach((s,i)=>s.business ??= i===1);
  p.peers ??= [1,0,0];
  for(const m of p.messages) m.to ??= 1-m.from;
  if(!p.home) ChatHome.seed(p);
  return p;
}
function findContact({name,photo='',status=''}) {
  const cleanName = name.trim().slice(0,48) || 'Contact';
  let i=project.profiles.findIndex(p=>p.name.toLowerCase()===cleanName.toLowerCase());
  if(i<0) i=project.profiles.push({name:cleanName,photo:photo||'',status:status.slice(0,80)})-1;
  return i;
}
function el(tag, cls, text) {
  const node=document.createElement(tag);
  if (cls) node.className=cls;
  if (text!=null) node.textContent=text;
  return node;
}
function openPanel(side,html,partial=false) {
  const screen=screens[side];
  $('.phone-panel',screen)?.remove();
  const pane=el('div','phone-panel'+(partial?' floating-panel':''));
  pane.innerHTML=html;
  screen.append(pane);
  const btn=$('.see-home',$('#preview'+side));
  $('span',btn).textContent='Chat';
  btn.title='Return to chat';
  btn.setAttribute('aria-label','Return to '+roles[side].toLowerCase()+' chat');
  return pane;
}
function closePanel(side) {
  const screen=screens[side];
  $('.phone-panel',screen)?.remove();
  const btn=$('.see-home',$('#preview'+side));
  $('span',btn).textContent='Chats';
  btn.title='Open chat list';
  btn.setAttribute('aria-label','Open '+roles[side].toLowerCase()+' chat list');
  inserts[side]=null;
}
function resetThreads(){
  draftCache.clear();
  views.forEach(side=>{closePanel(side); replyTo[side]=null;});
}
function chatWith(side,other,save=true) {
  if(side===other || !project.profiles[other]) return;
  if(inCall(side)) { notify('Finish the call first.'); updateProfile(side); return; }
  closePanel(side);
  const before=peer(side);
  if(before!==other) {
    const field=$('textarea',writers[side]);
    draftCache.set(side+'-'+before,{body:field.value,image:draftImages[side],reply:replyTo[side]});
    project.peers[side]=other;
    const draft=draftCache.get(side+'-'+other);
    field.value=$('.inline-message',screens[side]).value=draft?.body||'';
    draftImages[side]=draft?.image||'';
    replyTo[side]=draft?.reply||null;
    showReply(side);
    updateDraft(side);
    updateProfile(side);
    renderHistory(side);
    previousPosition[side]={end:true};
  }
  syncClear();
  if(save) persist();
}
function refreshAll(save=true) {
  views.forEach(side=>{
    updateProfile(side);
    renderHistory(side,true);
    showReply(side);
    ChatHome.refresh(side);
  });
  syncClear();
  if(save) persist();
}
function syncClear() {
  $('#clear').disabled=!views.some(i=>pairMessages(i,peer(i)).length);
}
function chooseClear(side) {
  if(side==null){
    const choices=views.filter((i)=>pairMessages(i,peer(i)).length && !views.some(j=>j<i && j===peer(i) && peer(j)===i));
    if(!choices.length)return;
    if(choices.length>1) {
      const d=modal('Choose a chat to clear','<div class="screen-menu"></div>');
      for(const a of choices) {
        const btn=el('button','',project.profiles[a].name+' ↔ '+project.profiles[peer(a)].name);
        btn.type='button';
        btn.onclick=()=>{d.close();chooseClear(a);};
        $('.screen-menu',d).append(btn);
      }
      return;
    }
    side=choices[0];
  }
  const b=peer(side);
  confirmAction('Clear this chat?', 'Remove the conversation between '+project.profiles[side].name+' and '+project.profiles[b].name+' from both sides? Other chats will stay intact.', 'Clear chat',()=>{
    const old=pairMessages(side,b), current=project;
    project.messages=project.messages.filter(m=>!samePair(m,side,b));
    refreshAll();
    notify('Chat cleared',()=>{if(current===project){project.messages.unshift(...old);refreshAll();}});
  },true);
}
function messageSummary(item) {
  if(!item || item.deleted) return 'This message was deleted';
  if(item.kind==='call') return callLabel(item);
  if(item.kind) return Attachments.summary(item);
  return item.text || (item.image?'Photo':'Message');
}
function makeMeta(side,item) {
  const meta=el('span','meta '+item.receipt);
  const showTicks = !item.deleted && item.kind!=='call' && item.from===side;
  if(item.forwarded && showTicks) {
    const label=el('span','forward-stamp');
    label.innerHTML=forwardGlyph()+' Forwarded · ';
    meta.append(label);
  }
  meta.append(chatTime(item.time));
  if(showTicks) {
    meta.setAttribute('aria-label',chatTime(item.time)+', '+item.receipt);
    meta.insertAdjacentHTML('beforeend',chatIcon(item.receipt==='sent'?'single':'double',16));
  }
  return meta;
}
function forwardGlyph(){
  return '<svg width="16" height="13" viewBox="0 0 20 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 13v-2q0-4 4-4h6M8 3l4 4-4 4m5-8 4 4-4 4"/></svg>';
}
function quoteBox(side,orig) {
  const box=el('div','quoted-msg');
  if(!orig || orig.hiddenFor?.includes(side) || orig.deleted) {
    box.append(el('em','', 'This message was deleted'));
    return box;
  }
  const author=orig.from===side?'You':project.profiles[orig.from].name;
  box.append(el('strong','',author),el('span','',messageSummary(orig).slice(0,480)));
  if (orig.image) {
    const img=new Image();
    img.src=picture(orig.image); box.append(img);
  }
  box.onclick=e=>{e.stopPropagation();revealMessage(side,orig.id);};
  return box;
}
function revealMessage(side,id){
  const screen=screens[side];
  const bubble=$$('.conversation > .bubble',screen).find(b=>b.dataset.id===id);
  if(!bubble)return;
  const history=$('.history',screen);
  history.scrollTop+= (bubble.getBoundingClientRect().top-history.getBoundingClientRect().top) * phoneFrame.width/screen.getBoundingClientRect().width - Math.max(8,(history.clientHeight-bubble.offsetHeight)/2);
  refreshJump(side);
  bubble.animate?.([{opacity:.48},{opacity:1}],{duration:450});
}
function showReply(side) {
  const box=$('.reply-draft',screens[side]);
  const orig=itemById(replyTo[side]);
  box.hidden=!orig || orig.deleted || orig.hiddenFor?.includes(side);
  box.replaceChildren();
  if(box.hidden){replyTo[side]=null;return;}
  const cancel=el('button');
  cancel.title='Cancel reply';
  cancel.setAttribute('aria-label',cancel.title);
  cancel.innerHTML=icon('X',17);
  cancel.onclick=()=>{replyTo[side]=null;showReply(side);};
  box.append(quoteBox(side,orig),cancel);
}
function bubbleNode(side,item,previous) {
  const mine=item.from===side;
  const tail=!previous || previous.from!==item.from || previous.date!==item.date || item.kind==='call';
  const b=el('div','bubble'+(mine?' mine':'')+(tail?' tail':''));
  b.dataset.id=item.id;
  b.setAttribute('role','group');
  b.tabIndex=0;
  b.title='Right-click or hold for actions';
  if(item.deleted) {
    b.classList.add('tombstone');
    b.innerHTML=icon('Ban',18);
    b.append(el('i','',mine?'You deleted this message':'This message was deleted'),makeMeta(side,item));
    return b;
  }
  if(item.pinned) {
    const pin=el('span','pin-flag'); pin.innerHTML=icon('Pin',13); b.append(pin);
  }
  if(item.forwarded) {
    b.classList.add('forwarded');
    if(!mine) {
      const label=el('span','forward-label');
      label.innerHTML=forwardGlyph()+' Forwarded'; b.append(label);
    }
  }
  if(item.quote) b.append(quoteBox(side,itemById(item.quote)));
  if(item.kind==='call') renderCall(side,item,b);
  else if(item.kind) Attachments.render(side,item,b);
  else {
    if(item.image) {
      b.classList.add('with-photo');
      if(!item.text) b.classList.add('image-only');
      const img=new Image(); img.className='photo-message';img.alt='Photo';img.src=picture(item.image);b.append(img);
    }
    if(item.text) {
      const body=el('span',item.image?'caption':'message-text'), words=el('bdi');
      words.append(bodyText(item.text));
      body.append(words,el('span','meta-space'));b.append(body);
    }
    b.append(makeMeta(side,item));
  }
  const emojis=Object.values(item.reactions||{});
  if(emojis.length){
    b.classList.add('reacted');
    const chip=el('button','reaction-chip',[...new Set(emojis)].join('')+(emojis.length>1?' '+emojis.length:''));
    chip.title='See reactions';
    chip.onclick=e=>{e.stopPropagation();reactionDetails(side,item);};
    b.append(chip);
  }
  return b;
}
function validAppend(item,show=true){
  const last=pairMessages(item.from,item.to).at(-1);
  if(last && stamp(last)>stamp(item)) {
    if(show) notify('Latest message is '+displayDate(last.date)+' at '+displayTime(last.time)+'. Choose a later time or right-click to insert earlier.');
    return false;
  }
  return true;
}
function appendItem(item,focusSender=true) {
  project.messages.push(item);
  const {from,to}=item;
  // Move the other writer's clock forward only after a successful send.
  if(project.date===item.date && views.includes(to) && peer(to)===from && project.times[to]<item.time){
    project.times[to]=item.time;showDateAndTimes();
  }
  views.forEach(i=>{
    if(samePair(item,i,peer(i))) {
      const end=i===from || !screens[i].offsetWidth || scrollState(i).end;
      renderHistory(i,!end);
      if(end)previousPosition[i]={end:true};
    }
    ChatHome.refresh(i);
  });
  if(focusSender && compact.matches && active!==from && views.includes(from)) changePreview(from);
  syncClear(); persist();
}
function sendRich(side,content) {
  if(inCall(side)) { notify('Finish the call first.'); return false; }
  if(inserts[side]) {
    const ctx=inserts[side];closePanel(side);
    insertDialog(side,ctx.anchor,ctx.offset,'attachment',content);
    return true;
  }
  const item={id:uid(),from:side,to:peer(side),date:project.date,time:project.times[side],text:'',image:'',receipt:'read',...content};
  if(!validAppend(item))return false;
  if(replyTo[side]) item.quote=replyTo[side];
  replyTo[side]=null; showReply(side);
  closePanel(side);
  appendItem(item);
  return true;
}
function openAttachments(side) {
  if(inCall(side))return notify('Finish the call first.');
  if(compact.matches && active!==side)changePreview(side);
  closePanel(side);
  Attachments.open(side);
  if(matchMedia('(max-width:680px)').matches) $('.phone-shell',$('#preview'+side)).scrollIntoView({block:'center'});
}
function bindThread(side) {
  const screen=screens[side], section=$('#preview'+side), select=$('select',writers[side]);
  select.onchange=()=>{
    if(select.value==='home'){
      select.value=peer(side);
      if(!inCall(side)){changePreview(side);ChatHome.open(side);}
      return;
    }
    chatWith(side,+select.value);
    if(compact.matches)changePreview(side);
  };
  $('.see-home',section).onclick=()=>{
    if(inCall(side))return;
    if($('.phone-panel',screen)) closePanel(side);else ChatHome.open(side);
  };
  $('.back',screen).onclick=()=>ChatHome.open(side);
  $$('[data-edition]',section).forEach(btn=>btn.onclick=()=>{
    project.screens[side].business=btn.dataset.edition==='business';
    applyScreen(side);ChatHome.refresh(side);persist();
  });
  $('.call-voice',screen).onclick=()=>startCall(side,'voice');
  $('.call-video',screen).onclick=()=>startCall(side,'video');
  $('.call-menu',screen).onclick=()=>callOptions(side);
  $('.call-record',writers[side]).onclick=()=>recordCall(side);
  bindMessageActions(side);
}
