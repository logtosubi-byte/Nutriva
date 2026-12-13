/* NUTRIVA - app.js : dashboard, diary, food search, water */
"use strict";

const App = (() => {
  const MEALS = [
    { id: "breakfast", name: "Breakfast", icon: "🌅" },
    { id: "lunch", name: "Lunch", icon: "🍛" },
    { id: "dinner", name: "Dinner", icon: "🌙" },
    { id: "snacks", name: "Snacks", icon: "🍌" }
  ];
  const NUTRIENTS = [
    { key: "kcal", name: "Calories", unit: "kcal" },
    { key: "protein", name: "Protein", unit: "g" },
    { key: "carbs", name: "Carbs", unit: "g" },
    { key: "fat", name: "Fat", unit: "g" },
    { key: "fiber", name: "Fiber", unit: "g" },
    { key: "sugar", name: "Sugar", unit: "g" },
    { key: "sodium", name: "Sodium", unit: "mg" }
  ];
  const DEFAULT_GOALS = {
    kcal: 2000, protein: 90, carbs: 250, fat: 65,
    fiber: 30, sugar: 50, sodium: 2300, water: 2500
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const views = {};     // other files can add screens
  const homeCards = []; // and dashboard cards
  const addActions = []; // and buttons in the Add food panel
  const actions = {};   // tap handlers for buttons with data-act

  let renderToken = 0;
  let toastTimer;
  let waterQueue = Promise.resolve();

  /* ---------- Helpers ---------- */
  function dateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function addDays(key, days) {
    const [y, m, d] = key.split("-").map(Number);
    return dateKey(new Date(y, m - 1, d + days));
  }
  function niceDate(key) {
    if (key === dateKey()) return "Today";
    if (key === addDays(dateKey(), -1)) return "Yesterday";
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB",
      { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  }

  const state = { date: dateKey(), today: dateKey(), view: "home" };

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const fmt = (value, digits = 0) =>
    Number(value).toLocaleString("en-US", { maximumFractionDigits: digits });

  const icon = name =>
    `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

  // Returns null for blank or invalid input
  function parseNumber(text) {
    const clean = String(text ?? "").trim().replace(",", ".");
    if (clean === "") return null;
    const number = Number(clean);
    return Number.isFinite(number) && number >= 0 ? number : null;
  }

  function toast(message) {
    const box = $("#toast");
    box.textContent = message;
    box.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove("show"), 2600);
  }

  /* ---------- Nutrition maths ---------- */
  // Unknown values stay unknown (null). They are never turned into zero.
  function nutrientsFor(per100, grams) {
    const result = {};
    NUTRIENTS.forEach(({ key }) => {
      const value = per100[key];
      result[key] = typeof value === "number" ? value * grams / 100 : null;
    });
    return result;
  }

  function totals(entries) {
    const result = {};
    NUTRIENTS.forEach(({ key }) => {
      let sum = 0, unknown = 0;
      entries.forEach(entry => {
        const value = entry.nutrients[key];
        if (typeof value === "number") sum += value;
        else unknown++;
      });
      result[key] = { sum, unknown, none: entries.length > 0 && unknown === entries.length };
    });
    return result;
  }

  const getGoals = async () =>
    ({ ...DEFAULT_GOALS, ...(await DB.getSetting("goals", {})) });

  async function allFoods() {
    const [custom, recipes] = await Promise.all([DB.getAll("foods"), DB.getAll("recipes")]);
    return [...recipes, ...custom, ...FOODS];
  }

  /* ---------- Sheet (slide-up panel) ---------- */
  function openSheet(title, html) {
    const body = $("#sheet-body");
    const content = document.createElement("div");
    content.innerHTML = html;
    body.replaceChildren(content);
    body.scrollTop = 0;
    $("#sheet-title").textContent = title;
    $("#sheet").hidden = false;
    document.body.classList.add("sheet-open");
    return content;
  }

  function closeSheet() {
    $("#sheet").hidden = true;
    $("#sheet-body").replaceChildren();
    document.body.classList.remove("sheet-open");
  }

  /* ---------- Screens ---------- */
  async function refresh() {
    const token = ++renderToken;
    const view = state.view;
    const section = $("#view-" + view);
    const render = views[view];
    const html = render
      ? await render()
      : `<div class="card empty">This section needs the file extras.js.</div>`;
    if (token !== renderToken) return; // a newer refresh has started
    section.innerHTML = html;

    $("#date-bar").hidden = !(view === "home" || view === "diary");
    $("#date-label").textContent = niceDate(state.date);
    $("#date-input").value = state.date;
    $("#date-input").max = dateKey();
    $("#next-day").disabled = state.date >= dateKey();
  }

  function showView(view) {
    state.view = view;
    $$(".view").forEach(el => el.classList.toggle("active", el.id === "view-" + view));
    $$(".tab").forEach(el => el.classList.toggle("active", el.dataset.view === view));
    window.scrollTo(0, 0);
    return refresh();
  }

  function setDate(key) {
    if (!key || key > dateKey()) return;
    state.date = key;
    refresh();
  }

  /* ---------- Dashboard ---------- */
  function progressRow(label, total, goal, unit, style) {
    const percent = goal > 0 ? Math.min(100, total.sum / goal * 100) : 0;
    const amount = total.none
      ? "Not available"
      : `${fmt(total.sum)}${total.unknown ? "+" : ""} / ${fmt(goal)} ${unit}`;
    return `
      <div class="macro">
        <div class="macro-top"><span>${label}</span><span>${amount}</span></div>
        <div class="bar ${style}"><span style="width:${percent}%"></span></div>
      </div>`;
  }

  views.home = async () => {
    const [entries, goals, water] = await Promise.all([
      DB.getByDate("logs", state.date), getGoals(), DB.get("water", state.date)
    ]);
    const sum = totals(entries);
    const eaten = Math.round(sum.kcal.sum);
    const left = Math.round(goals.kcal) - eaten;
    const length = 2 * Math.PI * 90;
    const share = goals.kcal > 0 ? Math.min(1, eaten / goals.kcal) : 0;
    const ml = water ? water.ml : 0;
    const partial = NUTRIENTS.some(n => sum[n.key].unknown > 0);

    let extra = "";
    for (const card of homeCards) extra += await card(state.date);

    return `
      <div class="card">
        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 200 200" aria-hidden="true">
            <circle class="ring-track" cx="100" cy="100" r="90"></circle>
            <circle class="ring-value ${left < 0 ? "over" : ""}" cx="100" cy="100" r="90"
              stroke-dasharray="${length}" stroke-dashoffset="${length * (1 - share)}"></circle>
          </svg>
          <div class="ring-center">
            <strong>${fmt(Math.abs(left))}</strong>
            <span>kcal ${left < 0 ? "above goal" : "remaining"}</span>
          </div>
        </div>
        <div class="stats">
          <div class="stat"><strong>${fmt(eaten)}</strong><span>Eaten</span></div>
          <div class="stat"><strong>${fmt(goals.kcal)}</strong><span>Goal</span></div>
          <div class="stat"><strong>${entries.length}</strong><span>Items</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>Nutrients</h2></div>
        ${progressRow("Protein", sum.protein, goals.protein, "g", "protein")}
        ${progressRow("Carbs", sum.carbs, goals.carbs, "g", "carbs")}
        ${progressRow("Fat", sum.fat, goals.fat, "g", "fat")}
        ${progressRow("Fiber", sum.fiber, goals.fiber, "g", "fiber")}
        ${progressRow("Sugar (limit)", sum.sugar, goals.sugar, "g", "carbs")}
        ${progressRow("Sodium (limit)", sum.sodium, goals.sodium, "mg", "fat")}
        ${partial ? `<p class="small muted">+ means some foods have no value for this, so the true total may be higher.</p>` : ""}
      </div>

      <div class="card">
        <div class="card-head">
          <h2>Water</h2>
          <span class="muted small">${fmt(ml)} / ${fmt(goals.water)} ml</span>
        </div>
        <div class="bar water"><span style="width:${goals.water > 0 ? Math.min(100, ml / goals.water * 100) : 0}%"></span></div>
        <div class="btn-row" style="margin-top:12px">
          <button class="btn secondary small" data-act="water" data-ml="-250">−250</button>
          <button class="btn small" data-act="water" data-ml="250">+250 ml</button>
          <button class="btn small" data-act="water" data-ml="500">+500 ml</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>Meals</h2></div>
        <ul class="list">
          ${MEALS.map(meal => {
            const items = entries.filter(e => e.meal === meal.id);
            return `
              <li class="row">
                <span class="meal-icon">${meal.icon}</span>
                <span class="row-main">
                  <span class="row-title">${meal.name}</span>
                  <span class="row-sub">${items.length} item${items.length === 1 ? "" : "s"}</span>
                </span>
                <span class="row-value">${fmt(totals(items).kcal.sum)} kcal</span>
                <button class="icon-btn" data-act="add" data-meal="${meal.id}" aria-label="Add to ${meal.name}">${icon("plus")}</button>
              </li>`;
          }).join("")}
        </ul>
      </div>
      ${extra}`;
  };

  /* ---------- Diary ---------- */
  views.diary = async () => {
    const entries = await DB.getByDate("logs", state.date);
    entries.sort((a, b) => a.createdAt - b.createdAt);
    return MEALS.map(meal => {
      const items = entries.filter(e => e.meal === meal.id);
      return `
        <div class="card">
          <div class="card-head">
            <div class="meal-title"><span class="meal-icon">${meal.icon}</span><h2>${meal.name}</h2></div>
            <strong>${fmt(totals(items).kcal.sum)} kcal</strong>
          </div>
          <ul class="list">
            ${items.map(entry => `
              <li class="row">
                <button class="row-main" data-act="edit" data-id="${esc(entry.id)}">
                  <span class="row-title">${esc(entry.name)}</span>
                  <span class="row-sub">${fmt(entry.qty, 2)} ${esc(entry.unit)} · ${fmt(entry.grams)} g ${entry.approx ? "· approx." : ""}</span>
                </button>
                <span class="row-value">${fmt(entry.nutrients.kcal)} kcal</span>
                <button class="icon-btn danger" data-act="delete" data-id="${esc(entry.id)}" aria-label="Delete">${icon("close")}</button>
              </li>`).join("")}
          </ul>
          <button class="btn secondary block" data-act="add" data-meal="${meal.id}">${icon("plus")} Add food</button>
        </div>`;
    }).join("");
  };

  /* ---------- Food search ---------- */
  function mealForNow() {
    const hour = new Date().getHours();
    if (hour < 11) return "breakfast";
    if (hour < 16) return "lunch";
    if (hour < 19) return "snacks";
    return "dinner";
  }

  // options.onPick lets the recipe builder reuse this search
  async function openSearch(options = {}) {
    let meal = options.meal || mealForNow();
    let filter = "all";
    const [foods, favorites, logs] = await Promise.all([
      allFoods(), DB.getSetting("favorites", []), DB.getAll("logs")
    ]);
    const recentIds = [...new Set(
      logs.sort((a, b) => b.createdAt - a.createdAt).map(e => e.foodId)
    )].slice(0, 25);
    const picking = Boolean(options.onPick);

    const box = openSheet(picking ? "Choose ingredient" : "Add food", `
      ${picking ? "" : `<div class="chips" id="meal-chips">
        ${MEALS.map(m => `<button class="chip ${m.id === meal ? "active" : ""}" data-meal="${m.id}">${m.icon} ${m.name}</button>`).join("")}
      </div>`}
      <div class="search">${icon("search")}
        <input class="input" id="food-search" type="search" placeholder="Search puttu, sambar, meen…" autocomplete="off">
      </div>
      <div class="chips" id="filter-chips">
        <button class="chip active" data-filter="all">All</button>
        <button class="chip" data-filter="favorites">★ Favorites</button>
        <button class="chip" data-filter="recent">Recent</button>
        <button class="chip" data-filter="mine">My foods</button>
      </div>
      <ul class="list" id="results"></ul>
      ${picking ? "" : `
        <button class="btn secondary block" id="new-food">Create custom food</button>
        ${addActions.map((a, i) => `<button class="btn secondary block" data-extra="${i}">${esc(a.label)}</button>`).join("")}`}
    `);

    const search = $("#food-search", box);

    function draw() {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      let list = foods;
      if (filter === "favorites") list = foods.filter(f => favorites.includes(f.id));
      if (filter === "mine") list = foods.filter(f => f.source !== "starter");
      if (filter === "recent") list = recentIds.map(id => foods.find(f => f.id === id)).filter(Boolean);
      list = list.filter(f => {
        const text = `${f.name} ${f.aliases || ""} ${f.group || ""}`.toLowerCase();
        return words.every(word => text.includes(word));
      });

      $("#results", box).innerHTML = list.length
        ? list.slice(0, 60).map(f => `
            <li class="row">
              <button class="row-main" data-food="${esc(f.id)}">
                <span class="row-title">${esc(f.name)} ${favorites.includes(f.id) ? "★" : ""}</span>
                <span class="row-sub">${fmt(f.per100.kcal)} kcal per 100 g ${f.approx ? "· approx." : ""}</span>
              </button>
              ${icon("right")}
            </li>`).join("") +
          (list.length > 60 ? `<li class="empty small">Type to narrow the list.</li>` : "")
        : `<li class="empty">No food found. You can create a custom food.</li>`;
    }

    search.addEventListener("input", draw);
    box.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      const data = button.dataset;
      if (data.meal) {
        meal = data.meal;
        $$("#meal-chips .chip", box).forEach(c => c.classList.toggle("active", c === button));
      } else if (data.filter) {
        filter = data.filter;
        $$("#filter-chips .chip", box).forEach(c => c.classList.toggle("active", c === button));
        draw();
      } else if (data.food) {
        const food = foods.find(f => f.id === data.food);
        if (picking) options.onPick(food);
        else openPortion({ food, meal });
      } else if (data.extra) {
        addActions[Number(data.extra)].run({ meal, date: state.date });
      } else if (button.id === "new-food") {
        openFoodForm(null, meal);
      }
    });
    draw();
  }

  /* ---------- Portion: add or edit a diary entry ---------- */
  async function openPortion({ food, meal, entry }) {
    const source = entry
      ? { id: entry.foodId, name: entry.name, per100: entry.per100, piece: entry.piece, cup: entry.cup, approx: entry.approx }
      : food;
    const date = entry ? entry.date : state.date;
    const units = ["g"];
    if (source.piece) units.push("piece");
    if (source.cup) units.push("cup");
    const startUnit = entry ? entry.unit : (source.piece ? "piece" : source.cup ? "cup" : "g");
    const startQty = entry ? entry.qty : (startUnit === "g" ? 100 : 1);
    let favorites = await DB.getSetting("favorites", []);

    const box = openSheet(entry ? "Edit entry" : "Portion", `
      <div class="card-head">
        <div>
          <h3>${esc(source.name)}</h3>
          ${source.approx ? `<span class="badge approx">Approximate values</span>` : ""}
        </div>
        <button class="icon-btn ${favorites.includes(source.id) ? "active" : ""}" id="fav" aria-label="Favorite">${icon("star")}</button>
      </div>
      <div class="grid-2">
        <label class="field"><span>Quantity</span>
          <input id="qty" type="text" inputmode="decimal" value="${startQty}">
        </label>
        <label class="field"><span>Unit</span>
          <select id="unit">
            ${units.map(u => `<option value="${u}" ${u === startUnit ? "selected" : ""}>${u === "g" ? "grams" : u}</option>`).join("")}
          </select>
        </label>
      </div>
      <p class="small muted" id="weight-note"></p>
      <label class="field" style="margin-top:12px"><span>Meal</span>
        <select id="meal">
          ${MEALS.map(m => `<option value="${m.id}" ${m.id === (entry ? entry.meal : meal) ? "selected" : ""}>${m.name}</option>`).join("")}
        </select>
      </label>
      <div class="stats" id="preview"></div>
      <button class="btn block" id="save">${entry ? "Save changes" : "Add to " + esc(niceDate(date))}</button>
      ${!entry && food.source === "custom" ? `
        <button class="btn secondary block" id="edit-food">Edit this food</button>
        <button class="btn danger block" id="delete-food">Delete this food</button>` : ""}
    `);

    const qtyInput = $("#qty", box);
    const unitSelect = $("#unit", box);

    function amount() {
      const qty = parseNumber(qtyInput.value);
      const unit = unitSelect.value;
      const each = unit === "g" ? 1 : source[unit];
      return qty > 0 ? { qty, unit, grams: qty * each } : null;
    }

    function preview() {
      const current = amount();
      const values = nutrientsFor(source.per100, current ? current.grams : 0);
      $("#preview", box).innerHTML = NUTRIENTS.map(n => `
        <div class="stat">
          <strong>${values[n.key] === null ? "N/A" : fmt(values[n.key], n.unit === "g" ? 1 : 0)}</strong>
          <span>${n.name}${n.key === "kcal" ? "" : " " + n.unit}</span>
        </div>`).join("");
      const unit = unitSelect.value;
      $("#weight-note", box).textContent = unit === "g"
        ? "Weigh the food for the best accuracy."
        : `1 ${unit} is taken as about ${fmt(source[unit])} g.`;
    }

    qtyInput.addEventListener("input", preview);
    unitSelect.addEventListener("change", () => {
      qtyInput.value = unitSelect.value === "g" ? 100 : 1;
      preview();
    });

    $("#fav", box).addEventListener("click", async event => {
      const button = event.currentTarget;
      favorites = favorites.includes(source.id)
        ? favorites.filter(id => id !== source.id)
        : [...favorites, source.id];
      button.classList.toggle("active", favorites.includes(source.id));
      await DB.setSetting("favorites", favorites);
    });

    $("#save", box).addEventListener("click", async event => {
      const current = amount();
      if (!current) return toast("Enter a quantity above zero.");
      const button = event.currentTarget;
      button.disabled = true;
      try {
        await DB.put("logs", {
          id: entry ? entry.id : DB.uid(),
          createdAt: entry ? entry.createdAt : Date.now(),
          date,
          meal: $("#meal", box).value,
          foodId: source.id,
          name: source.name,
          approx: Boolean(source.approx),
          per100: source.per100,
          piece: source.piece || null,
          cup: source.cup || null,
          ...current,
          nutrients: nutrientsFor(source.per100, current.grams)
        });
        closeSheet();
        await refresh();
        toast(entry ? "Entry updated" : "Food added");
      } catch (error) {
        button.disabled = false;
        toast("Could not save. Please try again.");
      }
    });

    $("#edit-food", box)?.addEventListener("click", () => openFoodForm(food, meal));
    $("#delete-food", box)?.addEventListener("click", async () => {
      if (!confirm("Delete this food? Past diary entries will stay.")) return;
      await DB.remove("foods", food.id);
      openSearch({ meal });
    });
    preview();
  }

  /* ---------- Custom food ---------- */
  function openFoodForm(food, meal) {
    const value = v => (v === null || v === undefined ? "" : Math.round(v * 100) / 100);
    const field = (id, label, current) => `
      <label class="field"><span>${label}</span>
        <input id="${id}" type="text" inputmode="decimal" value="${value(current)}">
      </label>`;

    const box = openSheet(food ? "Edit food" : "Custom food", `
      <label class="field"><span>Food name</span>
        <input id="name" type="text" value="${esc(food ? food.name : "")}" autocomplete="off">
      </label>
      ${field("basis", "The values below are for how many grams?", 100)}
      <div class="grid-2">
        ${NUTRIENTS.map(n => field("n-" + n.key, `${n.name} (${n.unit})`, food ? food.per100[n.key] : null)).join("")}
        ${field("piece", "Grams per piece", food ? food.piece : null)}
        ${field("cup", "Grams per cup", food ? food.cup : null)}
      </div>
      <p class="small muted">Only calories are required. Leave a box empty if you do not know it.</p>
      <label class="field" style="margin-top:12px"><span>How accurate?</span>
        <select id="approx">
          <option value="no">From a package label or measured</option>
          <option value="yes" ${food && food.approx ? "selected" : ""}>My estimate</option>
        </select>
      </label>
      <button class="btn block" id="save-food">Save food</button>
    `);

    $("#save-food", box).addEventListener("click", async () => {
      const name = $("#name", box).value.trim();
      const basis = parseNumber($("#basis", box).value);
      if (!name) return toast("Enter a food name.");
      if (!(basis > 0)) return toast("Grams must be above zero.");

      const per100 = {};
      for (const n of NUTRIENTS) {
        const text = $("#n-" + n.key, box).value.trim();
        const number = parseNumber(text);
        if (text && number === null) return toast("Check the value for " + n.name + ".");
        per100[n.key] = number === null ? null : number * 100 / basis;
      }
      if (per100.kcal === null) return toast("Calories are required.");

      const saved = await DB.put("foods", {
        id: food ? food.id : "own-" + DB.uid(),
        name,
        aliases: "",
        group: "My foods",
        per100,
        piece: parseNumber($("#piece", box).value) || null,
        cup: parseNumber($("#cup", box).value) || null,
        approx: $("#approx", box).value === "yes",
        source: "custom"
      });
      toast("Food saved");
      openPortion({ food: saved, meal });
    });
  }

  /* ---------- Tap actions ---------- */
  actions.add = el => openSearch({ meal: el.dataset.meal });

  actions.edit = async el => {
    const entry = await DB.get("logs", el.dataset.id);
    if (entry) openPortion({ entry });
  };

  actions.delete = async el => {
    if (!confirm("Delete this entry?")) return;
    await DB.remove("logs", el.dataset.id);
    await refresh();
  };

  actions.water = el => {
    const date = state.date;
    const change = Number(el.dataset.ml);
    // Queue taps so that fast tapping never loses a glass
    waterQueue = waterQueue.catch(() => {}).then(async () => {
      const record = await DB.get("water", date);
      const ml = Math.max(0, (record ? record.ml : 0) + change);
      await DB.put("water", { date, ml });
      await refresh();
    });
    return waterQueue;
  };

  /* ---------- Start ---------- */
  async function init() {
    window.addEventListener("unhandledrejection", () =>
      toast("Something went wrong. Please try again."));

    $$(".tab").forEach(tab => tab.addEventListener("click", () => showView(tab.dataset.view)));
    $("#add-food").addEventListener("click", () => openSearch());
    $$("[data-close-sheet]").forEach(el => el.addEventListener("click", closeSheet));
    $("#prev-day").addEventListener("click", () => setDate(addDays(state.date, -1)));
    $("#next-day").addEventListener("click", () => setDate(addDays(state.date, 1)));
    $("#date-input").addEventListener("change", event => setDate(event.target.value));

    $("#main").addEventListener("click", event => {
      const el = event.target.closest("[data-act]");
      if (el && actions[el.dataset.act]) actions[el.dataset.act](el);
    });

    // Move to the new day if the app stayed open past midnight
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible" || state.today === dateKey()) return;
      if (state.date === state.today) state.date = dateKey();
      state.today = dateKey();
      refresh();
    });

    try {
      await DB.open();
      await refresh();
    } catch (error) {
      $("#view-home").innerHTML =
        `<div class="card empty">NUTRIVA could not open storage. Turn off Private Browsing and reload.</div>`;
      return;
    }

    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    MEALS, NUTRIENTS, DEFAULT_GOALS, state, views, homeCards, addActions, actions,
    $, $$, esc, fmt, icon, toast, parseNumber, dateKey, addDays, niceDate,
    nutrientsFor, totals, getGoals, allFoods,
    openSheet, closeSheet, openSearch, openPortion, refresh, showView
  };
})();
