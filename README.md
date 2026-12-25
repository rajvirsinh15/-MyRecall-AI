# MyRecall AI

Save notes, ask questions about your documents and turn plans into reminders. MyRecall includes a calendar, recurring tasks and a separate admin dashboard for account management.

## Choose how to run it

| Goal | What you need | Start here |
| --- | --- | --- |
| Use an existing Render deployment | Your service URL and account | [Open the live app](#open-the-live-app) |
| Try the app without an account | A folder containing `run.py` and Python 3.11 or 3.12 | [Local demo](#local-demo) |
| Use accounts on Windows | A folder containing `accounts.py`, Python and Docker Desktop | [Local accounts](#local-accounts) |
| Host a new site | The Render edition, Neon and Brevo | [Deploy on Render](#deploy-on-render) |

**Check which files you have.** The 9.1 release ZIP contains both `Windows-Local` and `Render-Cloud`. A checkout of the cloud branch may contain only the contents of `Render-Cloud`. If you see `hosted.py` but no `run.py`, use the Render instructions or ask the maintainer for the Windows-Local edition.

## Open the live app

Open the [Render dashboard](https://dashboard.render.com/), select your web service and open its HTTPS address. Add `/login` to sign in. Bookmark that page for next time. Other users only need the login link and permission to register.

You can turn off your laptop while Render hosts the service. A sleeping free instance may take time to wake up. Background reminders may arrive late or be missed.

## Local demo

1. Install [Python 3.11 or 3.12](https://www.python.org/downloads/windows/). Enable the option to add Python to PATH during installation.
2. Extract the release ZIP. Open the folder containing `run.py` in File Explorer. Type `powershell` in the address bar and press Enter.
3. Run the following command.

```powershell
python run.py
```

4. Press Enter at the optional Groq prompt for local search. Open [MyRecall](http://127.0.0.1:8765/) if the browser does not open automatically.
5. Save “My car needs repairs on Friday.” Start a new chat and ask “When does my car need repairs?” Check the source and date.

**Next time**, run the same command from that folder and use the same browser profile. Keep PowerShell open while using the app. Press Ctrl+C to stop it. This mode saves data in the browser. Use **Settings & backup → Export JSON** before clearing site data or switching computers.

## Local accounts

Install Python as above. Start [Docker Desktop](https://www.docker.com/products/docker-desktop/) with Linux containers and wait for the engine to be ready. Stop the demo first. Both modes use port 8765.

In the folder containing `accounts.py`, open PowerShell and run the following command.

```powershell
python accounts.py --gmail
```

Allow internet access for first-run dependencies. Create a separate admin password when prompted. For email verification, enter your Gmail sender address and a [Google app password](https://support.google.com/accounts/answer/185833). Keep your regular Gmail password private. Skip the optional Groq key if you prefer local answers.

Open [User login](http://127.0.0.1:8765/login) to register and verify your email. Administrators use [Admin login](http://127.0.0.1:8765/admin/login).

**Next time**, start Docker Desktop and run the same command from the original folder. Keep the Docker volume and `private/postgres.key`. While the database is running, use `python deploy.py laptop-backup` in a second terminal in that folder to create a backup. Store backups privately.

Browser data, local accounts and hosted accounts are separate. Switching modes does not transfer your memories.

## Deploy on Render

### 1. Prepare the source

Use a private repository for the cloud edition. For an existing project, copy its HTTPS clone URL from **GitHub → Code** and run the following in PowerShell with [Git](https://git-scm.com/downloads) installed.

```powershell
$repo = Read-Host "Paste the GitHub HTTPS clone URL"
git clone --branch render85 --single-branch $repo MyRecall-Cloud
Set-Location MyRecall-Cloud
```

For a new repository, put the contents of `Render-Cloud` at the root of the deployment branch. Include the Dockerfile and ignore files. Keep the Windows installation, private files, database exports and secrets out of Git.

### 2. Configure the services

1. In [Neon](https://neon.tech/), create a dedicated empty PostgreSQL database. Turn off connection pooling and copy the direct connection URI. The role must be able to create tables and enable the vector extension. Migrations run on startup.
2. In [Brevo](https://www.brevo.com/), verify a sender, enable transactional email and create an API key. Emails can contain task details. Disable tracking for private messages.
3. In [Render](https://dashboard.render.com/), create a Web Service connected to the deployment branch, typically `render85`. Choose Docker and one instance. Leave Root Directory blank when the Dockerfile and hosted.py are at the repository root. If both are inside `Render-Cloud`, set that folder as Root Directory. Keep the default Docker command and set the health check path to `/livez`. Check costs and quotas before deploying.

### 3. Set environment variables

Enter these in the Render service's **Environment** settings. Render supplies `PORT` and `RENDER_EXTERNAL_URL`. Use the default Render HTTPS address.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Direct Neon URI beginning with `postgresql://` without quotes or a psql command |
| `BREVO_API_KEY` | Brevo transactional API key |
| `MAIL_FROM` | Verified sender email address |
| `ADMIN_BOOTSTRAP_PASSWORD` | Random password of 20–256 characters for first launch. Save it in a password manager. |
| `MYRECALL_INVITES` | Comma-separated email addresses allowed to register. Start with your own. |
| `GROQ_API_KEY` | Optional key for AI-generated answers |

### 4. Verify access

- Deploy and wait for **Live**. Check `/livez` for the server and `/healthz` for database access.
- Sign in at `/admin/login`. Once verified, remove `ADMIN_BOOTSTRAP_PASSWORD` from Render. The password hash stays in Neon. Changing the bootstrap value later will not reset it.
- At `/login`, register an invited email, verify the code, save a note and test a reminder. After a restart, request a fresh code.
- Leave `MYRECALL_SIGNUP` unset for invite-only registration. Set it to `public` and redeploy only when ready for open registration. Test account separation and review backups, quotas and privacy first.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Python cannot find run.py | Run `Get-ChildItem` in PowerShell and check that the launcher is in this folder. |
| Port 8765 is busy | Stop the other launcher with Ctrl+C before starting a new one. |
| Old interface after deployment | Check the deployed commit in Render, close old tabs and press Ctrl+Shift+R. |
| Verification email missing | Check invite settings, spam, sender verification and email quotas. Request a new code after a restart. |
| Database connection fails | Check the direct Neon hostname. A hostname containing `-pooler.` will be rejected. |

Never commit API keys, passwords, `.env` files, the `private` directory or user backups. If you enable external AI or email services, review what information they receive before entering sensitive data.
