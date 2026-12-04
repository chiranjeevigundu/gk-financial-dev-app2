# Restore / Redeploy Runbook

Restore this full-stack project on a Linux server from scratch (e.g. after deleting the repo, containers, or Docker volumes).

## Background

- **Full-stack app:** Vite/React frontend served by nginx (`gk-app`), reverse-proxying `/api` and `/socket.io` to the Express/Prisma/Socket.IO backend (`backend`), backed by PostgreSQL 15 (`postgres`) with a persistent Docker volume (`gk_groups_db_data`), optionally fronted by a Cloudflare tunnel (`tunnel` profile).
- **Database persistence:** Deleting Docker volumes (`docker compose down -v`) will erase PostgreSQL data. Back up `gk_groups_db_data` (or run `pg_dump`) before destructive resets. On an empty database, `backend` automatically runs `prisma db push` and seeds initial data on boot.
- **Source of truth:** GitHub — https://github.com/chiranjeevigundu/gk-financial-dev-app2
- **Secrets needed in gitignored `.env`:**
  - `POSTGRES_PASSWORD` (strong DB password)
  - `JWT_SECRET` (strong random secret for JWT signing)
  - `FRONTEND_URL` (public HTTPS URL, e.g. `https://app.yourdomain.com`)
  - `TUNNEL_TOKEN` (Cloudflare tunnel token, if using the `tunnel` profile)

## Steps

```bash
# 1. (If needed) restore SSH access to the server
mkdir -p ~/.ssh && chmod 700 ~/.ssh
echo "ssh-ed25519 AAAA... your_public_key ..." >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys

# 2. Clone from GitHub
git clone https://github.com/chiranjeevigundu/gk-financial-dev-app2.git
cd gk-financial-dev-app2

# 3. Create .env with production secrets
cat <<'EOF' > .env
POSTGRES_DB=gk_groups
POSTGRES_USER=postgres
POSTGRES_PASSWORD=change_me_to_strong_password
JWT_SECRET=change_me_to_long_random_secret
FRONTEND_URL=https://your-domain.example.com
TUNNEL_TOKEN=eyJ...
EOF

# 4. Build and start (with Cloudflare tunnel)
docker compose --profile tunnel up -d --build
# (Or for local/no-tunnel start: docker compose up -d --build)

# 5. Verify
docker compose ps                 # postgres & backend "healthy", gk-app & tunnel "Up"
curl -s http://localhost:8080/health
docker compose logs -f tunnel     # look for "Registered tunnel connection"
```

Then open the public hostname (Cloudflare dashboard -> Zero Trust -> Networks -> Tunnels -> this tunnel -> Public Hostnames) in a browser.

## Database Backup & Restore

```bash
# Backup PostgreSQL
docker exec gk-groups-postgres pg_dump -U postgres gk_groups > backup_$(date +%F).sql

# Restore PostgreSQL
cat backup_YYYY-MM-DD.sql | docker exec -i gk-groups-postgres psql -U postgres -d gk_groups
```

## Finding / Verifying the Cloudflare Tunnel Token

- A tunnel token is base64-encoded JSON (`{"a":"<account>","t":"<tunnelID>","s":"..."}`).
- Copy a fresh token from the tunnel's install command in the Cloudflare dashboard (`cloudflared service install eyJ...` — the `eyJ...` string is the token).

## Troubleshooting

- **Cloudflare returns 502:** Tunnel is up but can't reach the app. In the tunnel's Public Hostname config, the service should point to `http://gk-app:80` (compose service name + nginx port).
- **API returns 502 via nginx:** Check `docker compose logs backend` — ensure `postgres` is healthy and `DATABASE_URL` matches `POSTGRES_PASSWORD`.
- **Tunnel won't authenticate:** `TUNNEL_TOKEN` in `.env` is wrong/stale — recopy from the dashboard.
