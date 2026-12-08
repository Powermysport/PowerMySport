# What exists today and where (read on 2026-12-08)

Read-only inventory. AWS facts come from the AWS API (region `ap-south-1`, read through the
AWS MCP). DNS facts come from Vercel's nameserver. Vercel and Atlas settings were NOT read
(no access), so they are listed under "Not known". Variable NAMES only, never values.

## 1. Request path today

```
browser / mobile app
   |-- powermysport.com, www, admin, community, client-uat --> Vercel (DNS + hosting)
   |-- api.powermysport.com --> CNAME --> AWS ALB --> Beanstalk instance (Docker server)
                                                        |--> MongoDB Atlas (db: Powermysport)
                                                        |--> S3 (4 buckets, access keys)
```

## 2. DNS (zone hosted at Vercel DNS, nameservers ns1/ns2.vercel-dns.com)

| Host                                                   | Record                                       | TTL    | Notes                                                         |
| ------------------------------------------------------ | -------------------------------------------- | ------ | ------------------------------------------------------------- |
| `powermysport.com`                                     | ALIAS to `<hash>.vercel-dns-017.com`         | 1800 s | Vercel's automatic record                                     |
| `*` (covers `www`, `community`, `admin`, `client-uat`) | ALIAS to `cname.vercel-dns-017.com`          | 1800 s | automatic record                                              |
| `api`                                                  | CNAME to the ALB DNS name                    | 60 s   | custom                                                        |
| `_053a562c...api`                                      | CNAME to `acm-validations.aws`               | 60 s   | validates the ALB certificate; keep until the cert is deleted |
| `4him3cc2tx2d`                                         | CNAME to `googlehosted.com`                  | 60 s   | Google verification record (added 2026-12-06); do not touch   |
| CAA (three records)                                    | `pki.goog`, `sectigo.com`, `letsencrypt.org` | 60 s   | Let's Encrypt is allowed, so Caddy can issue                  |
| MX, SPF, DMARC, DKIM, autodiscover, `email`            | at secureserver.net (GoDaddy)                | 60 s   | do not touch                                                  |

Read from the Vercel dashboard on 2026-12-09. The dashboard shows TTL 60 on the automatic
ALIAS records, but the nameserver serves 1800 s for them (`nslookup -debug <host>
ns1.vercel-dns.com`). Trust the nameserver, not the dashboard.

Vercel's docs say automatic records cannot be removed but a custom record overrides them. The
automatic records have a 30-minute TTL and cannot be lowered, so the apex, `www`, `community`
and `admin` need a 30-minute wait, not 60 seconds, for cached resolvers to move.

## 3. AWS (ap-south-1)

| Resource          | Detail                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Beanstalk app/env | `PowerMySport-API` / `powermysport-api-docker`, AL2023 Docker 4.13.1, Ready, Green                                                                           |
| Capacity          | load balanced, min 1, max 4, rolling updates, health check `/api/health`, deregistration delay 20 s, sticky sessions 24 h                                    |
| Instance          | one `t3.nano` (x86), subnet in `ap-south-1c`, dynamic public IP (not an Elastic IP), IMDSv1 disabled                                                         |
| Load balancer     | one internet-facing ALB, listeners 80 and 443 (TLS 1.3 policy)                                                                                               |
| Certificate       | ACM cert for `api.powermysport.com`, issued, expires 2027-02-11, DNS-validated, used only by the ALB                                                         |
| Elastic IPs       | two in the account, both attached to the ALB's network interfaces. Do not release them                                                                       |
| Security groups   | ALB: 80/443 from anywhere; instance: 80 from the ALB only (no SSH rule); `redis-access-sg`: 6379 from the instance SG                                        |
| VPC               | default VPC, 3 public subnets (1a, 1b, 1c), no NAT gateway                                                                                                   |
| ECR               | one repository `powermysport-api` (old Beanstalk image)                                                                                                      |
| IAM               | instance role has only Beanstalk managed policies and ECR read. It has NO S3 access, so S3 uses access keys                                                  |
| S3                | `powermysport-chat`, `-images` (public access not blocked), `-child-videos`, `-verification` (fully blocked), plus Beanstalk's own bucket. All in ap-south-1 |
| ElastiCache       | none. `REDIS_ENABLED=false` in prod. `redis-access-sg` and a `REDIS_URL` variable are leftovers                                                              |
| Route 53          | no hosted zones (DNS is at Vercel)                                                                                                                           |

## 4. Live load (last 14 days, from CloudWatch)

- API: 109k requests in 14 days (about 7.8k a day), busiest hour 1,874 requests, average
  response 44 ms, 7 responses with 5xx.
- Instance CPU: average 2.7 percent, busiest hour 28.6 percent. The t3.nano credit balance
  touched 0, and t3 runs unlimited by default, so that means a small surplus-credit charge, not
  throttling.
- Conclusion: CPU is not a constraint on the new box. Memory (about 1 GB peak for all four apps
  in the load test) is what sizes the instance.

## 5. Production server environment (names only, 62 variables)

Production values worth knowing: `NODE_ENV=production`, `PORT=8080`, `ENABLE_RATE_LIMIT=true`,
`REDIS_ENABLED=false`, `FRONTEND_URL=https://powermysport.com`. The load test ran with rate
limiting off, so retest with it on.

Groups: database (`MONGO_*`), auth (`JWT_SECRET`, `AUTH_COOKIE_DOMAIN`, `GOOGLE_CLIENT_*`),
S3 (`AWS_*`, three bucket names), PhonePe (9 variables including callback URL and redirect
base), WhatsApp/Meta (10 `WHATSAPP_*` plus `META_APP_SECRET`), email (`EMAIL_*`), AI and maps
(Anthropic, Gemini, Geoapify, Google Maps), push (`VAPID_*`), `PINGPILOT_TOKEN`,
`REVALIDATE_SECRET`, `BANK_ENCRYPTION_KEY`, `WEB_BOT_AUTH_PRIVATE_KEY`, feature flags.
`NODE_PATH` and `NPM_USE_PRODUCTION` are Beanstalk platform leftovers; do not copy them.

## 6. Elsewhere (from the repo, DNS and env names)

| Where                                | What                                                                                                             |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Vercel                               | hosting for `client`, `admin`, `community`, `client-uat`; DNS zone; env vars baked into builds (`NEXT_PUBLIC_*`) |
| MongoDB Atlas                        | cluster M10, one database `Powermysport` (production)                                                            |
| GoDaddy                              | mail (MX)                                                                                                        |
| PhonePe, Meta WhatsApp, Google OAuth | reached by domain name; callback and redirect URLs use our hostnames                                             |
| GitHub                               | source; no Actions deploy for the server (manual `npm run deploy`)                                               |

## 7. Not known (needs you, cannot be read from AWS)

1. Atlas Network Access list. The Beanstalk instance's outbound address is a dynamic public IP,
   so the list is probably open (0.0.0.0/0) or someone updates it by hand. If it is open, the
   new Elastic IP needs no entry. Check before relying on either.
2. Vercel project environment variables and which Git branch each project deploys.
3. Whether the Vercel account type allows API tokens that the Caddy DNS plugin can use.
