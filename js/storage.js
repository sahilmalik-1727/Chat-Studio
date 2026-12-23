// Offline autosave and portable Chat Studio projects. No network or libraries.
(() => {
  'use strict';

  const key = 'chat-studio:v1:' + window.location.pathname;
  const table = 'projects';
  let database, writer, pending;
  let lastSave = 0;

  function openDatabase() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const request = window.indexedDB.open('ChatStudio', 1);
        request.onupgradeneeded = () => request.result.createObjectStore(table);
        request.onblocked = () => reject(new Error('Database unavailable.'));
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = db.onclose = () => {
            db.close();
            database = null;
          };
          resolve(db);
        };
      });
    }
    return database;
  }

  async function transact(record) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, record ? 'readwrite' : 'readonly');
      const store = tx.objectStore(table);
      const request = record ? store.put(record, key) : store.get(key);
      // A successful put alone doesn't mean the transaction was committed.
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }

  async function persist(record) {
    try {
      await transact(record);
    } catch {
      // Some browsers restrict IndexedDB on pages opened directly from disk.
      try {
        window.localStorage.setItem(key, JSON.stringify(record));
        return;
      } catch {
        throw new Error('Unable to save on this device. Download a project copy to keep your changes.');
      }
    }
    // Remove any stale fallback after returning to the database.
    try { window.localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
  }

  async function flush() {
    try {
      while (pending) {
        const record = pending;
        pending = null;
        try { await persist(record); }
        catch (error) { if (!pending) throw error; }
      }
    } finally {
      writer = null;
    }
  }

  async function save(project) {
    // Copy mutable records immediately. Immutable image strings can be shared.
    // When edits arrive during a transaction, only the newest snapshot needs writing.
    const copy = item => ({ ...item });
    lastSave = Math.max(Date.now(), lastSave + 1);
    pending = {
      savedAt: lastSave,
      project: {
        ...project, device: project.device && copy(project.device),
        times: project.times.slice(), profiles: project.profiles.map(copy),
        screens: project.screens.map(copy), messages: project.messages.map(copy)
      }
    };
    if (!writer) writer = flush();
    return writer;
  }

  async function load() {
    if (writer) await writer;
    let record, fallback, unavailable = false;
    try { record = await transact(); } catch { unavailable = true; }
    try { fallback = JSON.parse(window.localStorage.getItem(key)); }
    catch {
      if (unavailable) throw new Error('Local storage is unavailable in this browser.');
    }
    if (fallback && (!record || fallback.savedAt > record.savedAt)) record = fallback;
    if (!record) return null;
    lastSave = Math.max(lastSave, record.savedAt);
    return cleanProject(record.project);
  }

  function check(valid, field) {
    if (!valid) throw new Error('Invalid ' + field + ' in this project. Try another Chat Studio file.');
  }

  function pair(values, read, field) {
    check(Array.isArray(values) && [2,3].includes(values.length), field);
    return values.map(read);
  }

  function date(value) {
    check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), 'date');
    const day = new Date(value + 'T00:00:00Z');
    check(day.getUTCFullYear() > 0 && day.toISOString().startsWith(value), 'date');
    return value;
  }

  function time(value) {
    check(typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value), 'time');
    return value;
  }

  function text(value, max, field) {
    check(typeof value === 'string' && value.length <= max, field);
    return value;
  }

  function image(value, assets) {
    if (assets.includes(value)) return value;
    // Reject remote resources, HTML, and SVG in imported projects.
    const prefix = typeof value === 'string' &&
      /^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.exec(value);
    check(prefix, 'image');
    const data = value.slice(prefix[0].length);
    const payload = data.replace(/={1,2}$/, '');
    check(payload.length >= 16 && data.length % 4 === 0 && !/[^a-zA-Z0-9+/]/.test(payload), 'image');
    const header = atob(payload.slice(0, 16));
    check(header.startsWith('\x89PNG\r\n\x1a\n') || header.startsWith('\xff\xd8\xff')
      || header.startsWith('GIF8') || header.startsWith('RIFF') && header.endsWith('WEBP')
      || header.endsWith('ftypavif') || header.endsWith('ftypavis'), 'image');
    return value;
  }

  // Older project files have no device settings. The UI supplies the defaults.
  function readDevice(value) {
    if (value == null) return undefined;
    const {width, height, live, manualTime, cutout} = value;
    check([width,height].every(n => Number.isInteger(n) && n >= 1 && n <= 8192)
      && width * height <= 33554432, 'screen size');
    check(typeof live === 'boolean' && typeof cutout === 'boolean', 'status bar');
    const {battery = 67, batteryStarted = 0} = value;
    check(Number.isInteger(battery) && battery >= 0 && battery <= 100, 'battery percentage');
    check(Number.isSafeInteger(batteryStarted) && batteryStarted >= 0, 'battery clock');
    return {width, height, live, manualTime: time(manualTime), cutout, battery, batteryStarted};
  }

  // Build a fresh object from recognized fields. Never merge uploaded objects into live state.
  function cleanProject(project) {
    check(project?.version === 1 && Array.isArray(project.messages), 'project format');
    const ids = new Set();
    return {
      version: 1,
      device: readDevice(project.device),
      date: date(project.date),
      times: pair(project.times, time, 'times'),
      home: project.home ? ChatHome.clean(project) : [{},{},{}],
      peers: [0,1,2].map(i=>{const n=project.peers?.[i];return Number.isInteger(n)&&n>=0&&n<project.profiles.length&&n!==i?n:i===0?1:0;}),
      profiles: project.profiles.map( profile => {
        const name = text(profile?.name, 48, 'name');
        check(name.trim(), 'name');
        return {
          name, status: text(profile.status, 80, 'profile status'),
          photo: image(profile.photo, ['', 'avatar0', 'avatar1'])
        };
      }, 'profiles'),
      screens: pair(project.screens, screen => {
        check(['dark', 'light'].includes(screen?.theme), 'theme');
        return { business:screen.business===undefined?undefined:!!screen.business, theme: screen.theme, wallpaper: image(screen.wallpaper, ['black', 'cream', 'plain']) };
      }, 'screens'),
      messages: project.messages.map(message => {
        const id = message?.id;
        check(typeof id === 'string' && id.length && !ids.has(id), 'message ID');
        ids.add(id);
        const to=message.to??1-message.from;
        const valid=n=>Number.isInteger(n)&&n>=0&&n<project.profiles.length;
        check(valid(to)&&valid(message.from)&&to!==message.from,'participants');
        const extra={to,hiddenFor:[message.from,to].filter(n=>message.hiddenFor?.includes(n)),deleted:!!message.deleted,forwarded:!!message.forwarded,pinned:!!message.pinned,reactions:{}};
        if(typeof message.quote==='string')extra.quote=message.quote;
        for(const n of [message.from,to])if(message.reactions?.[n])extra.reactions[n]=text(message.reactions[n],32,'reaction');
        if(message.kind==='call'){
          const {seconds,answered,type}=message.call;
          check(['voice','video'].includes(type)&&Number.isSafeInteger(seconds)&&seconds>=0,'call');
          extra.kind='call';extra.call={seconds,answered:!!answered,type};
        }else if(message.kind){
          check(['poll','contact','location','document','event'].includes(message.kind),'attachment');
          extra.kind=message.kind;extra.payload=Attachments.clean(message);
        }
        check(['read', 'delivered', 'sent'].includes(message.receipt), 'receipt');
        const body = text(message.text, 16000, 'message text');
        const media = image(message.image, ['', 'coast']);
        check(body.trim() || media || extra.kind || extra.deleted, 'empty message');
        return {
          ...extra,id, from: message.from, date: date(message.date), time: time(message.time),
          text: body, image: media, receipt: message.receipt
        };
      })
    };
  }

  function toFile(project) {
    return new Blob([JSON.stringify(cleanProject(project))], { type: 'application/json' });
  }

  async function fromFile(file) {
    let project;
    try { project = JSON.parse(await file.text()); }
    catch { throw new Error('Could not read this file. Select a Chat Studio JSON project.'); }
    return cleanProject(project);
  }

  window.ChatStore = Object.freeze({ load, save, toFile, fromFile });
})();
