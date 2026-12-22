'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const roles = ['Sender', 'Receiver'];
const views = [0, 1];
let project;
const writers = [], screens = [];
const draftImages = ['', ''];
const dateFormatter = new Intl.DateTimeFormat('en-US', {year:'numeric', month:'long', day:'numeric', timeZone:'UTC'});
const displayDate = value => dateFormatter.format(new Date(value + 'T12:00:00Z'));
const displayTime = value => {
  const [h,m] = value.split(':');
  return `${Number(h) % 12 || 12}:${m} ${+h < 12 ? 'AM' : 'PM'}`;
};
const localDay = () => {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const currentTime = () => new Date().toTimeString().slice(0, 5);
const uid = () => crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const picture = key => Object.hasOwn(ChatImages, key) ? ChatImages[key] : key;

function example(blank = false) {
  const date = blank ? localDay() : '2025-11-30';
  const conversation = [
    [0, '12:32', 'How’s Italy so far? 👀'],
    [1, '12:34', 'See for yourself!'],
    [1, '12:34', 'Our view 😍', 'coast'],
    [0, '12:35', 'Okay, I’m jealous 😂'],
    [0, '12:36', 'When are you back?'],
    [1, '12:38', 'Sunday! Coffee Monday?'],
    [0, '12:40', 'Deal ☕']
  ];
  return {
    version: 1, date,
    times: blank ? [currentTime(), currentTime()] : ['12:41', '12:42'],
    profiles: [
      {name: 'Alex Morgan', status: blank ? 'online' : 'Business Account', photo: 'avatar0'},
      {name: 'Maya Rivera', status: blank ? 'online' : '', photo: 'avatar1'}
    ],
    screens: [{theme: 'dark', wallpaper: 'black'}, {theme: 'light', wallpaper: 'cream'}],
    messages: blank ? [] : conversation.map(([from, time, text, image = '']) =>
      ({id: uid(), from, time, text, image, receipt: 'read', date}))
  };
}

// Only trusted markup and fixed UI labels go through templates. User text goes into text nodes.
function avatar(node, profile) {
  if (!profile.photo) {
    node.textContent = Array.from(profile.name.trim())[0]?.toUpperCase() || '?';
    return;
  }
  const img = new Image();
  img.alt = '';
  img.src = picture(profile.photo);
  node.replaceChildren(img);
}

function makeWriter(side) {
  const name = roles[side];
  const form = document.createElement('form');
  form.className = 'writer';
  form.setAttribute('aria-label', name + ' editor');
  form.innerHTML = `
    <div class="writer-head">
      <button type="button" class="person" title="Edit ${name.toLowerCase()} name and photo" aria-label="Edit ${name.toLowerCase()} profile">
        <span class="avatar"></span>
        <span class="person-info"><strong>${name}</strong><span class="person-name"><span></span>${icon('Pencil', 13)}</span></span>
      </button>
      <label class="time-control" title="Change ${name.toLowerCase()} time">
        ${icon('Clock3', 16)}<span></span>
        <input aria-label="${name} time" type="time" required>
      </label>
    </div>
    <div class="compose-area">
      <div class="draft">
        <div class="draft-photo" hidden><img alt="Attached photo"><button type="button" aria-label="Remove attachment">${icon('X',12)}</button></div>
        <textarea placeholder="Type a message…" aria-label="${name} message" dir="auto" rows="2" maxlength="16000"></textarea>
      </div>
      <div class="compose-tools">
        <button type="button" class="icon-btn smile" title="Add emoji" aria-label="Add emoji to ${name.toLowerCase()} message">${chatIcon('sticker',23)}</button>
        <button type="button" class="icon-btn attach" title="Attach photo" aria-label="Attach photo to ${name.toLowerCase()} message">${chatIcon('clip',23)}</button>
        <button type="submit" class="btn primary send" aria-label="Send as ${name.toLowerCase()}">Send ${icon('Send',16)}</button>
      </div>
    </div>`;
  $('#writers').append(form);
  writers.push(form);
}

function makeScreen(side) {
  const who = roles[side], name = who.toLowerCase();
  const section = $('#preview' + side);
  section.innerHTML = `
    <div class="section-head">
      <h2>${who} view</h2>
      <button class="btn outline background" title="Change ${name} background" aria-label="Change ${name} background">
        ${icon('Image',16)}<span class="bg-text">Background</span>
      </button>
    </div>
    <div class="phone-shell">
      <div class="chat-screen">
        ${statusBarMarkup()}
        <div class="contact-bar">
          <button class="back" title="Go to ${name} editor" aria-label="Go to ${name} editor">${chatIcon('back')}</button>
          <button class="contact" title="Edit contact" aria-label="Edit ${roles[1-side].toLowerCase()} profile in chat">
            <span class="portrait"></span>
            <span class="contact-text">
              <span class="contact-name" dir="auto"></span>
              <span class="contact-status" dir="auto"></span>
            </span>
          </button>
          <div class="phone-actions">
            ${side === 0 ? chatIcon('video') + chatIcon('call') : chatIcon('call') + chatIcon('caret')}
            <button class="more" aria-label="${who} screen options" title="Screen options">${chatIcon('menu')}</button>
          </div>
        </div>
        <div class="wall">
          <div class="history" id="log-${side}" role="region" aria-label="${who} chat history" tabindex="0">
            <div class="conversation"></div>
          </div>
          <div class="scroll-track" role="scrollbar" aria-controls="log-${side}" aria-orientation="vertical"
              aria-label="Scroll ${name} messages" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" tabindex="0" hidden>
            <span></span>
          </div>
          <button class="jump" aria-label="Jump to latest message" hidden>${chatIcon('latest',18)}</button>
          <form class="phone-compose" aria-label="Type in ${name} screen">
            <div class="entry">
              <button type="button" class="smile" title="Add emoji" aria-label="Add emoji">${chatIcon('sticker')}</button>
              <textarea class="inline-message" rows="1" placeholder="Message" dir="auto" aria-label="Message from ${name} screen" maxlength="16000" autocomplete="off"></textarea>
              <button type="button" class="clip attach" aria-label="Attach photo" title="Attach photo">${chatIcon('clip')}</button>
              <button type="button" class="camera attach" aria-label="Choose a photo" title="Choose a photo">${chatIcon('camera')}</button>
            </div>
            <span class="round-action record" aria-hidden="true">${chatIcon('mic')}</span>
            <button class="round-action submit-message" type="submit" aria-label="Send from ${name} screen" hidden>${chatIcon('send')}</button>
          </form>
        </div>
      </div>
    </div>
    <button class="btn save-shot" aria-label="Save ${name} screenshot" title="Save a 1080 × 1920 PNG">
      ${icon('Download',18)}Save screenshot<span class="output-size">1080 × 1920</span>
    </button>`;
  screens.push($('.chat-screen', section));
}

function updateProfile(side) {
  const profile = project.profiles[side];
  const form = writers[side], other = screens[1-side];
  $('.person-name span', form).textContent = profile.name;
  $('.contact-name', other).textContent = profile.name;
  $('.contact-status', other).textContent = profile.status;
  avatar($('.avatar', form), profile);
  avatar($('.portrait', other), profile);
}

function applyScreen(side) {
  const screen = screens[side], {theme, wallpaper} = project.screens[side];
  screen.classList.toggle('dark', theme === 'dark');
  $('.wall', screen).style.backgroundImage = wallpaper === 'plain' ? 'none' : `url("${picture(wallpaper)}")`;
}

function bodyText(text) {
  const fragment = document.createDocumentFragment();
  // URLs are styled but never followed or fetched in a simulated conversation.
  for (const part of text.split(/((?:https?:\/\/|www\.)[^\s]+)/gi)) {
    if (/^(?:https?:\/\/|www\.)/i.test(part)) {
      const url = document.createElement('span');
      url.className = 'url';
      url.textContent = part;
      fragment.append(url);
    } else fragment.append(part);
  }
  return fragment;
}

function bubbleNode(side, item, previous) {
  const mine = item.from === side;
  const tail = !previous || previous.from !== item.from || previous.date !== item.date;
  const bubble = document.createElement('button');
  bubble.type = 'button';
  bubble.className = 'bubble' + (mine ? ' mine' : '') + (tail ? ' tail' : '');
  bubble.dataset.id = item.id;
  bubble.title = 'Edit message';
  const time = displayTime(item.time);
  if (item.image) {
    bubble.classList.add('with-photo');
    if (!item.text) bubble.classList.add('image-only');
    const img = new Image();
    img.className = 'photo-message';
    img.alt = 'Photo';
    img.src = picture(item.image);
    bubble.append(img);
  }
  if (item.text) {
    const body = document.createElement('span');
    body.className = item.image ? 'caption' : 'message-text';
    const words = document.createElement('bdi');
    words.append(bodyText(item.text));
    const spacer = document.createElement('span');
    spacer.className = 'meta-space';
    body.append(words, spacer);
    bubble.append(body);
  }
  const meta = document.createElement('span');
  meta.className = 'meta ' + item.receipt;
  meta.textContent = time;
  if (mine) {
    meta.setAttribute('aria-label', time + ', ' + item.receipt);
    meta.insertAdjacentHTML('beforeend', chatIcon(item.receipt === 'sent' ? 'single' : 'double', 16));
  }
  bubble.append(meta);
  return bubble;
}

function addMessage(parent, side, item, previous) {
  if (previous?.date !== item.date) {
    const chip = document.createElement('div');
    chip.className = 'date-pill';
    chip.textContent = displayDate(item.date);
    parent.append(chip);
  }
  parent.append(bubbleNode(side, item, previous));
}

function scrollState(side) {
  const log = $('.history', screens[side]);
  return {top: log.scrollTop, end: log.scrollHeight - log.clientHeight - log.scrollTop < 25};
}
function scrollToEnd(side) {
  const log = $('.history', screens[side]);
  log.scrollTop = log.scrollHeight;
  refreshJump(side);
}
function refreshJump(side) {
  const screen = screens[side], log = $('.history', screen);
  const track = $('.scroll-track', screen);
  const limit = log.scrollHeight - log.clientHeight;
  $('.jump', screen).hidden = limit - log.scrollTop < 25;
  track.hidden = limit < 1;
  if (track.hidden) return;
  const height = log.clientHeight - 12;
  const thumbHeight = Math.max(28, height * log.clientHeight / log.scrollHeight);
  const progress = log.scrollTop / limit;
  track.style.height = height + 'px';
  track.firstElementChild.style.height = thumbHeight + 'px';
  track.firstElementChild.style.transform = 'translateY(' + ((height - thumbHeight) * progress) + 'px)';
  track.setAttribute('aria-valuenow', Math.round(progress * 100));
}

// A visible draggable thumb also works on systems that hide native scrollbars.
function bindScrollbar(side) {
  const screen = screens[side], log = $('.history', screen);
  const track = $('.scroll-track', screen), thumb = track.firstElementChild;
  let grab;
  const move = e => {
    const space = track.getBoundingClientRect().height - thumb.getBoundingClientRect().height;
    const offset = e.clientY - track.getBoundingClientRect().top - grab;
    if (space > 0) log.scrollTop = offset / space * (log.scrollHeight - log.clientHeight);
  };
  track.onpointerdown = e => {
    if (e.button !== 0) return;
    track.setPointerCapture(e.pointerId);
    const rect = thumb.getBoundingClientRect();
    grab = e.target === thumb ? e.clientY - rect.top : rect.height / 2;
    move(e);
  };
  track.onpointermove = e => { if (track.hasPointerCapture(e.pointerId)) move(e); };
  track.onwheel = e => {
    e.preventDefault();
    log.scrollTop += e.deltaY * (e.deltaMode === 1 ? 22 : e.deltaMode === 2 ? log.clientHeight : 1);
  };
  track.onkeydown = e => {
    const shift = {ArrowUp:-40, ArrowDown:40, PageUp:-log.clientHeight, PageDown:log.clientHeight,
      Home:-log.scrollHeight, End:log.scrollHeight}[e.key];
    if (shift != null) { e.preventDefault(); log.scrollTop += shift; }
  };
}
function renderHistory(side, keepPosition = false) {
  const list = $('.conversation', screens[side]);
  const pos = scrollState(side);
  const fragment = document.createDocumentFragment();
  project.messages.forEach((item, index, all) => addMessage(fragment, side, item, all[index - 1]));
  if (!project.messages.length) {
    const hint = document.createElement('div');
    hint.className = 'empty';
    hint.textContent = 'Send a message to start the chat';
    fragment.append(hint);
  }
  list.replaceChildren(fragment);
  if (keepPosition && !pos.end) {
    $('.history', screens[side]).scrollTop = pos.top;
    refreshJump(side);
  } else scrollToEnd(side);
}

function showDateAndTimes() {
  $('#chat-date').value = project.date;
  $('#pretty-date').textContent = displayDate(project.date);
  views.forEach(side => {
    $('input[type="time"]', writers[side]).value = project.times[side];
    $('.time-control span', writers[side]).textContent = displayTime(project.times[side]);
  });
}
function loadProject(data) {
  project = data;
  loadScreenSettings();
  showDateAndTimes();
  views.forEach(side => {
    updateProfile(side);
    applyScreen(side);
    clearDraft(side);
    renderHistory(side);
  });
  $('#clear').disabled = !project.messages.length;
}
