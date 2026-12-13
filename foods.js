/* NUTRIVA - foods.js : starter Kerala and Indian food data
   ALL VALUES ARE APPROXIMATE and are per 100 g.
   They are general estimates, not laboratory results. Home recipes vary,
   especially in oil, coconut, sugar and salt. null means "not known".

   Row order:
   name | other names | kcal | protein g | carbs g | fat g | fiber g |
   sugar g | sodium mg | grams per piece | grams per cup (240 ml)      */
"use strict";

const FOODS = (() => {
  const N = null;

  const groups = {
    "Rice & breakfast": [
      ["Matta rice, cooked", "kerala red rice choru", 125, 2.8, 27, 0.4, 1.5, N, N, N, 170],
      ["White rice, cooked", "choru", 130, 2.7, 28, 0.3, 0.4, 0.1, N, N, 160],
      ["Basmati rice, cooked", "", 121, 3.5, 25, 0.4, 0.4, 0, N, N, 160],
      ["Rice kanji (with liquid)", "gruel porridge", 50, 1.1, 11, 0.2, 0.3, N, N, N, 240],
      ["Ghee rice", "neychoru", 200, 3.5, 30, 7, 0.6, N, N, N, 170],
      ["Chicken biryani", "biriyani", 180, 9, 22, 6, 1, N, N, N, 200],
      ["Appam", "palappam vellayappam", 170, 3, 32, 3, 1, N, N, 60, N],
      ["Idiyappam", "string hoppers noolputtu", 150, 2.5, 33, 0.3, 1, N, N, 35, N],
      ["Puttu (rice)", "", 220, 4, 40, 5, 2.5, N, N, 150, 100],
      ["Idli", "idly", 135, 4, 28, 0.5, 1.2, N, N, 40, N],
      ["Dosa, plain", "dosha", 200, 4.5, 30, 6, 1.5, N, N, 80, N],
      ["Masala dosa", "", 180, 3.5, 27, 6.5, 2, N, N, 200, N],
      ["Pathiri", "", 200, 3.5, 42, 1.5, 1, N, N, 40, N],
      ["Upma", "uppumavu", 140, 3, 21, 5, 1.5, N, N, N, 200],
      ["Chapati", "roti", 297, 9.8, 46, 9, 4.9, N, N, 40, N],
      ["Kerala porotta", "parotta paratha", 330, 7, 45, 13, 2, N, N, 80, N],
      ["Oats, dry", "oatmeal", 379, 13.2, 67.7, 6.5, 10.1, 1, 6, N, 80]
    ],
    "Curries & sides": [
      ["Sambar", "sambhar", 65, 3, 9, 2, 2, N, N, N, 240],
      ["Rasam", "", 30, 1, 5, 0.8, 0.8, N, N, N, 240],
      ["Kadala curry", "black chickpea chana", 140, 6, 17, 6, 5, N, N, N, 220],
      ["Cherupayar curry", "green gram moong", 110, 6, 14, 3.5, 4, N, N, N, 220],
      ["Parippu curry", "dal dhal lentil", 115, 5.5, 13, 4.5, 3, N, N, N, 230],
      ["Avial", "aviyal", 110, 2, 8, 8, 3, N, N, N, 180],
      ["Cabbage thoran", "upperi", 105, 2.2, 9, 7, 3.5, N, N, N, 120],
      ["Olan", "", 90, 2, 8, 6, 2, N, N, N, 220],
      ["Erissery", "", 120, 3, 14, 6, 3, N, N, N, 220],
      ["Moru curry", "pulissery kadhi", 60, 2, 5, 3.5, 0.5, N, N, N, 240],
      ["Vegetable stew", "ishtu", 95, 1.8, 9, 6, 1.8, N, N, N, 230],
      ["Egg curry", "mutta", 140, 7, 5, 10, 1.2, N, N, N, 230],
      ["Kerala chicken curry", "kozhi", 165, 14, 4, 10.5, 1, N, N, N, 230],
      ["Chicken fry", "kozhi", 250, 24, 6, 14, 1, N, N, N, 140],
      ["Beef fry", "ularthiyathu", 270, 25, 6, 16, 2, N, N, N, 140],
      ["Fish curry", "meen mathi", 120, 13, 3, 6.5, 0.8, N, N, N, 230],
      ["Fish fry", "meen", 230, 22, 4, 14, 0.5, N, N, 80, N],
      ["Prawn roast", "chemmeen shrimp", 180, 17, 6, 10, 1.2, N, N, N, 160],
      ["Tapioca, boiled", "kappa cassava", 150, 1.2, 36, 0.3, 1.7, N, N, N, 200]
    ],
    "Snacks & sweets": [
      ["Pazham pori", "banana fritter ethakka appam", 270, 3, 38, 12, 2, N, N, 80, N],
      ["Parippu vada", "", 330, 13, 35, 16, 7, N, N, 40, N],
      ["Uzhunnu vada", "medu vada", 300, 10, 30, 16, 4, N, N, 45, N],
      ["Vegetable samosa", "", 310, 5, 32, 18, 3, N, N, 80, N],
      ["Unniyappam", "", 330, 4, 50, 13, 2, N, N, 30, N],
      ["Ela ada", "", 220, 3, 40, 6, 2, N, N, 90, N],
      ["Kozhukkatta", "modak", 210, 3, 40, 4.5, 2, N, N, 50, N],
      ["Banana chips", "upperi kaya varuthathu", 520, 2.3, 58, 34, 4, N, N, N, 70],
      ["Palada payasam", "kheer", 150, 3, 24, 4.5, 0.2, N, N, N, 240]
    ],
    "Fruit & nuts": [
      ["Nendran banana, ripe", "ethapazham plantain", 122, 1.3, 32, 0.4, 2.3, N, 4, 150, N],
      ["Banana", "robusta pazham", 89, 1.1, 22.8, 0.3, 2.6, 12.2, 1, 100, 150],
      ["Apple", "", 52, 0.3, 14, 0.2, 2.4, 10.4, 1, 180, 125],
      ["Orange", "", 47, 0.9, 11.8, 0.1, 2.4, 9.4, 0, 130, 180],
      ["Mango", "manga", 60, 0.8, 15, 0.4, 1.6, 13.7, 1, 200, 165],
      ["Dates, dried", "eethapazham", 282, 2.5, 75, 0.4, 8, 63, 2, 8, 147],
      ["Almonds", "badam", 579, 21, 22, 50, 12.5, 4.4, 1, 1.2, 143],
      ["Peanuts, roasted unsalted", "kappalandi groundnut", 587, 24.4, 21, 49.7, 8.4, 4.9, 6, N, 146]
    ],
    "Eggs, dairy & drinks": [
      ["Egg, boiled", "mutta", 155, 12.6, 1.1, 10.6, 0, 1.1, 124, 50, N],
      ["Omelette", "mutta", 170, 11, 1, 13, 0, N, N, 65, N],
      ["Chicken breast, cooked plain", "grilled", 165, 31, 0, 3.6, 0, 0, 74, N, 140],
      ["Milk, full fat", "paal", 61, 3.2, 4.8, 3.3, 0, 5, 43, N, 244],
      ["Curd, plain", "yogurt thairu", 61, 3.5, 4.7, 3.3, 0, 4.7, 46, N, 245],
      ["Sambharam", "buttermilk moru", 20, 1, 1.5, 1, 0, N, N, N, 240],
      ["Paneer", "", 300, 20, 4, 22, 0, N, N, N, 150],
      ["Tea with milk and sugar", "chaya chai", 40, 0.8, 6, 1.2, 0, 6, N, 150, 240],
      ["Black coffee, no sugar", "kattan kaapi", 2, 0.3, 0, 0, 0, 0, 5, 150, 240]
    ],
    "Cooking ingredients": [
      ["Coconut oil", "velichenna", 892, 0, 0, 100, 0, 0, 0, N, 218],
      ["Sunflower oil", "", 884, 0, 0, 100, 0, 0, 0, N, 218],
      ["Ghee", "neyyu", 876, 0.3, 0, 99.5, 0, 0, 2, N, 205],
      ["Coconut, fresh grated", "thenga", 354, 3.3, 15.2, 33.5, 9, 6.2, 20, N, 80],
      ["Coconut milk, thick", "thengapal", 230, 2.3, 6, 24, 2.2, 3.3, 15, N, 240],
      ["Rice, raw", "ari", 360, 6.6, 80, 0.6, 1.3, 0.1, 1, N, 185],
      ["Rice flour", "puttu podi", 366, 6, 80, 1.4, 2.4, 0.1, 0, N, 158],
      ["Whole wheat flour", "atta", 340, 13, 72, 2.5, 11, 0.4, 2, N, 120],
      ["Toor dal, raw", "parippu", 343, 21.7, 62.8, 1.5, 15, N, 17, N, 200],
      ["Green gram, raw", "cherupayar moong", 347, 23.9, 62.6, 1.2, 16.3, 6.6, 15, N, 207],
      ["Black chickpeas, raw", "kadala", 378, 20.5, 63, 6, 12, 11, 24, N, 200],
      ["Onion, raw", "savala", 40, 1.1, 9.3, 0.1, 1.7, 4.2, 4, 110, 160],
      ["Shallots, raw", "chuvanna ulli", 72, 2.5, 16.8, 0.1, 3.2, 7.9, 12, 8, 160],
      ["Tomato, raw", "thakkali", 18, 0.9, 3.9, 0.2, 1.2, 2.6, 5, 120, 180],
      ["Potato, raw", "urulakizhangu", 77, 2, 17.5, 0.1, 2.1, 0.8, 6, 150, 150],
      ["Cabbage, raw", "", 25, 1.3, 5.8, 0.1, 2.5, 3.2, 18, N, 90],
      ["Chicken, raw skinless", "kozhi", 120, 22.5, 0, 2.6, 0, 0, N, N, 140],
      ["Fish, raw lean", "meen", 105, 21, 0, 2, 0, 0, N, N, N],
      ["Sugar", "panchasara", 387, 0, 100, 0, 0, 100, 1, N, 200],
      ["Jaggery", "sharkara", 380, 0.4, 98, 0.1, 0, N, N, N, 200],
      ["Salt", "uppu", 0, 0, 0, 0, 0, 0, 38758, N, 290]
    ]
  };

  const slug = text =>
    text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  return Object.entries(groups).flatMap(([group, rows]) =>
    rows.map(([name, aliases, kcal, protein, carbs, fat, fiber, sugar, sodium, piece, cup]) => ({
      id: "std-" + slug(name),
      name,
      aliases,
      group,
      per100: { kcal, protein, carbs, fat, fiber, sugar, sodium },
      piece,
      cup,
      approx: true,
      source: "starter"
    }))
  );
})();
