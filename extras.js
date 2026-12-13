/* NUTRIVA - extras.js : recipes, photo meals, insights, weight,
   activity, history, goals and backup */
"use strict";

(() => {
  const { $, $$, esc, fmt, icon, toast, parseNumber, actions, views, state,
          MEALS, NUTRIENTS } = App;

  const show = (value, unit) =>
    value === null ? "N/A" : fmt(value, unit === "g" ? 1 : 0);

  const mealOptions = selected => MEALS.map(m =>
    `<option value="${m.id}" ${m.id === selected ? "selected" : ""}>${m.name}</option>`).join("");

  const input = (id, label, value = "", mode = "decimal") => `
    <label class="field"><span>${label}</span>
      <input id="${id}" type="text" inputmode="${mode}" value="${esc(value)}" autocomplete="off">
    </label>`;

  function makeEntry(food, meal, date, qty, unit) {
    const grams = qty * (unit === "g" ? 1 : food[unit]);
    return {
      id: DB.uid(), createdAt: Date.now(), date, meal,
      foodId: food.id, name: food.name, approx: Boolean(food.approx),
      per100: food.per100, piece: food.piece || null, cup: food.cup || null,
      qty, unit, grams, nutrients: App.nutrientsFor(food.per100, grams)
    };
  }

  // Search for a food, with a way back to the screen you came from
  async function pickFood(onPick, onBack) {
    await App.openSearch({ onPick });
    const back = document.createElement("button");
    back.className = "btn secondary block";
    back.textContent = "Back";
    back.addEventListener("click", onBack);
    $("#sheet-body").append(back);
  }

  /* ---------- Recipes ---------- */
  function recipeTotals(draft) {
    const raw = draft.items.reduce((sum, i) => sum + (i.grams || 0), 0);
    const cooked = draft.cooked || raw;
    const total = {}, per100 = {};
    NUTRIENTS.forEach(({ key }) => {
      // If any ingredient lacks a value, the recipe value stays unknown
      const known = draft.items.length > 0 &&
        draft.items.every(i => typeof i.per100[key] === "number");
      total[key] = known
        ? draft.items.reduce((sum, i) => sum + i.per100[key] * (i.grams || 0) / 100, 0)
        : null;
      per100[key] = known && cooked > 0 ? total[key] * 100 / cooked : null;
    });
    return { raw, cooked, total, per100 };
  }

  function editRecipe(recipe, meal) {
    const draft = recipe
      ? {
          id: recipe.id, name: recipe.name, servings: recipe.servings,
          cooked: recipe.cooked, cup: recipe.cup,
          items: recipe.ingredients.map(i => ({ ...i }))
        }
      : { id: null, name: "", servings: 4, cooked: null, cup: null, items: [] };
    drawRecipe(draft, meal);
  }

  function drawRecipe(draft, meal) {
    const box = App.openSheet(draft.id ? "Edit recipe" : "New recipe", `
      ${input("r-name", "Recipe name", draft.name, "text")}
      <p class="small muted">Add every ingredient, including oil, coconut, sugar and salt.
        1 tbsp oil is about 14 g and 1 tsp salt is about 6 g.</p>
      <ul class="list">
        ${draft.items.map((item, index) => `
          <li class="row">
            <span class="row-main">
              <span class="row-title">${esc(item.name)}</span>
              <span class="row-sub">${item.cup ? "1 cup ≈ " + fmt(item.cup) + " g" : item.piece ? "1 piece ≈ " + fmt(item.piece) + " g" : "weight in grams"}</span>
            </span>
            <input class="input r-grams" style="width:88px" type="text" inputmode="decimal"
              data-index="${index}" value="${item.grams || ""}" placeholder="g" aria-label="Grams">
            <button class="icon-btn danger" data-remove="${index}" aria-label="Remove">${icon("close")}</button>
          </li>`).join("")}
      </ul>
      <button class="btn secondary block" id="r-add">${icon("plus")} Add ingredient</button>
      <div class="grid-2" style="margin-top:14px">
        ${input("r-servings", "Servings", draft.servings)}
        ${input("r-cooked", "Cooked weight (g)", draft.cooked || "")}
      </div>
      ${input("r-cup", "Grams per cup of this dish (optional)", draft.cup || "")}
      <p class="small muted">Weigh the finished dish for better accuracy. If left empty,
        the ingredient weights are added together, which ignores water gained or lost.</p>
      <div class="stats" id="r-preview" style="margin-top:12px"></div>
      <button class="btn block" id="r-save">Save recipe</button>
      ${draft.id ? `<button class="btn danger block" id="r-delete">Delete recipe</button>` : ""}
    `);

    function read() {
      draft.name = $("#r-name", box).value.trim();
      draft.servings = parseNumber($("#r-servings", box).value);
      draft.cooked = parseNumber($("#r-cooked", box).value) || null;
      draft.cup = parseNumber($("#r-cup", box).value) || null;
      $$(".r-grams", box).forEach(el => {
        draft.items[Number(el.dataset.index)].grams = parseNumber(el.value) || 0;
      });
    }

    function preview() {
      read();
      const { total } = recipeTotals(draft);
      const servings = draft.servings > 0 ? draft.servings : 1;
      $("#r-preview", box).innerHTML = NUTRIENTS.map(n => `
        <div class="stat">
          <strong>${show(total[n.key] === null ? null : total[n.key] / servings, n.unit)}</strong>
          <span>${n.name}${n.key === "kcal" ? "" : " " + n.unit} / serving</span>
        </div>`).join("");
    }

    box.addEventListener("input", preview);

    box.addEventListener("click", async event => {
      const button = event.target.closest("button");
      if (!button) return;
      read();
      if (button.dataset.remove !== undefined) {
        draft.items.splice(Number(button.dataset.remove), 1);
        drawRecipe(draft, meal);
      } else if (button.id === "r-add") {
        pickFood(food => {
          draft.items.push({
            foodId: food.id, name: food.name, per100: food.per100,
            piece: food.piece, cup: food.cup, approx: food.approx, grams: 0
          });
          drawRecipe(draft, meal);
        }, () => drawRecipe(draft, meal));
      } else if (button.id === "r-delete") {
        if (!confirm("Delete this recipe? Past diary entries will stay.")) return;
        await DB.remove("recipes", draft.id);
        App.closeSheet();
        App.refresh();
      } else if (button.id === "r-save") {
        if (!draft.name) return toast("Enter a recipe name.");
        if (!draft.items.length) return toast("Add at least one ingredient.");
        if (draft.items.some(i => !(i.grams > 0))) return toast("Enter grams for every ingredient.");
        if (!(draft.servings > 0)) return toast("Enter the number of servings.");
        const { cooked, per100 } = recipeTotals(draft);
        if (per100.kcal === null) return toast("An ingredient has no calorie value.");
        button.disabled = true;
        const saved = await DB.put("recipes", {
          id: draft.id || "rec-" + DB.uid(),
          name: draft.name, aliases: "", group: "My recipes",
          per100, piece: cooked / draft.servings, cup: draft.cup,
          approx: draft.items.some(i => i.approx) || !draft.cooked,
          source: "recipe", ingredients: draft.items,
          servings: draft.servings, cooked: draft.cooked
        });
        toast("Recipe saved. 1 piece = 1 serving.");
        await App.refresh();
        App.openPortion({ food: saved, meal: meal || "lunch" });
      }
    });
    preview();
  }

  /* ---------- Photo meal (manual, no AI service) ---------- */
  const PROMPT = "Estimate this meal from the photo. For each food give: name, weight in grams, calories, protein g, carbs g, fat g, fiber g, sugar g and sodium mg. Say what is uncertain. Do not guess a value you cannot estimate.";

  function drawPhoto(draft) {
    const box = App.openSheet("Photo meal", `
      ${draft.url ? `<img class="photo-preview" src="${draft.url}" alt="Your meal">` : ""}
      <label class="field"><span>Meal photo (not saved or uploaded)</span>
        <input id="p-file" type="file" accept="image/*">
      </label>
      <label class="field"><span>Meal</span>
        <select id="p-meal">${mealOptions(draft.meal)}</select>
      </label>
      <ul class="list">
        ${draft.items.map((item, index) => `
          <li class="row">
            <span class="row-main"><span class="row-title">${esc(item.food.name)}</span></span>
            <input class="input p-qty" style="width:72px" type="text" inputmode="decimal"
              data-index="${index}" value="${item.qty}" aria-label="Quantity">
            <select class="input p-unit" style="width:90px" data-index="${index}" aria-label="Unit">
              ${["g", "piece", "cup"].filter(u => u === "g" || item.food[u]).map(u =>
                `<option value="${u}" ${u === item.unit ? "selected" : ""}>${u}</option>`).join("")}
            </select>
            <button class="icon-btn danger" data-remove="${index}" aria-label="Remove">${icon("close")}</button>
          </li>`).join("")}
      </ul>
      <button class="btn secondary block" id="p-add">${icon("plus")} Add a food you see</button>
      <button class="btn block" id="p-save">Add these to diary</button>
      <button class="btn secondary block" id="p-quick">Type in an estimate</button>
      <button class="btn secondary block" id="p-copy">Copy question for Claude</button>
    `);

    $("#p-file", box).addEventListener("change", event => {
      const file = event.target.files[0];
      if (!file) return;
      if (draft.url) URL.revokeObjectURL(draft.url);
      draft.url = URL.createObjectURL(file);
      drawPhoto(draft);
    });

    box.addEventListener("change", event => {
      const el = event.target;
      if (el.id === "p-meal") draft.meal = el.value;
      if (el.classList.contains("p-qty")) draft.items[el.dataset.index].qty = parseNumber(el.value) || 0;
      if (el.classList.contains("p-unit")) {
        const item = draft.items[el.dataset.index];
        item.unit = el.value;
        item.qty = el.value === "g" ? 100 : 1;
        drawPhoto(draft);
      }
    });

    box.addEventListener("click", async event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.remove !== undefined) {
        draft.items.splice(Number(button.dataset.remove), 1);
        drawPhoto(draft);
      } else if (button.id === "p-add") {
        pickFood(food => {
          const unit = food.piece ? "piece" : food.cup ? "cup" : "g";
          draft.items.push({ food, unit, qty: unit === "g" ? 100 : 1 });
          drawPhoto(draft);
        }, () => drawPhoto(draft));
      } else if (button.id === "p-quick") {
        quickEntry(draft);
      } else if (button.id === "p-copy") {
        try {
          await navigator.clipboard.writeText(PROMPT);
          toast("Copied. Paste it in the Claude app with your photo.");
        } catch (error) {
          prompt("Copy this text:", PROMPT);
        }
      } else if (button.id === "p-save") {
        if (!draft.items.length) return toast("Add at least one food.");
        if (draft.items.some(i => !(i.qty > 0))) return toast("Check the quantities.");
        button.disabled = true;
        for (const item of draft.items) {
          await DB.put("logs", makeEntry(item.food, draft.meal, state.date, item.qty, item.unit));
        }
        if (draft.url) URL.revokeObjectURL(draft.url);
        App.closeSheet();
        await App.refresh();
        toast("Meal added");
      }
    });
  }

  function quickEntry(draft) {
    const box = App.openSheet("Type in an estimate", `
      ${input("q-name", "Food or meal name", "", "text")}
      ${input("q-grams", "Portion weight (g)")}
      <div class="grid-2">
        ${NUTRIENTS.map(n => input("q-" + n.key, `${n.name} (${n.unit})`)).join("")}
      </div>
      <p class="small muted">Enter totals for this portion. Leave unknown values empty.</p>
      <button class="btn block" id="q-save">Add to diary</button>
      <button class="btn secondary block" id="q-back">Back</button>
    `);
    $("#q-back", box).addEventListener("click", () => drawPhoto(draft));
    $("#q-save", box).addEventListener("click", async event => {
      const button = event.currentTarget;
      const name = $("#q-name", box).value.trim();
      const grams = parseNumber($("#q-grams", box).value);
      if (!name) return toast("Enter a name.");
      if (!(grams > 0)) return toast("Enter the portion weight.");
      const per100 = {};
      for (const n of NUTRIENTS) {
        const text = $("#q-" + n.key, box).value.trim();
        const value = parseNumber(text);
        if (text && value === null) return toast("Check the value for " + n.name + ".");
        per100[n.key] = value === null ? null : value * 100 / grams;
      }
      if (per100.kcal === null) return toast("Calories are required.");
      button.disabled = true;
      const food = { id: "quick-" + DB.uid(), name, per100, approx: true };
      await DB.put("logs", makeEntry(food, draft.meal, state.date, grams, "g"));
      App.closeSheet();
      await App.refresh();
      toast("Estimate added");
    });
  }

  App.addActions.push(
    { label: "📷 Photo meal", run: ({ meal }) => drawPhoto({ meal, items: [], url: null }) },
    { label: "🥘 Create a recipe", run: ({ meal }) => editRecipe(null, meal) }
  );

  /* ---------- Dashboard extra card ---------- */
  App.homeCards.push(async date => {
    const [weight, activity] = await Promise.all([
      DB.get("weights", date), DB.getByDate("activity", date)
    ]);
    const sum = key => activity.reduce((total, a) => total + (a[key] || 0), 0);
    return `
      <div class="card">
        <div class="card-head"><h2>Weight and activity</h2>
          <button class="btn secondary small" data-act="goto" data-view="insights">Update</button>
        </div>
        <div class="stats">
          <div class="stat"><strong>${weight ? fmt(weight.kg, 1) : "–"}</strong><span>kg</span></div>
          <div class="stat"><strong>${fmt(sum("minutes"))}</strong><span>Active min</span></div>
          <div class="stat"><strong>${fmt(sum("steps"))}</strong><span>Steps</span></div>
        </div>
      </div>`;
  });

  /* ---------- Insights, history, weight, activity ---------- */
  function tips(sum, goals, water, count) {
    if (!count) return ["Nothing logged for this day yet."];
    const list = [];
    const protein = goals.protein - sum.protein.sum;
    list.push(protein > 0 ? `About ${fmt(protein)} g of protein left to reach your goal.` : "Protein goal reached.");
    if (sum.fiber.sum < goals.fiber) list.push("Vegetables, pulses and fruit can help with fiber.");
    if (sum.sodium.sum > goals.sodium) list.push("Logged sodium is above your limit.");
    if (sum.sugar.sum > goals.sugar) list.push("Logged sugar is above your limit.");
    if (water < goals.water) list.push(`${fmt(goals.water - water)} ml of water left for your goal.`);
    return list;
  }

  function lineChart(records) {
    if (records.length < 2) return `<p class="muted small">Add two or more weights to see a trend.</p>`;
    const values = records.map(r => r.kg);
    const low = Math.min(...values), high = Math.max(...values);
    const points = values.map((kg, i) => [
      8 + i * 284 / (values.length - 1),
      high === low ? 60 : 108 - (kg - low) * 96 / (high - low)
    ]);
    return `
      <svg class="line-chart" viewBox="0 0 300 120" role="img" aria-label="Weight trend">
        <polyline points="${points.map(p => p.join(",")).join(" ")}"></polyline>
        ${points.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4"></circle>`).join("")}
      </svg>
      <p class="muted small">Range ${fmt(low, 1)} to ${fmt(high, 1)} kg</p>`;
  }

  views.insights = async () => {
    const today = App.dateKey();
    const from = App.addDays(today, -6);
    const [logs, waters, weights, activity, goals, dayLogs, dayWater] = await Promise.all([
      DB.getAll("logs"), DB.getRange("water", from, today), DB.getAll("weights"),
      DB.getAll("activity"), App.getGoals(),
      DB.getByDate("logs", state.date), DB.get("water", state.date)
    ]);

    const days = Array.from({ length: 7 }, (_, i) => {
      const date = App.addDays(from, i);
      const entries = logs.filter(e => e.date === date);
      return { date, entries, sum: App.totals(entries) };
    });
    const logged = days.filter(d => d.entries.length);
    const average = key => logged.length
      ? logged.reduce((t, d) => t + d.sum[key].sum, 0) / logged.length : 0;
    const mark = key => logged.some(d => d.sum[key].unknown) ? "+" : "";
    const top = Math.max(goals.kcal, ...days.map(d => d.sum.kcal.sum), 1);
    const waterDays = waters.filter(w => w.ml > 0);
    const waterAverage = waterDays.length
      ? waterDays.reduce((t, w) => t + w.ml, 0) / waterDays.length : 0;

    const history = [...new Set(logs.map(e => e.date))].sort().reverse().slice(0, 30);
    const recentWeights = weights.sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
    const recentActivity = activity.sort((a, b) =>
      b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 7);

    return `
      <div class="card">
        <div class="card-head"><h2>${esc(App.niceDate(state.date))}</h2></div>
        <ul class="list">
          ${tips(App.totals(dayLogs), goals, dayWater ? dayWater.ml : 0, dayLogs.length)
            .map(t => `<li class="row">${esc(t)}</li>`).join("")}
        </ul>
      </div>

      <div class="card">
        <div class="card-head"><h2>Last 7 days</h2><span class="muted small">calories</span></div>
        <div class="chart">
          ${days.map(d => `
            <div class="chart-col">
              <span>${d.entries.length ? fmt(d.sum.kcal.sum) : ""}</span>
              <div class="chart-track"><div class="chart-bar" style="height:${d.sum.kcal.sum / top * 100}%"></div></div>
              <span>${Number(d.date.slice(8))}</span>
            </div>`).join("")}
        </div>
        <p class="muted small" style="margin:12px 0">Daily averages for ${logged.length} logged day${logged.length === 1 ? "" : "s"}</p>
        <div class="stats">
          <div class="stat"><strong>${fmt(average("kcal"))}${mark("kcal")}</strong><span>kcal</span></div>
          <div class="stat"><strong>${fmt(average("protein"))}${mark("protein")}</strong><span>Protein g</span></div>
          <div class="stat"><strong>${fmt(average("fiber"))}${mark("fiber")}</strong><span>Fiber g</span></div>
        </div>
        <p class="muted small" style="margin-top:10px">Average water: ${fmt(waterAverage)} ml on days recorded.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>Weight</h2></div>
        ${lineChart(recentWeights)}
        <div class="grid-2">
          <label class="field"><span>Date</span><input id="w-date" type="date" value="${today}" max="${today}"></label>
          ${input("w-kg", "Weight (kg)")}
        </div>
        <button class="btn block" data-act="save-weight">Save weight</button>
        <ul class="list" style="margin-top:12px">
          ${recentWeights.slice(-5).reverse().map(w => `
            <li class="row">
              <span class="row-main">${esc(App.niceDate(w.date))}</span>
              <span class="row-value">${fmt(w.kg, 1)} kg</span>
              <button class="icon-btn danger" data-act="del-weight" data-id="${esc(w.date)}" aria-label="Delete">${icon("close")}</button>
            </li>`).join("")}
        </ul>
      </div>

      <div class="card">
        <div class="card-head"><h2>Activity</h2></div>
        <label class="field"><span>Date</span><input id="a-date" type="date" value="${today}" max="${today}"></label>
        ${input("a-type", "Activity (walk, gym…)", "", "text")}
        <div class="grid-2">
          ${input("a-minutes", "Minutes")}
          ${input("a-steps", "Steps", "", "numeric")}
        </div>
        ${input("a-kcal", "Calories burned (optional)")}
        <button class="btn block" data-act="save-activity">Save activity</button>
        <p class="muted small" style="margin-top:8px">Copy figures from Apple Health by hand. Burned calories are not added to your food goal.</p>
        <ul class="list">
          ${recentActivity.map(a => `
            <li class="row">
              <span class="row-main">
                <span class="row-title">${esc(a.type)}</span>
                <span class="row-sub">${esc(App.niceDate(a.date))} · ${fmt(a.minutes || 0)} min · ${fmt(a.steps || 0)} steps · ${fmt(a.kcal || 0)} kcal</span>
              </span>
              <button class="icon-btn danger" data-act="del-activity" data-id="${esc(a.id)}" aria-label="Delete">${icon("close")}</button>
            </li>`).join("")}
        </ul>
      </div>

      <div class="card">
        <div class="card-head"><h2>History</h2></div>
        <ul class="list">
          ${history.map(date => `
            <li class="row">
              <button class="row-main" data-act="openday" data-date="${esc(date)}">${esc(App.niceDate(date))}</button>
              <span class="row-value">${fmt(App.totals(logs.filter(e => e.date === date)).kcal.sum)} kcal</span>
              ${icon("right")}
            </li>`).join("") || `<li class="empty">Your logged days will appear here.</li>`}
        </ul>
      </div>`;
  };

  actions.goto = el => App.showView(el.dataset.view);

  actions.openday = el => {
    state.date = el.dataset.date;
    App.showView("diary");
  };

  actions["save-weight"] = async () => {
    const date = $("#w-date").value;
    const kg = parseNumber($("#w-kg").value);
    if (!date || date > App.dateKey()) return toast("Choose a valid date.");
    if (!(kg >= 20 && kg <= 400)) return toast("Enter a weight in kg.");
    await DB.put("weights", { date, kg });
    await App.refresh();
    toast("Weight saved");
  };

  actions["save-activity"] = async () => {
    const date = $("#a-date").value;
    const minutes = parseNumber($("#a-minutes").value) || 0;
    const steps = parseNumber($("#a-steps").value) || 0;
    const kcal = parseNumber($("#a-kcal").value) || 0;
    if (!date || date > App.dateKey()) return toast("Choose a valid date.");
    if (!minutes && !steps && !kcal) return toast("Enter minutes, steps or calories.");
    await DB.put("activity", {
      id: DB.uid(), createdAt: Date.now(), date,
      type: $("#a-type").value.trim() || "Activity", minutes, steps, kcal
    });
    await App.refresh();
    toast("Activity saved");
  };

  async function removeRecord(store, key) {
    if (!confirm("Delete this record?")) return;
    await DB.remove(store, key);
    await App.refresh();
  }
  actions["del-weight"] = el => removeRecord("weights", el.dataset.id);
  actions["del-activity"] = el => removeRecord("activity", el.dataset.id);

  /* ---------- Settings, goals and backup ---------- */
  views.settings = async () => {
    const [goals, recipes, lastBackup] = await Promise.all([
      App.getGoals(), DB.getAll("recipes"), DB.getSetting("lastBackup", null)
    ]);
    const goalFields = [...NUTRIENTS, { key: "water", name: "Water", unit: "ml" }];
    return `
      <div class="card">
        <div class="card-head"><h2>Daily goals</h2></div>
        <div class="grid-2">
          ${goalFields.map(n => input("g-" + n.key, `${n.name} (${n.unit})`, goals[n.key])).join("")}
        </div>
        <p class="muted small">Starting values are general. A doctor or dietitian can help set yours.</p>
        <button class="btn block" data-act="save-goals">Save goals</button>
      </div>

      <div class="card">
        <div class="card-head"><h2>My recipes</h2></div>
        <ul class="list">
          ${recipes.map(r => `
            <li class="row">
              <button class="row-main" data-act="edit-recipe" data-id="${esc(r.id)}">
                <span class="row-title">${esc(r.name)}</span>
                <span class="row-sub">${fmt(r.servings, 1)} servings · ${fmt(r.per100.kcal)} kcal per 100 g</span>
              </button>
              ${icon("right")}
            </li>`).join("")}
        </ul>
        <button class="btn secondary block" data-act="new-recipe">${icon("plus")} New recipe</button>
      </div>

      <div class="card">
        <div class="card-head"><h2>Backup</h2></div>
        <p class="muted small">Your data is only on this iPhone. Back up every week.
          Last backup: ${lastBackup ? esc(App.niceDate(lastBackup)) : "never"}.</p>
        <button class="btn block" data-act="backup">Create backup</button>
        <label class="field" style="margin-top:14px"><span>Restore from a backup file</span>
          <input id="restore-file" type="file" accept=".json,application/json">
        </label>
        <button class="btn secondary block" data-act="restore">Restore backup</button>
        <button class="btn danger block" data-act="erase">Erase all data</button>
      </div>

      <div class="card">
        <div class="card-head"><h2>About</h2></div>
        <p class="muted small">NUTRIVA food values marked approximate are general estimates.
          This app is not medical advice. A website cannot read Apple Health, so weight
          and activity are entered by hand.</p>
      </div>`;
  };

  actions["save-goals"] = async () => {
    const goals = {};
    for (const key of [...NUTRIENTS.map(n => n.key), "water"]) {
      const value = parseNumber($("#g-" + key).value);
      if (!(value > 0)) return toast("Every goal must be above zero.");
      goals[key] = value;
    }
    if (goals.kcal < 1200 && !confirm("This calorie goal is very low for most adults. Please check with a doctor or dietitian. Save anyway?")) return;
    await DB.setSetting("goals", goals);
    toast("Goals saved");
  };

  actions["new-recipe"] = () => editRecipe(null);

  actions["edit-recipe"] = async el => {
    const recipe = await DB.get("recipes", el.dataset.id);
    if (recipe) editRecipe(recipe);
  };

  actions.backup = async () => {
    const data = await DB.exportData();
    const file = new File([JSON.stringify(data)], `nutriva-backup-${App.dateKey()}.json`,
      { type: "application/json" });
    const box = App.openSheet("Backup ready", `
      <p class="muted">Tap below, then choose <b>Save to Files</b>.</p>
      <button class="btn block" id="b-save">Save backup file</button>
    `);
    $("#b-save", box).addEventListener("click", async () => {
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file] });
        } else {
          const link = document.createElement("a");
          link.href = URL.createObjectURL(file);
          link.download = file.name;
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        }
        await DB.setSetting("lastBackup", App.dateKey());
        App.closeSheet();
        App.refresh();
      } catch (error) {
        if (error.name !== "AbortError") toast("Could not save the backup.");
      }
    });
  };

  actions.restore = async () => {
    const file = $("#restore-file").files[0];
    if (!file) return toast("Choose a backup file first.");
    if (!confirm("This replaces all current data with the backup. Continue?")) return;
    try {
      await DB.importData(JSON.parse(await file.text()));
      await App.refresh();
      toast("Backup restored");
    } catch (error) {
      toast(error instanceof SyntaxError ? "This file cannot be read." : error.message);
    }
  };

  actions.erase = async () => {
    if (!confirm("Erase all NUTRIVA data on this iPhone?")) return;
    if (!confirm("This cannot be undone. Are you sure?")) return;
    await DB.clearAll();
    await App.refresh();
    toast("All data erased");
  };
})();
