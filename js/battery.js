'use strict';

// The same controller powers the two phones. Each project owns its battery setting.
const BatteryPanel = (() => {
  const stepMs = 5 * 60 * 1000;
  let host, field, slider, auto, error, device, save;
  let pendingSave;

  function percent() {
    if (!device.batteryStarted) return device.battery;
    const elapsed = Math.max(0, Date.now() - device.batteryStarted);
    return Math.max(54, 67 - Math.floor(elapsed / stepMs));
  }

  function show() {
    if (!device) return;
    const value = String(percent());
    const fill = value + '%';
    document.querySelectorAll('.status-bar .battery-pill').forEach(pill => {
      const number = pill.querySelector('.battery-number');
      if (number.textContent !== value) number.textContent = value;
      if (pill.style.getPropertyValue('--charge') !== fill) {
        pill.style.setProperty('--charge', fill);
        pill.setAttribute('aria-label', 'Edit battery, currently ' + fill);
        pill.title = 'Edit battery percentage';
      }
    });
    if (!host?.isConnected) return;
    // The clock ticks even during an edit. Never write over a focused field.
    if (document.activeElement !== field && field.value !== value) field.value = value;
    field.setAttribute('aria-valuenow', value);
    if (slider.value !== value) slider.value = value;
    slider.setAttribute('aria-valuetext', fill);
    slider.style.setProperty('--fill', fill);
    auto.checked = Boolean(device.batteryStarted);
  }

  function saveNow() {
    clearTimeout(pendingSave);
    pendingSave = null;
    save();
  }

  function setFixed(level, deferSave = false) {
    device.battery = Math.min(100, Math.max(0, level));
    device.batteryStarted = 0;
    error.hidden = true;
    field.removeAttribute('aria-invalid');
    show();
    if (deferSave) {
      clearTimeout(pendingSave);
      pendingSave = setTimeout(saveNow, 250);
    } else saveNow();
  }

  function selectValue() {
    field.focus({preventScroll:true});
    field.select();
  }

  function mount(container, nextDevice, onSave) {
    if (pendingSave) saveNow();
    device = nextDevice;
    save = onSave;
    device.battery ??= 67;
    device.batteryStarted ??= 0;
    host = container;
    if (!host) return;
    host.innerHTML = `
      <label class="power-name" for="studio-battery">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <rect x="2" y="6" width="17" height="12" rx="3"/><path d="M22 10v4"/><rect x="5" y="9" width="8.5" height="6" rx="1" fill="currentColor" stroke="none"/>
        </svg>Battery percentage
      </label>
      <div class="power-stepper">
        <button type="button" data-power="minus" aria-label="Decrease battery by 1 percent">−</button>
        <label class="power-input">
          <input type="text" inputmode="numeric" role="spinbutton" aria-label="Battery percentage"
            aria-valuemin="0" aria-valuemax="100" aria-describedby="battery-hint" id="studio-battery" autocomplete="off">
          <span aria-hidden="true">%</span>
        </label>
        <button type="button" data-power="plus" aria-label="Increase battery by 1 percent">+</button>
      </div>
      <div class="power-range">
        <span>0%</span>
        <input type="range" min="0" max="100" step="1" id="battery-slider" aria-label="Battery percentage slider">
        <span>100%</span>
      </div>
      <label class="power-auto" title="Start at 67% and drop one point every five minutes to 54%">
        <input type="checkbox" id="battery-auto">Auto drain
      </label>
      <span id="battery-hint" class="power-hint">Enter a whole number from 0 to 100. A manual change turns off automatic drain.</span>
      <div class="power-error" role="alert" hidden>Enter a whole number from 0 to 100.</div>`;

    field = host.querySelector('#studio-battery');
    slider = host.querySelector('#battery-slider');
    auto = host.querySelector('#battery-auto');
    error = host.querySelector('.power-error');
    field.addEventListener('focus', () => field.select());
    field.addEventListener('click', () => field.select());
    field.addEventListener('input', () => {
      const raw = field.value.trim();
      if (!raw) {
        error.hidden = true;
        field.removeAttribute('aria-invalid');
        return;
      }
      if (!/^\d{1,3}$/.test(raw) || Number(raw) > 100) {
        field.setAttribute('aria-invalid','true');
        error.hidden = false;
        return;
      }
      setFixed(Number(raw));
    });
    field.addEventListener('blur', () => {
      field.value = String(percent());
      error.hidden = true;
      field.removeAttribute('aria-invalid');
    });
    field.addEventListener('keydown', event => {
      const key = event.key;
      if (key === 'Enter' || key === 'Escape') {
        event.preventDefault();
        if (key === 'Enter' && !error.hidden) return selectValue();
        field.blur();
      } else if (['ArrowUp','ArrowDown','Home','End'].includes(key)) {
        event.preventDefault();
        setFixed(key === 'Home' ? 0 : key === 'End' ? 100 : percent() + (key === 'ArrowUp' ? 1 : -1));
        field.value = String(percent());
        field.select();
      }
    });
    // Some touch browsers keep the text field focused after a slider or button tap.
    function adjust(level, dragging = false) {
      field.blur();
      setFixed(level, dragging);
    }
    host.querySelector('[data-power="minus"]').onclick = () => adjust(percent() - 1);
    host.querySelector('[data-power="plus"]').onclick = () => adjust(percent() + 1);
    slider.oninput = () => adjust(slider.valueAsNumber, true);
    slider.onchange = () => { if (pendingSave) saveNow(); };
    auto.onchange = () => {
      field.blur();
      if (auto.checked) {
        device.batteryStarted = Date.now();
        show();
        saveNow();
      } else setFixed(percent());
    };
    show();
  }

  function jump(event) {
    if (!event.target.closest('.status-bar .battery-pill')) return;
    if (event.type === 'keydown' && !['Enter',' '].includes(event.key)) return;
    event.preventDefault();
    if (typeof exitLarge === 'function') exitLarge();
    if (!host?.isConnected) return;
    host.scrollIntoView({block:'center'});
    selectValue();
  }
  document.addEventListener('click', jump);
  document.addEventListener('keydown', jump);
  window.addEventListener('pagehide', () => { if (pendingSave) saveNow(); });
  return Object.freeze({mount, show});
})();
