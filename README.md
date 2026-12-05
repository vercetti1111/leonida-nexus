# NEXUS — Leonida Stories
Public emergency services directory and restricted personnel portal. Supabase schema already installed in zskqukktwpotadqgflkc. No FiveM integration. Department names are roleplay proposals.
## Deploy
Connect this repository to Cloudflare Workers Builds; deploy command: npx wrangler deploy. Set DISCORD_GUILD_ID to your server ID in Worker variables. Public app ID and verification key are configured. Never commit credentials.
## OAuth
In Discord OAuth2 add https://zskqukktwpotadqgflkc.supabase.co/auth/v1/callback. In Supabase Authentication enable Discord with application ID and a newly rotated client secret. Set Site URL and allowed redirects to the deployed Worker URL.
## Discord commands
Set interaction endpoint to https://YOUR-WORKER/api/discord/interactions. Install bot with applications.commands scope. Run node scripts/register-discord.mjs with DISCORD_GUILD_ID and DISCORD_BOT_TOKEN in local environment. Do not commit bot token.
## Limitations
Read-only approved memberships, no automatic guild verification or role sync yet. Browser SDK loaded from pinned esm.sh URL; bundle before production. Deployment and live authentication not tested.

Deployment check: Discord endpoint diagnostics rollout, 2026-12-05.
