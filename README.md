# MyRecall AI 8.5 for Render and Neon

Standalone cloud beta. Use a new private branch render85. Never copy your laptop private folder or .env into it. No laptop accounts or memories transfer. Keep the existing installation and Docker volume.

## First launch

1. Use an empty Neon database dedicated to this app. Select the production branch, disable pooling and copy only the direct postgresql:// URI. Its role must be able to create tables and the vector extension. The app applies migrations on startup. Do not use a shared database.
2. In Brevo, verify your sender address and enable transactional sending. Create an API key, not an SMTP password. Check free plan eligibility, sender approval and quotas before proceeding. Brevo processes email content including task details. Disable open and click tracking for private messages. If asked to pay or add a card, stop.
3. On Render choose Web Service, branch render85, Docker, Singapore if available, blank root, default Dockerfile and command, Free $0. Use one instance. Set the health check path to /livez. Render provides PORT and RENDER_EXTERNAL_URL automatically. Use the service's default HTTPS address.
4. Enter each variable in the Render dashboard. Keep all values out of Git, screenshots and chat.

| Key | Value |
|---|---|
| DATABASE_URL | Direct Neon URI without quotes or psql command |
| BREVO_API_KEY | Secret API key |
| MAIL_FROM | Verified sender email only |
| ADMIN_BOOTSTRAP_PASSWORD | Unique random password of 20 to 256 characters saved in a password manager |
| MYRECALL_INVITES | Your own email address for the initial registration test |
| GROQ_API_KEY | Optional secret for AI chat |

Leave MYRECALL_SIGNUP unset during testing. Check the footer again for $0 before deploying. If payment is required stop. Use /healthz to check database access. Sign in at /admin with your separate admin password. Remove ADMIN_BOOTSTRAP_PASSWORD from Render after checking admin access. The password hash persists in Neon. Changing this variable later does not reset the password.

## Test before sharing

Register at /login with your invited email, verify the email code and sign in. Test one reminder while awake and one after idle. Check the exact task title, email and Android push on your device. After testing set MYRECALL_SIGNUP to public and redeploy for open signup. Remove that variable to restrict future signups again. Test a second account in another browser and confirm private notes stay separate.

Free instances can sleep. Delivery can be late or missed. While running the app checks queues every 30 seconds, which can keep Neon active. Monitor compute, storage, bandwidth, Groq and email quotas. The server stores pending OTPs in memory. Request a fresh code after restart. The free instance is for a small pilot. Capacity for 100 simultaneous users has not been established. Avoid large uploads on 512 MB. Review privacy disclosures and backups before public use.
