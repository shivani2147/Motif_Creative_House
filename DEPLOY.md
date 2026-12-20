# Deploy MOTIF to the Hostinger VPS

This deployment runs the frontend, FastAPI backend, and MongoDB in an isolated
Docker Compose stack. Host Nginx remains in place and proxies only
`motifcreativehouse.blinkoncehub.tech` to the frontend on `127.0.0.1:8081`.
It does not replace the other Nginx sites or publish MongoDB/backend ports.

## Requirements

- Ubuntu 24.04, Docker Engine, Docker Compose v2 plugin, Nginx, and Certbot's
  Nginx plugin.
- An A record for `motifcreativehouse.blinkoncehub.tech` pointing to the VPS.
- Inbound TCP ports 80 and 443 allowed by the Hostinger firewall.

On Ubuntu 24.04, install Compose v2 from the standard Ubuntu repository if it
is missing:

```bash
apt update
apt install -y docker-compose-v2
docker compose version
```

## First deployment

Run these commands in an SSH session as root. The app directory is `/opt/motif`.

```bash
git clone --depth 1 --branch main https://github.com/shivani2147/Motif_Creative_House.git /opt/motif
cd /opt/motif
cp .env.example .env
chmod 600 .env
openssl rand -hex 32
nano .env
```

In `.env`, replace `MONGO_ROOT_PASSWORD` with the random value printed by
`openssl rand -hex 32`. Set `ADMIN_INITIAL_PASSWORD` to a unique password of at
least 10 characters. Keep both values private; do not paste them into chat or
commit `.env`.

Build and start the isolated app:

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:8081/api/
```

The last command should return `{"message":"MOTIF API"}`. If the build or health
check fails, inspect `docker compose logs --tail=100 mongo backend frontend`.

## Add this domain to Nginx and enable HTTPS

The repository includes a dedicated HTTP virtual-host file. It does not replace
any existing site configuration.

```bash
cp /opt/motif/deploy/motif-nginx.conf /etc/nginx/sites-available/motifcreativehouse.blinkoncehub.tech
ln -s /etc/nginx/sites-available/motifcreativehouse.blinkoncehub.tech /etc/nginx/sites-enabled/motifcreativehouse.blinkoncehub.tech
nginx -t
systemctl reload nginx
```

After confirming the HTTP site routes correctly, issue a certificate for this
subdomain only:

```bash
certbot --nginx -d motifcreativehouse.blinkoncehub.tech --redirect --agree-tos --email YOUR_EMAIL --non-interactive
```

Replace `YOUR_EMAIL` with an email address you control. Then verify:

```bash
nginx -t
systemctl reload nginx
curl -I https://motifcreativehouse.blinkoncehub.tech
curl -fsS https://motifcreativehouse.blinkoncehub.tech/api/public/settings -o /dev/null -w '%{http_code}\n'
```

Expect an HTTPS success response and HTTP `200` from the public settings
endpoint. Open `https://motifcreativehouse.blinkoncehub.tech` and sign in at
`/admin/login` with the admin username/password set in `.env`.

## Updates and operations

```bash
cd /opt/motif
git pull --ff-only
docker compose up -d --build
docker compose ps
```

Logs: `docker compose logs -f backend frontend mongo`. Uploaded files persist
in the `media_data` Docker volume; MongoDB data persists in the `mongo_data`
Docker volume. Back up both before server migrations or rebuilds. The optional
`EMERGENT_EMAIL_KEY` is needed for configured email notifications; the website
and enquiry storage work without it.
