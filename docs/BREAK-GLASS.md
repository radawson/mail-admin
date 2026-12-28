# Break-glass

If Keycloak is down, manage accounts with `psql` against `vmail`. Until iRedAdmin is uninstalled, its web UI can be turned back on as a rollback.

Password hashes must keep the `{SSHA512}` prefix. Disabling a mailbox must also set `forwardings.active = 0` for that address.

Global mail admin comes from the Keycloak client role `mail-admin` on the mail-admin client. Realm role `admin` is not enough.
