/* NUTRIVA - db.js : on-device storage using IndexedDB */
"use strict";

const DB = (() => {
  const NAME = "nutriva-db";
  const VERSION = 1;

  // Each store and the field that identifies a record in it
  const STORES = {
    logs: "id",       // food diary entries
    foods: "id",      // your custom foods
    recipes: "id",    // your recipes
    weights: "date",  // one weight per day
    activity: "id",   // manual activity entries
    water: "date",    // water total per day
    settings: "key"   // goals, favourites, preferences
  };
  const DATED = ["logs", "activity"];

  let opening = null;

  function open() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("This browser cannot store data."));
        return;
      }
      const request = indexedDB.open(NAME, VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        Object.entries(STORES).forEach(([name, keyPath]) => {
          if (db.objectStoreNames.contains(name)) return;
          const store = db.createObjectStore(name, { keyPath });
          if (DATED.includes(name)) store.createIndex("date", "date");
        });
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opening = null; };
        db.onclose = () => { opening = null; };
        resolve(db);
      };

      request.onerror = () => { opening = null; reject(request.error); };
      request.onblocked = () => {
        opening = null;
        reject(new Error("Close other NUTRIVA windows and try again."));
      };
    });
    return opening;
  }

  // Runs one transaction and resolves only after it is fully saved
  async function run(storeNames, mode, work) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeNames, mode);
      let request;
      tx.oncomplete = () => resolve(request ? request.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Saving was cancelled."));
      try {
        request = work(tx);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  }

  const get = (store, key) =>
    run(store, "readonly", tx => tx.objectStore(store).get(key));

  const getAll = store =>
    run(store, "readonly", tx => tx.objectStore(store).getAll());

  const getByDate = (store, date) =>
    run(store, "readonly", tx => tx.objectStore(store).index("date").getAll(date));

  const getRange = (store, from, to) =>
    run(store, "readonly", tx => {
      const range = IDBKeyRange.bound(from, to);
      const target = tx.objectStore(store);
      return DATED.includes(store)
        ? target.index("date").getAll(range)
        : target.getAll(range);
    });

  const put = (store, record) =>
    run(store, "readwrite", tx => tx.objectStore(store).put(record))
      .then(() => record);

  const remove = (store, key) =>
    run(store, "readwrite", tx => tx.objectStore(store).delete(key));

  async function getSetting(key, fallback) {
    const record = await get("settings", key);
    return record ? record.value : fallback;
  }

  const setSetting = (key, value) => put("settings", { key, value });

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  async function exportData() {
    const data = {};
    for (const name of Object.keys(STORES)) {
      data[name] = await getAll(name);
    }
    return {
      app: "NUTRIVA",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data
    };
  }

  // Checks the whole backup before changing anything
  function checkBackup(backup) {
    if (!backup || backup.app !== "NUTRIVA" || !backup.data) {
      throw new Error("This is not a NUTRIVA backup file.");
    }
    if (backup.version > VERSION) {
      throw new Error("This backup is from a newer version of NUTRIVA.");
    }
    Object.entries(STORES).forEach(([name, keyPath]) => {
      const records = backup.data[name];
      if (!Array.isArray(records)) {
        throw new Error("Backup is incomplete: " + name + " is missing.");
      }
      const valid = records.every(record =>
        record && typeof record[keyPath] === "string" && record[keyPath] !== "" &&
        (!DATED.includes(name) || typeof record.date === "string")
      );
      if (!valid) throw new Error("Backup has a damaged record in " + name + ".");
    });
  }

  // Replaces all data with the backup. If anything fails, old data is kept.
  async function importData(backup) {
    checkBackup(backup);
    const names = Object.keys(STORES);
    await run(names, "readwrite", tx => {
      names.forEach(name => {
        const store = tx.objectStore(name);
        store.clear();
        backup.data[name].forEach(record => store.put(record));
      });
    });
  }

  async function clearAll() {
    const names = Object.keys(STORES);
    await run(names, "readwrite", tx => {
      names.forEach(name => tx.objectStore(name).clear());
    });
  }

  return {
    open, get, getAll, getByDate, getRange, put, remove,
    getSetting, setSetting, uid, exportData, importData, clearAll
  };
})();
