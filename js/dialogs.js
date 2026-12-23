'use strict';

function modal(title, html, onSubmit) {
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-modal';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `<form>
    <div class="modal-title"><h2></h2><button type="button" data-close class="icon-btn" aria-label="Close">${icon('X',21)}</button></div>
    <div class="modal-body">${html}</div>
    <p class="issue" role="alert" hidden></p>
  </form>`;
  $('h2', dialog).textContent = title;
  $$('[data-close]', dialog).forEach(el => el.onclick = () => dialog.close());
  const form = $('form', dialog);
  form.onsubmit = event => {
    event.preventDefault();
    if (onSubmit?.(form) !== false) dialog.close();
  };
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

function formActions(label, extra = '', danger = false) {
  return `<div class="modal-actions">${extra}<button type="button" class="btn outline" data-close>Cancel</button>
    <button type="submit" class="btn ${danger ? 'danger' : 'primary'}">${label}</button></div>`;
}
function issue(dialog, message) {
  const slot = $('.issue', dialog);
  slot.hidden = !message;
  slot.textContent = message;
}
function confirmAction(title, detail, accept, action, danger = false) {
  const dialog = modal(title, '<p class="detail"></p>' + formActions(accept, '', danger), action);
  $('.detail', dialog).textContent = detail;
}

function chooseFile(accept, onPick, parent = document.body) {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = accept;
  picker.hidden = true;
  parent.append(picker);
  picker.oncancel = () => picker.remove();
  picker.onchange = async () => {
    const file = picker.files[0];
    picker.remove();
    if (!file) return;
    try { await onPick(file); }
    catch (error) {
      if (parent.open) issue(parent, error.message);
      else notify(error.message);
    }
  };
  picker.click();
}
const imageTypes = 'image/png,image/jpeg,image/webp,image/avif,image/gif';

function editProfile(side) {
  const draft = {...project.profiles[side]};
  const dialog = modal('Edit ' + (roles[side] || 'contact').toLowerCase() + ' profile', `
    <div class="profile-picture">
      <button type="button" class="avatar big" aria-label="Upload profile photo"></button>
      <div>
        <button type="button" class="btn outline upload">${icon('Upload',16)}Upload photo</button>
        <div class="photo-options">
          <button type="button" class="adjust">Adjust</button>
          <button type="button" class="remove">Remove</button>
        </div>
      </div>
    </div>
    <label class="field">Display name<input name="displayName" type="text" maxlength="48" required autocomplete="off"></label>
    <label class="field">Status<input name="status" type="text" maxlength="80" placeholder="online" autocomplete="off"></label>
    <p class="field-note">This profile is shared across conversations.</p>
    ${formActions('Save profile')}`, form => {
      const name = form.elements.displayName.value.trim();
      if (!name) { issue(dialog, 'Enter a display name.'); return false; }
      project.profiles[side] = {...draft, name, status: form.elements.status.value.trim()};
      refreshAll();
    });
  const name = $('[name="displayName"]', dialog);
  name.value = draft.name;
  $('[name="status"]', dialog).value = draft.status;
  const refresh = () => {
    draft.name = name.value || '?';
    avatar($('.big', dialog), draft);
    $('.photo-options', dialog).hidden = !draft.photo;
  };
  refresh();
  name.oninput = refresh;
  const adjust = async file => {
    issue(dialog, '');
    try {
      const photo = await cropImage({file, title: 'Adjust profile photo', circle: true, width: 512});
      if (photo) { draft.photo = photo; refresh(); }
    } catch (err) { issue(dialog, err.message); }
  };
  $('.big', dialog).onclick = $('.upload', dialog).onclick = () => chooseFile(imageTypes, adjust, dialog);
  $('.remove', dialog).onclick = () => { draft.photo = ''; refresh(); };
  $('.adjust', dialog).onclick = () => adjust(picture(draft.photo));
}

function backgroundEditor(side) {
  const draft = {...project.screens[side]};
  let custom = draft.wallpaper.startsWith('data:') ? draft.wallpaper : '';
  const dialog = modal(roles[side] + ' background', `
    <div class="field"><span>Wallpaper</span>
      <div class="wall-options">
        <button type="button" data-wall="black"><span></span>Black</button>
        <button type="button" data-wall="cream"><span></span>Cream</button>
        <button type="button" data-wall="plain"><span></span>Plain</button>
        <button type="button" data-wall="custom"><span>${icon('Upload',20)}</span>Custom</button>
      </div>
    </div>
    <button type="button" class="btn outline upload">${icon('Upload',17)}Upload background</button>
    <div class="field"><span>Chat theme</span>
      <div class="theme-options">
        <button type="button" data-theme="dark">${icon('Moon',17)}Dark</button>
        <button type="button" data-theme="light">${icon('Sun',17)}Light</button>
      </div>
    </div>
    ${formActions('Apply background')}`, () => {
      project.screens[side] = draft;
      applyScreen(side);
      refreshAll();
    });
  const update = () => {
    $$('[data-wall]', dialog).forEach(button => {
      const id = button.dataset.wall;
      const value = id === 'custom' ? custom : id;
      button.setAttribute('aria-pressed', String(draft.wallpaper === value));
      const sample = $('span', button);
      if (id !== 'plain' && value) {
        sample.style.backgroundImage = `url("${picture(value)}")`;
        sample.replaceChildren();
      }
      if (id === 'plain') sample.style.background = draft.theme === 'dark' ? '#111' : '#efeae2';
    });
    $$('[data-theme]', dialog).forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.theme === draft.theme)));
  };
  const upload = () => chooseFile(imageTypes, async file => {
    issue(dialog, '');
    const wall = $('.wall', screens[side]).getBoundingClientRect();
    const aspect = wall.width / wall.height;
    const cropWidth = Math.max(1, Math.round(Math.min(2160, Math.max(1080, project.device.width), 4320 * aspect)));
    const photo = await cropImage({file, aspect, width: cropWidth, title: 'Adjust background', circle: false});
    if (photo) { draft.wallpaper = custom = photo; update(); }
  }, dialog);
  $('.upload', dialog).onclick = upload;
  $$('[data-wall]', dialog).forEach(button => button.onclick = () => {
    const id = button.dataset.wall;
    if (id === 'custom' && !custom) return upload();
    draft.wallpaper = id === 'custom' ? custom : id;
    if (id === 'black' || id === 'cream') draft.theme = id === 'black' ? 'dark' : 'light';
    update();
  });
  $$('[data-theme]', dialog).forEach(button => button.onclick = () => { draft.theme = button.dataset.theme; update(); });
  update();
}

function showEmoji(target, choose) {
  const dialog = modal('Emoji', '<div class="emoji-grid"></div>');
  const options = '😀 😃 😄 😁 😅 😂 🤣 😊 😉 😍 🥰 😘 😎 🥳 🤩 🥹 😭 🙃 😌 😬 🤔 🫡 😴 😢 😮 🥺 😱 😤 😇 🙈 👀 🤗 👍 👎 👋 🙌 👏 🤝 🤞 ✌️ 🙏 💪 🎉 🔥 ✨ 💯 ❤️ 🧡 💚 💙 🩷 💔 🫶 🤍 ⭐ 🌻 ☀️ 🌙 🌊 🌴 🍕 ☕ 🍻 🎂 🏖️ ✈️ 📸 🎶 ✅ 🏡'.split(' ');
  const start = target?.selectionStart, end = target?.selectionEnd;
  for (const e of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = e;
    button.onclick = () => {
      dialog.close();
      if (choose) return choose(e);
      if (target.value.length - (end-start) + e.length <= target.maxLength) {
        target.setRangeText(e, start, end, 'end');
        target.dispatchEvent(new Event('input'));
      }
      target.focus();
    };
    $('.emoji-grid', dialog).append(button);
  }
}

function screenOptions(side) {
  const dialog = modal(roles[side] + ' screen', `<div class="screen-menu">
    <button type="button">${icon('House')}Chats</button>
    <button type="button">${icon('PhoneCall')}Add call record</button>
    <button type="button">${icon('UserRound')}Edit contact</button>
    <button type="button">${icon('Image')}Change background</button>
    <button type="button">${icon('ChevronsDown')}Jump to latest message</button>
    <button type="button">${icon('Download')}Save screenshot</button>
    <button type="button" class="clear-from-chat" ${pairMessages(side,peer(side)).length ? '' : 'disabled'}>${icon('Trash2')}Clear chat</button>
  </div>`);
  const actions = [() => ChatHome.open(side), () => recordCall(side), () => editProfile(peer(side)), () => backgroundEditor(side), () => scrollToEnd(side), () => exportView(side), () => chooseClear(side)];
  $$('.screen-menu button', dialog).forEach((btn, i) => btn.onclick = () => { dialog.close(); actions[i](); });
}

function showHelp() {
  modal('Using Chat Studio', `<div class="guide">
    <p>This is an offline simulation. Messages, calls, files and locations stay on this device. No calls are placed and the microphone and camera stay off.</p>
    <h3>Write from any phone</h3>
    <p>Choose the shared date and a time beside each profile. Send from the editor or a chat screen. Press Enter to send, or Shift + Enter in the editor for a line break.</p>
    <h3>Make changes</h3>
    <p>Click a name or photo to edit that person. Use To or Chats to switch contacts. Click a text bubble to edit. Right-click or press and hold any item for replies, reactions, forwarding, editing and deletion.</p>
    <p>New entries must follow the latest date and time in that chat. Right-click an item and choose an insertion point for older texts, calls or attachments. Equal times are allowed.</p>
    <h3>Calls and sharing</h3><p>Use the phone icon to ring another preview and answer there. Switch preview tabs on smaller screens. The paperclip opens sharing options, including polls and simulated locations.</p>
    <p>Use the three dots for more actions. Each phone has its own WhatsApp or Business layout. You can switch the light or dark theme separately with the background button.</p>
    <h3>Save your work</h3>
    <p>Under Screen settings, enter the width and height in pixels and click Apply size. Scroll each chat separately. Save screenshot downloads one view at that size, including its status bar.</p>
    <p>Use Full chat below a phone for a searchable PDF, numbered PNG screenshots in one ZIP or a standalone HTML conversation. These include the complete conversation for the named contact, even when you have scrolled to the middle.</p>
    <p>Project → Save all chats as PNGs makes a folder for each conversation on a chosen phone, including archived chats. Your drafts stay in the editor.</p>
    <p>Enter a phone time to freeze the clock, or switch on Live time. Click the battery on either phone to edit it. Type a number from 0 to 100, use the slider or press − and +. The level stays fixed on both phones. Auto drain starts at 67% and drops one point every five minutes until 54%.</p>
    <p>Use Project → Save project file to keep a backup with all profiles, images, screen settings and the entire conversation.</p>
    <button class="btn primary" type="button" data-close>Got it</button>
  </div>`);
}
