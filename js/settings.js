'use strict';

// Both previews use the same phone settings. Their message times are independent.
function statusBarMarkup() {
  return `<div class="status-bar" role="group" aria-label="Phone status">
    <span class="status-time"></span>
    <span class="camera-hole" aria-hidden="true"></span>
    <div class="network-icons">
      <svg class="wifi-bars" width="17" height="13" viewBox="0 0 34 26" fill="currentColor" role="img" aria-label="Wi-Fi 6">
        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3.45">
          <path d="M2 10Q11 1 22.6 6.6M5.4 13.5Q12 7.6 22 12M9 17.1Q13 13.7 18.2 16.1"/>
        </g>
        <circle cx="14.2" cy="20.7" r="2.2"/>
        <path fill-rule="evenodd" d="M32.1 2.2 31.5 4q-4.2-1-4.7 1.9 5.6-1.9 5.6 2.6c0 4.8-7.9 5.5-7.9-.4q0-7.7 7.6-5.9Zm-5 6.3a1.5 1.55 0 1 0 3 0 1.5 1.55 0 1 0-3 0Z"/>
        <path d="M21.4 16v7.5m-3-2.8 3 3 3-3m4.2 1.8V15m-3 2.9 3-3 3 3" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.1" fill="none"/>
      </svg>
      <svg class="mobile-bars" width="12" height="13" viewBox="0 0 24 26" fill="currentColor" role="img" aria-label="Full mobile signal">
        <rect x=".3" y="18.6" width="4" height="6" rx="1.4"/>
        <rect x="5.1" y="14.4" width="4" height="10.2" rx="1.4"/>
        <rect x="9.9" y="10.1" width="4" height="14.5" rx="1.4"/>
        <rect x="14.7" y="5.9" width="4" height="18.7" rx="1.4"/>
        <rect x="19.5" y="1.6" width="4" height="23" rx="1.4"/>
      </svg>
      <span class="battery-pill" role="img"><span class="battery-number"></span></span>
    </div>
  </div>`;
}

const drainStep = 5 * 60 * 1000;
const batteryKey = 'chat-studio:battery:' + location.pathname;
let batteryStart = Date.now();
try {
  const previous = Number(sessionStorage.getItem(batteryKey));
  if (previous > 0 && previous <= batteryStart) batteryStart = previous;
  sessionStorage.setItem(batteryKey, String(batteryStart));
} catch { /* The simulation also runs when session storage is blocked. */ }

function updatePhoneStatus() {
  const device = project.device;
  const value = device.live ? currentTime() : device.manualTime;
  const [hours,minutes] = value.split(':');
  const clock = (Number(hours) % 12 || 12) + ':' + minutes;
  const steps = Math.max(0, Math.floor((Date.now() - batteryStart) / drainStep));
  const charge = String(Math.max(54, 67 - steps));
  for (const screen of screens) {
    const time = $('.status-time', screen);
    if (time.textContent !== clock) {
      time.textContent = clock;
      time.setAttribute('aria-label', displayTime(value));
    }
    $('.camera-hole', screen).hidden = !device.cutout;
    const label = $('.battery-number', screen);
    if (label.textContent !== charge) {
      label.textContent = charge;
      label.parentElement.style.setProperty('--charge', charge + '%');
      label.parentElement.setAttribute('aria-label', 'Battery ' + charge + '%');
    }
  }
  if ($('#battery-level').textContent !== charge + '%') $('#battery-level').textContent = charge + '%';
  if (device.live && document.activeElement !== $('#status-time') && $('#status-time').value !== value) {
    $('#status-time').value = value;
  }
}

function syncPreset() {
  const preset = $('#size-preset');
  const selection = $('#output-width').value + 'x' + $('#output-height').value;
  preset.value = [...preset.options].some(option => option.value === selection) ? selection : 'custom';
}

function setPhoneFrame(width, height) {
  // A portrait phone is 360 logical units wide. A wide output gets more
  // horizontal space to leave room for the conversation below the two bars.
  const ratio = width / height;
  phoneFrame.width = Math.max(360, 320 * ratio);
  phoneFrame.height = phoneFrame.width / ratio;
  const root = $('#workspace');
  root.style.setProperty('--frame-width', phoneFrame.width + 'px');
  root.style.setProperty('--frame-height', phoneFrame.height + 'px');
  root.style.setProperty('--frame-ratio', String(ratio));
  root.style.setProperty('--preview-max', Math.min(1000 * ratio, 480) + 'px');
  root.classList.toggle('short-output', ratio > 0.61);
  views.forEach(side => {
    const section = $('#preview' + side);
    const shell = $('.phone-shell', section);
    $('.output-size', section).textContent = width + ' × ' + height;
    $('.save-shot', section).title = 'Save a ' + width + ' × ' + height + ' PNG';
    if (shell.offsetWidth) {
      shell.style.setProperty('--preview-scale', shell.getBoundingClientRect().width / phoneFrame.width);
      if (previousPosition[side].end) scrollToEnd(side);
      else refreshJump(side);
    }
  });
}

function loadScreenSettings() {
  project.device ??= {width:1080, height:1920, live:true, manualTime:currentTime(), cutout:true};
  const device = project.device;
  $('#output-width').value = device.width;
  $('#output-height').value = device.height;
  $('#output-width').setCustomValidity('');
  $('#status-time').value = device.live ? currentTime() : device.manualTime;
  $('#clock-live').checked = device.live;
  $('#show-camera').checked = device.cutout;
  syncPreset();
  setPhoneFrame(device.width, device.height);
  updatePhoneStatus();
}

function applyScreenSize() {
  const form = $('#size-form');
  const w = $('#output-width'), h = $('#output-height');
  const width = w.valueAsNumber, height = h.valueAsNumber;
  w.setCustomValidity(width * height > 33554432 ? 'Choose a smaller image, up to 32 megapixels.' : '');
  if (!form.reportValidity()) return false;
  if (project.device.width !== width || project.device.height !== height) {
    project.device.width = width;
    project.device.height = height;
    setPhoneFrame(width, height);
    persist();
  }
  syncPreset();
  return true;
}

function bindScreenSettings() {
  const w = $('#output-width'), h = $('#output-height'), manual = $('#status-time');
  const live = $('#clock-live'), preset = $('#size-preset');
  const focusSize = () => {
    $('#screen-settings').scrollIntoView({block:'nearest'});
    w.focus({preventScroll:true});
    w.select();
  };
  $('#jump-settings').onclick = focusSize;
  $('#size-form').onsubmit = event => {
    event.preventDefault();
    if (applyScreenSize()) notify('Both screens set to ' + w.value + ' × ' + h.value + ' px');
  };
  w.oninput = h.oninput = () => { w.setCustomValidity(''); syncPreset(); };
  $('#swap-size').onclick = () => {
    [w.value, h.value] = [h.value, w.value];
    applyScreenSize();
  };
  preset.onchange = () => {
    if (preset.value === 'custom') return focusSize();
    [w.value, h.value] = preset.value.split('x');
    applyScreenSize();
  };

  live.onchange = () => {
    project.device.live = live.checked;
    if (!live.checked) {
      project.device.manualTime = manual.value || currentTime();
      manual.value = project.device.manualTime;
    } else manual.value = currentTime();
    updatePhoneStatus();
    persist();
  };
  manual.oninput = () => {
    if (!manual.validity.valid) return;
    live.checked = project.device.live = false;
    project.device.manualTime = manual.value;
    updatePhoneStatus();
    persist();
  };
  manual.onblur = () => {
    if (!manual.value) manual.value = project.device.live ? currentTime() : project.device.manualTime;
  };
  $('#show-camera').onchange = event => {
    project.device.cutout = event.target.checked;
    updatePhoneStatus();
    persist();
  };
  $('#reset-battery').onclick = () => {
    batteryStart = Date.now();
    try { sessionStorage.setItem(batteryKey, String(batteryStart)); } catch {}
    updatePhoneStatus();
    notify('Battery reset to 67%');
  };
  // Derive values from the clock to catch up even after sleep or a suspended tab.
  setInterval(updatePhoneStatus, 1000);
  document.addEventListener('visibilitychange', updatePhoneStatus);
  window.addEventListener('pageshow', updatePhoneStatus);
}
