# Lucy's yard

A small dog who lives in her own yard, in the browser. Works offline once opened, and can be added to an iPhone's Home Screen.

- `brain.js`, `model.js`: her behaviour and animation player, ported from the Home Pup Android app. `yard.js`: the 3D scene. `app.js`: touch, sound, saving.
- Run it with any static web server. Tests: `node test/run.mjs skin|options|fuzz|life`. Release: bump `V` in `sw.js`.
- Barks: CC0 recordings from freesound.org (630648 haulaway, 502655 JovianSounds, 277058 kwahmah_02, 483187 SpaceJoe). three.js: MIT, see `lib/three-LICENSE.txt`.
