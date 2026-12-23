'use strict';

// Layout and exported pixels are independent of browser zoom and window size.
const phoneFrame = {width: 360, height: 640};

// Snapshot only the requested viewport. The HTML inside a self-contained SVG
// uses the browser's own line breaking and emoji rendering at export resolution.
function saveFile(blob,filename){return StudioAccess.deliver(()=>saveBlob(blob,filename));}
function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function screenCSS() {
  try {
    const sheet = document.getElementById('screen-styles').sheet;
    return Array.from(sheet.cssRules, rule => rule.cssText).join('\n');
  } catch {
    // Chromium can disallow reading local file styleSheets from the CSSOM.
    return window.offlineScreenCSS;
  }
}

function snapshotDOM(screen, page = null) {
  const copy = screen.cloneNode(false);
  copy.style.cssText = 'width:100%;height:100%;margin:0;border-radius:0;';
  const style = document.createElement('style');
  style.textContent = window.offlineScreenCSS;
  copy.append(style, screen.querySelector('.status-bar').cloneNode(true),
    screen.querySelector('.contact-bar').cloneNode(true));
  const wall = screen.querySelector('.wall').cloneNode(false);
  const log = screen.querySelector('.history');
  const clip = log.cloneNode(false);
  clip.style.cssText = 'position:relative;overflow:hidden;';
  const frame = log.getBoundingClientRect();
  // DOM rectangles include the preview transform. Convert back to the same
  // 1/64 CSS-pixel layout grid before placing bubbles in the exported view.
  const scale = page ? 1 : screen.getBoundingClientRect().width / phoneFrame.width;
  const layout = n => Math.round(n / scale * 64) / 64 + 'px';
  const nodes = page ? page.nodes : log.querySelector('.conversation').children;
  const shift = page ? page.pad - page.start : 0;
  if (page) {
    // Clip only where a single extra-long message continues on another page.
    const top = page.continued ? page.pad : 0;
    const bottom = page.more ? Math.max(0, frame.height - page.end - shift) : 0;
    clip.style.clipPath = 'inset(' + top + 'px 0 ' + bottom + 'px 0)';
  }
  // Skip all off-screen items, even on a conversation containing thousands of messages.
  let low = 0, high = nodes.length;
  while (!page && low < high) {
    const mid = Math.floor((low + high) / 2);
    if (nodes[mid].getBoundingClientRect().bottom < frame.top - 2) low = mid + 1;
    else high = mid;
  }
  for (let i = low; i < nodes.length; i++) {
    const node = nodes[i];
    const box = node.getBoundingClientRect();
    if (!page && box.top > frame.bottom + 2) break;
    if (node.classList.contains('empty')) continue;
    const element = node.cloneNode(true);
    element.removeAttribute('data-id');
    Object.assign(element.style, {
      position: 'absolute', margin: '0', maxWidth: 'none', left: layout(box.left - frame.left),
      top: layout(box.top - frame.top + shift), width: layout(box.width), height: layout(box.height)
    });
    clip.append(element);
  }
  const entry = screen.querySelector('.phone-compose').cloneNode(true);
  const input = screen.querySelector('.inline-message');
  const line = document.createElement('span');
  line.className = 'inline-message';
  line.dir = 'auto';
  line.textContent = input.value || input.placeholder;
  line.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  if (!input.value) line.style.color = 'var(--soft)';
  entry.querySelector('.inline-message').replaceWith(line);
  wall.append(clip, screen.querySelector('.reply-draft').cloneNode(true), entry);
  copy.append(wall);
  const panel=!page && screen.querySelector('.phone-panel');
  if(panel){
    const cloned=panel.cloneNode(true);
    const dest=[cloned,...cloned.querySelectorAll('*')];
    [panel,...panel.querySelectorAll('*')].forEach((n,i)=>{
      const c=dest[i];
      if(n.tagName==='INPUT')c.setAttribute('value',n.value);
      if(n.tagName==='TEXTAREA')c.textContent=n.value;
      if(n.scrollTop||n.scrollLeft){
        c.style.overflow='hidden';
        for(const child of c.children) child.style.translate=(-n.scrollLeft)+'px '+(-n.scrollTop)+'px';
      }
    });
    copy.append(cloned);
  }
  return new XMLSerializer().serializeToString(copy);
}

async function capturePNG(screen) {
  const rect = screen.getBoundingClientRect();
  if (!rect.width || !rect.height) throw new Error('Open the preview before saving it.');
  return renderPhone(snapshotDOM(screen), project.device, phoneFrame, 'image/png');
}

async function renderPhone(content, {width,height}, frame, type) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${frame.width} ${frame.height}"><foreignObject width="${frame.width}" height="${frame.height}">${content}</foreignObject></svg>`;
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error('Could not draw the screen. Try Chrome or Edge.'));
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  StudioAccess.markCanvas(context);
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    canvas.width = canvas.height = 1;
    if (blob && blob.type === type) resolve(blob);
    else reject(new Error('Could not render at this size. Try a smaller resolution.'));
  }, type, .96));
}
