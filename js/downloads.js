'use strict';

// Local file writers. Each finished image is retained as a compressed Blob,
// so generating a long conversation only needs one full-resolution canvas.
const ChatFiles = (() => {
  const ascii = new TextEncoder();
  const hex = (n, size=2) => n.toString(16).padStart(size,'0');
  const crcTable = Uint32Array.from({length:256}, (_,value) => {
    for (let i=0; i<8; i++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
    return value;
  });

  function zip() {
    // ZIP STORE keeps PNG files intact without re-compressing them.
    const data=[], directory=[];
    let offset=0, directorySize=0;
    const now=new Date();
    const date=((now.getFullYear()-1980)<<9) | ((now.getMonth()+1)<<5) | now.getDate();
    const time=(now.getHours()<<11) | (now.getMinutes()<<5) | (now.getSeconds()>>1);
    async function add(path,blob) {
      const name=ascii.encode(path);
      const next=offset+30+name.length+blob.size;
      if (next+directorySize+46+name.length+22>=0xffffffff || directory.length>=65534)
        throw new Error('This ZIP is too large. Choose a smaller screenshot size or save one conversation at a time.');
      const bytes=new Uint8Array(await blob.arrayBuffer());
      let crc=0xffffffff;
      for(let i=0;i<bytes.length;i++) crc=crcTable[(crc^bytes[i])&255]^(crc>>>8);
      crc=(crc^0xffffffff)>>>0;
      const local=new Uint8Array(30+name.length), header=new DataView(local.buffer);
      header.setUint32(0,0x04034b50,true);
      header.setUint16(4,20,true);
      header.setUint16(6,0x0800,true);
      header.setUint16(10,time,true);
      header.setUint16(12,date,true);
      header.setUint32(14,crc,true);
      header.setUint32(18,blob.size,true);
      header.setUint32(22,blob.size,true);
      header.setUint16(26,name.length,true);
      local.set(name,30);
      const central=new Uint8Array(46+name.length), entry=new DataView(central.buffer);
      entry.setUint32(0,0x02014b50,true);
      entry.setUint16(4,20,true);
      central.set(local.subarray(4,30),6);
      entry.setUint32(42,offset,true);
      central.set(name,46);
      directory.push(central);
      directorySize+=central.length;
      data.push(local,blob);
      offset=next;
    }
    function finish() {
      const end=new DataView(new ArrayBuffer(22));
      end.setUint32(0,0x06054b50,true);
      end.setUint16(8,directory.length,true);
      end.setUint16(10,directory.length,true);
      end.setUint32(12,directorySize,true);
      end.setUint32(16,offset,true);
      return new Blob([...data,...directory,end],{type:'application/zip'});
    }
    return {add,finish};
  }

  function pdf(frame,pixels) {
    // The photographic layer preserves the phone's typography, icons and emoji.
    // A positioned Unicode layer makes visible message text searchable offline.
    const chunks=[],offsets=[0],pages=[],fonts=[],codes=new Map();
    const unit=Math.min(1,14400/Math.max(frame.width,frame.height));
    const pt=n=>+(n*unit).toFixed(4);
    const w=pt(frame.width),h=pt(frame.height);
    let cursor=0;
    function write(part) {
      if (typeof part==='string')part=ascii.encode(part);
      chunks.push(part);
      cursor+=part.size??part.byteLength;
    }
    const reserve=()=>offsets.push(0)-1;
    function object(body,id=reserve()) {
      offsets[id]=cursor;
      write(id+' 0 obj\n'+body+'\nendobj\n');
      return id;
    }
    function stream(body,attrs='') {
      if(typeof body==='string')body=ascii.encode(body);
      const id=reserve();offsets[id]=cursor;
      write(`${id} 0 obj\n<< /Length ${body.size??body.byteLength} ${attrs} >>\nstream\n`);
      write(body);
      write('\nendstream\nendobj\n');
      return id;
    }
    write('%PDF-1.7\n%');write(Uint8Array.of(226,227,207,211,10));
    const catalog=reserve(),tree=reserve(),resources=reserve();
    function code(ch){
      if(!codes.has(ch)) {
        if(!fonts.length || fonts.at(-1).length===255)fonts.push([]);
        codes.set(ch,{font:fonts.length-1,value:hex(fonts.at(-1).push(ch))});
      }
      return codes.get(ch);
    }
    function fontTables() {
      const refs=[];
      // A blank Type 3 glyph gives the selection layer a consistent advance.
      const blank=stream('600 0 d0\n');
      fonts.forEach((letters,index)=>{
        const names=letters.map((_,n)=>'/g'+(n+1));
        const pairs=letters.map((ch,n)=>{
          let utf16='';
          for(let j=0;j<ch.length;j++)utf16+=hex(ch.charCodeAt(j),4);
          return '<'+hex(n+1)+'> <'+utf16+'>';
        });
        let cmap=`/CIDInit /ProcSet findresource begin
12 dict begin begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /ChatUnicode${index} def
/CMapType 2 def
1 begincodespacerange <00> <ff> endcodespacerange\n`;
        for(let j=0;j<pairs.length;j+=100){
          const group=pairs.slice(j,j+100);
          cmap+=group.length+' beginbfchar\n'+group.join('\n')+'\nendbfchar\n';
        }
        const map=stream(cmap+'endcmap CMapName currentdict /CMap defineresource pop end end\n');
        const font=object(`<< /Type /Font /Subtype /Type3 /FontBBox [0 -200 600 800]
/FontMatrix [0.001 0 0 0.001 0 0] /FirstChar 1 /LastChar ${letters.length}
/Widths [${'600 '.repeat(letters.length)}]
/CharProcs << ${names.map(n=>n+' '+blank+' 0 R').join(' ')} >>
/Encoding << /Type /Encoding /Differences [1 ${names.join(' ')}] >>
/Resources << >> /ToUnicode ${map} 0 R >>`);
        refs.push('/F'+index+' '+font+' 0 R');
      });
      object('<< '+refs.join(' ')+' >>',resources);
    }
    function add(jpeg,lines){
      const image=stream(jpeg,`/Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`);
      let ops=`q ${w} 0 0 ${h} 0 0 cm /Screen Do Q\nBT 3 Tr\n`;
      for(const line of lines){
        const chars=Array.from(line.text,code);
        if(!chars.length || !line.width || !line.height)continue;
        const sx=pt(line.width/(chars.length*.6)),sy=pt(line.height);
        ops+=`${sx} 0 0 ${sy} ${pt(line.x)} ${pt(frame.height-line.y-line.height*.8)} Tm\n`;
        let font=-1;
        for(const c of chars){
          if(c.font!==font){
            if(font>=0)ops+='> Tj ';
            font=c.font;ops+='/F'+font+' 1 Tf <';
          }
          ops+=c.value;
        }
        ops+='> Tj\n';
      }
      const content=stream(ops+'ET\n');
      pages.push(object(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${w} ${h}]
/Resources << /XObject << /Screen ${image} 0 R >> /Font ${resources} 0 R >>
/Contents ${content} 0 R >>`));
    }
    function finish(){
      fontTables();
      object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map(n=>n+' 0 R').join(' ')}] >>`,tree);
      object(`<< /Type /Catalog /Pages ${tree} 0 R >>`,catalog);
      const xref=cursor;
      write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
      for(const n of offsets.slice(1))write(String(n).padStart(10,'0')+' 00000 n \n');
      write(`trailer\n<< /Size ${offsets.length} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
      return new Blob(chunks,{type:'application/pdf'});
    }
    return {add,finish};
  }
  return {zip,pdf};
})();
