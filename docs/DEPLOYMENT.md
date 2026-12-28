# Deployment

Build on a separate machine. The mail host gets Node 24, the built tree, and a `.env` file. Ubuntu's packaged Node is too old.

## Databases

Create a `mailadmin` database and role for the app's own tables. Create separate roles for `vmail` and, when mail operations are enabled, `amavisd`, `iredapd`, `fail2ban`, and `sogo`. Do not reuse the `iredadmin` credentials.

```bash
npx prisma migrate deploy
```

Add `mailadmin` to the database list in the nightly Postgres backup script.

## Process

`deploy/start.sh` binds to `127.0.0.1` and loads `.env` with `--env-file`. Put nginx in front on a dedicated hostname that is reachable only from internal networks. Do not serve the app from the public mail vhost.

Use `deploy/nginx-mail-admin.conf` as the nginx site. Terminate TLS on 443, proxy to `127.0.0.1:3020`, and keep the vhost off the WAN HAProxy frontend. Publish the hostname on the LAN HAProxy frontend only, with DNS pointing at that LAN address.

Set `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` to the HTTPS origin. Session cookies are marked Secure when that URL is HTTPS.

The first deploy sets `MAILADMIN_READ_ONLY=true`.

`scripts/deploy.sh` runs tests before the build, keeps the previous `.next` tree, and restores it if the build or restart fails. `scripts/rollback.sh` restores that tree by hand.

## Maintenance

Install timers for `prune-amavisd`, `prune-app`, `purge-mailboxes`, and `status-snapshot`. Run `purge-mailboxes` as the `vmail` user, with `PURGE_DRY_RUN=true` until the old cron lines are switched off.

## Cutover

1. Leave iRedAdmin's three root cron lines running while the new jobs are in dry-run.
2. In one change, comment out those three lines and set `PURGE_DRY_RUN=false`.
3. Remove the iRedAdmin nginx include and stop `iredadmin`.
4. Uninstall iRedAdmin only after an agreed period. Keep the `iredadmin` database as an archive.
