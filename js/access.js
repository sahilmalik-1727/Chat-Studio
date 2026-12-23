'use strict';
const StudioAccess = (() => {
  const root=document.documentElement;
  const hosted=root.hasAttribute('data-hosted');
  const label=root.dataset.studio+' by Sahil Malik';
  const control=document.getElementById('studio-watermark');
  const template=document.getElementById('studio-lock');
  let active=null, job=false, ticket=false, marks=true, attempts=0, waitUntil=0;
  const tile=`<svg xmlns="http://www.w3.org/2000/svg" width="210" height="119">
    <text x="105" y="60" text-anchor="middle" transform="rotate(-26 105 60)" font-family="Arial,sans-serif" font-weight="bold" font-size="12" letter-spacing=".15" fill="#1b3440" fill-opacity=".18" stroke="white" stroke-opacity=".28" stroke-width=".75" paint-order="stroke">${label}</text></svg>`;
  const pattern='url("data:image/svg+xml;base64,'+btoa(tile)+'")';
  root.style.setProperty('--studio-mark',pattern);
  function setMarks(enabled){
    marks=enabled;
    root.classList.toggle('studio-stamped',enabled);
    const text=enabled?'Remove watermark':'Restore watermark';
    control.querySelector('span').textContent=text;
    control.setAttribute('aria-label',text);
    control.title=text;
    control.classList.toggle('stamp-off',!enabled);
  }
  function htmlMark(){
    if(!marks)return '';
    return `<div aria-hidden="true" class="studio-export-mark" style='pointer-events:none;position:fixed;inset:0;z-index:2147483646;background-image:${pattern};background-repeat:repeat;print-color-adjust:exact;-webkit-print-color-adjust:exact'></div>`;
  }
  function markCanvas(ctx){
    if(!marks)return;
    const {width,height}=ctx.canvas;
    const web=document.body.classList.contains('desktop-mode');
    const step=width/(web?5.2:1.84);
    const spacing=step*.56;
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold '+step*.059+'px Arial, sans-serif';
    ctx.lineWidth=step*.005;
    ctx.strokeStyle='rgba(255,255,255,.32)';
    ctx.fillStyle='rgba(11,33,47,.21)';
    const rows=Math.max(1,Math.round(height/spacing));
    for(let row=0;row<rows;row++){
      const y=(row+.5)*height/rows;
      for(let x=(row%2?.36:.54)*step;x<width;x+=step){
        ctx.save();ctx.translate(x,y);ctx.rotate(-26*Math.PI/180);
        ctx.strokeText(label,0,0);ctx.fillText(label,0,0);ctx.restore();
      }
    }
    ctx.restore();
  }
  async function verify(value){
    if(hosted){
      const response=await fetch('/check',{method:'POST',body:new URLSearchParams({code:value}),cache:'no-store'});
      if(response.status===429)throw new Error('Too many attempts. Please wait a minute.');
      if(response.status!==204 && response.status!==403)throw new Error('Unable to reach the access service.');
      return response.status===204;
    }
    const now=new Date();
    return value==='7'+(now.getHours()%12||12)+String(now.getMinutes()).padStart(2,'0');
  }
  function challenge(purpose){
    if(active)return Promise.resolve(false);
    const opening=purpose==='open', cleaning=purpose==='watermark';
    const d=template.content.firstElementChild.cloneNode(true);
    const f=d.querySelector('form'), input=f.elements.code, error=d.querySelector('.access-error');
    const submit=f.querySelector('[type="submit"]'), cancel=f.querySelector('[type="button"]');
    if(!opening){
      d.classList.add('access-confirm');
      d.querySelector('h2').textContent=cleaning?'Remove watermark?':'Confirm download';
      d.querySelector('p').textContent=cleaning?'Enter the current code to remove watermarks from this editor and its exports until you reload.':'Enter the current code to authorize this download.';
      submit.textContent=cleaning?'Remove watermark':'Download';
      cancel.hidden=false;
    }
    document.body.append(d);
    return new Promise(resolve=>{
      const finish=value=>{
        if(active!==d)return;
        input.value='';d.close();d.remove();active=null;resolve(value);
      };
      active=d;
      cancel.onclick=()=>finish(false);
      d.oncancel=e=>{e.preventDefault();if(!opening)finish(false);};
      input.oninput=()=>{
        input.value=input.value.replace(/\D/g,'').slice(0,5);
        input.removeAttribute('aria-invalid');error.textContent='';
      };
      f.onsubmit=async e=>{
        e.preventDefault();if(submit.disabled)return;
        submit.disabled=true;
        try {
          const value=input.value.trim();
          if(waitUntil>Date.now())throw new Error('Please wait a few seconds and try again.');
          if(!/^\d{4,5}$/.test(value))throw new Error('Enter a 4 or 5 digit code.');
          const ok=await verify(value);
          if(active!==d)return;
          if(ok){attempts=0;finish(true);return;}
          if(++attempts>=5){waitUntil=Date.now()+10000;attempts=0;}
          throw new Error('Incorrect code. Try the current code.');
        }catch(err){
          error.textContent=err.message||'Could not check the code.';
          input.setAttribute('aria-invalid','true');input.focus();input.select();
        }finally{submit.disabled=false;}
      };
      d.showModal();input.focus({preventScroll:true});
    });
  }
  async function open(){
    setMarks(true);
    if(!hosted)await challenge('open');
    root.classList.remove('studio-locked');
  }
  const ready=open();
  control.addEventListener('click',async()=>{
    if(job||active)return;
    if(!marks){setMarks(true);return;}
    if(await challenge('watermark'))setMarks(false);
  });
  async function requireDownload(action){
    if(job||active||root.classList.contains('studio-locked'))return;
    job=true;
    try{
      if(!await challenge('download'))return;
      ticket=true;
      return await action();
    }finally{job=false;ticket=false;}
  }
  function deliver(action){
    if(!ticket)return requireDownload(()=>deliver(action));
    ticket=false;
    return action();
  }
  // Back/forward restoration can otherwise revive an already unlocked page.
  window.addEventListener('pagehide',e=>{if(e.persisted)root.classList.add('studio-locked');});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  return Object.freeze({ready,requireDownload,deliver,markCanvas,htmlMark});
})();
