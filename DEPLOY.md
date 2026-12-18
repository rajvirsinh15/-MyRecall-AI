# MyRecall 6.0 | Invite-only deployment

This package targets one Linux server with Python 3.11+, Docker Engine and the Docker Compose v2 plugin (2.24+). It runs Caddy, FastAPI, PostgreSQL 16 with pgvector and an in-process email reminder worker. Use a dedicated server or VM with ports 80 and 443 available. Managed shared hosting without Docker needs a different setup. Keep one app instance. Verification codes, throttling and registration tickets use process memory.

## Before going online

- Use a dedicated hostname such as recall.example.org. Set its DNS A record to your server's public IPv4 address. Add an AAAA record only if IPv6 works. Allow inbound TCP 80 and 443, restrict SSH to trusted sources and leave PostgreSQL and port 8000 private. Ensure the server can reach SMTP over TLS on port 465. No other proxy should bind these ports. If a website already uses them, integrate with your existing proxy before launching.
- The public setup serves an internet-visible login page. Registration is limited to the exact invited email addresses you enter. The first setup creates an empty database. Existing laptop files, users and passwords are not copied. Start with fictional samples. A database administrator can read stored content. Hosting requires your own server security, monitoring, privacy review and off-site backups.
- Transfer only MyRecall-AI-GitHub.zip, not a working folder with secrets. From Windows, use your server's secure file transfer tool or scp. Replace the example connection details with yours. Verify the SSH host key with your host.

```powershell
scp "$HOME\Downloads\MyRecall-AI-GitHub.zip" deploy@YOUR_SERVER:~/
ssh deploy@YOUR_SERVER
```

## On the server

Use a trusted account with Docker access. The following commands assume an empty target directory.

```bash
umask 077
python3 -m zipfile -e MyRecall-AI-GitHub.zip .
cd MyRecall-AI
docker version
docker compose version
python3 deploy.py setup
python3 deploy.py up
python3 deploy.py admin
python3 deploy.py check
python3 deploy.py status
```

Enter the domain without https:// or any path. A blank domain creates a loopback-only preview at http://127.0.0.1:8787. Enter your SMTP sender and invited emails. Enter a dedicated app password and optional Groq key at the hidden prompts only. Use a unique password for the administrator. Running the admin command again replaces the admin password and revokes admin sessions.

Setup stores credentials as plaintext in private/deployment.json with owner-only permissions on Linux. It supplies them to Docker through environment variables. Root and Docker administrators can inspect them. Protect the host, provider console and backups. Never share this file, Docker inspect output or resolved Compose config. Preserve both generated database passwords. To update invites or rotate mail credentials, edit the protected JSON locally and run the up command again. Removing an invitation does not revoke an existing account. Use Suspend in the admin panel.

Caddy requests HTTPS certificates for the configured domain automatically. Allow time for DNS and certificate issuance. The check command validates Compose and Caddy configuration. Verify HTTPS separately from an external machine. Replace the example domain.

```bash
curl -fsS https://recall.example.org/healthz
curl -I http://recall.example.org/login
```

Expect a JSON status of ok and an HTTP-to-HTTPS redirect. Check the certificate in Chrome. A valid gateway configuration alone does not confirm a live site.

## Acceptance checks

1. Open /login and register with an invited email. Confirm the code arrives and sign in. A different uninvited address should be rejected.
2. Open /admin/login in a separate browser profile. Verify the admin password works, anonymous requests to /api/admin/status are denied and test account suspension revokes the user session.
3. Enable Groq through Settings if configured. Upload the fictional offers in samples/phase5. Use Ask your files to compare only those two offers. The samples are outside the web root.
4. From Settings → Notifications send a test email. Create an email task three minutes ahead and close Chrome. Keep the server running. Server email can run with your laptop off. Browser alerts need an open tab. Native Windows alerts require the original Windows launcher. Linux hosting does not send native Windows alerts.
5. Back up the test database and verify the backup before adding real data.

## Backups

```bash
python3 deploy.py backup
python3 deploy.py verify-backup backups/REPLACE_WITH_ACTUAL_FILENAME.dump
```

Backups contain account hashes, private memories, media and feedback. Active session rows are excluded. Files in backups/ are compressed, not encrypted. Store an encrypted copy off-site. Only verify archives you created and trust. The verification command restores into a randomly named temporary database on the hosted PostgreSQL server, prints counts and removes only that temporary database. Allow enough free space. It never overwrites the live database.

For daily backups, add a cron entry under your Docker user with the actual absolute path. This example runs at 02:15 server time. Set your own retention and disk alerts. No schedule is enabled by default.

```text
15 2 * * * /usr/bin/python3 /home/deploy/MyRecall-6.0/deploy.py backup
```

## Recovery to a fresh server

Use an isolated fresh installation. Do not run these commands on an existing database. Run setup and preserve the new host's credentials. Start only the fresh database. Copy a trusted backup to the directory as recovery.dump. Confirm it is the intended archive and that any pending reminders may send when the app starts. The script below refuses nonempty application schemas.

```bash
python3 deployment/recover.py recovery.dump
python3 deploy.py up
python3 deploy.py admin
```

Use the new server's invitation list to control new registrations. The restored database includes existing registered users, so review accounts before opening the firewall. Keep the old server stopped during cutover to avoid duplicate email reminders.

## Windows and maintenance

The original Windows app can continue to use python accounts.py --gmail on port 8765. The laptop backup command is available in a Phase 6 laptop folder with its original private/postgres.key and the original Docker database running. Browser-only data requires Settings → Export JSON instead.

```powershell
python deploy.py laptop-backup
```

The hosted and laptop Docker projects are distinct. To stop the hosted stack while preserving volumes use python3 deploy.py stop. Back up before replacing code. Never run docker compose down -v on a database you need. Review image and dependency security updates before internet use. This release is intended for an invited pilot. It has no public security audit or high-availability failover.
