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


## NEXUS Mail (v0.4)
Internal mail uses approved LHP personnel memberships and automatically generated first.last@lhp.gov addresses. Name collisions receive a numeric suffix. Email chains and messages are restricted by participant-level database RLS; attachments are stored in the private nexus-mail bucket. No real SMTP delivery. New email and reply bodies support basic Discord-compatible Markdown. The first release is one recipient per thread.

### Enable private Discord thread delivery
1. Create a normal text channel in guild 1514843671437119498, not a forum channel. Grant active LHP personnel View Channel and Read Message History. Restrict private-thread creation to the bot; authorised moderators with Manage Threads can also view private threads.
2. Grant NEXUS View Channel, Read Message History, Create Private Threads, Send Messages in Threads, Send Messages, Embed Links and Manage Threads as appropriate for the channel.
3. Set DISCORD_MAIL_CHANNEL_ID to the channel ID (Wrangler vars, or a Cloudflare secret to preserve it across deploys). Existing DISCORD_BOT_TOKEN remains a Cloudflare secret.
4. Create a dedicated Supabase server-side secret API key and save it in Cloudflare as SUPABASE_SECRET_KEY. Never commit it or expose it to the browser. It is a privileged database key.
5. Deploy. Test with two approved LHP personnel accounts who are both members of the Discord server.

Each website email is saved before Discord delivery is attempted. The Worker validates the authenticated sender, active department membership, Discord guild membership, channel type and private thread mapping. It posts into one private thread per email conversation and disables mention parsing. Failed Discord deliveries can be retried by the original sender. Attachments remain in private Supabase Storage; Discord messages link to the authenticated website. Discord-side replies are not imported in this version. To keep conversations complete, users should reply through the website, not directly in Discord. Discord copies are subject to Discord moderator access and retention and are not automatically deleted when a website membership is deactivated.

The schema has been installed on the NEXUS Supabase project. The live Discord delivery flow requires channel configuration and the server-side key before it can be tested.
