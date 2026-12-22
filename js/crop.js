/* Local crop editor. Pass a File or an existing image data URL to cropImage(). */
(() => {
  'use strict';

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function createDialog(title, circle, ratio) {
    const dialog = document.createElement('dialog');
    dialog.className = 'photo-crop';
    dialog.setAttribute('aria-label', title);
    dialog.style.setProperty('--photo-ratio', String(ratio));
    dialog.innerHTML = `
      <div class="photo-crop__head">
        <h2></h2>
        <button type="button" class="photo-crop__close" aria-label="Cancel cropping" data-cancel>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <p>Drag or use the arrow keys to move the photo.</p>
      <div class="photo-crop__frame" role="group" tabindex="0" autofocus
           aria-label="Position the photo with the arrow keys. Use plus or minus to zoom.">
        <canvas></canvas>
      </div>
      <label class="photo-crop__zoom">
        Zoom
        <input type="range" min="100" max="500" value="100" aria-label="Zoom">
        <span>100%</span>
      </label>
      <div class="photo-crop__actions">
        <button type="button" class="photo-crop__reset">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5v6h6M3 11a9 9 0 1 1 2.6 7.4"/></svg>
          Reset
        </button>
        <button type="button" data-cancel>Cancel</button>
        <button type="button" class="photo-crop__apply">Use photo</button>
      </div>`;
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('.photo-crop__frame').classList.toggle('is-round', circle);
    dialog.querySelectorAll('[data-cancel]').forEach(button => {
      button.addEventListener('click', () => dialog.close());
    });
    dialog.querySelector('.photo-crop__apply').addEventListener('click', () => dialog.close('save'));
    dialog.addEventListener('keydown', event => event.stopPropagation());
    return dialog;
  }

  function setupEditor(dialog, image, width, height) {
    const frame = dialog.querySelector('.photo-crop__frame');
    const preview = dialog.querySelector('canvas');
    const range = dialog.querySelector('input');
    const label = dialog.querySelector('.photo-crop__zoom span');
    const iw = image.naturalWidth;
    const ih = image.naturalHeight;
    const fit = Math.min(iw / width, ih / height);
    const previewScale = Math.min(1, 960 / Math.max(width, height));
    preview.width = Math.max(1, Math.round(width * previewScale));
    preview.height = Math.max(1, Math.round(height * previewScale));
    let scale, cx, cy;

    // Keep the center in source pixels so the preview and the exported crop
    // agree regardless of device pixel ratio or changes in viewport size.
    function draw(canvas) {
      const ctx = canvas.getContext('2d');
      const w = width * scale;
      const h = height * scale;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = canvas === preview ? 'medium' : 'high';
      ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h, 0, 0, canvas.width, canvas.height);
    }

    function update() {
      const dx = width * scale / 2;
      const dy = height * scale / 2;
      cx = clamp(cx, dx, iw - dx);
      cy = clamp(cy, dy, ih - dy);
      range.value = Math.round(100 * fit / scale);
      label.textContent = range.value + '%';
      range.setAttribute('aria-valuetext', label.textContent);
      draw(preview);
    }

    function reset() {
      scale = fit;
      cx = iw / 2;
      cy = ih / 2;
      update();
    }

    // Anchor each gesture to the source pixel beneath the cursor or fingers.
    const center = { x: 0, y: 0 };
    function transform(factor, from = center, to = from) {
      const next = clamp(scale / factor, fit / 5, fit);
      cx += width * (from.x * scale - to.x * next);
      cy += height * (from.y * scale - to.y * next);
      scale = next;
      update();
    }

    const pointers = new Map();
    function position(first, second = first) {
      const bounds = frame.getBoundingClientRect();
      return {
        x: ((first.clientX + second.clientX) / 2 - bounds.left) / bounds.width - 0.5,
        y: ((first.clientY + second.clientY) / 2 - bounds.top) / bounds.height - 0.5,
        span: Math.max(1, Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY))
      };
    }
    frame.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointers.size >= 2) return;
      frame.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, event);
      frame.classList.add('is-moving');
    });
    frame.addEventListener('pointermove', event => {
      if (!pointers.has(event.pointerId)) return;
      const before = position(...pointers.values());
      pointers.set(event.pointerId, event);
      const after = position(...pointers.values());
      transform(after.span / before.span, before, after);
    });
    frame.addEventListener('lostpointercapture', event => {
      pointers.delete(event.pointerId);
      if (!pointers.size) frame.classList.remove('is-moving');
    });
    frame.addEventListener('wheel', event => {
      event.preventDefault();
      const amount = event.deltaY * (event.deltaMode ? 16 : 1);
      transform(Math.exp(-clamp(amount, -120, 120) / 650), position(event));
    }, { passive: false });
    frame.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const step = event.shiftKey ? 0.08 : 0.012;
      switch (event.key) {
        case 'ArrowLeft':  transform(1, center, { x: -step, y: 0 }); break;
        case 'ArrowRight': transform(1, center, { x: step, y: 0 }); break;
        case 'ArrowUp':    transform(1, center, { x: 0, y: -step }); break;
        case 'ArrowDown':  transform(1, center, { x: 0, y: step }); break;
        case '=': case '+': transform(1.1); break;
        case '-': transform(1 / 1.1); break;
        case 'Home': reset(); break;
        default: return;
      }
      event.preventDefault();
    });
    range.addEventListener('input', () => transform(scale * range.valueAsNumber / (100 * fit)));
    dialog.querySelector('.photo-crop__reset').addEventListener('click', reset);
    reset();

    return () => {
      const output = document.createElement('canvas');
      output.width = width;
      output.height = height;
      draw(output);
      const data = output.toDataURL('image/jpeg', 0.93);
      if (!data.startsWith('data:image/jpeg')) throw new Error('Unable to save the crop.');
      return data;
    };
  }

  window.cropImage = async function cropImage({
    file, aspect = 1, circle = true, title = 'Adjust photo', width = 512
  }) {
    width = Math.round(width);
    const height = Math.round(width / aspect);
    if (!Number.isFinite(width + height) || width < 1 || height < 1) {
      throw new Error('Invalid crop dimensions.');
    }
    const source = file instanceof Blob ? URL.createObjectURL(file) : null;
    if (!source && (typeof file !== 'string' || !file.startsWith('data:image/'))) {
      throw new Error('Choose an image file.');
    }
    let dialog;
    try {
      const image = new Image();
      image.src = source || file;
      try {
        await image.decode();
      } catch {
        throw new Error('This image could not be opened. Try a JPEG, PNG or WebP file.');
      }
      dialog = createDialog(title, circle, width / height);
      const exportCrop = setupEditor(dialog, image, width, height);
      document.body.append(dialog);
      const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }));
      dialog.showModal();
      await closed;
      return dialog.returnValue === 'save' ? exportCrop() : null;
    } finally {
      dialog?.remove();
      if (source) URL.revokeObjectURL(source);
    }
  };
})();
