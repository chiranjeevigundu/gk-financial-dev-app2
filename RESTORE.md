# Restore / Redeploy Runbook

Restore this project on the Linux server from scratch (e.g. after deleting the repo,
containers, or Docker volumes).

## Background

- **Stateless app.** This is a static Vite/React frontend served by nginx, fronted by a
  Cloudflare tunnel. There is **no database and no named Docker volume**, so deleting
  containers/volumes loses nothing that isn't reproducible from source.
- **Source of truth:** GitHub — https://github.com/chiranjeevigundu/gk-financial-dev-app2
- **Only secret needed:** `TUNNEL_TOKEN` (Cloudflare), kept in a gitignored `.env`.

## Steps

```bash
# 1. (If needed) restore SSH access to the server
mkdir -p ~/.ssh && chmod 700 ~/.ssh
echo "ssh-ed25519 AAAA... your_public_key ..." >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys

# 2. Clone from GitHub
git clone https://github.com/chiranjeevigundu/gk-financial-dev-app2.git
cd gk-financial-dev-app2

# 3. Create .env with the Cloudflare tunnel token
echo 'TUNNEL_TOKEN=eyJ...' > .env      # no quotes/spaces around the value

# 4. Build and start
docker compose up -d --build

# 5. Verify
docker compose ps                 # both containers should be "Up"; gk-app on 80/tcp
docker compose logs -f tunnel     # look for "Registered tunnel connection"
```

Then open the public hostname (Cloudflare dashboard -> Zero Trust -> Networks -> Tunnels
-> this tunnel -> Public Hostnames) in a browser.

## Finding / verifying the Cloudflare tunnel token

- Tunnel ID: `53d41438-6926-42d7-80a4-b9725876bf0d`
- Account ID: `cbbab48e631dd289609c9c6500ffd35c`
- A tunnel token is base64-encoded JSON. Decode locally to check it belongs to this tunnel:

  ```bash
  echo "PASTE_TOKEN" | base64 -d
  # {"a":"<account>","t":"<tunnelID>","s":"..."} -> t must match the Tunnel ID above
  ```

- Or copy a fresh token from the tunnel's install command in the Cloudflare dashboard
  (`cloudflared service install eyJ...` — the `eyJ...` string is the token).

## Troubleshooting

- **Cloudflare returns 502:** tunnel is up but can't reach the app. In the tunnel's
  Public Hostname config, the service should point to `http://gk-app:80` (compose service
  name + nginx port).
- **Tunnel won't authenticate:** `TUNNEL_TOKEN` in `.env` is wrong/stale — recopy from the
  dashboard.
