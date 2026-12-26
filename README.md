# Meal Planning

A web app for iPhone: food log, portion planner and cookbook. It installs to the Home Screen, works offline, and keeps your log only on your phone.

The app is at https://gracerobbins.github.io/meals/. GitHub Pages serves it from the `main` branch.

The address is public, but it only holds the app and the recipes. Don't upload a backup file here.

## Put it on your iPhone

1. Open https://gracerobbins.github.io/meals/ in Safari, tap Share, then Add to Home Screen.
2. Open it from the new icon. The Home Screen app keeps its own data, separate from Safari, so do the next step there.
3. To bring in your old log, tap the settings button (top right), then Load a backup, and pick `my-meal-log.json`.

## Change it later

- Recipes: edit `recipes.js`.
- Built-in foods: edit `foods.js`.

Commit the change to `main`. The app picks it up the next time it opens online and offers to reload.

## Check it

`node --test tests/*.test.js` runs the portion math tests. `python3 -m http.server` in this folder serves the app at http://localhost:8000 on your computer.

## Credits

Food values: USDA FoodData Central, SR Legacy (public domain), via the TempoLife Food Nutrition Dataset (tempolife.app), CC-BY-4.0. Fonts: Bricolage Grotesque and IBM Plex, SIL Open Font License (see `fonts/`).
