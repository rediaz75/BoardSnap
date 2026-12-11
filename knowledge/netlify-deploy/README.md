# netlify-deploy: knowledge notes
Hosting.

## Notes
Publish dir is the repo root; no build. Deploys on every push to main once the site is linked in the Netlify dashboard.

## Sources
- [Netlify file-based configuration](https://docs.netlify.com/configure-builds/file-based-configuration/)
- [Netlify custom headers](https://docs.netlify.com/routing/headers/)

## Runnable example
```bash
BASE_URL=https://boardsnap.netlify.app/ node tests/smoke.mjs
```
