# APEX DROP — Global Multiplayer Server (Cloudflare Workers + Durable Objects)

Auto-scales **32-player public Mass Drop lobbies** (`PUB-1`, `PUB-2`, `PUB-3`...) for viral traffic spikes, plus **private friend rooms** (`?room=CODE`), with automatic bot backfill to 32 riders.

## 2-Minute Deploy (Free Tier)

```bash
cd server
npm install
npx wrangler login
npx wrangler deploy
```

Wrangler will output your live Worker URL (e.g. `https://apex-drop-mp.<your-subdomain>.workers.dev`).

## Connect Your GitHub Pages Game

Option 1 — **Bake it into the production build** (recommended for Twitter launches):
```bash
VITE_MP_URL=https://apex-drop-mp.<your-subdomain>.workers.dev npm run build
git add docs && git commit -m "chore: connect live multiplayer server" && git push
```

Option 2 — **Test immediately via URL param** (no rebuild needed):
`https://colin87-sys.github.io/apex-drop/?room=SHRED1&server=https://apex-drop-mp.<your-subdomain>.workers.dev`
