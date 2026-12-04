# Deploying Sketchy to the Raspberry Pi

Runs as a Node process under PM2 on `127.0.0.1:3008`, exposed through a **Cloudflare Tunnel**
at `sketchy.sketch-company.de`.

> Nginx is no longer involved. Since 25 Jul 2026 `cloudflared` connects straight to the local
> port and Cloudflare terminates TLS — `nginx` and `certbot.timer` are inactive and disabled.
> Ingress rules live in the Cloudflare dashboard, deliberately not in a local `config.yml`.

## ⚠️ Never run `npm run db:seed` on this server

`prisma/seed.mts` calls `profile.deleteMany()` and `bentoGridItem.deleteMany()`, then recreates
placeholder demo tiles and overwrites the admin password hash. It is a first-install-only script
for an empty database and will destroy live content here.

## One-time setup on the Pi

1. Install Node 20+, PostgreSQL and PM2 (`npm i -g pm2`).
2. Create the database and role:
   ```sh
   sudo -u postgres createuser sketchy --pwprompt
   sudo -u postgres createdb sketchy_bio -O sketchy
   ```
3. Clone the repo, then `cp .env.example .env` and fill it in. Required keys:
   - `DATABASE_URL` with the password you set, including `connection_limit=5`
   - `AUTH_SECRET` from `openssl rand -base64 32`
   - a real `ADMIN_PASSWORD`
   - `UPLOAD_DIR="storage/uploads"` (default) — uploaded images/videos, served at `/uploads/*` by
     a route handler. Relative data paths (`UPLOAD_DIR`, `AUDIO_DIR`) resolve against the project
     root, never `.next/standalone` (which every build wipes), so `storage/` survives deploys.
   - `NEXT_PUBLIC_SITE_URL="https://sketchy.sketch-company.de"` — **required for SEO**: canonical
     URLs, hreflang, sitemap and Open Graph are built from it (otherwise they say `localhost`).
     It is inlined at build time, so rebuild after changing it.
   - `AUDIO_DIR="storage/audio"` (default) — track masters and encrypted HLS, outside `public/`
   - optional `DEEPL_API_KEY` (free DeepL API key, ends in `:fx`) for the admin's auto-translate
   - `ffmpeg` must be installed (`sudo apt install ffmpeg`); it encodes uploaded tracks
4. Add the hostname as a route in the Cloudflare Tunnel dashboard, pointing at
   `http://127.0.0.1:3008`.

## Build and run

```sh
npm ci                 # install deps
npm run db:deploy      # apply migrations
npm run build          # production build; the postbuild hook completes the standalone bundle
pm2 start ecosystem.config.js
pm2 save               # persist across reboots (boot unit: pm2-sketchy.service)
```

`build:pi` is just an alias for `build`. The `postbuild` hook runs
`scripts/copy-standalone.mjs`, which copies `.next/static` and `public/` into
`.next/standalone/` — Next's `output: "standalone"` omits them, and without this every
`/_next/static/*` request 404s. It also copies `node_modules/@img` (sharp's native
binaries incl. `libvips-cpp.so`), which Next's file tracing leaves out, and then checks that
`sharp` loads inside the standalone folder; if not, the build fails instead of image uploads
failing in production.

## Updating after a change

```sh
sudo -u sketchy git pull        # run everything as sketchy, never as root
sudo -u sketchy npm ci
sudo -u sketchy npm run db:deploy
sudo -u sketchy npm run build
sudo -u sketchy pm2 reload sketchy-bio
```

Root-owned files in `.git` or `node_modules` break the next deploy; as root, bare `git` also
fails with "dubious ownership". If it happens anyway:
`sudo chown -R sketchy:sketchy /var/www/html/sketchy`.

Verify afterwards: `curl -sI http://127.0.0.1:3008/` → 200, and `.next/BUILD_ID` matches
`.next/standalone/.next/BUILD_ID` (proves the postbuild copy ran).

## Server maintenance

A systemd timer keeps the host itself in shape — it is not part of this app, but it will
restart the Pi:

| | |
|---|---|
| Script | `/usr/local/sbin/server-maintenance.sh` |
| Timer | `server-maintenance.timer`, daily 04:00 (+ up to 15 min jitter) |
| Log | `/var/log/server-maintenance.log` (logrotate: weekly, 8 kept) |
| Dry run | `sudo /usr/local/sbin/server-maintenance.sh --dry-run` |
| Skip reboot | `sudo /usr/local/sbin/server-maintenance.sh --no-reboot` |

It installs security updates via `unattended-upgrades`, cleans caches, then checks that every
PM2 app is `online` and that PostgreSQL, cloudflared, supervisor and pm2-sketchy are `active`.
It reboots **only** if the kernel asks for it, the health check passed, and the time is between
04:00 and 05:00. A failed health check aborts the reboot and exits non-zero.

## Notes

- Admin lives at `/admin` (login at `/admin/login`).
- Audio lives at `storage/audio/<trackId>/` (git-ignored): `source.*` is the uploaded master,
  `hls/` the AES-128 encrypted stream with its key. It is only reachable through the
  token-checked `/api/stream/*` routes. Back it up together with the uploads. Uploads go through
  the Cloudflare Tunnel, whose free plan caps request bodies at 100 MB (the app allows 95 MB).
- Uploads live at `public/uploads/` **inside the repo** (git-ignored) — not at
  `/var/www/sketchy/uploads`, which does not exist. They survive `git pull` but would be lost
  by `git clean -fdx` or a re-clone. Back them up before any destructive git operation.
- `output: "standalone"` keeps the deployed bundle and memory footprint small for the Pi.
- Prisma uses a single pooled client; `connection_limit=5` in `DATABASE_URL` keeps Postgres calm
  (the server runs `max_connections = 40`).
