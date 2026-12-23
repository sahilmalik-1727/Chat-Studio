'use strict';
// Optional hosted entry point. Only the lock screen is served before authorization.
// Run one studio per origin. Serve through HTTPS when used beyond localhost.
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {randomBytes}=require('node:crypto');
const root=resolve(__dirname,'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const index=read('index.html');
const title=index.match(/data-studio="([^"]+)"/)[1];
const slug=title.replace(' ','-');
const app=read(slug+'.html').replace('<html lang="en"','<html lang="en" data-hosted="yes"');
const css=read('css/access.css');
const icon='data:image/svg+xml;base64,'+Buffer.from(read('assets/mark.svg')).toString('base64');
const form=index.split('<template id="studio-lock">')[1].split('</template>')[0].replace('<dialog ','<dialog open ').replace('assets/mark.svg',icon);
const challenge=message=>`<!doctype html><html lang="en" class="studio-locked" data-studio="${title}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Access</title><link rel="icon" href="${icon}"><style>${css}
.access-dialog{position:fixed;inset:0;height:fit-content}</style></head>
<body>${form.replace('role="alert"></div>','role="alert">'+message+'</div>')}</body></html>`;
const tickets=new Map(),failures=new Map();
const cookie='studio_'+slug.replace('-','_');
const host=process.env.HOST||'127.0.0.1';
const port=Number(process.env.PORT||(title==='Chat Studio'?8765:8766));
const cookieOptions='; HttpOnly; SameSite=Strict; Path=/studio'+(process.env.HTTPS_ONLY==='1'?'; Secure':'');
function allowed(input){
  const dt=new Date();
  return input==='7'+(dt.getHours()%12||12)+String(dt.getMinutes()).padStart(2,'0');
}
setInterval(()=>{
  const now=Date.now();
  for(const [key,exp] of tickets)if(exp<now)tickets.delete(key);
  for(const [key,item] of failures)if(item.until<now)failures.delete(key);
},60000).unref();
const server=createServer(async(req,res)=>{
  const path=req.url.split('?')[0],now=Date.now();
  const send=(status,body='',extra={})=>{
    res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
      'Content-Security-Policy':"frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra});
    res.end(body);
  };
  try{
    if(req.method==='GET'){
      if(path==='/'||path==='/index.html')return send(200,challenge(''));
      if(path!=='/studio')return send(404);
      const token=(req.headers.cookie||'').split(/;\s*/).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1);
      const expires=tickets.get(token);
      if(!expires||expires<now)return send(303,'',{Location:'/'});
      tickets.delete(token);
      return send(200,app,{'Set-Cookie':cookie+'=; Max-Age=0'+cookieOptions});
    }
    if(req.method!=='POST'||!['/unlock','/check'].includes(path))return send(404);
    if(req.headers['sec-fetch-site']==='cross-site')return send(403);
    if(!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'))return send(415);
    let data='';
    for await(const chunk of req){
      data+=chunk;
      if(data.length>128)return send(413);
    }
    const addr=req.socket.remoteAddress,prior=failures.get(addr);
    const rejected=(status,msg)=>send(status,path==='/check'?'':challenge(msg));
    if(prior?.until>now && prior.count>=6)return rejected(429,'Too many attempts. Please wait a minute.');
    if(!allowed(new URLSearchParams(data).get('code'))){
      if(prior?.until>now)prior.count++;
      else failures.set(addr,{count:1,until:now+60000});
      return rejected(403,'Incorrect code. Try the current code.');
    }
    failures.delete(addr);
    if(path==='/check')return send(204);
    const id=randomBytes(24).toString('hex');
    tickets.set(id,Date.now()+15000);
    return send(303,'',{Location:'/studio','Set-Cookie':cookie+'='+id+'; Max-Age=15'+cookieOptions});
  }catch{if(!res.headersSent)send(400);else res.end();}
});
server.listen(port,host,()=>console.log(title+' on '+host+' port '+port+' · '+Intl.DateTimeFormat().resolvedOptions().timeZone));
