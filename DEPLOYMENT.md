# Render deployment

## Keep uploaded media across deploys

Render's container filesystem is replaced during deploys. Attach a persistent
disk to the web service:

1. In the Render web service settings, add a disk with mount path `/var/data`.
2. Set the service environment variable `UPLOADS_DIR` to `/var/data/uploads`.
3. Deploy the service again.

The container startup script links the site's `uploads/` URL path to that
directory, so existing admin upload paths continue to work. Files already
included in the image are copied to the disk the first time they are absent;
files on the disk are not overwritten on later deploys. The disk must remain
attached to the same service and mount path. Files lost before the disk was
attached cannot be recovered from a new deploy; restore them from a backup.

## Connect the MySQL database

MySQL Workbench is a database client, not a hosted database. A MySQL server
running only on your computer (or `localhost`) cannot be reached by Render.
Provision a MySQL server that allows connections from the Render service, then
use Workbench to connect to that server.

- If your current database is only on your computer, use Workbench's data
  export to create a dump containing its schema and data, then import that dump
  into the hosted database. Keep a backup of the dump.
- For a new empty hosted database, import `database/schema.sql` using Workbench.
  Do not import the sample schema on top of an existing populated database.
- In Render's web service environment settings, set `DB_HOST`, `DB_PORT`,
  `DB_NAME`, `DB_USER`, and `DB_PASSWORD` to the hosted server's connection
  details. Use the exact database name/case shown by the provider. Add
  `DB_SSL_CA` only if the provider requires a CA certificate file available in
  the container.
- Use a dedicated database user with only the required database privileges;
  do not put credentials in the repository. Redeploy after changing variables.

The site's API reads these environment variables at runtime. It does not host
or persist MySQL data inside the Render web container.
