# 🐸 Zhabka

**English** · [Українська](README.uk.md) · [Polski](README.pl.md)

Active browser games for toddlers, controlled by the **Żabka Triki** capsule: a bottle-cap-sized Bluetooth controller with a gyroscope, an accelerometer and a button. No accounts and nothing to install: open the page in Chrome, connect Triki and play.

**▶️ Play: https://andrii.is-a.dev/TrikiGames/** (Google Chrome)

The game speaks **English, Ukrainian and Polish**. It follows your browser's language; you can switch at the bottom of the menu.

## Games

| Game | Where Triki goes | What to do |
|---|---|---|
| 🕺 **Repeat the moves** | in a pocket | The frog shows a move (jump, spin, freeze, lie down…) and the child repeats it to fill the bar |
| 🍉 **Ninja frog** | taped to a toy sword | Aim with the on-screen sword pointer and slice fruit with a swing |
| 🎣 **Fishing** | taped to a stick | Swing to cast, wait for a bite, jerk to hook the fish, then turn Triki to reel it in |

There is no game over. If a move doesn't work out, the game offers another one; if a fish gets away, just cast again. Successes earn stars, confetti and praise from a deep announcer voice.

You can also play without Triki, using the space bar, clicks or the mouse.

## How to play

1. Open the game in **Google Chrome** on a computer or an Android device. Safari and iPhone don't support Web Bluetooth.
2. Close the Żappka app on your phone: Triki accepts only one connection at a time.
3. Press the button on Triki to wake it up, click **🧢 Connect Triki** and pick it from Chrome's list.

**Precision.** The **🎯 Precision** slider in the menu has five levels, from strict to very easy. For the youngest players, move it to the right.

**Sword setup.** The first time you play Ninja frog with Triki, the game asks you to point the sword straight up and press the Triki button. If you re-attach Triki, click **🗡️ Set up the sword**. During the game, the Triki button moves the pointer back to the centre.

**Sensor viewer.** [sensors.html](https://andrii.is-a.dev/TrikiGames/sensors.html) shows live gyroscope and accelerometer charts, the button and detected gestures, and can record CSV files.

## Running locally

These are plain static files with no build step. Download the repository and open `index.html` in Chrome.

### Texts and voice

All texts are in `i18n.js`. The voice clips use the macOS voices, processed to sound lower. After changing a spoken phrase (the `v_…` keys) or the sound settings in `tools/make_voice.py`, run this on a Mac:

```bash
tools/make_voice.command
```

Add `en`, `uk` or `pl` to regenerate only one language. The first run creates `tools/.venv` and installs numpy there.

## License

[MIT](LICENSE)

This is an unofficial project, not affiliated with Żabka Polska. "Żabka" and "Triki" are trademarks of their owner.
