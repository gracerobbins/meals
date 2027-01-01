# Meal Planning

A web app for iPhone: food log, portion planner and cookbook. It installs to the Home Screen, works offline, and keeps your log only on your phone. The one feature that needs a connection is estimating a meal from a photo.

The app is at https://gracerobbins.github.io/meals/. GitHub Pages serves it from the `main` branch.

The address is public, but it only holds the app and the recipes. Don't upload a backup file here.

## Put it on your iPhone

1. Open https://gracerobbins.github.io/meals/ in Safari, tap Share, then Add to Home Screen.
2. Open it from the new icon. The Home Screen app keeps its own data, separate from Safari, so do the next step there.
3. To bring in your old log, tap the settings button (top right), then Load a backup, and pick `my-meal-log.json`.

## Photo estimates

The tracker can estimate calories and macros from a photo. The phone sends the photo straight to Claude (Anthropic's API) with your own API key.

1. Create a key at https://platform.claude.com/keys/api-keys. API use is billed separately from a Claude subscription. Set a low monthly spending limit.
2. In the app, open Settings, paste the key under Photo estimates, and tap Save key.

Save it in the Home Screen app itself: Safari and the Home Screen app keep separate storage. Keep a copy of the key in the Passwords app, because the Console shows it only once and an iPhone can clear an app's storage.

The app keeps the key only on the phone, in two places (localStorage and IndexedDB) so that one can restore the other, and leaves it out of backups. Never put it in this repository, which is public. The app removes the photo's location and doesn't keep the photo. Anthropic keeps API requests for 30 days for this model.

The model, the instructions it gets and the photo size are at the top of `photo.js`. If the model declines a photo, Anthropic automatically tries another Claude model (`fallbacks`).

`vendor/anthropic.js` is Anthropic's official SDK. To update it, run this in an empty folder and replace the file with `out.js`:

```
npm install @anthropic-ai/sdk esbuild
echo 'export { default } from "@anthropic-ai/sdk"; export { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";' > entry.js
npx esbuild entry.js --bundle --format=esm --minify --target=safari16 --outfile=out.js
```

## Change it later

- Recipes: edit `recipes.js`.
- Built-in foods: edit `foods.js`.

Commit the change to `main`. The app picks it up the next time it opens online and offers to reload.

## Check it

`node --test tests/*.test.js` runs the portion math tests. `python3 -m http.server` in this folder serves the app at http://localhost:8000 on your computer.

## Credits

Food values: USDA FoodData Central, SR Legacy (public domain), via the TempoLife Food Nutrition Dataset (tempolife.app), CC-BY-4.0. Fonts: Bricolage Grotesque and IBM Plex, SIL Open Font License (see `fonts/`). Anthropic SDK and the packages inside it: see `vendor/LICENSES.txt`.
