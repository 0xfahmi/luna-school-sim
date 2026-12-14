# Luna Quantum 40s — v2 (render laptop)

Video vertikal 1080x1920, 30 fps, 40 detik. Luna + berita post-quantum Bitcoin.
Watermark: mfahmi_btc.

## Render (PowerShell)

Extract ZIP ke folder BARU: D:\konten\luna-quantum-40s-v2

```powershell
cd D:\konten\luna-quantum-40s-v2
npm.cmd install
node scripts\render.mjs encode
```

Output: `out\luna-quantum-40s-v2-final.mp4` (1080x1920, 30fps, 40 detik, audio+subtitle+watermark sudah menyatu).

Catatan:
- `npm.cmd install` mengunduh Chrome untuk puppeteer (ratusan MB, sekali saja).
- Subtitle/headline/watermark dibakar langsung ke frame saat encode (satu lapis, tidak dobel). File `audio/subtitle-kata-per-kata.ass` hanya referensi, tidak perlu dibakar lagi.
- Kalau Chrome tidak ditemukan: `$env:CHROME_PATH = "D:\path\ke\chrome.exe"` lalu ulangi perintah render.
- Preview stills (opsional): `node scripts\render.mjs stills` -> folder preview/.

## v2 perbaikan dari v1
Dialog dipadatkan 107 -> 70 kata, TTS speed 165 -> 128. Pose tangan natural (tidak T-pose),
duduk sungguhan, kopi di meja, HP jadi inset UI, mata terbuka lebar, close-up beat 1/6/10,
shadow map PCFSoft + tekstur prosedural + grading sinematik, spring bone rambut/rok diredam,
physics dada natural, model Luna-rok-acuan.
