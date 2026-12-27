# Minesweeper & Manhole — iOS & iPadOS Web App

A full-screen HTML5 / PWA dual-game app built for **iPhone** and **iPad** ("Add to Home Screen"):

- **Starting Menu**: **Minesweeper** on the left, **Nintendo Game & Watch: Manhole (1981)** on the right.
- **Google Minesweeper** (default theme) with authentic Google Minesweeper sound effects (`sounds/*.mp3`), green checkerboard grass, revealed tan checkerboard with `#87af3a` grass edges, 8-color mine explosions with confetti particles, flower win bloom, safe 3×3 first-click opening, Dig/Flag switch, long-press flagging, and chording.
- **Classic Minesweeper Theme** with raised 3D beveled tiles, crisp 1px grid on revealed tiles, red 7-segment LED counters, and interactive yellow Smiley button.
- **Nintendo Game & Watch: Manhole (Gold Series MH-06, 1981)** with authentic reflective LCD graphics, faint unlit ghost segments, pink brick walkways, blue sewer ripples, Game A, Game B, 300-point miss clear / Chance Time, live `TIME` clock mode, classic piezo buzzer audio, a huge screen that fills most of the page, and 4 large, easy-to-press buttons.

## How to Install on iPhone & iPad (Add to Home Screen)

Because iOS Safari caches Service Workers and Web Audio MP3s cleanly over HTTP/HTTPS, pick whichever option is easiest:

### Option A — Free Permanent Link (Recommended: works anywhere, even offline!)
1. Drag and drop the `minesweeper-manhole-ios` folder onto [Netlify Drop](https://app.netlify.com/drop) (or publish it with GitHub Pages).
2. Open the HTTPS link in **Safari** on your iPhone or iPad.
3. Tap the **Share** button → **Add to Home Screen** → **Add**.
4. Launch **Mine & Manhole** from your Home Screen — it runs full-screen and works offline!

### Option B — Local Wi-Fi Test from This PC
1. Right-click `serve.ps1` → **Run with PowerShell** (or run `powershell -ExecutionPolicy Bypass -File .\serve.ps1`).
2. Open the printed `http://<your-PC-IP>:8080/` URL in Safari on your iPhone or iPad (connected to the same Wi-Fi).
3. Tap **Share** → **Add to Home Screen**.
