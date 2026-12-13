# Profile photo preview

## Try the reviewed samples

Use Node 22.13+ and run `npm ci`, `npm test`, then `FSC_LAB=1 npm run build` in a local preview environment with no SITE_URL or branch set. Serve only dist on loopback. Visit `/#profile-lab` or `/it/#profile-lab`. The draft branch feat/report-v2-1 also installs this panel when its build is noindex. A main build excludes the panel, sample files and reviewed observations.

The static preview reads prior observations from the two independent passes recorded in reviewed.json. The language, preference, first choice and visible order of the photos stay local. Choose a different priority or swap sides to check the result. The annotated sample thumbnails show original framing. Resizing your comparison crop does not remeasure these originals. Picking a file dismisses the sample feature and clears its result.

## Optional private bridge

In the approved private workspace only, provision OPENAI_API_KEY outside the repository history through a secret manager, then run `FSC_VISION=enabled node scripts/profile-vision/preview.mjs` after the preview build. Never put a key in the build, a browser or Pages. Open http://127.0.0.1:8185/#profile-lab on the same machine. Keep this listener local. No user input can supply a URL or a photo. A same-origin POST takes a fixed pair ID. For new sample IDs the server makes one blind Responses request per unique synthetic image, validates the observation against a strict schema and checks it against the reviewed consensus. Only corroborated fields survive. Results are reused. Setting store to false does not promise zero retention. A failure leaves the local comparison available.

Use a single private workspace and preserve its ignored .qa/profile-vision/usage.jsonl ledger across runs. The combined trial cap is USD 5 including prior runs and unresolved reservations. Different workspaces cannot share this cap automatically. Disable the bridge after QA. No billing or secret is needed for tests or the hosted replay.

## Evidence

- The historical try.mjs baseline uses five pairs. The second matrix.mjs paired study adds a four-portrait synthetic grid varying mouth opening and head angle, with five contrasts. Run matrix.mjs with no arguments for an offline check of request construction. Paired predictions are experimental controls only.
- blind.mjs reads cached individual observations in forward and reverse sequence. snapshot.mjs reduces the two passes to agreement on visible cues and checksums. Live collection requires explicit private authorization, the environment switch and a live run mode. Avoid repeating paid work.
- spans.json contains measurements on the original synthetic frames from the local browser detector. The value is the absolute horizontal x distance between points 16 and 0, divided by image width. Missing detections remain null. Framing only distinguishes frontal pairs at least 0.10 apart. A visible smile here means visible teeth. Head angle covers front and three-quarter views. Other poses, subtle smiles and personal style require the viewer's judgment.
- Reversing the two displays must preserve the recommended image or the same tie/abstention. Tests cover the ten pairs, four scene choices and five priority settings. Stability does not establish taste, desirability or real-world success.

## Personal comparison in the draft

On the preview homepage choose **Compare two profile photos** or **Confronta due foto profilo**. Direct links are `/#photo-review` and `/it/#photo-review`. Both pickers feed the existing local comparison. Review the full frames locally before any optional sharing. The original photo test still works locally. The English field notes at `/blog/choosing-a-profile-photo/` replay reviewed sample cues and contain a side-by-side account of eight simulated tasks in two rounds.

### Exposure and consent

- The production build omits the personal module, article, fixtures and Worker. The hosted draft has no live AI sending by default. A GET to `/api/photo-review` reports availability without an image. No credential goes into the static build. Keep the private sample harness and its billing ledger separate.
- A pilot would require a separately approved purpose, cost allocation and retention review. Use a dedicated isolated preview environment with access control. Do not bind account-wide or production secrets to arbitrary PR builds. The Worker checks an exact HTTPS preview hostname in `FSC_PILOT_HOST` (hostname only), `FSC_PILOT_MODE=invited-adults-v1`, runtime-only secret `FSC_PILOT_KEY` and a dedicated D1 binding named `PHOTO_INVITES`. Leave all unset for a closed demo. Maintain the external project spend limit and monitor usage separately. Six reservations constrain request count, never dollar cost.
- The database schema in `invites.sql` contains no pixels or feedback. For an approved run issue expiring, independent 32-byte random invitations by a private channel. Store the lowercase SHA-256 hex digest of the 64-character lowercase hex string in token_hash, with expires in Unix seconds. No codes in URLs, logs, or analytics. Disable request payload and header logging. Require adult self-attestation for each pair and only use permitted fixtures during technical QA.
- On confirmation an empty same-origin POST reserves the invitation. A second POST uses a random ticket, valid once for at most 90 seconds, and exactly two binary RGB frames. Each starts with unsigned big-endian 16-bit width and height, each dimension 96–512. The Worker encodes fresh PNGs in memory and submits one frame per request in A, B, B, A order. Only agreed visible cues survive. Ambiguous or multiple subjects stop the comparison. The current private pilot includes closed-mouth smiles and clipped-frame checks. The public sample study used a separate cue definition and its scores cannot validate pilot accuracy.
- The browser applies priorities, never sending preferences. A cancellation invalidates pending output locally. It cannot recall pixels already transmitted. See [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data/) for default safety retention and exceptions. Preserve the English and Italian explanations and recheck them against actual settings before enabling any pilot.
- To end a trial disable the mode, revoke the runtime credential and invalidate invitations. Remove expired rows only after the pilot is disabled, since deleting reservations resets the cap. Check that GET returns disabled and POST is rejected. No trial data should be reused for the next run.

### Reproduce the checks

Use Node 22.13+ or 24 for the in-memory SQLite fixture. Run `npm test`. The fixture executes the Worker SQL with the network stubbed. For the browser, open both preview links at 390 and 1440 CSS px. Choose the bundled portrait-0 and portrait-3 files, check local light, preview the copies, and decline. Confirm no image POST and no request to analytics or advertising endpoints. Test invitation transitions on loopback only with a stub upstream. Change the priority without resending, replace a file while awaiting a reply, clear the dialog and verify no result returns. Compare both production-shaped builds and confirm no extra indexable page, Worker, or pilot assets.
