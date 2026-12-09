# Transition plan: Beanstalk + Vercel to the single EC2 box (zero downtime)

**Status: nothing here has been run.** This is the order of work. `RUNBOOK.md` has the commands for
each step; this file says what happens when, what to check, and how to go back.
`CURRENT-STATE-MAP.md` lists what exists today and where, with the numbers behind this plan.

## How zero downtime is achieved

Two rules, and every step below follows from them:

1. **Both stacks serve the same content at all times.** DNS is the only switch. While a record
   is changing, some visitors reach the old stack and some the new one, and both answer
   correctly (same database, same secrets, same hostnames). The old stack is never stopped
   until no request has reached it for a full TTL.
2. **The new box is proven with its real certificates before any DNS record moves.** The
   usual self-hosting gap is a TLS error for visitors whose resolver sees the new IP before
   the certificate exists. We remove it by issuing certificates with the DNS-01 challenge
   (Caddy edits a TXT record in Vercel DNS), which works while DNS still points at Vercel.

What this plan cannot honestly promise as literally zero, and how each is handled:

| Residual effect                                                                                | Who sees it                             | Handling                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Realtime chat or notifications between a user on the old API and a user on the new one         | Only users online during the TTL window | No Redis adapter exists, so the two servers are separate islands. Keep TTL at 60 seconds so the window is minutes. Socket.IO reconnects by itself.                                          |
| A page loaded from Vercel then navigating after the flip asks the new box for old build chunks | Only users mid-session at the flip      | Next falls back to a full page load when a chunk fails, so it reads as one reload, not an error. Optional hardening in Phase 0 step 8.                                                      |
| Future deploys (`docker compose up -d`) restart a container for a few seconds                  | Visitors during a deploy                | Not part of this transition. `lb_try_duration` in Caddy (Phase 0 step 7) retries for up to 5 s, which covers most of a restart; measured later, a server restart dropped about one request. |

## Facts that shaped this version

- Prod does not use Redis (checked: `REDIS_ENABLED=false` on Beanstalk and no ElastiCache
  cluster exists). Set `REDIS_ENABLED=false` and leave `REDIS_URL` out. Nothing to
  migrate, and nothing shared between server copies except MongoDB.
- Third parties allowlist our domain names, not IPs. Hostnames do not change, so PhonePe,
  Google sign-in and the email provider need no change. MongoDB Atlas may allowlist by IP;
  its list could not be read (`CURRENT-STATE-MAP.md` section 7), so check it in Phase 0.
- There is one production database. Two server copies running at once would run every job
  twice, which is the next section.

## Background jobs (the only way users could be hurt)

`server/src/server.ts` starts these with no disable flag: booking expiry, reminder scheduler,
experience nudge, outbox worker (emails), ranking digest, cleanup jobs. Jobs with a
`*_CRON_DISABLED` flag: AICF/AITA calendar, AITA acceptance, AITA rankings, opportunity
alerts/digest/discovery/watch, scraper, ping-pilot health.

**Needed before Phase 2:** one master switch (for example `BACKGROUND_JOBS=off`) around the
job-start block, so the new box can serve the API with every job off. Built and unit-tested
(`server/src/utils/backgroundJobs.ts`, used in `server.ts`); uncommitted until you commit it.

While the new box has jobs off, nothing is lost: the outbox and reminders are database-backed,
so anything the new API queues is delivered by Beanstalk's worker, which is still running.

## Phase 0: Prepare (no effect on production)

1. Master jobs switch (`BACKGROUND_JOBS=off`): built and tested. Commit it before building the
   server image, since the image is built from the committed source.
2. Save every current DNS value you will change (RUNBOOK section 6).
3. S3 access: production uses access keys (the Beanstalk instance role has no S3
   permission), so copy `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` into the new server
   env. Moving to an instance role is optional and can wait. Also check Atlas Network Access:
   if it is open to all addresses the new IP needs no entry, otherwise add it in Phase 1.
4. Create the five ECR repositories (server, client, admin, community, caddy). Images are
   x86_64 and build natively on your own PC (Docker Desktop with at least 4 GB of memory);
   CI is optional.
5. Make sure the new server gets the same secrets as Beanstalk (JWT, encryption keys,
   `REVALIDATE_SECRET`, PhonePe, mail), or every user is logged out at the flip.
6. Build a Caddy image with the Vercel DNS plugin: `xcaddy build
--with github.com/caddy-dns/vercel`, or the `caddy:<version>-builder` Docker pattern with
   `docker buildx build`. What the docs showed:
   - The plugin is small and unreleased (3 commits, no releases) and its README has a
     copy-paste error (`YOUR_HETZNER_...`; use a Vercel token variable). Pin the commit.
   - Vercel documents no DNS-only or per-team token scope, so treat the token as account-wide.
     Create it with `expiresAt` about 72 hours out (supported by the token API), keep it only
     in the box's `.env`, and delete it after cutover (Phase 4 step 6).
   - Prove it against Let's Encrypt staging first (`acme_ca
https://acme-staging-v02.api.letsencrypt.org/directory`) in Phase 2, then production.
   - Fallback if the plugin fails: issue certificates elsewhere with `lego` (DNS-01) and mount
     them with `tls <cert> <key>`. Unverified that lego supports Vercel; check before relying.
7. Caddyfile (done; DNS-01 verified end to end on 2026-12-09 with a Let's Encrypt staging
   certificate for a throwaway host): a global `cert_issuer acme { dns vercel {env.VERCEL_API_TOKEN}
propagation_delay 60s }` block. The delay is required: without it Let's Encrypt's secondary
   validators rejected the challenge. The DNS zone is owned by the `powermysport` Vercel account
   (Hobby, team id in the account), and a token from that account works with no team id setting.
   Also add `lb_try_duration 5s` to each `reverse_proxy` (default is 0, meaning no
   retry; GETs and failed connections are retried). Keep the `caddy_data:/data` volume: it
   holds the certificates, and Caddy says it must be persistent.
8. Optional: for `/_next/static/*`, fall back to the old Vercel deployment URL on a 404, which
   removes the mid-session chunk case entirely.
9. TTLs, measured on 2026-12-08: the `api` CNAME is 60 s, but the automatic records for the
   apex, `www`, `community` and `admin` are 1800 s, and Vercel says automatic records cannot
   be removed, only overridden. So the custom record you add carries a 60 s TTL, but
   resolvers that cached the automatic records keep sending those visitors to Vercel for up
   to 30 minutes. That is safe (both stacks serve), and it sets the waits below.

**Exit check:** images build and push; Caddy image runs; secrets list matches Beanstalk.

## Phase 1: Build the box

1. Launch `t3a.medium`, 30 GB gp3, Amazon Linux 2023 x86_64, IMDSv2, security group 80/443 open,
   22 from your IP only. Attach an Elastic IP.
2. Swap file, Docker, compose plugin, ECR pull role (RUNBOOK section 1).
3. Add the Elastic IP to Atlas Network Access. Keep the Beanstalk addresses.

**Exit check:** you can SSH in, `docker pull` from ECR works, Atlas lists the new IP.

## Phase 2: Shadow run (new box up, receiving no real traffic)

1. Fill `.env` and `env/*.env`. Jobs switch off, `REDIS_ENABLED=false`, `VERCEL_API_TOKEN`
   set, `ENABLE_RATE_LIMIT=true` as in prod (the load test ran with it off). Set `FRONTEND_URL`
   and `REVALIDATE_SECRET` for the new client.
2. `docker compose up -d`. Caddy requests real certificates for all five hostnames through
   DNS-01. Confirm all five were issued (`docker compose logs caddy`).
3. Test with `curl --resolve` and **no `-k`**: a clean response proves the real certificate
   works before anyone is sent there (RUNBOOK section 5). Also check `/_next/image`, an
   API-backed page, a Socket.IO connection from community, login, and an image upload.
4. Soak 24 to 48 hours. Watch CPU credit balance (`CPUCreditBalance`), memory per container
   (`docker stats`) and restarts. This answers the CPU question.

**Go/no-go:** all five real certificates issued, no restarts, memory within limits. CPU is not
expected to matter: production averages about 3 percent on a t3.nano. T3a launches in
unlimited mode, so it never throttles; sustained use above the 20 percent per-vCPU baseline is
billed as surplus credits, so check that `CPUSurplusCreditsCharged` stays near 0.

## Phase 3: Cutover (quiet hour, away from cron run times)

Before each flip, run the `--resolve` check against the new box for that hostname and confirm
the old stack is also healthy (it is the fallback). Change one record at a time, then verify
with `nslookup <host> 8.8.8.8` and `curl -sI https://<host>/`.

After adding a custom record, ask Vercel's own nameserver (`nslookup -debug <host>
ns1.vercel-dns.com`). The answer must contain only the new IP. If Vercel's automatic IPs still
appear beside it, stop: the docs say custom records override automatic ones but not how, and
visitors would be split. Do this first on `admin`, and look again 10 minutes later in case
Vercel restores its own record.

1. `admin`. Log in and open the dashboard. Rollback: delete the custom record (the automatic
   records return).
2. `community`. Open `/community`, post, check realtime. Rollback: same.
3. `api`. Web, mobile app and webhooks all use it.
   1. Check `/api/health`, a login, a booking read, a Socket.IO connection.
   2. Check a PhonePe callback arrives (watch the server log) and processes correctly.
   3. Rollback at this point: restore the `api` CNAME. Beanstalk is untouched and serving.
4. `powermysport.com` and `www`. Expect `www` to answer 308 to the apex. Confirm `/community`
   still reaches the community app and the certificate is valid.

**Exit check:** RUNBOOK section 7 list, plus one real booking or payment end to end and the
admin panel.

## Phase 4: Drain and hand off jobs (still no downtime)

Do not stop Beanstalk on a timer. Stop it only when it has stopped receiving traffic.

1. Wait at least 10 minutes after the `api` flip (the CNAME TTL is 60 s). The 30-minute cache
   on the other four hostnames does not matter here: Vercel serves them and is never
   switched off in this phase.
2. Check Beanstalk's access log and ALB request count: it must be at or near zero, apart from
   health checks. Stragglers (old mobile builds, cached resolvers) mean wait longer.
3. Scale Beanstalk to zero. Verified 2026-12-09: `MaxSize=0` is rejected (it derives a rolling batch of 0),
   and `MinSize=0` alone is rejected for the same reason. What works is `MinSize=0` together with an
   explicit `MaxBatchSize=1`:

   ```sh
   aws elasticbeanstalk update-environment --environment-name powermysport-api-docker --region ap-south-1 \
     --option-settings Namespace=aws:autoscaling:asg,OptionName=MinSize,Value=0 \
     Namespace=aws:autoscaling:updatepolicy:rollingupdate,OptionName=MaxBatchSize,Value=1
   ```

   The group's desired capacity drops to 0 and the instance terminates in about two minutes.
   `MinInstancesInService=1` did not block it. The environment, ALB and `api` record stay in
   place; any request still reaching the ALB gets a 503, which is why step 2 comes first.
   Rollback: set `MinSize` back to 1 (Beanstalk starts a new instance).

4. Recreate the new server container with the jobs switch on. A gap of a few minutes with no
   jobs is harmless (everything is database-backed and catches up); overlap is not.
5. Rollback from here: set `MinSize` back to 1, jobs switch off on the new box, point `api`
   back at the load balancer. Minutes, not seconds, so only do step 3 once step 2 is clean.
6. Delete the Vercel API token, remove the `dns vercel` line, `propagation_delay` and `VERCEL_API_TOKEN` from the Caddy setup,
   and reload Caddy. Renewals then use HTTP-01, which works now that DNS points here. A reload
   closes open WebSockets (they reconnect), so do it off-peak.

## Phase 5: Soak (about a week)

- Daily: `docker compose ps`, CPU credit balance, disk (`df -h`, image and log growth), memory.
- CloudWatch alarms: instance status check, CPU credit balance low, disk above 80%.
- Confirm certificates renewed on schedule (DNS-01 keeps working with no inbound dependency).
- Keep the Vercel projects and the Beanstalk environment (at 0 instances) in place.
- Confirm one cycle of each daily and weekly job ran exactly once.

**Go/no-go for Phase 6:** a week with no incidents and every scheduled job seen to run once.

## Phase 6: Decommission

1. Vercel: set the redirect first, remove the domains from the three projects (never press
   Enter in the Add Domains field), then check `curl -sI https://powermysport.com/about`.
   Leave `client-uat` and the DNS zone at Vercel.
2. AWS: terminate the Beanstalk environment (this removes its load balancer), then delete the
   `api` ACM certificate, the `redis-access-sg` security group, and the old `powermysport-api`
   ECR repository. The two Elastic IPs sit on the ALB's interfaces: do not release them by
   hand; list the account's addresses after the ALB is gone.
3. Atlas: remove the Beanstalk IP addresses.
4. Optional: reserve the instance for one year.
5. Update the docs: deploy flow becomes build, push, `docker compose pull && up -d`.

## Not covered by this plan

- Redundancy: one box is a single point of failure. Zero downtime here means the move, not
  survival of an instance failure.
- Database backups and restore tests (Atlas handles data; the box is stateless apart from the
  ISR cache and Caddy certificates, which regenerate).
- A staging copy of this stack. `client-uat` stays on Vercel.
