# Single-box deployment and DNS cutover (DNS stays at Vercel)

**Status: nothing here has been run.** No AWS resource exists yet and no DNS record has been
changed. This runbook is the plan; each section says who does what.

| File                 | Purpose                                                               |
| -------------------- | --------------------------------------------------------------------- |
| `Dockerfile.next`    | One production image per Next.js app (`APP=client\|admin\|community`) |
| `docker-compose.yml` | Caddy + server + client + admin + community, with memory limits       |
| `Caddyfile`          | HTTPS and host routing for the five hostnames                         |
| `env.example`        | Variable NAMES only; copy to `.env` and `env/*.env` and fill in       |
| `TRANSITION-PLAN.md` | The phased order of work, go/no-go checks and rollback for each step  |

Sizing source: the December 2026 load test. Four apps peaked near 1.04 GB together
(worst single-app peaks add to about 1.5 GB). Target instance: **t3a.medium** (x86_64, 4 GB; about $1.60 a month more than the arm64 `t4g.medium`, chosen because it builds natively on a normal PC, matches today's x86 Beanstalk, and avoids arm64 package risk).

## 1. Instance (you, in the AWS console or CLI)

- Region `ap-south-1`, Amazon Linux 2023 **x86_64**, `t3a.medium`, **30 GB gp3**.
- Allocate an **Elastic IP** and attach it. Everything below refers to it as `<EIP>`.
- Security group: 80 and 443 open to the world; 22 only from your own IP. Require IMDSv2.
- Add a 2 GB swap file as a safety net:
  ```sh
  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
  sudo mkswap /swapfile && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
  ```
- Install Docker and the compose plugin:
  ```sh
  sudo dnf install -y docker && sudo systemctl enable --now docker
  sudo usermod -aG docker ec2-user
  sudo mkdir -p /usr/local/lib/docker/cli-plugins
  sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
    -o /usr/local/lib/docker/cli-plugins/docker-compose
  sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
  ```

## 2. MongoDB Atlas (you) — do this BEFORE starting the server

Add `<EIP>` to Atlas **Network Access**. Without it the server cannot connect and every
API call fails. Remove the old Beanstalk addresses only after the cutover is stable.

## 3. Build x86_64 images (your own PC or CI, not the 4 GB box)

A Next.js production build needs 2 GB or more, so do not build on the instance.

```sh
# in deploy/single-box, with .env filled in and REGISTRY/TAG set
docker compose build      # builds server, client, admin, community and caddy for the host (x86_64)
docker compose push       # pushes to REGISTRY (an ECR registry in ap-south-1)
```

To build one Next.js image from the repo root with real public values, use the helper. It passes
only the `NEXT_PUBLIC_*` names that `Dockerfile.next` declares, so secrets in the same file never
enter the image. `vercel env pull` produces a suitable file per project:

```sh
deploy/single-box/build-next.sh client client/.env.production.local
deploy/single-box/build-next.sh admin  path/to/admin.env
```

An x86 PC builds natively (no emulation), so it is fast; give Docker Desktop at least 4 GB of
memory for the Next.js builds. A standard GitHub Actions runner works too. Create one ECR
repository per image (`pms-server`, `pms-client`, `pms-admin`, `pms-community`, `pms-caddy`)
and give the instance a role with ECR pull rights.

## 4. Configure (you, on the instance)

1. Copy `env.example` into `.env` and `env/server.env`, `env/client.env` and fill in values.
   Take them from the Vercel projects and the Beanstalk environment. Never commit them.
2. Certificates use the DNS-01 challenge through the Vercel DNS plugin, so Caddy gets real
   certificates before DNS moves. This needs a custom Caddy image and `VERCEL_API_TOKEN` (a
   token scoped to the DNS zone). See `TRANSITION-PLAN.md` Phase 0 steps 6 and 7. Set
   `REDIS_ENABLED=false` and leave `REDIS_URL` out: prod does not use Redis.
3. `NEXT_PUBLIC_*` values are baked into the images at build time. Changing one means
   rebuilding that app's image.

**Changing the Caddyfile on the box:** it is bind-mounted as a single file, so replacing it (`install`, `mv`, `cp` over a new inode) leaves the container reading the OLD file and `caddy reload` silently does nothing. After editing, run `docker compose up -d --force-recreate --no-deps caddy` (certificates live in a volume and survive). Check with `docker compose exec caddy grep -c <new text> /etc/caddy/Caddyfile`.

## 5. Test BEFORE touching DNS

```sh
docker compose pull && docker compose up -d
docker compose ps                     # every service should be healthy
# From your own machine, force each hostname to the new box. No -k: the certificates are
# real (DNS-01), so a clean response proves TLS works before any visitor is sent here.
curl -sI --resolve powermysport.com:443:<EIP>           https://powermysport.com/about
curl -sI --resolve powermysport.com:443:<EIP>           https://powermysport.com/community
curl -sI --resolve www.powermysport.com:443:<EIP>       https://www.powermysport.com/about   # 308 to apex
curl -sI --resolve community.powermysport.com:443:<EIP> https://community.powermysport.com/community
curl -sI --resolve admin.powermysport.com:443:<EIP>     https://admin.powermysport.com/admin/login
curl -s  --resolve api.powermysport.com:443:<EIP>       https://api.powermysport.com/api/health
```

Also check `/_next/image` works (image optimisation), a page that calls the API, and a
Socket.IO connection from the community app. Do not point DNS yet.

## 6. DNS cutover (you, in Vercel DNS)

DNS lives at `ns1.vercel-dns.com` / `ns2.vercel-dns.com`, so the records are edited in
Vercel: **Domains → powermysport.com → DNS Records**. **Do not touch the Domains list of
the Vercel projects yet**; that is the dialog that flipped the apex on 2026-11-03.

Values seen in public DNS on 2026-12-06, **save them first** for rollback:

| Host                       | Current                                                                   | Change to                                |
| -------------------------- | ------------------------------------------------------------------------- | ---------------------------------------- |
| `powermysport.com`         | A `64.29.17.1`, `64.29.17.65` (Vercel)                                    | A `<EIP>`                                |
| `www`                      | A `64.29.17.1`, `64.29.17.65` (Vercel)                                    | A `<EIP>` (Caddy redirects to apex, 308) |
| `community`                | A `216.198.79.1`, `64.29.17.1` (Vercel)                                   | A `<EIP>`                                |
| `admin`                    | A `216.198.79.1`, `64.29.17.1` (Vercel)                                   | A `<EIP>`                                |
| `api`                      | CNAME `awseb--awseb-2yewg44gipex-1524660001.ap-south-1.elb.amazonaws.com` | A `<EIP>`                                |
| `client-uat`               | Vercel                                                                    | **leave alone**                          |
| MX / TXT (mail at GoDaddy) | —                                                                         | **leave alone**                          |

Steps:

1. TTLs (measured 2026-12-08): `api` is 60 s; the automatic apex, `www`, `community` and
   `admin` records are 1800 s and cannot be edited, only overridden by a custom record. The
   Vercel dashboard shows 60 s for them; that is wrong, the nameserver serves 1800 s. Save the
   exact current answers first with `nslookup -debug <host> ns1.vercel-dns.com` (the table above
   is from public resolvers and Vercel rotates addresses).
2. Confirm all five certificates were already issued (`docker compose logs caddy`).
3. Change records in this order, verifying each before the next:
   `admin` → `community` → `api` → `powermysport.com` + `www`.
4. After each change, wait for it to resolve (`nslookup <host> 8.8.8.8`), then
   `curl -sI https://<host>/` and confirm a real certificate and the right app.
5. Do the apex and `www` last and at a quiet hour. Certificates already exist (DNS-01), so a
   visitor whose resolver sees the new IP early gets a valid certificate, not a TLS error.
6. A custom `A` record for the apex in Vercel DNS should override the project's default
   (an automatic ALIAS). This has NOT been proven on this zone: confirm with
   `nslookup -debug powermysport.com ns1.vercel-dns.com` right after saving, before relying on it.
7. Do not touch the other records in the zone: the `_053a562c...api` ACM validation CNAME, the
   `4him3cc2tx2d` Google verification CNAME, the CAA records and the mail records.

## 7. Verify

```sh
curl -sI https://powermysport.com/about        # 200, served by the box
curl -sI https://www.powermysport.com/about    # 308 -> https://powermysport.com/about
curl -s  https://api.powermysport.com/api/health
```

Also test: a login, a PhonePe test payment, an email, an image upload, and the admin panel.

## 8. Rollback

Set the records back to the values saved in section 6 (or delete the records you added if
Vercel's defaults were automatic). Nothing else was deleted, so Vercel and Beanstalk are
still serving the old stack.

## 9. After about a week of stable traffic

- Remove the domains from the Vercel projects (mind the Add Domains dialog trap: set the
  redirect first, never press Enter in the field, and check `curl -sI https://powermysport.com/about` after).
- Terminate the Beanstalk environment and its load balancer; delete the `api` ACM certificate,
  and only then the `_053a562c...api` validation CNAME (deleting it first breaks certificate renewal).
- Consider a 1-year reservation for the instance.
- The old `npm run deploy` (Beanstalk) no longer applies. See section 11 for the deploy flow.

## 11. Deploying a change (after cutover)

Each app has its own image tag (`SERVER_TAG`, `CLIENT_TAG`, `ADMIN_TAG`, `COMMUNITY_TAG`,
`CADDY_TAG` in `/opt/pms/.env`), each falling back to `TAG`. Deploy one app by changing only its
tag, so the other containers are not touched. Use a new tag every time (a date or git SHA), never
`latest`, so the previous image is still there to roll back to.

1. If the change needs a database migration, run it first (there is one database and it is production).
2. On your PC, build the changed image with a new tag (section 3) and push it to ECR:
   `aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin <registry>`
   then `docker push <registry>/pms-<app>:<tag>`.
3. On the box (SSM Session Manager), in `/opt/pms`:
   - Log in to ECR again with the same command. The box's login lasts 12 hours and there is no credential helper.
   - Set `<APP>_TAG=<new tag>` in `.env`.
   - `docker compose pull <service>` then `docker compose up -d <service>`.
   - `docker compose ps` should show it healthy.
4. Roll back by setting the tag back and running `docker compose up -d <service>`.

Never `docker compose down`, and do not restart every service for a one-app change. Restarting
the server briefly drops API requests: Caddy retries a failed connection for up to 5 s
(`lb_try_duration`), which covers most but not all of the few seconds the app needs to boot. Measured
2026-12-10: across one server restart, one API request failed with "connection refused" (a page
render's server-side call). Web pages are not affected the same way, since those containers are not
restarted for a server deploy. Deploy at a quiet hour and avoid a job tick (`*/5`, hourly).

## 12. Redis (bundled container)

`redis` is a sixth container: `redis:7.4-alpine`, 128 MB limit, `maxmemory 96mb` with `allkeys-lru`,
persistence off, no published port. It holds only caches and counters (API rate limit, ranking-claim
and planner caches, Socket.IO fan-out), so a restart starting empty is fine. The server waits for it
to be healthy before starting.

Turning it on also turns the API rate limiter on for the first time in production. To enable:
set `REDIS_ENABLED=true` and `REDIS_URL=redis://redis:6379` in `env/server.env`, then
`docker compose up -d redis server`. Before relying on it, on the box check:

- `docker compose exec redis redis-cli ping` returns `PONG`, and `info memory` stays under the cap.
- The server logs `redis connected` and requests return normally with correct client IPs (the limiter keys on the IP Caddy forwards).
- Restart Redis (`docker compose restart redis`) and confirm the API keeps answering. The Socket.IO
  pub/sub clients do not reconnect on their own, so after a Redis restart also restart the server.
  To turn it off again: `REDIS_ENABLED=false` in `env/server.env` and `docker compose up -d server`.

**Rate limiter (measured and fixed 2026-12-10).** The limiter keys on the client IP. The Next.js apps
render pages on the box and call the API at its public URL, so all of those server-side calls reach
it from the box's own public IP and would share one counter, throttling page renders for every user.
`API_RATE_LIMIT_SKIP_IPS` (comma-separated, exact match) makes listed IPs bypass the limiter; it is
set to the box's Elastic IP, `15.252.224.188`. If that address ever changes, update it or page renders
will be throttled. The limit itself is `API_RATE_LIMIT_MAX_REQUESTS=300` per `API_RATE_LIMIT_WINDOW_MS`
(60 s) per visitor IP; the code default is 120. Verified on the box: calls from the client container
create no counter, an external visitor is counted per IP, request 301 in a minute gets a 429 with
`Retry-After: 60`, and `/api/health` is never limited. Inspect with
`docker compose exec redis redis-cli --scan --pattern 'rl:*'`.
After a Redis restart the API and limiter recover by themselves (tested: API stayed 200, the
limiter resumed counting). The Socket.IO adapter clients do not reconnect, so restart the server
afterwards; single-server broadcasts are expected to still reach local sockets but that is untested.

## 10. Not verified (check before cutover)

- Redis: confirmed not used in production, and the load test ran without it.
- Whether S3 access should move from access keys to an instance role.
- ISR cache lives on the container disk and is lost on redeploy; pages rebuild on demand.
- Socket.IO behaviour through Caddy under real traffic, and PhonePe callback reachability.
