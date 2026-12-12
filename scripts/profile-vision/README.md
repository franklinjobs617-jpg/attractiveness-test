# Profile photo preview

## Try the reviewed samples

Use Node 22+ and run `npm ci`, `npm test`, then `FSC_LAB=1 npm run build` in a local preview environment with no SITE_URL or branch set. Serve only dist on loopback. Visit `/#profile-lab` or `/it/#profile-lab`. The draft branch feat/report-v2-1 also installs this panel when its build is noindex. A main build excludes the panel, sample files and reviewed observations.

The static preview reads prior observations from the two independent passes recorded in reviewed.json. The language, preference, first choice and visible order of the photos stay local. Choose a different priority or swap sides to check the result. The annotated sample thumbnails show original framing. Resizing your comparison crop does not remeasure these originals. Picking a file dismisses the sample feature and clears its result.

## Optional private bridge

In the approved private workspace only, provision OPENAI_API_KEY outside the repository history through a secret manager, then run `FSC_VISION=enabled node scripts/profile-vision/preview.mjs` after the preview build. Never put a key in the build, a browser or Pages. Open http://127.0.0.1:8185/#profile-lab on the same machine. Keep this listener local. No user input can supply a URL or a photo. A same-origin POST takes a fixed pair ID. For new sample IDs the server makes one blind Responses request per unique synthetic image, validates the observation against a strict schema and checks it against the reviewed consensus. Only corroborated fields survive. Results are reused. Setting store to false does not promise zero retention. A failure leaves the local comparison available.

Use a single private workspace and preserve its ignored .qa/profile-vision/usage.jsonl ledger across runs. The combined trial cap is USD 5 including prior runs and unresolved reservations. Different workspaces cannot share this cap automatically. Disable the bridge after QA. No billing or secret is needed for tests or the hosted replay.

## Evidence

- The historical try.mjs baseline uses five pairs. The second matrix.mjs paired study adds a four-portrait synthetic grid varying mouth opening and head angle, with five contrasts. Run matrix.mjs with no arguments for an offline check of request construction. Paired predictions are experimental controls only.
- blind.mjs reads cached individual observations in forward and reverse sequence. snapshot.mjs reduces the two passes to agreement on visible cues and checksums. Live collection requires explicit private authorization, the environment switch and a live run mode. Avoid repeating paid work.
- spans.json contains measurements on the original synthetic frames from the local browser detector. The value is the absolute horizontal x distance between points 16 and 0, divided by image width. Missing detections remain null. Framing only distinguishes frontal pairs at least 0.10 apart. A visible smile here means visible teeth. Head angle covers front and three-quarter views. Other poses, subtle smiles and personal style require the viewer's judgment.
- Reversing the two displays must preserve the recommended image or the same tie/abstention. Tests cover the ten pairs, four scene choices and five priority settings. Stability does not establish taste, desirability or real-world success.
