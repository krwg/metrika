# Auto-update (GitHub Releases)

Packaged Windows builds use `electron-updater` with `provider: github` → `krwg/metrika`.

## Runtime

- Settings → **Updates**: version, check / download / install, “check on startup”
- Setting `update.autoCheck` (`on`/`off`); env `METRIKA_UPDATE_AUTOCHECK=0` disables startup check
- Dev / unpackaged: status phase `disabled`, no crash
- No silent force-install: user confirms install + restart

## Publishing so the updater works

1. Bump `package.json` `version`
2. Build NSIS with publish metadata:

```powershell
$env:GH_TOKEN = "<github token with repo scope>"
npm run rebuild
npx electron-builder --win --publish always
```

3. Confirm the GitHub Release contains:
   - `Metrika-Setup-<version>.exe`
   - `latest.yml` (and blockmap if produced)

Without `latest.yml`, in-app check cannot resolve a newer version.

Automated tag publish is tracked separately (`area:release` CI issue).

## Smoke

- [ ] Install build A (`0.5.0`), publish Release `0.5.1` with `latest.yml`
- [ ] Open Settings → Updates → Check now → see `0.5.1`
- [ ] Download → Install and restart → app reports `0.5.1`
- [ ] Turn off auto-check → restart → no startup check
- [ ] `npm run dev` → Updates section shows disabled / no crash
