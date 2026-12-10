# Omlumar desktop

The Omlumar app for Mac, Windows and Linux: a native window around www.omlumar.com with its own icon,
menu (Go → World, Live, Practices, Teachers, My space, Messages; ⌘1–⌘6), camera and microphone for live
practices, notifications, a remembered window size, `omlumar://` links and a calm offline screen.

## Get the installers

GitHub builds them on every change in this folder (workflow **Desktop app**). They appear on the release
page **Omlumar desktop** (tag `desktop-latest`) and as artifacts of the workflow run.

- **Mac** — open the `.dmg`, drag Omlumar to Applications. The app is not yet signed with an Apple
  Developer ID, so the first time: right-click Omlumar → Open → Open. If macOS says the app is damaged,
  run once in Terminal: `xattr -cr /Applications/Omlumar.app`.
- **Windows** — run `Omlumar Setup 1.0.0.exe`. SmartScreen may warn: More info → Run anyway.
- **Linux** — make the `.AppImage` executable and start it.

## Run from source

```sh
cd desktop
npm install
npm start                                   # opens www.omlumar.com
OMLUMAR_URL=http://localhost:3000 npm start  # against a local server
```

## Later

- Apple Developer ID ($99/year) + notarization, and a Windows code-signing certificate, remove the warnings.
- Google and Apple sign-in continue in the system browser (they refuse sign-in inside apps) and come back to the app by an `omlumar://auth` link with a one-time code.
