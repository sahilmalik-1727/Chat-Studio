'use strict';

let toastTimer;
let saveTicket = 0;
let active = 0;
const compact = matchMedia('(max-width: 980px)');
const previousPosition = [{end:true}, {end:true}];

function notify(message, undo) {
  const toast = $('#toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  if (undo) {
    const button = document.createElement('button');
    button.textContent = 'Undo';
    button.onclick = () => { toast.hidden = true; undo(); };
    toast.append(button);
  }
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, undo ? 6500 : 3600);
}

function saveIndicator(status) {
  const el = $('#save-state');
  const error = status === 'failed';
  el.classList.toggle('error', error);
  el.innerHTML = icon(error ? 'CloudOff' : 'CloudCheck', 17);
  el.append(error ? 'Backup needed' : status === 'saving' ? 'Saving…' : status === 'ready' ? 'Local autosave' : 'Saved locally');
  el.title = error ? 'Use Project → Save project file to keep a copy.' : 'Saved in this browser only';
}
async function persist() {
  const ticket = ++saveTicket;
  const pending = setTimeout(() => { if (ticket === saveTicket) saveIndicator('saving'); }, 350);
  try {
    await ChatStore.save(project);
    if (ticket === saveTicket) saveIndicator('saved');
  } catch (error) {
    if (ticket === saveTicket) {
      saveIndicator('failed');
      notify(error.message);
    }
  } finally { clearTimeout(pending); }
}

function changePreview(side) {
  if (compact.matches && screens[active].offsetWidth) previousPosition[active] = scrollState(active);
  active = side;
  views.forEach(i => {
    $('#preview' + i).classList.toggle('inactive', i !== active);
    $('[data-switch="' + i + '"]').setAttribute('aria-pressed', String(i === active));
    if (compact.matches && i !== side) return;
    const pos = previousPosition[i];
    if (pos.end) scrollToEnd(i);
    else $('.history', screens[i]).scrollTop = pos.top;
    refreshJump(i);
  });
}

function updateDraft(side) {
  const editor = writers[side], screen = screens[side];
  const media = draftImages[side];
  const photo = $('.draft-photo', editor);
  photo.hidden = !media;
  if (media) $('img', photo).src = media;
  else $('img', photo).removeAttribute('src');
  const canSend = Boolean($('textarea', editor).value.trim() || media);
  $('.record', screen).hidden = canSend;
  $('.submit-message', screen).hidden = !canSend;
  $('.camera', screen).hidden = canSend;
  const clip = $('.clip', screen);
  clip.innerHTML = media ? icon('X', 20) : chatIcon('clip');
  clip.title = media ? 'Remove photo' : 'Attach photo';
  clip.setAttribute('aria-label', clip.title);
  const input = $('.inline-message', screen);
  input.placeholder = media ? 'Photo attached' : 'Message';
}
function clearDraft(side) {
  draftImages[side] = '';
  $('textarea', writers[side]).value = '';
  $('.inline-message', screens[side]).value = '';
  updateDraft(side);
}
function attachPhoto(side) {
  chooseFile(imageTypes, async file => {
    const photo = await cropImage({file, aspect: 16/9, width: 1280, circle: false, title: 'Frame message photo'});
    if (photo) {
      draftImages[side] = photo;
      updateDraft(side);
    }
  });
}

function sendMessage(side, field) {
  const text = $('textarea', writers[side]).value.trim();
  const image = draftImages[side];
  if (!text && !image) { field.focus(); notify('Type a message or attach a photo.'); return; }
  const date = $('#chat-date'), clock = $('input[type="time"]', writers[side]);
  if (!date.checkValidity() || !clock.checkValidity()) {
    notify('Choose a valid date and time.');
    showDateAndTimes();
    return;
  }
  const item = {id: uid(), date: date.value, time: clock.value, from: side, text, image, receipt: 'read'};
  const previous = project.messages.at(-1);
  project.messages.push(item);
  views.forEach(i => {
    const screen = screens[i];
    const atEnd = screen.offsetWidth ? scrollState(i).end : previousPosition[i].end;
    const list = $('.conversation', screen);
    if (!previous) list.replaceChildren();
    addMessage(list, i, item, previous);
    if (atEnd || side === i) {
      previousPosition[i] = {end:true};
      scrollToEnd(i);
    } else refreshJump(i);
  });
  $('#clear').disabled = false;
  clearDraft(side);
  if (compact.matches && active !== side) changePreview(side);
  persist();
  field.focus({preventScroll:true});
}

async function exportView(side) {
  const button = $('.save-shot', $('#preview'+side));
  if (button.disabled) return;
  if (!applyScreenSize()) return;
  updatePhoneStatus();
  const {width, height} = project.device;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    const png = await capturePNG(screens[side]);
    saveFile(png, roles[side].toLowerCase() + '-' + project.date + '-' + width + 'x' + height + '-' + Date.now() + '.png');
    notify(roles[side] + ' screenshot saved · ' + width + ' × ' + height + ' px');
  } catch (error) {
    console.error('Could not export screen.', error);
    notify('Unable to save this screen. Open the extracted folder in Chrome or Edge and try again.');
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

function bindSide(side) {
  const editor = writers[side], screen = screens[side], section = $('#preview' + side);
  const body = $('textarea', editor), inline = $('.inline-message', screen);
  const clock = $('input[type="time"]', editor);
  bindScrollbar(side);
  $('.person', editor).onclick = () => editProfile(side);
  $('.contact', screen).onclick = () => editProfile(1-side);
  $('.back', screen).onclick = () => body.focus();
  $('.more', screen).onclick = () => screenOptions(side);
  $('.background', section).onclick = () => backgroundEditor(side);
  $('.save-shot', section).onclick = () => exportView(side);
  $('.jump', screen).onclick = () => scrollToEnd(side);
  $('.history', screen).onscroll = () => {
    if (screen.offsetWidth) {
      previousPosition[side] = scrollState(side);
      refreshJump(side);
    }
  };
  $('.conversation', screen).onclick = event => {
    const message = event.target.closest('.bubble');
    if (message) editMessage(message.dataset.id);
  };
  clock.oninput = () => {
    if (!clock.validity.valid) return;
    project.times[side] = clock.value;
    $('.time-control span', editor).textContent = displayTime(clock.value);
    persist();
  };
  clock.onblur = () => { if (!clock.validity.valid) clock.value = project.times[side]; };
  body.oninput = () => { inline.value = body.value; updateDraft(side); };
  inline.oninput = () => { body.value = inline.value; updateDraft(side); };
  body.onkeydown = inline.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      sendMessage(side, event.currentTarget);
    }
  };
  editor.onsubmit = event => { event.preventDefault(); sendMessage(side, body); };
  $('.phone-compose', screen).onsubmit = event => { event.preventDefault(); sendMessage(side, inline); };
  $('.smile', editor).onclick = () => showEmoji(body);
  $('.smile', screen).onclick = () => showEmoji(inline);
  const remove = () => { draftImages[side] = ''; updateDraft(side); };
  $('.draft-photo button', editor).onclick = remove;
  $('.attach', editor).onclick = $('.camera', screen).onclick = () => attachPhoto(side);
  $('.clip', screen).onclick = () => draftImages[side] ? remove() : attachPhoto(side);
  $('[data-switch="' + side + '"]').onclick = () => changePreview(side);
}

function replaceProject(data) {
  views.forEach(i => previousPosition[i] = {end:true});
  $('#toast').hidden = true;
  loadProject(data);
  persist();
}

function projectAction(action) {
  const explanation = 'This replaces the current conversation and profiles. Save a project file first if you want to keep them.';
  if (action === 'export') {
    try {
      saveFile(ChatStore.toFile(project), 'chat-studio-' + project.date + '.json');
      notify('Project file ready');
    } catch (error) { notify(error.message); }
  } else if (action === 'import') {
    chooseFile('application/json,.json', async file => {
      const data = await ChatStore.fromFile(file);
      confirmAction('Open project?', explanation, 'Open project', () => replaceProject(data));
    });
  } else {
    const fresh = action === 'new';
    confirmAction(fresh ? 'Start a new chat?' : 'Restore example?', explanation,
      fresh ? 'New chat' : 'Restore example', () => replaceProject(example(fresh)));
  }
}

function bindControls() {
  bindScreenSettings();
  $('#help').onclick = showHelp;
  $('#clear').onclick = () => {
    confirmAction('Clear all messages?', 'Both screens will be cleared. Your profiles, backgrounds, date and times will stay the same.', 'Clear chat', () => {
      const old = project.messages;
      const current = project;
      project.messages = [];
      views.forEach(i => { renderHistory(i); previousPosition[i] = {end:true}; });
      $('#clear').disabled = true;
      persist();
      notify('Chat cleared', () => {
        if (project !== current) return;
        project.messages = old.concat(project.messages);
        views.forEach(i => renderHistory(i));
        $('#clear').disabled = false;
        persist();
      });
    }, true);
  };
  const date = $('#chat-date');
  date.oninput = () => {
    if (!date.validity.valid) return;
    project.date = date.value;
    $('#pretty-date').textContent = displayDate(date.value);
    persist();
  };
  date.onblur = () => { if (!date.validity.valid) date.value = project.date; };
  $('#today').onclick = () => { project.date = localDay(); showDateAndTimes(); persist(); };
  for (const field of [date, ...$$('.time-control input')]) {
    const openPicker = () => { try { field.showPicker?.(); } catch { /* native input fallback */ } };
    field.onclick = openPicker;
    field.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openPicker(); }
    };
  }
  const menu = $('#project-menu'), toggle = $('#project');
  function showMenu(open) {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) $('button', menu).focus();
  }
  toggle.onclick = () => showMenu(menu.hidden);
  menu.onclick = event => {
    const button = event.target.closest('[data-project]');
    if (!button) return;
    showMenu(false);
    toggle.focus();
    projectAction(button.dataset.project);
  };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.project-control')) showMenu(false); });
  document.addEventListener('focusin', e => { if (!e.target.closest('.project-control')) showMenu(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) { showMenu(false); toggle.focus(); }
  });
  compact.addEventListener('change', () => changePreview(active));
}

async function startStudio() {
  $$('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon, +(el.dataset.size || 18)); });
  views.forEach(side => { makeWriter(side); makeScreen(side); bindSide(side); });
  let data;
  let unavailable = false;
  try { data = await ChatStore.load(); }
  catch (error) { unavailable = true; notify(error.message); }
  loadProject(data || example());
  bindControls();
  changePreview(0);
  $('#workspace').inert = false;
  if (unavailable) saveIndicator('failed');
  else saveIndicator(data ? 'saved' : 'ready');
  const observer = new ResizeObserver(changes => {
    for (const {target, contentRect} of changes) {
      const side = screens.indexOf(target.firstElementChild);
      if (contentRect.width) {
        target.style.setProperty('--preview-scale', contentRect.width / phoneFrame.width);
        if (previousPosition[side].end) scrollToEnd(side);
        else refreshJump(side);
      }
    }
  });
  screens.forEach(screen => observer.observe(screen.parentElement));
}

startStudio().catch(error => {
  console.error(error);
  notify('Could not start. Extract the complete ZIP and reopen index.html.');
});
