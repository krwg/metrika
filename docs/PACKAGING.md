# Packaging (Windows NSIS)

## Build installer

```powershell
npm run rebuild
npm run dist:win
```

Output: `release/Metrika-Setup-<version>.exe` (assisted NSIS, not one-click).

## Wizard (assisted)

Expected page flow on a clean Windows machine:

1. **Language** — Russian / English (`displayLanguageSelector`)
2. **Welcome**
3. **License** — GPL-3.0 (`build/license_en.txt`, `build/license_ru.txt` by OS/UI language)
4. **Install mode** — per-user vs per-machine (`perMachine: false` + assisted)
5. **Install directory** — changeable (`allowToChangeInstallationDirectory`)
6. **Install** — progress
7. **Finish** — option to launch Metrika (`runAfterFinish`)

Shortcuts created by default:

- Desktop → **Metrika**
- Start Menu → folder **Metrika**

## Uninstall / AppData

`deleteAppDataOnUninstall: false` — removing the app **keeps** `%APPDATA%\metrika\` (org DBs, registry). Document this to users; wiping data is a manual folder delete or a future opt-in.

## Smoke checklist (QA)

- [ ] Run setup on a VM without prior Metrika install
- [ ] Language selector appears; switch RU ↔ EN
- [ ] License page shows; Next disabled until accepted (NSIS default)
- [ ] Can change install directory
- [ ] Per-user install works without admin; per-machine prompts elevation when chosen
- [ ] Desktop + Start Menu shortcuts open Metrika
- [ ] Finish → “Run Metrika” launches the app
- [ ] Uninstall removes app files but leaves `%APPDATA%\metrika`
- [ ] Reinstall over existing install succeeds

## Release / updater artifacts

Tag `vX.Y.Z` (matching `package.json`) triggers `.github/workflows/release.yml` → GitHub Release with NSIS + `latest.yml` for `electron-updater`. See [UPDATES.md](UPDATES.md).

## Related

- Auto-update: [UPDATES.md](UPDATES.md)
- Icons / `afterPack` embed: `scripts/afterPack.js`
