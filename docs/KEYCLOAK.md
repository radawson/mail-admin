# Keycloak

Create a confidential client for each mail host.

- Redirect URI: `{NEXTAUTH_URL}/api/auth/callback/keycloak`
- Request the `mailbox` scope when the realm issues that claim.

`KEYCLOAK_ADMIN_ROLES` defaults to `admin,mail_admin`. A user with one of those roles is a global admin.

A domain admin needs an active mailbox whose address is in the `mailbox` claim, and one or more `domain_admins` rows for specific domains. A row with domain `ALL` does not grant global access by itself.

The `mailbox` attribute must be editable only by administrators. On the `ptx` realm, add the attribute and scope before testing domain-admin sign-in.

A signed-in user who has a mailbox claim but no admin rights can open `/self` to change their own password and forwarding.
