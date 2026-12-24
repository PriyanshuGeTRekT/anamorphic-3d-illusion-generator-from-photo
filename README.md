<div align="center">

<img src="docs/icon.png" width="96" alt="TiltPop icon">

# TiltPop

**Free anamorphic drawing generator: turn a photo into a 3D illusion that stands up off the paper**

Load a picture, say where the camera will be, print one sheet. From the marked spot the flat print looks like a real object.

**[Open TiltPop](https://priyanshugetrekt.github.io/anamorphic-3d-illusion-generator-from-photo/)** · [How to use it](#quick-start) · [FAQ](#faq) · [Report a bug](https://github.com/PriyanshuGeTRekT/anamorphic-3d-illusion-generator-from-photo/issues/new?template=bug_report.yml)

[![Tests](https://img.shields.io/github/actions/workflow/status/PriyanshuGeTRekT/anamorphic-3d-illusion-generator-from-photo/test.yml?branch=main&style=flat-square&label=tests)](https://github.com/PriyanshuGeTRekT/anamorphic-3d-illusion-generator-from-photo/actions/workflows/test.yml)
[![Stars](https://img.shields.io/github/stars/PriyanshuGeTRekT/anamorphic-3d-illusion-generator-from-photo?style=flat-square&color=ff7a1a)](https://github.com/PriyanshuGeTRekT/anamorphic-3d-illusion-generator-from-photo/stargazers)
[![License: MIT](https://img.shields.io/github/license/PriyanshuGeTRekT/anamorphic-3d-illusion-generator-from-photo?style=flat-square&color=ff7a1a)](LICENSE)
![Runs in the browser](https://img.shields.io/badge/runs%20in-the%20browser-ff7a1a?style=flat-square)
![No install](https://img.shields.io/badge/-no%20install-ff7a1a?style=flat-square)
![Nothing uploaded](https://img.shields.io/badge/-nothing%20uploaded-ff7a1a?style=flat-square)

<a href="https://priyanshugetrekt.github.io/anamorphic-3d-illusion-generator-from-photo/"><img src="docs/banner.png" width="100%" alt="TiltPop: print a photo that stands up off the paper"></a>

</div>

## Why

People love the drawings that seem to stand on the table, but making one normally means learning perspective grids and stretching the picture by hand. TiltPop calculates the stretch for the exact place of your camera, adds a floor shadow and a cut line, and prints the camera position on the sheet, so you know where to hold the phone.

## What you get

- **The real perspective, not a filter** - every bit of colour goes to the place on the table where the line of sight from your lens meets it.
- **Your own photo** - a plain background is removed by colour. An eraser and a "bring back" brush fix the rest.
- **Your own camera spot** - object height, lens height and distance as numbers, sliders or by dragging the phone in a side view. Five presets to start from.
- **It always fits** - the object is never drawn bigger than your paper allows. One click spreads it over more sheets.
- **Shadow and cut line** - a soft floor shadow from the direction you choose, and dashes to cut along so the object sticks out over the paper edge.
- **See it first** - swing from the smeared view from above down to the sweet spot. A number shows how distorted the print looks from where you are.
- **True-size print** - A4 or Letter, one sheet or up to 6 x 6, as a PDF or straight to the printer, with a check ruler and a camera sheet. You can look at every page first.
- **A saved print when the printer shrinks it** - type in what the printed ruler really measures and TiltPop tells you the new camera spot.

## Open it

| Where | How |
|---|---|
| Phone, tablet, laptop or PC | **[Open TiltPop](https://priyanshugetrekt.github.io/anamorphic-3d-illusion-generator-from-photo/)**. There is nothing to install and no account |
| Your own copy | Download this repo and open `index.html`, or see [Run it yourself](#run-it-yourself) |

## Screenshots

| | |
|---|---|
| <img src="docs/main.png" alt="The example cat seen from the camera spot" width="420"> | <img src="docs/from-above.png" alt="The same print from above" width="420"> |
| From the camera spot the flat print stands up | The same sheet from above |
| <img src="docs/how-it-works.png" alt="Phone, lines of sight and print" width="420"> | <img src="docs/clean-up.png" alt="Background removal" width="420"> |
| How it works: lines of sight from the lens to the ink | Removing the background of a photo |
| <img src="docs/pages.png" alt="The print and the camera sheet" width="420"> | <img src="docs/evening.png" alt="Evening light with a cactus" width="420"> |
| What comes out of the printer | Evening light |
| <img src="docs/phone.png" alt="On a phone-size screen" width="220"> |  |
| On a phone-size screen |  |

All objects in the pictures are examples drawn for this app.

## Quick start

1. Press **Use my picture**, drop a file on the page or paste one. Best is one thing on a plain sheet, photographed from slightly above.
2. Check the cut-out and press **Stand it up**.
3. In **Camera**, pick a preset or drag the phone to where you will hold it.
4. In **Shadow**, turn the shadow away from your lamp. Switch on the cut line if you like.
5. In **Print**, save the PDF and print it at **100 %**. The ruler on the front edge must measure 10 cm (4 inches on the inch setting).
6. Put the lens at the camera mark. Look through the phone, or close one eye.

Keys, with the 3D table selected: arrow keys walk around · `Home` sweet spot · `End` from above · `+` `-` zoom · `Ctrl+Z` undo

## How it works

The engine ([js/engine.js](js/engine.js), no dependencies) puts your picture in front of the lens so that its lower edge touches the table and its upper edge is where the top of a real object of that height would be. Every point is then followed along its line of sight to the table. From the lens, the ink and the imagined object are in the same direction, so they look the same.

Good to know:

- The height is limited to just under the height of the lens. An object as tall as the lens would need endless paper.
- The shadow is made from the outline of the picture, as if it were a standing card. It looks right for most things, but it is not a full 3D shadow.
- Several sheets: trim along the crop marks and use the white edge of the next sheet as glue strip.

## FAQ

**Why does it look flat to me in real life?**
You have two eyes, and together they measure the distance. Close one eye or look at the phone screen. The effect is stronger from further away.

**Does it work from every side?**
No, only from the camera mark. That is true for every anamorphic drawing, also for 3D street paintings.

**Which photo works best?**
One object, nothing cut off, plain background, taken from about the same angle as the camera later.

**Is this AI?**
No. It is geometry. The background is removed by colour, so hair on a busy background needs the brush or another app first. Pictures with a transparent background work directly.

**Is it free?**
Yes. No account, no ads, no paid version.

## Troubleshooting

| Problem | What to do |
|---|---|
| The ruler does not measure 10 cm | Print again at 100 % / "actual size", or type the measured length into the Print tab and use the new camera spot |
| The object leans or looks stretched | The lens is not at the mark. Move it slowly up, down and sideways. Use the normal 1x lens |
| Parts of the object disappeared | Lower the strength, or paint them back with **Bring back** |
| The browser prints a white border or two sizes | Use the PDF instead of **Print** |
| No 3D table | WebGL 2 is missing or switched off. The flat print, PDF and printing still work |

## What has been tested

- **Geometry:** a square grid is printed in software and looked at from the camera position for four set-ups. All sides are equal within 2 % (the test limit), measured on the pixels. The same is measured in the 3D view at 1440x900, 390x844 and 360x640.
- **Print size:** the 10 cm ruler in the PDF is 10.00 cm long, and the pages have the right A4 size.
- **Browser:** Chrome on Windows, at computer size and in phone-size windows.
- **Not tested yet:** a sheet from a real printer in front of a real phone, real phones, Safari, Firefox, and slow graphics cards. Reports are welcome.

## Privacy

Your picture never leaves your device. The page has no server, no tracking and loads nothing from other sites. The last picture and your settings are kept in the browser's local storage so you can go on later.

## Run it yourself

It is plain HTML, CSS and JavaScript with no build step. Opening `index.html` is enough.

```bash
git clone https://github.com/PriyanshuGeTRekT/anamorphic-3d-illusion-generator-from-photo.git
cd anamorphic-3d-illusion-generator-from-photo
npx serve .
```

Tests:

```bash
node test/engine.test.js
node test/browser.test.js <path to playwright-core>
```

## More free tools by PriyanshuGeTRekT

| Tool | What it does |
|---|---|
| [SofaShuffle](https://github.com/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout) | Free furniture arrangement generator |
| [LateMirror](https://github.com/PriyanshuGeTRekT/delayed-mirror-video-delay-app) | Free video delay app |
| [NegaPeek](https://github.com/PriyanshuGeTRekT/view-old-film-negatives-with-phone) | View old film negatives with your phone |
| [SoundFlip](https://github.com/PriyanshuGeTRekT/SoundFlip) | Switch audio output (headset ↔ speakers) with one hotkey (Windows) |
| [PingPulse](https://github.com/PriyanshuGeTRekT/PingPulse) | Live ping, jitter & packet-loss monitor: is it your Wi-Fi or your ISP? (Windows) |
| [ShortsCut](https://github.com/PriyanshuGeTRekT/ShortsCut) | Turn horizontal videos into 9:16 Shorts, TikToks & Reels (Windows) |
| [MonitorPin](https://github.com/PriyanshuGeTRekT/open-app-on-specific-monitor-windows) | Make any app always open on the monitor you choose (Windows) |
| [DingDetective](https://github.com/PriyanshuGeTRekT/find-usb-device-disconnect-sound-windows) | Find the device behind the random USB disconnect sound (Windows) |
| [SleepWhenDone](https://github.com/PriyanshuGeTRekT/shutdown-pc-when-download-finishes) | Shut down or sleep when a download or program finishes (Windows) |
| [MicLock](https://github.com/PriyanshuGeTRekT/lock-microphone-volume-windows) | Lock your microphone volume so apps can't change it (Windows) |
| [EarGuard](https://github.com/PriyanshuGeTRekT/windows-max-volume-limiter-headphones) | Set a max volume limit per headphone or speaker (Windows) |
| [CursorCage](https://github.com/PriyanshuGeTRekT/lock-mouse-to-monitor-while-gaming) | Lock your mouse to one monitor while gaming (Windows) |
| [SleepSleuth](https://github.com/PriyanshuGeTRekT/why-wont-my-pc-sleep-windows) | Find out why your PC won't sleep and what woke it (Windows) |
| [WinClicker](https://github.com/PriyanshuGeTRekT/WinClicker) | Auto clicker, key presser and macro recorder that works in the background (Windows) |
| [Brightness Tray](https://github.com/PriyanshuGeTRekT/Universal-Monitor-Brightness-control) | Brightness slider for every monitor (Windows) |
| [Solstice](https://github.com/PriyanshuGeTRekT/solstice-pc-game-streaming-sunshine-moonlight) | One-click PC game streaming to a ROG Ally / handheld (Windows) |
| [Claude Profile Switcher](https://github.com/PriyanshuGeTRekT/Claude-Code-Desktop-Switcher) | Several Claude desktop accounts at once (unofficial) (Win · Mac · Linux) |
| [AgentDeck](https://github.com/PriyanshuGeTRekT/AI-harness-Character-creator) | One GUI to configure your AI coding agents (Win · Mac · Linux) |
| [Clash Rekt Bot](https://github.com/PriyanshuGeTRekT/Clashofclans-REKTBOT) | Free Clash of Clans farming bot (Win · Mac · Linux) |
| [Warden](https://github.com/PriyanshuGeTRekT/warden-mac-safety-check-scam-shield) | Safety check + tech-support scam shield (macOS) |
| [Hearth](https://github.com/PriyanshuGeTRekT/hearth-simple-mac-for-seniors) | Simple big-button Mac for seniors (macOS) |
| [Mulligan](https://github.com/PriyanshuGeTRekT/mulligan-undo-deleted-files-mac) | Undo deleted files on Mac (macOS) |
| [MacMate](https://github.com/PriyanshuGeTRekT/macmate-macos-all-in-one-tool) | All-in-one menu bar app (macOS) |
| [LaneFuse](https://github.com/PriyanshuGeTRekT/use-wifi-and-ethernet-at-the-same-time) | Use Wi-Fi, Ethernet and phone data at the same time (Windows, macOS, Linux) |

Videos on the [GET REKT YouTube channel](https://www.youtube.com/channel/UCMAALSgiUMjkYTxhzrQhMsg).

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: see [SECURITY.md](SECURITY.md).

## Credits

Fonts: [Londrina Solid](https://github.com/marcelommp/Londrina-Typeface) and [Figtree](https://github.com/erikdkennedy/figtree), both under the SIL Open Font License (texts in [fonts](fonts)). The example objects were made for this project.

## License

[MIT](LICENSE) © 2026 PriyanshuGeTRekT
