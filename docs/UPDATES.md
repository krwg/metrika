# Auto-update (GitHub Releases)

Packaged Windows builds use `electron-updater` with `provider: github` → `krwg/metrika`.

## Runtime

- Settings → **Updates**: version, check / download / install, “check on startup”
- Setting `update.autoCheck` (`on`/`off`); env `METRIKA_UPDATE_AUTOCHECK=0` disables startup check
- Dev / unpackaged: status phase `disabled`, no crash
- No silent force-install: user confirms install + restart

## Publishing so the updater works

### Recommended: tag → GitHub Actions

1. Bump `package.json` `version` (e.g. `0.5.1`) and commit to `main`
2. Tag and push:

```powershell
git tag v0.5.1
git push origin v0.5.1
```

3. Workflow [`.github/workflows/release.yml`](../.github/workflows/release.yml) builds NSIS and publishes the GitHub Release (uses `GITHUB_TOKEN`)
4. Confirm the Release contains:
   - `Metrika-Setup-<version>.exe`
   - `latest.yml` (and blockmap if produced)

Tag **must** be `v` + exact `package.json` version or the job fails.

Manual dispatch of the same workflow is available from the Actions tab (builds current checkout; prefer tags for production).

### Local publish (optional)

```powershell
$env:GH_TOKEN = "<github token with repo scope>"
npm run rebuild
npm run build:native:release
npm run release:win
```

Without `latest.yml`, in-app check cannot resolve a newer version.

## Smoke

- [ ] Install build A (`0.5.0`), publish Release `0.5.1` with `latest.yml`
- [ ] Open Settings → Updates → Check now → see `0.5.1`
- [ ] Download → Install and restart → app reports `0.5.1`
- [ ] Turn off auto-check → restart → no startup check
- [ ] `npm run dev` → Updates section shows disabled / no crash
