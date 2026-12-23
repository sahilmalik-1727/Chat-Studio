'use strict';

// Export the already filtered chat, never the backing project or the editor.
// The resulting file has no scripts, controls, file contents or external assets.
function chatHTML(side) {
  const source = screens[side];
  const doc = document.implementation.createHTMLDocument();
  doc.documentElement.lang = 'en';
  doc.head.innerHTML = `<meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="format-detection" content="telephone=no, address=no, email=no">
    <title></title>`;
  const chat = doc.createElement('main');
  chat.className = 'chat-screen';
  for (const theme of ['dark', 'business']) {
    chat.classList.toggle(theme, source.classList.contains(theme));
  }
  const header = doc.createElement('header');
  header.className = 'contact-bar';
  header.append(doc.importNode(source.querySelector('.contact-bar .contact'), true));
  doc.title = 'Chat with ' + header.querySelector('.contact-name').textContent;
  const wall = doc.createElement('div');
  wall.className = 'wall';
  wall.style.backgroundImage = source.querySelector('.wall').style.backgroundImage;
  const messages = doc.importNode(source.querySelector('.history .conversation'), true);
  for (const empty of messages.querySelectorAll('.empty')) empty.textContent = 'No messages';
  wall.append(messages);
  chat.append(header, wall);
  doc.body.append(chat);

  // Keep visible photos, maps, poll scores, event responses and document labels.
  // Drop editor hints and actions that would do nothing in an offline transcript.
  for (const item of chat.querySelectorAll('.ra-forward, .ra-doc > .glyph:last-child, .ra-line')) {
    if (item.matches('.ra-event .ra-line')) {
      item.textContent = item.textContent.replace('I’m going', 'Going');
    } else item.remove();
  }
  for (const detail of messages.querySelectorAll('.call-inner.missed > span > b + span')) {
    if (detail.textContent === 'Tap to call back') detail.textContent = 'Incoming';
  }
  for (const button of chat.querySelectorAll('button')) {
    const block = doc.createElement('div');
    block.className = button.className;
    if (button.getAttribute('aria-pressed') === 'true') block.classList.add('selected-vote');
    block.append(...button.childNodes);
    button.replaceWith(block);
  }
  for (const node of chat.querySelectorAll('[data-id], [data-expires], [title], [tabindex], [id]')) {
    for (const attr of ['data-id','data-expires','title','tabindex','id']) node.removeAttribute(attr);
  }

  const style = doc.createElement('style');
  style.textContent = window.offlineScreenCSS + `
    html, body { margin: 0; background: #e3e9e8; }
    body:has(.dark) { background: #0c1013; }
    .chat-screen {
      max-width: 720px; margin: auto; height: auto; min-height: 100vh; min-height: 100dvh;
      overflow: visible; box-shadow: 0 0 24px #0001;
    }
    .chat-screen .contact-bar { position: sticky; top: 0; z-index: 3; padding: 0 16px; height: 56px; }
    .chat-screen .wall { background-position: center top; background-size: 100% auto; background-repeat: repeat-y; }
    .chat-screen .conversation { padding-bottom: 18px; }
    .chat-screen .bubble, .chat-screen .quoted-msg { user-select: text; cursor: auto; }
    .chat-screen .bubble:hover { filter: none; }
    .chat-screen .ra-vote:hover, .chat-screen .ra-line:hover { background: none; }
    .chat-screen .ra-vote.selected-vote .ra-radio { background: var(--ra-tint); border-color: var(--ra-tint); color: var(--bubble); }
    .chat-screen .bubble.ra-rich .quoted-msg { margin: 6px 8px 0; }
    .chat-screen .bubble.with-photo { max-width: 360px; }
    .chat-screen .bubble .photo-message { height: auto; max-height: none; aspect-ratio: auto; }
    .chat-screen .bubble .meta { user-select: text; }
    .chat-screen .call-inner { padding-right: 74px; }
    .chat-screen .tombstone i { min-width: 0; }
    @media (min-width: 520px) {
      .chat-screen .conversation { padding: 8px 24px 26px; }
      .chat-screen .bubble { max-width: 80%; font-size: 15px; line-height: 20px; }
    }
    @media print {
      @page { margin: 12mm; }
      body, body:has(.dark) { background: white; }
      .chat-screen, .chat-screen .wall, .chat-screen .conversation { display: block; }
      .chat-screen {
        max-width: none; min-height: 0; box-shadow: none; background: white;
        print-color-adjust: exact; -webkit-print-color-adjust: exact;
      }
      .chat-screen .wall { background-image: none !important; }
      .chat-screen .contact-bar { position: static; break-after: avoid; }
      .chat-screen .bubble, .chat-screen .date-pill { width: fit-content; break-inside: avoid; }
      .chat-screen .bubble { border: 1px solid #ccc; }
      .chat-screen .bubble.mine { margin-left: auto; }
      .chat-screen .date-pill { margin-inline: auto; break-after: avoid; }
    }`;
  doc.head.append(style);
  doc.body.insertAdjacentHTML('beforeend',StudioAccess.htmlMark());
  return new Blob(['<!doctype html>\n', doc.documentElement.outerHTML], {type:'text/html;charset=utf-8'});
}
