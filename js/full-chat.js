'use strict';

const FullChat = (() => {
  const formats = {pdf:'PDF',zip:'PNG ZIP',html:'HTML'};
  let busy=false;

  function controls(side) {
    const role=side===2?'third':roles[side].toLowerCase();
    return `<div class="full-save" role="group" aria-label="Download full ${role} chat">
      <div class="full-label"><strong>Full chat</strong><span class="export-contact" dir="auto"></span></div>
      <div class="full-formats">
        <button type="button" data-full="pdf" aria-label="Download full ${role} chat as PDF" title="Download the entire chat as one searchable PDF">${icon('FileText',16)} PDF</button>
        <button type="button" data-full="zip" aria-label="Download all ${role} chat screenshots as ZIP" title="Save every screen as a numbered PNG in one ZIP">${icon('Images',16)} PNG ZIP</button>
        <button type="button" data-full="html" aria-label="Download full ${role} chat as HTML" title="Save just this conversation as a standalone HTML file">${icon('FileCode2',16)} HTML</button>
      </div>
    </div>`;
  }
  function update(side) {
    const section=$('#preview'+side);
    $('.export-contact',section).textContent=project.profiles[peer(side)].name;
    const empty=!$('.conversation > .bubble',screens[side]);
    $$('[data-full]',section).forEach(btn=>btn.disabled=empty);
  }
  function bind(side) {
    const section=$('#preview'+side);
    $$('[data-full]',section).forEach(btn=>btn.onclick=()=>download(side,btn.dataset.full));
  }
  function nameFor(s){
    return s.normalize('NFC').replace(/[\x00-\x1f\\/:*?"<>|\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim().replace(/\s+/g,'-').replace(/^\.+|\.+$/g,'').slice(0,48)||'Chat';
  }
  function progress(title,subject) {
    const d=el('dialog','studio-modal export-progress');
    d.setAttribute('aria-label',title);
    d.innerHTML=`<div class="export-symbol">${icon('Download',21)}</div>
      <h2></h2><p class="export-subject" dir="auto"></p><progress></progress>
      <div class="export-status"><span role="status">Preparing messages…</span>
      <button type="button" class="btn outline">Cancel</button></div>`;
    $('h2',d).textContent=title;
    $('.export-subject',d).textContent=subject;
    let stopped=false;
    function abort(){
      stopped=true;
      const b=$('button',d);
      b.disabled=true;b.textContent='Stopping…';
    }
    $('button',d).onclick=abort;
    d.oncancel=e=>{e.preventDefault();abort();};
    document.body.append(d);
    d.showModal();
    return {
      check(){if(stopped)throw new DOMException('Cancelled','AbortError');},
      set(i,total,message){
        const bar=$('progress',d);bar.max=total;bar.value=i;
        $('[role="status"]',d).textContent=message;
      },
      close(){d.close();d.remove();}
    };
  }

  // Work on an unscaled, frozen copy. No scrolling the live preview or
  // exposing a draft, selection, call overlay, or attachment drawer in a file.
  function copyScreen(side,other,frame) {
    const source=screens[side];
    const screen=source.cloneNode(false);
    screen.style.cssText=`width:${frame.width}px;height:${frame.height}px;`;
    const header=$('.contact-bar',source).cloneNode(true);
    const wall=$('.wall',source).cloneNode(false);
    const history=el('div','history');
    const conversation=el('div','conversation');
    if(other===peer(side)) {
      for(const node of $('.conversation',source).children)conversation.append(node.cloneNode(true));
    }else{
      const person=project.profiles[other];
      $('.contact-name',header).textContent=person.name;
      $('.contact-status',header).textContent=person.status;
      avatar($('.portrait',header),person);
      visibleMessages(side,other).forEach((m,i,list)=>addMessage(conversation,side,m,list[i-1]));
    }
    history.append(conversation);
    const draft=el('div','reply-draft');draft.hidden=true;
    const compose=$('.phone-compose',source).cloneNode(true);
    const field=$('.inline-message',compose);
    field.value='';field.placeholder='Message';
    $('.camera',compose).hidden=false;
    $('.clip',compose).innerHTML=chatIcon('clip');
    $('.record',compose).hidden=false;
    $('.submit-message',compose).hidden=true;
    wall.append(history,draft,compose);
    screen.append($('.status-bar',source).cloneNode(true),header,wall);
    return screen;
  }

  // Read line boxes from the browser rather than estimating characters per line.
  // The same measurements guide both long-message breaks and the PDF text layer.
  function textLines(root,origin) {
    const result=[],range=document.createRange();
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())){
      if(!node.data.trim() || node.parentElement.closest('svg,.quoted-msg span'))continue;
      const pieces=[];
      function read(start,end){
        range.setStart(node,start);range.setEnd(node,end);
        const rects=range.getClientRects();
        if(!rects.length)return;
        let mid=Math.floor((start+end)/2);
        if(node.data.charCodeAt(mid)>=0xdc00 && node.data.charCodeAt(mid)<=0xdfff)mid++;
        if(mid>start&&mid<end&&Math.abs(rects[0].top-rects[rects.length-1].top)>4){
          read(start,mid);read(mid,end);return;
        }
        const box=range.getBoundingClientRect();
        if(box.height===0)return;
        const previous=pieces.at(-1),part=node.data.slice(start,end);
        if(previous && Math.abs(previous.top-box.top)<4){
          previous.left=Math.min(previous.left,box.left);
          previous.right=Math.max(previous.right,box.right);
          previous.text+=part;
        }else pieces.push({left:box.left,right:box.right,top:box.top,height:box.height,text:part});
      }
      for(const segment of node.data.matchAll(/[^\r\n]+/g))read(segment.index,segment.index+segment[0].length);
      for(const r of pieces)if(r.text.trim()&&r.right>r.left)result.push({
        x:r.left-origin.left,y:r.top-origin.top,width:r.right-r.left,height:r.height,text:r.text
      });
    }
    return result;
  }
  function safeBreak(blocks,start,limit) {
    // Prefer whitespace between lines and avoid cutting through photos, polls,
    // or a vote row. Overlapping font boxes use the midpoint of the line gap.
    let cut=limit;
    for(let i=blocks.length-1;i>=0;i--){
      const block=blocks[i];
      if(block.top>=cut || block.bottom<=cut)continue;
      if(block.top<=start+12)break;
      const previous=blocks[i-1];
      if(previous && previous.top<block.top-5 && previous.bottom>=block.top && previous.bottom<=block.top+4){
        return (block.top+previous.bottom)/2;
      }
      cut=block.top;
    }
    return cut>start+12?cut:limit;
  }
  function paginate(screen,withText) {
    const log=$('.history',screen), origin=log.getBoundingClientRect();
    const historyTop=origin.top-screen.getBoundingClientRect().top;
    const pad=10,capacity=origin.height-2*pad;
    if(capacity<72)throw new Error('Choose a taller screenshot to fit chat messages.');
    const pages=[];
    const pageAt=(start,continued=false)=>({nodes:[],lines:[],pad,start,end:start,continued,more:false});
    let page,date;
    for(const bubble of $('.conversation',screen).children) {
      if(bubble.classList.contains('date-pill')){date=bubble;continue;}
      if(!bubble.classList.contains('bubble'))continue;
      const group=date?[date,bubble]:[bubble];
      date=null;
      const top=group[0].getBoundingClientRect().top-origin.top;
      const reaction=$('.reaction-chip',bubble);
      const bottom=Math.max(bubble.getBoundingClientRect().bottom,reaction?.getBoundingClientRect().bottom||0)-origin.top;
      if(!page || bottom-page.start>capacity) {
        if(page)pages.push(page);
        page=pageAt(top);
      }
      const tall=bottom-top>capacity;
      const lines=(withText||tall)?group.flatMap(n=>textLines(n,origin)):[];
      let blocks=[];
      if(tall){
        blocks=lines.map(l=>({top:l.y,bottom:l.y+l.height}));
        for(const element of $$('img,.ra-vote,.ra-line,.ra-openmap,.quoted-msg,.meta,.reaction-chip',bubble)){
          const r=element.getBoundingClientRect();
          if(r.height<capacity)blocks.push({top:r.top-origin.top,bottom:r.bottom-origin.top});
        }
        if(reaction)blocks.push({top:bubble.getBoundingClientRect().bottom-origin.top-24,bottom});
        blocks.sort((a,b)=>a.top-b.top);
      }
      for(;;) {
        page.nodes.push(...group);
        page.more=bottom-page.start>capacity;
        page.end=page.more?safeBreak(blocks,page.start,page.start+capacity):bottom;
        if(withText)for(const line of lines){
          const mid=line.y+line.height/2;
          if(mid>=page.start && mid<page.end)
            page.lines.push({...line,y:line.y-page.start+pad+historyTop});
        }
        if(!page.more)break;
        pages.push(page);
        page=pageAt(page.end,true);
      }
    }
    if(page)pages.push(page);
    return pages;
  }
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0));

  function download(side,format,all=false){return StudioAccess.requireDownload(()=>exportChat(side,format,all));}
  async function exportChat(side,format,all=false) {
    if(busy)return;
    const current=peer(side);
    const targets=all?Array.from(new Set(project.messages.filter(m=>(m.from===side||m.to===side)&&!m.hiddenFor?.includes(side))
      .map(m=>m.from===side?m.to:m.from))):[current];
    if(!targets.length || !all && !visibleMessages(side,current).length)return notify('This chat has no messages to save.');
    const profile=project.profiles[side];
    const person=project.profiles[current];
    const base=nameFor(profile.name)+'-'+(all?'all-chats':nameFor(person.name));
    if(format==='html'){
      try {saveFile(chatHTML(side),base+'.html');notify('Chat saved as HTML');}
      catch(e){console.error(e);notify('Could not create this HTML file.');}
      return;
    }
    if(!applyScreenSize())return;
    updatePhoneStatus();
    const frame={...phoneFrame},size={width:project.device.width,height:project.device.height};
    const isZip=format==='zip';
    const label=all?profile.name+' · '+targets.length+' chats':profile.name+' ↔ '+person.name;
    const task=progress(isZip?'Saving screenshots':'Creating PDF',label);
    const staging=el('div');
    staging.inert=true;
    staging.style.cssText='position:fixed;top:0;left:0;z-index:-100;visibility:hidden;pointer-events:none;overflow:hidden;width:1px;height:1px';
    document.body.append(staging);
    busy=true;
    try{
      await document.fonts.ready;
      await pause();
      // Keep PDFs readable when a small PNG size is selected.
      const magnify=isZip?1:Math.max(1,Math.min(3*frame.width/size.width,4096/Math.max(size.width,size.height)));
      const pixels={width:Math.round(size.width*magnify),height:Math.round(size.height*magnify)};
      const writer=isZip?ChatFiles.zip():ChatFiles.pdf(frame,pixels);
      let count=0;
      for(const [n,other] of targets.entries()){
        task.check();
        const screen=copyScreen(side,other,frame);
        staging.replaceChildren(screen);
        await Promise.all($$('img',screen).map(img=>img.decode().catch(()=>{})));
        const pages=paginate(screen,!isZip);
        const folder=all?String(n+1).padStart(3,'0')+'-'+nameFor(project.profiles[other].name)+'/':'';
        for(const [i,page] of pages.entries()){
          task.check();
          const prefix=all?'Chat '+(n+1)+' of '+targets.length+' · ':'';
          task.set(n+i/pages.length,targets.length,prefix+(isZip?'Screen ':'Page ')+(i+1)+' of '+pages.length);
          const data=snapshotDOM(screen,page);
          const blob=await renderPhone(data,pixels,frame,isZip?'image/png':'image/jpeg');
          task.check();
          if(isZip)await writer.add(folder+String(i+1).padStart(Math.max(4,String(pages.length).length),'0')+'.png',blob);
          else writer.add(blob,page.lines);
          count++;
          await pause();
        }
      }
      if(!count)throw new Error('This chat has no messages to save.');
      task.set(1,1,'Finishing '+formats[format]+'…');
      await pause();task.check();
      const file=writer.finish();
      const suffix=isZip?'-'+size.width+'x'+size.height+'.zip':'.pdf';
      saveFile(file,base+suffix);
      notify(isZip?'Saved '+count+' screenshot'+(count===1?'':'s')+' in one ZIP':'PDF saved · '+count+' page'+(count===1?'':'s'));
    }catch(error){
      if(error.name==='AbortError')notify('Export cancelled');
      else{
        console.error('Chat download failed',error);
        notify(error.name==='Error'?error.message:'Unable to create this file. Try a smaller size in Chrome or Edge.');
      }
    }finally{
      staging.remove();task.close();busy=false;
    }
  }
  function allChats(){
    const d=modal('Save all chats',`<p class="detail">Download one ZIP with a separate folder of numbered screenshots for every conversation on the selected phone. This includes archived chats.</p>
      <label class="field">Phone<select name="phone"></select></label>
      <p class="field-note">Each PNG uses the size in Screen settings. Drafts and messages hidden on this phone are excluded.</p>
      ${formActions('Download ZIP')}`,form=>{
        const side=+form.elements.phone.value;
        d.close();download(side,'zip',true);
      });
    const select=$('select',d);
    views.forEach(i=>select.add(new Option(roles[i]+' · '+project.profiles[i].name,i)));
    select.value=active;
  }
  return {controls,bind,update,allChats};
})();
