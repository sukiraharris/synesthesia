# Synesthesia

Give it one book, film, song or podcast you love. Get back the works in other media that leave the same feeling.

Type a title, choose what you want back, and Claude reads the work's *essence* (feeling, themes, mood, texture) before recommending a match in each medium, with a reason for each pick. "More like this" on any card starts a new trail from that pick.

## Files

```
index.html          the whole site (no build step)
worker/worker.js    tiny API server that keeps your Claude key secret
worker/wrangler.toml
```

## 1. Put the site live on GitHub Pages (5 min)

1. Create a new repo on GitHub called `synesthesia` and upload these files (or `git push` them).
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → `main` / `root` → Save.
3. After a minute it's live at **https://sukiraharris.github.io/synesthesia/**

At this point the site opens and works for **you**: expand "Use your own Claude API key" at the bottom, paste a key from https://console.anthropic.com, and search. The key is stored only in your browser.

## 2. Make it work for everyone (10 min, free)

Visitors shouldn't need a key, and your key must never be in `index.html`. The worker holds it on Cloudflare's side.

```bash
npm install -g wrangler
cd worker
wrangler login                       # opens a browser to sign in to Cloudflare (free account)
wrangler secret put ANTHROPIC_API_KEY  # paste your key when asked
wrangler deploy                      # prints a URL like https://synesthesia.<you>.workers.dev
```

Then open `index.html`, set

```js
const API_URL='https://synesthesia.<you>.workers.dev';
```

commit, and push. The key box disappears and anyone can use the site.

**Protect your bill:** in the Anthropic Console set a monthly spend limit. In Cloudflare you can also add a rate-limiting rule for the worker. The worker only accepts requests from `sukiraharris.github.io` (edit `ALLOWED_ORIGINS` if you add a custom domain).

## Test locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Ideas for v2

- Verify picks against real catalogues (TMDB, Open Library, Spotify) and show real cover art
- Let people save and share a "trail" (book → song → film → …) as a link
- Embeddings over a curated library for non-LLM similarity, with the LLM writing only the "why"
