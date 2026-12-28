# Keycloak

Create a confidential client for each mail host.

- Redirect URI: `{NEXTAUTH_URL}/api/auth/callback/keycloak`
- Request the `mailbox` scope when the realm issues that claim.
- Create a client role named `mail-admin` on that client. Assign it only to people who should be global mail admins.

`KEYCLOAK_ADMIN_ROLES` defaults to `mail-admin`. The app reads that role only from the client's `resource_access` entry. A realm role named `admin`, or a generic `roles` claim, does not grant mail admin.

The session stores the Keycloak refresh token and re-reads client roles about every five minutes (`KEYCLOAK_ROLE_REFRESH_SECONDS`). Revoking the client role takes effect on the next refresh, or when the 12-hour session ends. If the refresh fails, the session is treated as signed out.

A domain admin needs an active mailbox whose address is in the `mailbox` claim, and one or more `domain_admins` rows for specific domains. A row with domain `ALL` does not grant global access by itself.

The `mailbox` attribute must be editable only by administrators. On the `ptx` realm, add the attribute and scope before testing domain-admin sign-in.

A signed-in user who has a mailbox claim but no admin rights can open `/self` to change their own password and forwarding. Password changes require the current mailbox password. Forwarding is limited to addresses in the same domain.
