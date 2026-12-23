// Phone attachment drawer, local sharing forms, message cards and project validation.
(() => {
  'use strict';
  const sizes = ['15 minutes','1 hour','8 hours','24 hours','Until I turn it off'];
  const spans = [15,60,480,1440,0];
  const limit = 25 * 1024 * 1024;
  const symbols = {
    Gallery:'<path d="M4 6v14h14v2H4a2 2 0 0 1-2-2V6z"/><path fill-rule="evenodd" d="M7 2h13q2 0 2 2v12q0 2-2 2H8q-2 0-2-2V4q0-2 1-2M9 14h10l-3.7-5-2.7 3-1.6-1.5Z"/>',
    Camera:'<path fill-rule="evenodd" d="M7 5l2-2h6l2 2h3a2 2 0 0 1 2 2v12q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm5 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10m0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6"/>',
    Location:'<path fill-rule="evenodd" d="M12 22S4 14.5 4 10a8 8 0 1 1 16 0c0 4.5-8 12-8 12Zm0-15a2.4 2.4 0 1 0 .1 0Z"/>',
    Contact:'<circle cx="12" cy="7" r="4"/><path d="M4 17c0-6.5 16-6.5 16 0v3H4Z"/>',
    Document:'<path fill-rule="evenodd" d="M5 2h8l6 6v3h-4v7a3 3 0 1 1-3-3v-2H6v1h4a5 5 0 0 0-2 6H5q-2 0-2-2V4q0-2 2-2m7 2v5h5ZM6 10v1.5h5V10Z"/><path d="M17 13h5v2h-3v5a2.5 2.5 0 1 1-2-2.5Z"/>',
    Poll:'<rect x="4" y="4" width="11" height="4" rx="2"/><rect x="4" y="10" width="16" height="4" rx="2"/><rect x="4" y="16" width="7" height="4" rx="2"/>',
    Event:'<path fill-rule="evenodd" d="M6 4V2h2v2h8V2h2v2h2q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM4 9v11h16V9Zm3 2h5v5H7Z"/>',
    Art:'<path d="M4 2h8v2H4v16h16v-8h2v8q0 2-2 2H4q-2 0-2-2V4q0-2 2-2m2 15 3-4 2 2 3-4 4 6ZM18 1q1 5 5 5-4 1-5 5-1-4-5-5 4 0 5-5"/>',
    Forward:'<path d="M2 19v-3q0-6 6-6h6l-4-4 1.7-1.7 6.7 6.8-6.7 6.6-1.7-1.6 4-4H8q-3.8 0-3.8 4V19ZM16 6l1.7-1.7 6.6 6.8-6.6 6.6-1.7-1.6 5-5Z"/>',
    Signal:'<g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 5Q0 12 4 19M7 7Q4 12 7 17M20 5Q24 12 20 19M17 7Q20 12 17 17"/></g><path fill-rule="evenodd" d="M12 19S8 14 8 11a4 4 0 1 1 8 0c0 3-4 8-4 8Zm0-9a1 1 0 1 0 .01 0Z"/>',
    Target:'<g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3"/></g><circle cx="12" cy="12" r="4"/>'
  };
  const art = (name, size=21) => `<svg class="glyph" aria-hidden="true" fill="currentColor" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">${symbols[name]}</svg>`;
  const e = value => String(value ?? '').replace(/[<>&"']/g, c=>({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&#39;' }[c]));
  const action = (parent,selector,run) => {
    const el = $(selector,parent);
    if(el) el.onclick = ev=>{ev.stopPropagation();run(ev);};
  };
  function face(person, extra='') {
    const span = document.createElement('span');
    span.className = 'ra-face ' + extra;
    avatar(span,person);
    return span;
  }
  const field = (title,name,max,value='',type='text',required=false) =>
    `<label class="ra-field">${title}<input autocomplete="off" name="${name}" maxlength="${max}" type="${type}" value="${e(value)}" ${required ? 'required' : ''}></label>`;
  function page(side,title,content,onSubmit,back=()=>closePanel(side),editing=false) {
    const root = openPanel(side, `<div class="ra-page">
      <div class="ra-head"><button type="button" aria-label="Back">${chatIcon('back',23)}</button>${title}</div>
      <form class="ra-form" autocomplete="off"><div class="ra-scroll">${content}</div>
        ${onSubmit?`<div class="ra-end"><span class="ra-error" role="alert"></span><button class="ra-next" type="submit" aria-label="${editing?'Save changes':'Send '+title.toLowerCase().replace(/^(send|create|share) /,'')}">${editing?icon('Check',25):chatIcon('send',20)}</button></div>`:''}
      </form></div>`);
    const form = $('.ra-form',root);
    action(root,'.ra-head button',back);
    form.onsubmit = ev=>{
      ev.preventDefault();
      if(onSubmit) onSubmit(form);
    };
    return form;
  }
  function error(form,message) { $('.ra-error',form).textContent=message; }
  const previous = (side,item)=>()=>item?closePanel(side):open(side);
  function post(side,kind,payload,item) {
    const text = summary({kind,payload});
    if(!item) return sendRich(side,{kind,payload,text});
    if(project.messages.includes(item) && !item.deleted) {
      Object.assign(item,{payload,text});
      refreshAll();
    }
    closePanel(side);
    return true;
  }
  function open(side) {
    const tiles = [['Gallery','#128aff'],['Camera','#ff3678'],['Location','#00c79c'],['Contact','#009ddf'],['Document','#8261fb'],['Poll','#ffb433'],['Event','#ff3072'],['Art','#0e80ff']];
    const root = openPanel(side, `<div class="ra-shade"><div class="ra-sheet">
      <button class="ra-grip" aria-label="Close attachments"></button>
      <div class="ra-grid">${tiles.map(([key,color])=>`<button type="button" data-tile="${key}"><span style="color:${color}">${art(key)}</span>${key==='Art'?'AI images':key}</button>`).join('')}</div>
      <div class="ra-thumbs"></div></div></div>`,true);
    const dismiss=()=>closePanel(side);
    action(root,'.ra-grip',dismiss);
    action(root,'.ra-shade',ev=>{if(ev.target.classList.contains('ra-shade'))dismiss();});
    const photo=()=>{const ctx=inserts[side];dismiss();attachPhoto(side,ctx);};
    const choose={Gallery:photo,Camera:photo,Location:()=>locationPicker(side),Contact:()=>shareContact(side),Document:()=>pickDoc(side),
      Poll:()=>pollEditor(side),Event:()=>eventEditor(side),Art:()=>{notify('Choose an AI image saved on this device.');photo();}};
    $$('[data-tile]',root).forEach(b=>{b.onclick=choose[b.dataset.tile];});
    const recent = new Set();
    for(let k=project.messages.length-1;k>=0&&recent.size<8;k--) {
      const m=project.messages[k];
      if(m.image&&!m.deleted&&[m.from,m.to].includes(side)&&!m.hiddenFor?.includes(side)) recent.add(m.image);
    }
    const row=$('.ra-thumbs',root);
    for(const image of recent) {
      const b=document.createElement('button');
      b.type='button';
      b.title='Reuse this photo';
      const img=new Image();
      img.src=picture(image);img.alt='Recent photo';b.append(img);
      b.onclick=()=>{const ctx=inserts[side];dismiss();if(ctx)return insertDialog(side,ctx.anchor,ctx.offset,'text',{image:picture(image)});draftImages[side]=picture(image);updateDraft(side);};
      row.append(b);
    }
    const upload=document.createElement('button');
    upload.className='ra-pick';
    upload.innerHTML=icon('Image',24)+'Browse';
    upload.onclick=photo;
    row.append(upload);
  }

  // Poll choices retain stable identities when reordered or renamed in the editor.
  function pollEditor(side,item) {
    const p=item?.payload;
    const f=page(side,item?'Edit poll':'Create poll',`<div class="ra-pad">
      <div class="ra-label">Question</div>
      <label class="ra-box"><span>Ask question</span><input aria-label="Ask question" name="question" value="${e(p?.question)}" autocomplete="off" maxlength="255" required></label>
      <div class="ra-count"></div><div class="ra-label">Options</div><div class="ra-options"></div>
      <button type="button" class="ra-add">+ Add</button></div>
      <label class="ra-row ra-multiple">Allow multiple answers<input class="ra-toggle" name="multiple" type="checkbox" ${p&&!p.multiple?'':'checked'}></label>`,form=>{
      const question=form.elements.question.value.trim();
      const choices=$$('.ra-choice input',form).filter(node=>node.value.trim());
      const options=choices.map(node=>node.value.trim());
      const multiple=form.elements.multiple.checked;
      if(!question||options.length<2)return error(form,'Enter a question and at least two options.');
      if(new Set(options.map(value=>value.toLowerCase())).size!==options.length)return error(form,'Use a different name for each option.');
      const votes=[];
      for(const vote of p?.votes??[]) {
        const option=choices.findIndex(node=>node.dataset.key===String(vote.option));
        if(option>=0&&(multiple||!votes.some(v=>v.who===vote.who)))votes.push({...vote,option});
      }
      post(side,'poll',{question,options,multiple,votes},item);
    },previous(side,item),!!item);
    const container=$('.ra-options',f), add=$('.ra-add',f);
    function count(input,node) {
      const draw=()=>{node.textContent=input.value.length+'/'+input.maxLength;};
      input.addEventListener('input',draw);draw();
    }
    count(f.elements.question,$('.ra-count',f));
    function adjust() {
      const all=$$('.ra-choice',f);
      add.hidden=all.length>=12;
      all.forEach((row,i)=>{
        const input=$('input',row);
        input.setAttribute('aria-label','Option '+(i+1));input.placeholder='Option '+(i+1);
        $('.ra-remove',row).hidden=all.length<=2;
        $('.ra-move',row).title=i?'Move option up':'Move option down';
      });
    }
    function option(value='',key='') {
      const row=document.createElement('div');row.className='ra-choice';
      row.innerHTML=`<div class="ra-box"><input maxlength="100" value="${e(value)}" data-key="${key}" autocomplete="off">
        <button type="button" class="ra-remove" aria-label="Remove option">${icon('X',16)}</button>
        <button class="ra-move" type="button" aria-label="Reorder option"><span></span></button></div><div class="ra-count"></div>`;
      container.append(row);
      const input=$('input',row);
      count(input,$('.ra-count',row));
      action(row,'.ra-remove',()=>{row.remove();adjust();});
      action(row,'.ra-move',()=>{
        if(row.previousElementSibling)container.insertBefore(row,row.previousElementSibling);
        else container.insertBefore(row.nextElementSibling,row);
        adjust();
      });
      adjust();
      return input;
    }
    (p?.options||['','']).forEach((text,i)=>option(text,i));
    add.onclick=()=>{if(!add.hidden)option().focus();};
  }
  function pollDetails(side,item) {
    const p=item.payload;
    const f=page(side,'Poll details',`<div class="ra-group ra-title">${e(p.question)}</div>`);
    const scroll=$('.ra-scroll',f);
    const counts=p.options.map((_,i)=>p.votes.filter(v=>v.option===i).length);
    p.options.forEach((text,i)=>{
      const votes=p.votes.filter(v=>v.option===i);
      const group=document.createElement('div');
      group.className='ra-group';
      group.innerHTML=`<div class="ra-voters"><b>${e(text)}</b><span>${votes.length&&Math.max(...counts)===votes.length?'★ ':''}${votes.length} vote${votes.length===1?'':'s'}</span></div>`;
      for(const vote of votes){
        const who=project.profiles[vote.who]||{name:'Contact'};
        const row=document.createElement('div');
        row.className='ra-voter';
        row.append(face(who));
        const stamp=Date.now()-vote.at<60000?'Just now':new Date(vote.at).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
        row.insertAdjacentHTML('beforeend',`<span>${vote.who===side?'You':e(who.name)}<small>${e(stamp)}</small></span>`);
        group.append(row);
      }
      scroll.append(group);
    });
  }
  function renderPoll(side,item,card) {
    const p=item.payload;
    const count=new Set(p.votes.map(v=>v.who)).size;
    card.innerHTML=`<strong class="ra-question">${e(p.question)}</strong><div class="ra-sub">${icon('CheckCircle2',13)}${p.multiple?'Select one or more':'Select one'}</div>`;
    p.options.forEach((label,i)=>{
      const votes=p.votes.filter(v=>v.option===i);
      const selected=votes.some(v=>v.who===side);
      const row=document.createElement('button');
      row.type='button';row.className='ra-vote';row.setAttribute('aria-pressed',selected);
      row.innerHTML=`<span class="ra-radio">${selected?icon('Check',14):''}</span><span>${e(label)}</span>
        <span class="ra-score">${votes.length}</span><span class="ra-track"><span style="width:${100*votes.length/(count||1)}%"></span></span>`;
      for(const vote of votes.slice(-3)) $('.ra-score',row).prepend(face(project.profiles[vote.who]||{name:'Contact'}));
      row.onclick=ev=>{
        ev.stopPropagation();
        const next=p.votes.filter(v=>v.who!==side||(p.multiple&&v.option!==i));
        if(!selected)next.push({who:side,option:i,at:Date.now()});
        p.votes=next;
        refreshAll();
      };
      card.append(row);
    });
    stamp(card,side,item);
    line(card,'View votes',()=>pollDetails(side,item));
  }

  function shareContact(side,item) {
    const p=item?.payload;
    let photo=p?.photo||'';
    const f=page(side,item?'Edit contact':'Share contact',`<div class="ra-pad">
      <button class="ra-profile" aria-label="Choose contact photo" type="button"></button>
      <button class="ra-photo" type="button">Upload profile photo</button>
      <button class="ra-no-photo" type="button">Remove photo</button>
      ${field('Name','contactName',48,p?.name,'text',true)}
      ${field('Phone number','phone',48,p?.phone,'tel')}
      <label class="ra-row">Business account<input name="business" type="checkbox" class="ra-toggle" ${p?.business?'checked':''}></label>
      ${field('Description','description',200,p?.description)}
      </div>`,form=>{
      const v=form.elements;
      const name=v.contactName.value.trim();
      if(!name)return error(form,'Enter a contact name.');
      post(side,'contact',{name,photo,phone:v.phone.value.trim(),business:v.business.checked,description:v.description.value.trim()},item);
    },previous(side,item),!!item);
    function preview() {
      $('.ra-profile',f).replaceChildren(face({name:f.elements.contactName.value||'?',photo}));
      $('.ra-no-photo',f).hidden=!photo;
    }
    $('.ra-profile',f).onclick=$('.ra-photo',f).onclick=()=>chooseFile(imageTypes,async file=>{
      const img=await cropImage({file,title:'Contact photo',width:512,circle:true});
      if(img){photo=img;preview();}
    });
    $('.ra-no-photo',f).onclick=()=>{photo='';preview();};
    f.elements.contactName.oninput=preview;preview();
  }
  function renderContact(side,item,card) {
    const p=item.payload;
    const message=()=>{
      const target=findContact({name:p.name,photo:p.photo,status:p.business?'Business account':p.phone||'online'});
      if(target===side)return notify('This is your own contact.');
      if(target>=0)chatWith(side,target);
    };
    card.innerHTML=`<button type="button" class="ra-contact"><span><b>${e(p.name)}</b>${p.business?'<small>Business account</small>':''}${p.description?`<span>${e(p.description)}</span>`:''}</span></button>`;
    $('.ra-contact',card).prepend(face(p));
    const details=()=>{
      const f=page(side,p.business?'Business info':'Contact info',`<div class="ra-person"><b>${e(p.name)}</b>${p.phone?`<div>${e(p.phone)}</div>`:''}${p.business?'<small>Business account</small>':''}<span>${e(p.description)}</span></div>`);
      $('.ra-person',f).prepend(face(p));
      line($('.ra-scroll',f),'Message',message);
    };
    action(card,'.ra-contact',details);
    stamp(card,side,item);
    line(card,'Message',message);
    if(p.business)line(card,'View business',details);
    const fw=document.createElement('button');fw.type='button';fw.className='ra-forward';
    fw.setAttribute('aria-label','Forward contact');fw.innerHTML=art('Forward',19);
    fw.onclick=ev=>{ev.stopPropagation();forwardMessage(side,item);};
    card.append(fw);
  }

  // Offline street artwork. Choosing a place never requests a real device position.
  const places=[['The Commons','Central Avenue'],['Maple Café','85 Market Street'],['City Library','14 College Lane'],['Riverside Park','Riverside Drive']];
  function mapTile(p,owner) {
    const map=document.createElement('div');
    map.className='ra-map'+(p.mode==='ended'?' ra-ended':'');
    if(p.map) {
      const img=new Image();img.alt='Map';img.src=p.map;map.append(img);
    } else {
      map.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 330 190" preserveAspectRatio="xMidYMid slice" aria-label="Illustrated map">
       <path fill="var(--ra-park)" d="M0 80 85 0H0Zm205 110 61-63 45 35-28 28Z"/>
       <path fill="var(--ra-water)" d="M260 0Q296 31 270 57T275 104L330 153V0Z"/>
       <g transform="rotate(41 165 95)" fill="none" stroke="var(--ra-road)">
        <path stroke-width="2" d="M-40-34h144q6 0 6 6v46h85m-235 8h130V-80M-40 50H180V-50m33-30v110h150M-40 82h185v95M-40 115h350M-30 193h395M-20 227h400M14-90v320M49-65v175q0 5 5 5h18v140M102 50v200M184 90v150M216 72v140M297-45v310M335-36v245M255 48H145V-70m117 169h86M159 212v-97"/>
        <path stroke-width="6" d="M-40 150h460M254-100v400"/>
        <path stroke-width="3.5" d="M70 280V90l43-43V-70M113 72h276"/>
        <g fill="var(--ra-label)" stroke="none" font-size="10" font-weight="500" paint-order="stroke">
          <text x="66" y="153">Market St</text><text x="166" y="153">Market St</text>
          <text x="20" y="257" transform="rotate(-90)">Central Ave</text>
          <text x="-96" y="116" transform="rotate(-90)">College Ln</text>
        </g>
       </g>
       <g fill="var(--ra-place)" font-size="10"><text x="40" y="53">Maple Café</text><text x="214" y="141">City Library</text><text x="170" y="17">The Commons</text></g>
       <g stroke="white" stroke-width="1.25" fill="#ff8825"><circle cx="101" cy="49" r="6"/><circle cx="205" cy="138" r="6" fill="#819ca9"/><circle cx="162" cy="13" r="6" fill="#1da46c"/></g>
       <path d="M99 46v3h4v-3m-2 0v7m101 84h6l-3-2zm3 1v3" fill="white" stroke="white" stroke-width="1"/>
       </svg>`;
    }
    const marker=document.createElement('span');
    marker.className='ra-marker';
    marker.style.left=p.x+'%';marker.style.top=p.y+'%';
    if(owner)marker.append(face(owner));
    else marker.innerHTML=art('Location',36);
    map.append(marker);
    return map;
  }
  function locationPicker(side,item) {
    const p=item?.payload;
    const init={mode:'place',name:'',address:'',map:'',x:50,y:50,duration:15,comment:'',started:0,...p};
    if(item)return sharePlace(side,item,init);
    const f=page(side,'Send location',`<div class="ra-mapbox"></div>
      <button type="button" class="ra-loc" data-mode="live"><span>${art('Signal',22)}</span>Share live location</button>
      <button type="button" class="ra-loc" data-mode="request"><span>${art('Location',20)}</span>Request location</button>
      <button type="button" class="ra-loc" data-mode="ended"><span>${icon('Clock3',19)}</span>Live location ended</button>
      <div class="ra-near">Nearby places</div>
      <button type="button" class="ra-loc ra-current" data-mode="place"><span>${art('Target',21)}</span><div>Send your current location<small>Edit the pin or upload a map</small></div></button>
      ${places.map(([name,address],i)=>`<button class="ra-loc ra-public" type="button" data-mode="place" data-place="${i}"><span>${art('Location',20)}</span><div>${name}<small>${address}</small></div></button>`).join('')}`,null,previous(side,item));
    $('.ra-mapbox',f).append(mapTile(init));
    for(const b of $$('[data-mode]',f))b.onclick=()=>{
      init.mode=b.dataset.mode;
      if(init.mode==='request')return post(side,'location',init,item);
      if(b.dataset.place)[init.name,init.address]=places[b.dataset.place];
      sharePlace(side,item,init);
    };
  }
  function sharePlace(side,item,data) {
    const f=page(side,item?'Edit location':'Send location',`<div class="ra-mapbox ra-draggable"></div>
      <div class="ra-pad">
      <div class="ra-map-buttons"><button class="ra-photo" type="button">Use map image</button><button type="button" class="ra-recenter">${art('Target',17)} Center pin</button></div>
      <label class="ra-field">Location type<select name="mode"><option value="place">Location</option><option value="live">Share live location</option><option value="ended">Live location ended</option><option value="request">Request location</option></select></label>
      <div class="ra-timings">${sizes.map((label,i)=>`<button type="button" data-minutes="${spans[i]}">${label}</button>`).join('')}</div>
      <div class="ra-place-info">${field('Place name','place',100,data.name)}${field('Address','address',180,data.address)}</div>
      ${field('Add comment','comment',500,data.comment)}
      </div>`,form=>{
      const v=form.elements;
      const renew=data.mode==='live'&&(!data.started||!item||item.payload.mode!=='live'||data.duration!==item.payload.duration);
      post(side,'location',{...data,name:v.place.value.trim(),address:v.address.value.trim(),comment:v.comment.value.trim(),
        started:renew?Date.now():data.started},item);
    },()=>item?closePanel(side):locationPicker(side),!!item);
    const box=$('.ra-mapbox',f);
    const drawMap=()=>box.replaceChildren(mapTile(data,data.mode==='place'?null:project.profiles[item?.from??side]));
    const adjust=()=>{
      data.mode=f.elements.mode.value;
      $('.ra-timings',f).hidden=data.mode!=='live';
      $('.ra-place-info',f).hidden=data.mode==='request';
      for(const b of $$('[data-minutes]',f))b.setAttribute('aria-pressed',+b.dataset.minutes===data.duration);
      drawMap();
    };
    f.elements.mode.value=data.mode;f.elements.mode.onchange=adjust;adjust();
    for(const b of $$('[data-minutes]',f))b.onclick=()=>{data.duration=+b.dataset.minutes;adjust();};
    box.onclick=ev=>{
      const rect=box.getBoundingClientRect();
      data.x=Math.round(Math.max(10,Math.min(90,100*(ev.clientX-rect.left)/rect.width)));
      data.y=Math.round(Math.max(18,Math.min(82,100*(ev.clientY-rect.top)/rect.height)));
      drawMap();
    };
    action(f,'.ra-recenter',()=>{data.x=50;data.y=50;drawMap();});
    action(f,'.ra-photo',()=>chooseFile(imageTypes,async file=>{
      const map=await cropImage({file,title:'Frame map',aspect:16/9,circle:false,width:1024});
      if(map){data.map=map;drawMap();}
    }));
  }
  function ended(p) {
    return p.mode==='ended'||(p.mode==='live'&&p.duration>0&&Date.now()>=p.started+p.duration*60000);
  }
  function locTitle(p) {
    if(ended(p))return 'Live location ended';
    if(p.mode==='request')return 'Location request';
    if(p.mode==='place')return p.name||'Current location';
    return p.duration?'Live for '+sizes[spans.indexOf(p.duration)]:'Sharing live location';
  }
  function renderPlace(side,item,card) {
    const p=item.payload;
    const live=p.mode==='live'&&!ended(p),request=p.mode==='request';
    if(!request){
      const show=document.createElement('button');show.type='button';show.className='ra-openmap';
      show.setAttribute('aria-label','Show location');
      const tile=()=>mapTile(ended(p)?{...p,mode:'ended'}:p,p.mode==='place'?null:project.profiles[item.from]);
      show.append(tile());card.append(show);
      show.onclick=ev=>{
        ev.stopPropagation();
        const f=page(side,'Location',`<div class="ra-pad"><b>${e(locTitle(p))}</b>${p.mode!=='place'?`<div>${e(p.name)}</div>`:''}<div>${e(p.address)}</div><div>${e(p.comment)}</div></div>`);
        $('.ra-scroll',f).prepend(tile());
      };
    }
    const detail=document.createElement('div');
    detail.className='ra-loc-info';
    const label=locTitle(p);
    detail.innerHTML=`<div class="ra-loc-label">${live?art('Signal',22):request?art('Location',18):''}<span>${e(label)}</span></div>`;
    detail.append(makeMeta(side,item));card.append(detail);
    const notes=[!request&&p.mode!=='place'&&p.name,!request&&p.address,p.comment].filter(Boolean);
    if(notes.length)card.insertAdjacentHTML('beforeend',`<div class="ra-comment">${notes.map(e).join('<br>')}</div>`);
    if(request)line(card,'Share location',()=>locationPicker(side));
    if(live&&side===item.from)line(card,'Stop sharing',()=>{
      p.mode='ended';item.text=locTitle(p);refreshAll();
    });
    if(live&&p.duration)card.dataset.expires=p.started+p.duration*60000;
  }
  // Expire all visible copies of a live location, including after a sleeping tab resumes.
  setInterval(()=>{
    if($$('[data-expires].ra-card').some(card=>Date.now()>=Number(card.dataset.expires)))refreshAll();
  },2000);

  const formatSize=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB';
  function pickDoc(side,item) {
    chooseFile('',async file=>{
      if(file.size>limit)throw new Error('Choose a document up to 25 MB.');
      const content=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(new Error('Cannot read this file.'));
        reader.readAsDataURL(file);
      });
      docEditor(side,item,{name:file.name.slice(0,255),size:file.size,content,caption:item?.payload.caption||''});
    });
  }
  function docEditor(side,item,data={...item.payload}) {
    const f=page(side,item?'Edit document':'Send document',`<div class="ra-pad ra-file-info">${art('Document',44)}
      <b>${e(data.name)}</b>${formatSize(data.size)}<button class="ra-photo" type="button">Choose another file</button>
      ${field('Add a caption','caption',1000,data.caption)}</div>`,form=>{
        post(side,'document',{...data,caption:form.elements.caption.value.trim()},item);
      },previous(side,item),!!item);
    action(f,'.ra-photo',()=>pickDoc(side,item));
  }
  function renderDoc(side,item,card) {
    const p=item.payload;
    card.innerHTML=`<button type="button" class="ra-doc" aria-label="Download ${e(p.name)}">${art('Document',26)}<span>${e(p.name)}<small>${formatSize(p.size)}</small></span>${icon('Download',19)}</button>${p.caption?`<div class="ra-comment">${e(p.caption)}</div>`:''}`;
    action(card,'.ra-doc',()=>{
      const data=atob(p.content);
      const bytes=new Uint8Array(data.length);
      for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
      saveFile(new Blob([bytes],{type:'application/octet-stream'}),p.name);
    });
    stamp(card,side,item);
  }
  function eventEditor(side,item) {
    const p=item?.payload;
    const f=page(side,item?'Edit event':'Create event',`<div class="ra-pad">
      ${field('Event name','titleText',120,p?.title,'text',true)}
      ${field('Date','day',10,p?.day||project.date,'date',true)}
      ${field('Time','clock',5,p?.clock||project.times[side],'time',true)}
      ${field('Location or link','where',240,p?.where)}
      ${field('Description','note',600,p?.note)}</div>`,form=>{
      const v=form.elements;
      if(!v.titleText.value.trim())return error(form,'Enter an event name.');
      post(side,'event',{title:v.titleText.value.trim(),day:v.day.value,clock:v.clock.value,where:v.where.value.trim(),note:v.note.value.trim(),going:p?.going||[]},item);
    },previous(side,item),!!item);
    f.elements.day.max='9999-12-31';f.elements.day.min='0001-01-01';
  }
  function renderEvent(side,item,card) {
    const p=item.payload;
    card.innerHTML=`<div class="ra-event">${art('Event',20)}<span><b>${e(p.title)}</b><small>${e(displayDate(p.day))} · ${e(displayTime(p.clock))}</small></span></div>
      ${p.where||p.note?`<div class="ra-comment">${[p.where,p.note].filter(Boolean).map(e).join('<br>')}</div>`:''}`;
    stamp(card,side,item);
    line(card,(p.going.includes(side)?'✓ Going':'I’m going')+' · '+p.going.length,()=>{
      p.going=p.going.includes(side)?p.going.filter(id=>id!==side):p.going.concat(side);
      refreshAll();
    });
  }

  function stamp(card,side,item) {
    const row=document.createElement('div');row.className='ra-stamp';
    row.append(makeMeta(side,item));card.append(row);
  }
  function line(card,title,handler) {
    const button=document.createElement('button');button.type='button';button.className='ra-line';button.textContent=title;
    button.onclick=ev=>{ev.stopPropagation();handler();};card.append(button);
  }
  const renderers={poll:renderPoll,contact:renderContact,location:renderPlace,document:renderDoc,event:renderEvent};
  const editors={poll:pollEditor,contact:shareContact,location:locationPicker,document:docEditor,event:eventEditor};
  function render(side,item,bubble) {
    const card=document.createElement('div');
    bubble.classList.add('ra-rich','ra-'+item.kind);
    card.className='ra-card';
    bubble.append(card);
    renderers[item.kind](side,item,card);
  }
  function edit(side,item) {editors[item.kind](side,item);}
  function summary(item) {
    const p=item.payload;
    switch(item.kind) {
      case 'poll':return 'Poll · '+p.question;
      case 'location':return locTitle(p);
      case 'contact':return 'Contact · '+p.name;
      case 'document':return p.name;
      case 'event':return 'Event · '+p.title;
      default:return item.text||'';
    }
  }
  function clean(raw) {
    const fail=()=>{throw new Error('Invalid attachment in this Chat Studio project.');};
    function str(v,n,required=false) {
      if(typeof v!=='string'||v.length>n||(required&&!v.trim()))fail();
      return v;
    }
    function flag(v) { if(typeof v!=='boolean')fail();return v; }
    function num(v,max,min=0) { if(!Number.isSafeInteger(v)||v<min||v>max)fail();return v; }
    function list(v,max) { if(!Array.isArray(v)||v.length>max)fail();return v; }
    function image(v,avatar=false) {
      if(v===''||(avatar&&['avatar0','avatar1'].includes(v)))return v;
      str(v,12000000,true);
      if(!/^data:image\/(?:jpeg|png|webp);base64,/.test(v))fail();
      const payload=v.slice(v.indexOf(',')+1);
      if(payload.length<16||payload.length%4||/[^a-zA-Z0-9+/]/.test(payload.replace(/={1,2}$/,'')))fail();
      const header=atob(payload.slice(0,16));
      if(!header.startsWith('\xff\xd8\xff')&&!header.startsWith('\x89PNG\r\n\x1a\n')&&!(header.startsWith('RIFF')&&header.endsWith('WEBP')))fail();
      return v;
    }
    const p=raw.payload;
    if(!p||typeof p!=='object')fail();
    switch(raw.kind) {
      case 'poll':{
        const options=list(p.options,12).map(v=>str(v,100,true));
        if(options.length<2)fail();
        const multiple=flag(p.multiple);
        const voters=new Set();
        const votes=list(p.votes,36).map(v=>{
          const who=num(v.who,2),option=num(v.option,options.length-1);
          const key=multiple?who+'_'+option:who;
          if(voters.has(key))fail();voters.add(key);
          return {who,option,at:num(v.at,8640000000000000)};
        });
        return {question:str(p.question,255,true),options,multiple,votes};
      }
      case 'contact':return {name:str(p.name,48,true),phone:str(p.phone,48),business:flag(p.business),description:str(p.description,200),photo:image(p.photo,true)};
      case 'location':
        if(!['place','request','live','ended'].includes(p.mode)||!spans.includes(p.duration))fail();
        return {name:str(p.name,100),address:str(p.address,180),comment:str(p.comment,500),mode:p.mode,map:image(p.map),
          x:num(p.x,100),y:num(p.y,100),started:num(p.started,8640000000000000),duration:p.duration};
      case 'document':{
        const size=num(p.size,limit);
        const content=str(p.content,Math.ceil(size/3)*4);
        if(content.length%4||/[^a-zA-Z0-9+/]/.test(content.replace(/={1,2}$/,''))||content.length*3/4-(content.endsWith('==')?2:content.endsWith('=')?1:0)!==size)fail();
        return {name:str(p.name,255,true),content,size,caption:str(p.caption,1000)};
      }
      case 'event':{
        const day=str(p.day,10),date=new Date(day+'T00:00:00Z');
        if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(+date)||!date.toISOString().startsWith(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.clock))fail();
        return {title:str(p.title,120,true),day,clock:str(p.clock,5),where:str(p.where,240),note:str(p.note,600),going:list(p.going,3).map(v=>num(v,2))};
      }
      default:fail();
    }
  }
  window.Attachments=Object.freeze({open,render,edit,summary,clean});
})();
