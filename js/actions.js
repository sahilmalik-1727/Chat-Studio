'use strict';
function bindMessageActions(side){
  const list=$('.conversation',screens[side]);
  let timer,x,y,suppress=0;
  const select=e=>{
    const b=e.target.closest('.bubble');
    if(!b)return;
    e.preventDefault();clearTimeout(timer);
    actionMenu(side,itemById(b.dataset.id),b,e.type==='contextmenu');
  };
  list.oncontextmenu=select;
  list.onpointerdown=e=>{
    if(e.button)return;
    x=e.clientX;y=e.clientY;
    timer=setTimeout(()=>{suppress=Date.now()+600;select(e);},480);
  };
  list.onpointermove=e=>{if(Math.hypot(e.clientX-x,e.clientY-y)>8)clearTimeout(timer);};
  list.onpointerup=list.onpointercancel=list.onpointerleave=()=>clearTimeout(timer);
  list.addEventListener('click',e=>{if(Date.now()<suppress){e.stopImmediatePropagation();e.preventDefault();}},true);
  list.onclick=e=>{
    const b=e.target.closest('.bubble');if(!b || e.target.closest('button'))return;
    const m=itemById(b.dataset.id);
    if(m.kind||m.deleted)select(e);else insertDialog(side,m,0,'text');
  };
  list.onkeydown=e=>{if(e.target.matches('.bubble') && ['Enter',' '].includes(e.key))select(e);};
}
function actionMenu(side,m,b,expanded){
  if(!m)return;
  const p=openPanel(side,`<div class="selection-head"></div><div class="selection-row"></div><div class="emoji-strip"></div><div class="msg-options"></div>`,true);
  const head=$('.selection-head',p),bar=$('.emoji-strip',p),menu=$('.msg-options',p),row=$('.selection-row',p);
  const scale=p.getBoundingClientRect().width/p.offsetWidth, y=(b.getBoundingClientRect().top-p.getBoundingClientRect().top)/scale;
  row.style.top=Math.max(y,48)+'px';row.style.height=Math.max(0,Math.min(y+b.offsetHeight+3,p.clientHeight-50)-Math.max(y,48))+'px';
  bar.style.top=Math.max(50,Math.min(y-56,p.clientHeight-58))+'px';
  menu.hidden=!expanded;
  if(expanded)bar.style.top='51px';
  function btn(parent,glyph,label,act,keep=false){
    const n=el('button');n.title=label;n.setAttribute('aria-label',label);
    n.innerHTML=glyph?icon(glyph,parent===head?21:16):'';
    if(parent!==head)n.append(label);
    n.onclick=()=>{if(!keep)closePanel(side);act();};parent.append(n);return n;
  }
  const reply=()=>{replyTo[side]=m.id;showReply(side);scrollToEnd(side);$('.inline-message',screens[side]).focus({preventScroll:true});};
  const remove=()=>deleteDialog(side,m);
  const pin=()=>{m.pinned=!m.pinned;refreshAll();};
  btn(head,'ArrowLeft','Back',()=>{});head.append(el('span','','1'));
  if(!m.deleted)btn(head,'Reply','Reply',reply);
  btn(head,'Trash2','Delete',remove);
  if(!m.deleted)btn(head,m.pinned?'PinOff':'Pin',m.pinned?'Unpin':'Pin',pin);
  btn(head,'EllipsisVertical','More actions',()=>{menu.hidden=!menu.hidden;bar.style.top='51px';},true);
  if(!m.deleted){
    const react=emoji=>{
      m.reactions??={};
      if(m.reactions[side]===emoji)delete m.reactions[side];else m.reactions[side]=emoji;
      refreshAll();
    };
    for(const e of ['👍','❤️','😂','😮','😢','🙏','💯'])btn(bar,'',e,()=>react(e)).classList.toggle('picked',m.reactions?.[side]===e);
    btn(bar,'Plus','More reactions',()=>showEmoji(null,react)).lastChild.remove();
    btn(menu,'Reply','Reply',reply);
    if(m.kind!=='call')btn(menu,'Forward','Forward',()=>forwardMessage(side,m));
    btn(menu,'Pencil',m.kind==='call'?'Edit call':'Edit message',()=>insertDialog(side,m,0,m.kind==='call'?'call':m.kind?'attachment':'text'));
    if(m.kind && m.kind!=='call')btn(menu,'Paperclip','Edit attachment',()=>Attachments.edit(side,m));
  }else{bar.hidden=true;menu.hidden=false;}
  for(const [type,label,ic] of [['text','message','MessageSquarePlus'],['call','call','PhoneCall'],['attachment','attachment','Paperclip']]){
    for(const [off,where] of [[-1,'before'],[1,'after']]){
      btn(menu,ic,'Add '+label+' '+where,()=>{
        if(type==='attachment'){inserts[side]={anchor:m,offset:off};Attachments.open(side);}
        else insertDialog(side,m,off,type);
      });
    }
  }
  btn(menu,'Trash2','Delete',remove);
  p.onclick=e=>{if(e.target===p||e.target===row)closePanel(side);};
}
function reactionDetails(side,item){
  const d=modal('Reactions','<div class="screen-menu"></div>');
  Object.entries(item.reactions).forEach(([key,emoji])=>{
    const own=+key===side;
    const b=el('button','',emoji+'   '+(own?'You · Tap to remove':project.profiles[key].name));
    b.type='button';b.onclick=()=>{if(own){delete item.reactions[key];refreshAll();}d.close();};
    $('.screen-menu',d).append(b);
  });
}
function deleteDialog(side,m){
  const d=modal('Delete message?','<div class="screen-menu"></div>');
  const choices=[['Delete for me','Hide on this phone only'],['Delete for everyone','Leave a deleted message on both phones'],['Remove this message','Erase it from both chats']];
  choices.forEach(([name,desc],i)=>{
    if(i===1 && m.deleted)return;
    const btn=el('button','delete-choice');btn.type='button';btn.append(el('strong','',name),el('small','',desc));
    btn.onclick=()=>{
      const idx=project.messages.indexOf(m), current=project;
      if(idx<0)return;
      const replacement=i===0?{...m,hiddenFor:[...new Set([...(m.hiddenFor||[]),side])]}:
        i===1?{from:m.from,to:m.to,id:m.id,date:m.date,time:m.time,text:'',image:'',receipt:'read',deleted:true,hiddenFor:m.hiddenFor}:null;
      project.messages.splice(idx,1,...(replacement?[replacement]:[]));d.close();refreshAll();
      notify(name,()=>{if(project!==current)return;project.messages.splice(idx,replacement?1:0,m);refreshAll();});
    };
    $('.screen-menu',d).append(btn);
  });
}
const dateInputs=`<div class="two-fields"><label class="field">Date<input name="day" type="date" required min="0001-01-01" max="9999-12-31"></label><label class="field">Time<input name="time" type="time" required></label></div>`;
function forwardMessage(side,m){
  const d=modal('Forward message',`<label class="field">Forward to<select name="target"></select></label>${dateInputs}${formActions('Forward')}`,f=>{
    const v=f.elements,to=+v.target.value;
    const item={id:uid(),from:side,to,date:v.day.value,time:v.time.value,text:m.text,image:m.image,receipt:'read',forwarded:true};
    if(m.kind){
      item.kind=m.kind;item.payload=structuredClone(m.payload);
      if(item.kind==='poll')item.payload.votes=[];
    }
    if(!validAppend(item,false)){issue(d,'Choose a date and time at or after the last message in this chat.');return false;}
    if(views.includes(to) && !inCall(to))chatWith(to,side,false);
    else chatWith(side,to,false);
    if(views.includes(to)&&project.date===item.date&&project.times[to]<item.time){project.times[to]=item.time;showDateAndTimes();}
    appendItem(item,false);
    notify('Forwarded to '+project.profiles[to].name);
  });
  const v=$('form',d).elements;
  project.profiles.forEach((p,i)=>{if(i!==side)v.target.add(new Option(p.name,i));});
  v.target.value=views.find(i=>i!==side&&i!==peer(side));
  v.target.onchange=()=>{
    const last=pairMessages(side,+v.target.value).at(-1);
    let at={date:project.date,time:project.times[side]};
    for(const x of [m,last])if(x&&stamp(x)>stamp(at))at=x;
    v.day.value=at.date;v.time.value=at.time;
  };v.target.onchange();
}
function insertDialog(side,anchor,offset,type,content={}){
  const editing=offset===0, other=peer(side), old=editing?anchor:null;
  const list=pairMessages(side,other),index=anchor?list.indexOf(anchor)+(offset===1?1:0):list.length;
  const before=list[index-1],after=list[index+(editing?1:0)];
  const isCall=type==='call', text=type==='text', label=isCall?'call':text?'message':'attachment';
  let media=old?.image||content.image||'';
  const initial=anchor||{date:project.date,time:project.times[side]};
  const d=modal(editing?'Edit '+label:'Add '+label+(anchor?(offset<0?' before':' after'):''),`
    ${text?'<label class="field">Message<textarea name="body" maxlength="16000" rows="3" autofocus></textarea></label><div class="attached"><img alt="Attached photo" hidden><button type="button" class="add-media btn outline">Add photo</button><button class="remove" type="button" hidden>Remove</button></div>':''}
    <label class="field">From<select name="sender"></select></label>
    ${dateInputs}
    <p class="field-note timing"></p>
    ${isCall?'<div class="two-fields"><label class="field">Call type<select name="mode"><option value="voice">Voice call</option><option value="video">Video call</option></select></label><label class="field">Result<select name="result"><option value="answered">Answered</option><option value="missed">No answer / Missed</option></select></label></div><label class="field">Duration in seconds<input type="number" min="1" max="86400" required name="seconds"></label>':'<label class="field">Check marks<select name="receipt"><option value="read">Read</option><option value="delivered">Delivered</option><option value="sent">Sent</option></select></label><label class="switch-label"><input type="checkbox" name="forwarded">Forwarded</label>'}
    ${formActions(editing?'Save changes':'Add '+label,editing?'<button type="button" class="delete">Delete</button>':'')}`,f=>{
    const v=f.elements,from=+v.sender.value;
    const item={id:uid(),text:'',image:'',receipt:'read',...old,...content,from,to:from===side?other:side,date:v.day.value,time:v.time.value};
    if(text){
      item.text=v.body.value.trim();item.image=media;
      if(!item.text&&!media){issue(d,'Enter a message or add a photo.');return false;}
    }
    if(isCall){
      const answered=v.result.value==='answered';
      item.kind='call';item.call={type:v.mode.value,answered,seconds:answered?+v.seconds.value:0};
    }else{item.receipt=v.receipt.value;item.forwarded=v.forwarded.checked;}
    if((before&&stamp(item)<stamp(before)||after&&stamp(item)>stamp(after))&&(!old||stamp(old)!==stamp(item))){
      issue(d,'Choose a time within this gap, or insert next to a different message.');return false;
    }
    if(!anchor)appendItem(item);
    else{
      project.messages.splice(project.messages.indexOf(anchor)+(offset===1?1:0),editing?1:0,item);
      refreshAll();revealMessage(side,item.id);
    }
  });
  const v=$('form',d).elements;
  for(const i of [side,other])v.sender.add(new Option(project.profiles[i].name,i));
  v.sender.value=old?.from??side;v.day.value=initial.date;v.time.value=initial.time;
  const when=m=>displayDate(m.date)+' '+displayTime(m.time);
  $('.timing',d).textContent=[before?'From '+when(before):'',after?'Up to '+when(after):''].filter(Boolean).join(' · ');
  if(editing)$('.delete',d).onclick=()=>{d.close();deleteDialog(side,old);};
  if(text){
    v.body.value=old?.text||'';
    const photo=()=>{const img=$('.attached img',d);img.hidden=$('.remove',d).hidden=!media;if(media)img.src=picture(media);};photo();
    $('.add-media',d).onclick=()=>chooseFile(imageTypes,async file=>{
      const result=await cropImage({file,aspect:16/9,width:1280,circle:false,title:'Frame message photo'});
      if(result){media=result;photo();}
    },d);
    $('.remove',d).onclick=()=>{media='';photo();};
  }
  if(isCall){
    v.mode.value=old?.call.type||'voice';v.result.value=old&&!old.call.answered?'missed':'answered';v.seconds.value=old?.call.seconds||10;
    v.result.onchange=()=>v.seconds.disabled=v.result.value==='missed';v.result.onchange();
  }else{v.receipt.value=old?.receipt||'read';v.forwarded.checked=!!old?.forwarded;}
}
