# Netlify custom headers (as read)

**Sources (read 2026-12-11):**
- https://docs.netlify.com/manage/routing/headers/

Labels: **Official** = from the source above · **Measured** = we ran it (command named) · **Project rule** = BoardSnap decision · **Open** = still to check.

## Official
- Headers go in a `_headers` file in the publish directory or in `[[headers]]` tables in `netlify.toml` (`for` = path pattern, `[headers.values]`).
- Paths may use the wildcard `*` and placeholders such as `:name`.
- Headers you **cannot** override include `Content-Encoding` and `Content-Length`. `Content-Type` and `Cache-Control` can be set.
- Multi-value headers: written as a multi-line string in `netlify.toml`, merged into one header.
- Headers apply only to files Netlify serves itself, not to proxied content or functions.

## Open
The page does **not** say how several matching `[[headers]]` rules combine (e.g. `/*` and `/js/vendor/*` both setting `Cache-Control`). `examples/header-rules.mjs` models "all matching rules apply, later wins" and is marked as an assumption until checked on the live site with `examples/check-live.sh`.
