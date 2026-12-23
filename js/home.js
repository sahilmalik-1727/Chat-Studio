// Each phone has its own chat list preferences. Message history is shared by pairs.
(() => {
  'use strict';

  const flags = [
    ['pin','Pin chat'],['mute','Mute'],['star','Favourite'],
    ['archive','Archive'],['group','Group'],['work','Work'],['ring','Status ring']
  ];
  const sessions = [];
  const escape = text => String(text ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  const stamp = m => m ? m.date + m.time : '';
  function clock(time) {
    return displayTime(time).replace(/ AM$/i,' a.m.').replace(/ PM$/i,' p.m.');
  }
  function dateLabel(message, detailed = false) {
    if (!message) return '';
    const diff = (Date.parse(project.date) - Date.parse(message.date)) / 86400000;
    const day = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : message.date;
    return detailed ? day + ', ' + clock(message.time) : diff === 0 ? clock(message.time) : day;
  }

  // Rebuild the preferences with recognized keys only when loading a local project file.
  function clean(raw) {
    if (!Array.isArray(raw.home)) return;
    return [0,1,2].map(side => {
      const preferences = {};
      for (const [key, data] of Object.entries(raw.home[side] || {})) {
        const id = Number(key);
        if (!Number.isInteger(id) || id < 0 || id === side || id >= raw.profiles.length || !data) continue;
        const entry = {
          unread: Number.isInteger(data.unread) ? Math.max(0,Math.min(9999,data.unread)) : 0,
          badge: Number.isInteger(data.badge) && data.badge < 6 && data.badge >= 0 ? data.badge : null,
          preview: typeof data.preview === 'string' ? data.preview.slice(0,300) : '',
          last: typeof data.last === 'string' ? data.last : ''
        };
        for (const [name] of flags) entry[name] = data[name] === true;
        preferences[id] = entry;
      }
      return preferences;
    });
  }

  function seed(data) {
    if (data.home) return;
    data.home = [{},{},{}];
    const demos = [
      [
        ['Weekend Hikes 🥾','Sam: Meet at the trailhead at nine?',12,'group ring'],
        ['Studio Team','Jess: Love the new cover!',4,'work group mute'],
        ['Oakfield Cycles','Your bike is ready for pickup',1,'work'],
        ['Lakeside Book Club','Ari: I can bring extra copies',3,'group mute star'],
        ['Ella James','See you on Saturday 👋',0,'ring star'],
        ['Juniper Coffee','Don’t forget our winter tasting!',0,'']
      ],[
        ['Northline Collective','Mila: See you in the morning!',8,'group ring'],
        ['Willow & Co.','New arrivals are here 🎁',1,'work'],
        ['Summit Runners','Jo: Sunset run at 6 today',12,'group'],
        ['Makers Market','Drew: I’ll bring the table',1,'group work star'],
        ['Sam Taylor','Thank you for the photos!',0,'ring mute'],
        ['River Road Café','Reservation confirmed for two',0,'']
      ],[
        ['The Garden Club','Pia: Any spare pots?',3,'group ring'],
        ['Harbour Studio','The new layout is looking great',0,'work'],
        ['Cedar Trail','Jules: Lunch in the park?',1,'group star'],
        ['Design Exchange','Noah: Review moved to Thursday',1,'group work mute'],
        ['Morgan Lee','When do you get in?',0,'star ring'],
        ['Two Pines Bakery','See you at the pop-up!',0,'']
      ]
    ];
    demos.forEach((contacts,side) => {
      data.home[side][side === 0 ? 1 : 0] = {pin:true,star:true};
      contacts.forEach(([name,text,unread,tags],n) => {
        const date = new Date(Math.max(Date.parse('0001-01-01'),Date.parse(data.date) - (1 + Math.floor(n / 2)) * 86400000)).toISOString().slice(0,10);
        const time = date === data.date ? '00:00' : n % 2 ? '10:14' : '17:09';
        const id = data.profiles.push({name,status:tags.includes('group') ? 'Group' : 'Available',photo:''}) - 1;
        const entry = data.home[side][id] = {unread,badge:n};
        for (const flag of tags.split(' ').filter(Boolean)) entry[flag] = true;
        data.messages.push({id:uid(),from:id,to:side,text,date,time,image:'',receipt:'read'});
      });
    });
  }

  const paths = {
    search: '<circle cx="10.25" cy="10.25" r="6.7"/><path d="m15.3 15.3 5.4 5.4"/>',
    Chats: '<path d="M2.5 5.5h17a1.8 1.8 0 0 1 1.8 1.8v10.4a1.8 1.8 0 0 1-1.8 1.8H7a1.8 1.8 0 0 1-1.8-1.8V9Z"/><path d="M9 10.5h8M9 14.2h5"/>',
    Calls: '<path d="M4 4h4.2l.7 3.7a1 1 0 0 1-.3 1L6 11a17 17 0 0 0 7 7l2.3-2.6a1 1 0 0 1 1-.3l3.7.7V20C11.25 20 4 12.75 4 4Z"/>',
    Updates:'<path d="M8 3A9.6 9.6 0 0 1 20.9 8.3M21.5 11.9a9.6 9.6 0 0 1-13.8 8.5l-5.4 1.3L4 16.6A9.65 9.65 0 0 1 5 5.5"/><circle cx="12" cy="12" r="5.1"/>',
    Communities:'<circle cx="12" cy="7.7" r="2.9"/><circle cx="4.2" cy="9" r="1.9"/><circle cx="19.8" cy="9" r="1.9"/><path d="M6.5 19v-1c0-5.7 11-5.7 11 0v1zM3.8 14Q.7 14.2.7 17.6H3M20.2 14q3.1.2 3.1 3.6H21"/>',
    Tools: '<path d="M4.5 3h15M3.8 7h16.4l1.4 6.5H2.4zM5 14v6h9v-6m5 0v6"/>',
    archive: '<path d="M3.5 7h17v13h-17zM3.5 7l2-3h13l2 3M12 10v7m-3-3 3 3 3-3"/>',
    pin: '<path d="M8 3h8m-7 0v8l-3 5h12l-3-5V3m-3 13v6" fill="currentColor"/>',
    mute: '<path d="M4 3l17 18M6 8c-1 7 0 5-2 9h13m1-5c0-6 0-7-4-8V3a2 2 0 0 0-4 0v1M10 20q2 3 4 0"/>',
    new: '<path fill="currentColor" d="M2 5.5h17a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V10z"/><path stroke="var(--ch-action)" d="M10.4 12.5h5.8m-2.9-2.9v5.8"/>',
    plus: '<path d="M12 6v12m-6-6h12"/>',
    callAdd: '<path d="M4 4h4l1 4-3 3q2.5 5 7 7l3-3 4 1v4C11.5 20 4 12.5 4 4ZM14 7h7m-3.5-3.5v7"/>',
    missed:'<path d="m4 5 8 8 8-8M4 11V5h6"/>',
    incoming:'<path d="M5 19 19 5M5 9v10h10"/>',
    outgoing:'<path d="M5 19 19 5M9 5h10v10"/>'
  };
  function symbol(name,size=20) {
    return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">${paths[name]}</svg>`;
  }

  // Small, locally drawn profile emblems for the example chats.
  const badges = [
    ['#113d46','<circle fill="#fbb871" cx="27" cy="14" r="7"/><path fill="#73b8b4" d="m-3 34 16-22 11 14 5-6 16 14Z"/><path fill="white" d="m7 20 6-8 7 9-6-3-3 3-1-2Z"/>'],
    ['#292238','<path fill="#ffa668" d="M9 12h16L9 29ZM19 29h15V12Z"/><circle cx="26" cy="15" r="4" fill="#e781a1"/>'],
    ['#e3f3ff','<path fill="none" stroke="#136094" stroke-width="3" d="M7 23c6-11 11-11 14-3s9 7 14-3M6 29c6-11 11-11 14-3s9 7 14-3"/><circle cx="28" cy="12" r="5" fill="#e97b4c"/>'],
    ['#ffd27d','<path stroke="#172633" stroke-width="3.3" fill="none" d="M8 13h7a6 6 0 0 1 6 6v12c-2-3-5-4-13-4zM34 13h-7a6 6 0 0 0-6 6v12c2-3 5-4 13-4z"/>'],
    ['#fddde4','<circle cx="21" cy="16" r="5" fill="#a32750"/><path fill="#a32750" d="M12 29v-2c0-7 18-7 18 0v2z"/>'],
    ['#305c40','<g fill="#f8e6cf"><path d="M10 17h19q0 12-9 12t-10-12Z"/><path d="M27 18c9-2 8 7 0 6M17 9c-2 3 2 3 0 6m5-6c-2 3 2 3 0 6M11 32h18" stroke="#f8e6cf" stroke-width="1.6" fill="none"/></g>']
  ];
  function portrait(id,config={},small=false) {
    const profile = project.profiles[id];
    const badge = badges[config.badge];
    const color = ['#305c40','#6b455e','#345884','#875935','#83394c','#226367'][id%6];
    let content = escape(Array.from(profile.name)[0]?.toUpperCase());
    if (profile.photo) content = `<img alt="" src="${escape(picture(profile.photo))}"/>`;
    else if (badge) content = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 42 42" width="42" height="42" aria-hidden="true"><rect width="42" height="42" fill="${badge[0]}"/>${badge[1]}</svg>`;
    else if (config.group) content = symbol('Communities',25);
    return `<span class="ch-face${config.ring?' ch-ring':''}${small?' ch-small':''}" style="background:${color}">${content}</span>`;
  }

  function contacts(side) {
    const prefs = project.home[side];
    const latest = new Map();
    for (const m of project.messages) {
      if (m.hiddenFor?.includes(side)) continue;
      if (m.from === side) latest.set(m.to,m);
      else if (m.to === side) latest.set(m.from,m);
    }
    return project.profiles.flatMap((profile,id) => {
      if (id === side || (id >= 3 && !prefs[id] && !latest.has(id) && peer(side) !== id)) return [];
      const cfg = prefs[id] || {};
      const m = latest.get(id);
      const caption = cfg.preview && cfg.last === (m?.id || '') ? cfg.preview : '';
      const summary = caption || (m ? messageSummary(m) : profile.status || 'Tap to chat');
      return [{id,profile,cfg,m,summary,caption}];
    }).sort((a,b) => Number(!!b.cfg.pin)-Number(!!a.cfg.pin) ||
      stamp(b.m).localeCompare(stamp(a.m)) || a.id-b.id);
  }

  function snippet(side,row) {
    const {id,profile,m,summary,caption} = row;
    if (!m || caption) return escape(summary);
    if (m.deleted) return `<i>${m.from === side ? 'You deleted this message' : 'This message was deleted'}</i>`;
    const incoming = m.from !== side;
    let label = summary, prefix = '';
    if (m.kind === 'call') {
      const missed = incoming && !m.call?.answered;
      const video = m.call?.type === 'video';
      const call = video ? 'Video call' : 'Voice call';
      const arrow = missed ? 'missed' : incoming ? 'incoming' : 'outgoing';
      prefix = `<span class="ch-direction ${missed?'ch-missed':''}">${symbol(arrow,15)}</span>`;
      label = missed ? 'Missed ' + call.toLowerCase() : call;
    } else {
      if (!incoming) prefix = `<span class="ch-ticks ${m.receipt==='read'?'ch-read':''}">${chatIcon(m.receipt==='sent'?'single':'double',16)}</span>`;
      if (m.image) prefix += icon('Image',14);
      if (m.kind==='document') prefix += icon('Files',14);
      if (m.kind==='contact') prefix += icon('UserRound',14);
    }
    const reaction = [side,id].find(k => m.reactions?.[k]);
    if (reaction !== undefined) {
      const who = reaction===side ? 'You' : profile.name.split(' ')[0];
      return escape(who + ' reacted ' + m.reactions[reaction] + ' to “') + prefix + escape(label) + '”';
    }
    return prefix + escape(label);
  }

  function chatRow(side,row,mode='chat') {
    const {id,profile,cfg,m} = row;
    const normal = mode === 'chat', unread = normal && cfg.unread;
    const modeText = mode === 'edit' ? 'Edit chat details' : mode === 'status' ? 'See status' : 'Open chat';
    const header = normal ? `<span class="ch-time">${dateLabel(m)}</span>` : '';
    const desc = normal ? snippet(side,row) : escape(profile.status || (cfg.group ? 'Group' : 'Available'));
    return `<div class="ch-row${unread?' ch-unread':''}" data-ch-row="${id}">
      <button class="ch-avatar" data-ch-act="edit" data-index="${id}" aria-label="Edit ${escape(profile.name)}" title="Edit chat details">${portrait(id,cfg)}</button>
      <button class="ch-data" data-ch-act="${mode}" data-index="${id}" title="${modeText}">
        <span class="ch-line"><span class="ch-name" dir="auto">${escape(profile.name)}</span>${header}</span>
        <span class="ch-line"><span class="ch-sub" dir="auto">${desc}</span>${normal?
          (cfg.mute ? symbol('mute',16) : '')+(cfg.pin ? symbol('pin',15) : '')+
          (unread ? `<span class="ch-count">${unread>999?'999+':unread}</span>` : ''):''}</span>
      </button>
    </div>`;
  }

  const textButton = (action,label,symbolName,extra='') =>
    `<button class="ch-tool" data-ch-act="${action}" ${extra}><span>${symbolName in paths?symbol(symbolName):icon(symbolName,19)}</span>${escape(label)}</button>`;
  const empty = message => `<div class="ch-empty">${escape(message)}</div>`;

  function callList(side,search) {
    const calls = project.messages.filter(m=>m.kind==='call' && !m.deleted && !m.hiddenFor?.includes(side) && (m.from===side || m.to===side))
      .sort((a,b)=>stamp(b).localeCompare(stamp(a)));
    const rows = calls.map(m=>{
      const incoming = m.from !== side;
      const missed = incoming && !m.call?.answered;
      const video = m.call?.type==='video';
      const id = incoming ? m.from : m.to;
      const name = project.profiles[id].name;
      if (!name.toLowerCase().includes(search)) return '';
      const arrow = missed ? 'missed' : incoming ? 'incoming' : 'outgoing';
      return `<div class="ch-row">
        <button data-ch-act="chat" data-index="${id}" class="ch-avatar" aria-label="Open chat with ${escape(name)}">${portrait(id,project.home[side][id])}</button>
        <button data-ch-act="chat" data-index="${id}" class="ch-data">
          <span class="ch-name ${missed?'ch-missed':''}">${escape(name)}</span>
          <span class="ch-sub"><span class="ch-direction ${missed?'ch-missed':''}">${symbol(arrow,16)}</span>${dateLabel(m,true)}</span>
        </button>
        <button data-ch-act="${video?'video':'voice'}" data-index="${id}" aria-label="Call ${escape(name)}" class="ch-round">${chatIcon(video?'video':'call',21)}</button>
      </div>`;
    }).join('');
    return textButton('dial','Start a call','callAdd')+'<div class="ch-label">Recent</div>'+
      (rows || empty(search?'No matching calls':'Your calls will appear here.'));
  }

  function content(session,all) {
    const {side,tab,filter} = session;
    const search = session.query.trim().toLowerCase();
    const matches = all.filter(row => !search || [row.profile.name,row.summary,row.profile.status].some(s=>s?.toLowerCase().includes(search)));
    const find = (mode,rows=matches) => rows.map(r=>chatRow(side,r,mode)).join('') || empty('No matching chats');
    if (tab==='Calls') return callList(side,search);
    if (tab==='Communities') return textButton('group','New group','Communities')+'<div class="ch-label">Your groups</div>'+find('chat',matches.filter(r=>r.cfg.group));
    if (tab==='Updates') {
      return `<div class="ch-label">Status</div><div class="ch-row">
        <button class="ch-avatar" data-ch-act="profile" aria-label="Edit my status">${portrait(side)}</button>
        <button class="ch-data" data-ch-act="profile"><span class="ch-name">My status</span><span class="ch-sub">${escape(project.profiles[side].status || 'Tap to update your status')}</span></button>
      </div><div class="ch-label">Recent updates</div>` + find('status',matches.filter(r=>r.cfg.ring || r.profile.status));
    }
    if (tab==='Tools') return `<div class="ch-label">Business tools</div>`+
      textButton('profile','Business profile','Tools')+
      textButton('quick','Quick reply','Chats')+
      textButton('group','Create group','Communities')+
      textButton('manage','Manage chats','SlidersHorizontal')+
      `<div class="ch-label">Work</div>`+find('chat',matches.filter(r=>r.cfg.work));
    if (tab==='Select contact' || tab==='New call' || tab==='Send photo to' || tab==='Manage chats') {
      const mode = {'New call':'voice','Send photo to':'camera','Manage chats':'edit'}[tab] || 'chat';
      return textButton('new','New contact','plus')+textButton('group','New group','Communities')+
        '<div class="ch-label">Contacts</div>'+find(mode);
    }
    if (tab==='Archived') return find('chat',matches.filter(r=>r.cfg.archive));
    const regular = !project.screens[side].business;
    const unarchived = all.filter(r=>!r.cfg.archive);
    const archived = all.length - unarchived.length;
    const filters = [
      ['All',()=>true],
      ['Work',r=>r.cfg.work],
      ['Unread',r=>r.cfg.unread],
      ['Favourites',r=>r.cfg.star],
      ['Groups',r=>r.cfg.group],
    ];
    let chips = '';
    if (regular) {
      chips = '<div class="ch-chips">'+filters.map(([label,fn])=>{
        const count = ['Work','Unread','Groups'].includes(label) && unarchived.filter(fn).length;
        return `<button data-ch-act="filter" data-filter="${label}" aria-pressed="${label===filter}">${label}${count?'  '+count:''}</button>`;
      }).join('')+'</div>';
    }
    const archive = (regular || archived) && !search && filter==='All'
      ? `<button data-ch-act="archive" class="ch-archive">${symbol('archive',20)}Archived<span>${archived||''}</span></button>` : '';
    const test = filters.find(([name])=>name===filter)[1];
    return chips+archive+find('chat',matches.filter(r=>(search || !r.cfg.archive) && (!regular || test(r))));
  }

  function draw(s,keep=false) {
    const {root,side,tab} = s;
    const oldTop = keep ? $('.ch-list',root)?.scrollTop || 0 : 0;
    const oldLeft = keep ? $('.ch-chips',root)?.scrollLeft || 0 : 0;
    const oldInput = $('.ch-search input',root);
    const focused = oldInput && oldInput === document.activeElement;
    const caret = oldInput?.selectionStart;
    const all = contacts(side);
    const business = project.screens[side].business;
    const tabs = business ? ['Chats','Calls','Updates','Tools'] : ['Chats','Updates','Communities','Calls'];
    const main = tabs.includes(tab), chats = tab==='Chats';
    const rings = [side,...all.filter(r=>r.cfg.ring).map(r=>r.id),...all.map(r=>r.id)];
    const status = [...new Set(rings)].slice(0,3).map(i=>portrait(i,project.home[side][i],true)).join('');
    const title = chats ? business ? '<strong>WhatsApp</strong>' :
      `<button data-ch-act="updates" class="ch-rings" aria-label="Status updates">${status}</button>` :
      `${main?'':`<button data-ch-act="back" class="ch-round" aria-label="Back">${chatIcon('back')}</button>`}<strong>${escape(tab)}</strong>`;
    const search = !['Tools','Updates'].includes(tab);
    const placeholder = chats && !business ? 'Ask Meta AI or Search' : 'Search...';
    const unread = all.filter(r=>!r.cfg.archive && r.cfg.unread).length;
    root.classList.toggle('ch-business',business);
    root.innerHTML = `<div class="ch-head">${title}
      <span class="ch-spacer"></span>
      ${chats?`<button class="ch-round" data-ch-act="send-photo" aria-label="Send photo">${chatIcon('camera')}</button>`:''}
      <button class="ch-round" data-ch-act="menu" aria-label="More options">${chatIcon('menu')}</button></div>
      ${search?`<label class="ch-search">${symbol('search')}<input type="search" aria-label="Search ${escape(tab)}" placeholder="${placeholder}" autocomplete="off" value="${escape(s.query)}"/></label>`:''}
      <div class="ch-list">${content(s,all)}</div>
      ${chats || tab==='Calls'?`<div class="ch-fabs">
        ${chats?`<button data-ch-act="search" class="ch-orb" aria-label="Search chats" title="Search chats">${Array.from({length:8},(_,i)=>`<i style="transform:rotate(${45*i}deg) translateY(-6.4px);background:hsl(${295-i*9} 92% 65%)"></i>`).join('')}</button>`:''}
        <button data-ch-act="${chats?'pick':'dial'}" class="ch-start" aria-label="${chats?'New chat':'New call'}">${symbol(chats?'new':'callAdd',22)}</button>
      </div>`:''}
      ${main?`<nav class="ch-tabs" aria-label="WhatsApp views">${tabs.map(label=>`<button data-ch-act="tab" data-tab="${label}" aria-pressed="${label===tab}"><span>${symbol(label,22)}
        ${label==='Chats'&&unread ? `<small>${unread}</small>` : label===(business?'Tools':'Updates')?'<small></small>':''}</span>${label}</button>`).join('')}</nav>`:''}`;
    $('.ch-list',root).scrollTop = oldTop;
    if ($('.ch-chips',root)) $('.ch-chips',root).scrollLeft = oldLeft;
    const input = $('.ch-search input',root);
    if (input && focused) {
      input.focus({preventScroll:true});
      input.setSelectionRange(caret,caret);
    }
    if (input) input.oninput = () => {
      s.query = input.value;
      $('.ch-list',root).innerHTML = content(s,contacts(side));
      $('.ch-list',root).scrollTop = 0;
    };
  }

  function go(s,tab) {
    if (tab==='Chats') s.filter='All';
    s.query='';
    s.tab=tab;
    draw(s);
  }

  function activate(s,id,action) {
    const side = s.side;
    const cfg = project.home[side][id];
    if (cfg?.unread) { cfg.unread=0; persist(); }
    chatWith(side,id);
    if (action==='camera') attachPhoto(side);
    if (action==='voice' || action==='video') startCall(side,action);
  }

  function edit(s,id,group=false) {
    const side = s.side;
    const row = contacts(side).find(r=>r.id===id);
    const draft = row ? {...row.profile} : {name:'',status:group?'Group':'',photo:''};
    const cfg = {...(row?.cfg || {group})};
    const dialog = modal(row ? 'Chat details' : group ? 'New group' : 'New contact',`
      <div class="profile-picture">
        <button type="button" class="avatar big" aria-label="Select contact photo"></button>
        <div><button type="button" class="btn outline ch-upload">${icon('Upload',16)}Choose photo</button>
          <div class="photo-options"><button type="button" class="remove">Remove photo</button></div>
        </div>
      </div>
      <label class="field">Display name<input name="contactName" required maxlength="48" autocomplete="off"></label>
      <label class="field">Status<input name="status" maxlength="80" placeholder="Available" autocomplete="off"></label>
      ${row ? `<label class="field">Chat list preview<input name="preview" maxlength="300"></label>
        <p class="field-note">Leave blank to show the latest message. A new message replaces this preview.</p>` :
        `<label class="field">First message from this contact<textarea name="opening" maxlength="16000" placeholder="Optional" rows="2"></textarea></label>
        <div class="two-fields"><label class="field">Date<input type="date" name="day" min="0001-01-01" max="9999-12-31" required></label>
        <label class="field">Time<input type="time" name="clock" required></label></div>`}
      <label class="field">Unread count<input name="unread" type="number" min="0" max="9999" required></label>
      <div class="ch-options">${flags.map(([key,label])=>`<label><input type="checkbox" name="${key}"> ${label}</label>`).join('')}</div>
      ${formActions(row?'Save changes':'Create chat')}`,form=>{
      const f = form.elements;
      draft.name=f.contactName.value.trim();
      draft.status=f.status.value.trim();
      if (!draft.name) { issue(dialog,'Enter a display name.'); return false; }
      cfg.unread=Number(f.unread.value);
      for (const [key] of flags) cfg[key]=f[key].checked;
      if (row) {
        project.profiles[id]=draft;
        cfg.preview=f.preview.value.trim();
        cfg.last=row.m?.id || '';
      } else {
        id=project.profiles.push(draft)-1;
        const text = f.opening.value.trim();
        if (text) project.messages.push({id:uid(),from:id,to:side,date:f.day.value,time:f.clock.value,text,image:'',receipt:'read'});
      }
      project.home[side][id]=cfg;
      if (id<3) updateProfile(id);
      refreshAll();
      if (!row) go(s, 'Chats');
    });
    const f = $('form',dialog).elements;
    f.contactName.value=draft.name;
    f.status.value=draft.status;
    f.unread.value=cfg.unread || 0;
    if (row) {
      f.preview.value=row.caption;
      f.preview.placeholder=row.summary;
    } else {
      f.day.value=project.date;
      f.clock.value=project.times[side];
    }
    for (const [key] of flags) f[key].checked=!!cfg[key];
    const update=()=>{
      draft.name=f.contactName.value;
      avatar($('.big',dialog),draft);
      $('.photo-options',dialog).hidden=!draft.photo;
    };
    f.contactName.oninput=update;
    $('.ch-upload',dialog).onclick=$('.big',dialog).onclick=()=>chooseFile(imageTypes,async file=>{
      const photo=await cropImage({file,title:'Adjust profile photo',circle:true,width:512});
      if (photo) { draft.photo=photo; cfg.badge=null; update(); }
    },dialog);
    $('.remove',dialog).onclick=()=>{ draft.photo=''; update(); };
    update();
  }

  function quickReply(s) {
    const dialog=modal('Quick reply',`<label class="field">Chat<select name="target">${contacts(s.side).map(r=>
      `<option value="${r.id}">${escape(r.profile.name)}</option>`).join('')}</select></label>
      <label class="field">Reply<textarea required rows="4" name="text" maxlength="16000">Thanks for getting in touch. How can I help?</textarea></label>
      <p class="field-note">Review your draft in the chat before sending.</p>${formActions('Use draft')}`,form=>{
      const text=form.elements.text.value.trim();
      if (!text) { issue(dialog,'Write a reply first.'); return false; }
      activate(s, Number(form.elements.target.value),'chat');
      const field=$('.inline-message',screens[s.side]);
      field.value=(field.value ? field.value+'\n':'')+text;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.focus({preventScroll:true});
    });
    $('select',dialog).value=peer(s.side);
  }

  function menu(s) {
    const shade = document.createElement('div');
    shade.className='ch-mask';
    shade.innerHTML=`<div class="ch-menu">
      <button data-ch-act="new">New contact</button><button data-ch-act="group">New group</button>
      <button data-ch-act="manage">Manage chats</button><button data-ch-act="archive">Archived</button>
      <button data-ch-act="profile">My profile</button><button data-ch-act="resume">Return to chat</button>
    </div>`;
    shade.onclick=()=>shade.remove();
    s.root.append(shade);
    $('button',shade).focus({preventScroll:true});
  }

  function action(s,button) {
    const act=button.dataset.chAct, id=Number(button.dataset.index);
    if (act==='tab') return go(s,button.dataset.tab);
    if (act==='back') return go(s, 'Chats');
    if (act==='menu') return menu(s);
    if (act==='resume') return activate(s,peer(s.side),'chat');
    if (act==='search') return $('.ch-search input',s.root)?.focus({preventScroll:true});
    if (act==='filter') {
      s.filter=button.dataset.filter;
      draw(s,true);
      const chips=$('.ch-chips',s.root);
      const selected=$('[aria-pressed=true]',chips);
      chips.scrollLeft = Math.max(0,selected.offsetLeft - (chips.clientWidth-selected.offsetWidth)/2);
      return;
    }
    const tabs={pick:'Select contact',dial:'New call',archive:'Archived',manage:'Manage chats','send-photo':'Send photo to',updates:'Updates'};
    if (tabs[act]) return go(s,tabs[act]);
    if (act==='new' || act==='group') return edit(s,undefined,act==='group');
    if (act==='edit') return edit(s,id);
    if (act==='profile') return editProfile(s.side);
    if (act==='quick') return quickReply(s);
    if (act==='status') {
      const p=project.profiles[id];
      const show=document.createElement('div');
      show.className='ch-status';
      show.innerHTML=`<button class="ch-round" data-ch-act="close-status" aria-label="Back">${chatIcon('back')}</button>
        ${portrait(id,project.home[s.side][id])}<strong>${escape(p.name)}</strong><span>${escape(p.status||'Available')}</span>
        <button data-ch-act="chat" data-index="${id}">Message</button>`;
      s.root.append(show);
      return;
    }
    if (act==='close-status') return button.parentElement.remove();
    if (Number.isInteger(id)) activate(s,id,act);
  }

  function open(side) {
    const panel=openPanel(side,'<div class="ch-home"></div>');
    const root=$('.ch-home',panel);
    const s=sessions[side]={side,root,tab:'Chats',filter:'All',query:''};
    let timer, start, suppressUntil=0;
    const cancel=()=>{ clearTimeout(timer); start=null; };
    const details=row=>{
      cancel();
      suppressUntil=Date.now()+450;
      edit(s,Number(row.dataset.chRow));
    };
    root.oncontextmenu=e=>{
      const row=e.target.closest('[data-ch-row]');
      if (!row) return;
      e.preventDefault();
      if (Date.now()>suppressUntil) details(row);
    };
    root.onpointerdown=e=>{
      const row=e.target.closest('[data-ch-row]');
      if (!row || e.pointerType==='mouse') return;
      cancel();
      start=[e.clientX,e.clientY];
      timer=setTimeout(()=>details(row),520);
    };
    root.onpointermove=e=>{
      if (start && Math.hypot(e.clientX-start[0],e.clientY-start[1])>9) cancel();
    };
    root.onpointerup=root.onpointercancel=cancel;
    root.onclick=e=>{
      const button=e.target.closest('[data-ch-act]');
      if (button && Date.now()>suppressUntil) action(s,button);
    };
    root.onkeydown=e=>{
      if (e.key!=='Escape') return;
      const overlay=$('.ch-mask,.ch-status',root);
      if (overlay) overlay.remove();
      else if (s.tab!=='Chats' || s.query) go(s,'Chats');
      else activate(s,peer(side),'chat');
    };
    draw(s);
  }

  function refresh(side) {
    const s=sessions[side];
    if (!s?.root.isConnected || !screens[side].contains(s.root)) return;
    const business=project.screens[side].business;
    if (s.root.classList.contains('ch-business')!==business) {
      if (['Communities','Tools'].includes(s.tab)) s.tab='Chats';
      s.filter='All';
    }
    draw(s,true);
  }

  window.ChatHome=Object.freeze({open,refresh,seed,clean});
})();
