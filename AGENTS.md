<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
## AKHIL VERSE architecture
- Use TanStack file routes and a shared platform provider; separate game controllers from platform rewards to keep sessions isolated.
- Cloud Auth owns real accounts; persist player records in Cloud and never import demo passwords.
- Database RPCs own atomic rewards and role enforcement; validate writes in server functions and never trust browser XP or roles.
- Browser-played scores are bounded but not cheat-verified; label them honestly.
- Keep game rule helpers in src/lib/verse and their tests in src/test so scoring and puzzle transfers are independently verifiable.
- External hosting retains the project's managed OAuth broker through a fixed-host redirect entry and a public callback; do not replace the Cloud provider or add static SPA fallbacks, because TanStack Start serves pages and server functions.
- Arcade games are engines in src/components/verse/arcade (one file per game) behind the shared canvas wrapper arcade.tsx; they step at a fixed 1/120 s so physics is frame-rate independent.
- Random game content (Gravity Flip chunks, Color Chaos puzzles, detective cases) is generated in src/lib/verse by seeded pure functions that validate fairness/solvability before use; keep a test in src/test for each generator.
- Puzzle games live in src/components/verse/puzzles (one file plus stylesheet per game); game-only styles stay out of src/styles.css so the platform look is untouched.
- Game artwork lives as real files in public/artwork and is referenced by root-relative /artwork/... paths, so it loads on any host (Vercel included); do not use Lovable CDN asset pointers (/__l5e/ URLs only resolve on Lovable hosting).
