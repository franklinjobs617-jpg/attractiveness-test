# Face Scorecard · Italian release brief

Research baseline: Semrush Italy desktop, 10 December 2026, and the supplied Top 10 snapshots. Volume is estimated monthly searches. Variants can overlap. Scope: an indexable Italian section in a production build, with a noindex review build for this delivery. The English routes and calculations are the production baseline.

| Route | Query and Italian evidence | Visitor task and finish line |
| --- | --- | --- |
| `/it/` | `test bellezza viso` 590, KD 14. `punteggio bellezza viso` 90, KD 17. | Use a sample or a selfie and interpret three measurements, a range from 1 to 10, and one practical retake. |
| `/it/forma-del-viso/` | `forme del viso` 1,000, KD 13. `come capire la forma del viso` 480, KD 15. | Read the closest profile and evidence from a photo or check the outline manually. |
| `/it/tagli-capelli-viso-tondo/` | `taglio capelli viso tondo` 2,400, KD 23. `viso tondo taglio capelli corti` 2,900, KD 25. | Find short, medium or long examples and take a specific instruction to the stylist. |
| `/it/psl-scale/` | `psl scale` 1,000, KD 16. `psl scale test` 210, KD 9. `scala psl` 90, KD 6. | Estimate a photo or interpret a score, including a decimal comma, through the site’s own 1–8 scale. |

Evidence below is from public page content and controls. Each tool comparison stops at the public input or documented workflow; no competitor upload, result accuracy or timing score is claimed.

| ID | Exact competitor page | Observed entry, evidence, and next action |
| --- | --- | --- |
| S1 | [Vidnoz](https://it.vidnoz.com/test-di-bellezza.html) | Photo picker and examples lead to a score; interface also presents login and credits. |
| S2 | [Test de Belleza](https://testdebelleza.org/it) | Photo and camera entry, followed by promised breakdown and steadier-light advice. |
| S3 | [PicSuit](https://picsuit.com/it/strumenti-gratuiti/test-bellezza-viso/) | Italian scoring page (related search), with photo input and explanation of references. |
| F1 | [YouCam](https://yce.perfectcorp.com/it/use-case/scopri-forma-del-viso) | Combines a photo workflow and instructions to identify a shape manually. |
| F2 | [Douglas](https://www.douglas.it/it/c/make-up/make-up-tips/come-capire-che-forma-del-viso-ho/99200219) | Uses everyday descriptions and measurement steps to identify shape. |
| F3 | [Reversely](https://www.reversely.ai/it/face-shape-detector) | Provides an automated photo workflow and links the result to styling choices. |
| H1 | [Marie Claire](https://www.marieclaire.it/bellezza/capelli/g68126355/tagli-capelli-corti-viso-tondo/) | Short-hair gallery helps readers choose visually and inspect one cut at a time. |
| H2 | [Perfect Corp](https://www.perfectcorp.com/it/consumer/blog/hair/migliori-tagli-di-capelli-per-viso-tondo) | Illustrates bob, fringe and length, then offers a separate try-on workflow. |
| H3 | [Grazia](https://www.grazia.it/bellezza/capelli/viso-tondo-gli-hairstylist-confermano-che-sono-questi-i-5-tagli-che-scolpiscono-i-lineamenti-1002019) | A short list explains the visual effect of each haircut. It gives readers a quick browsing path. |
| P1 | [FreePSL](https://freepsl.com/) | Ranked photo-first tool with a 1–8 score and a category breakdown. |
| P2 | [The Face Report](https://thefacereport.com/tools/psl-score) | Shows the path from photograph through geometry to a range and describes the mapping. |
| P3 | [Maxxing](https://maxxing.me/blog/psl-scale) | Ranked chart and explainer; provides a reference path for people arriving with a score. |

| Evidence | Implementation decision | Candidate acceptance |
| --- | --- | --- |
| S1–S3 | One-step photo and working demo before explanations. Show annotations, sample measurements and a retake comparison. | Select a sample, run a valid photo, force an error and recover, inspect both crops. |
| F1–F3 | One page for the photo result, six shape profiles and manual measurements. Offer a jaw cue when the outline is ambiguous. | Live match, visible evidence, adjustable jaw cue and Italian round-hair destination. |
| H1–H3 | Begin with a visual and jumps by length. Add salon wording, texture advice and a same-face illustration. | Inspect a short cut, compare it with a mid-length option and reach the detector or copy the salon request. |
| P1–P3 | Photo-first studio with adjacent lookup, chart and calculator method. | Photo estimate, `4,5` lookup, invalid input recovery and boundary checks. |
| Broader terms | Keep round as the guide’s primary task. Put general shape terms on the detector; keep PSL rating/score equivalent terms on the PSL page. | One URL per task, headings match outputs and all four Italian pages cross-link where relevant. |

The hair guide is a narrower editorial task than the existing English all-shapes guide. Language alternatives pair only the homepage, face shape detector and PSL tool. The Italian guide links to the broader English guide with an explicit language label. The release evidence records responsive desktop emulation separately from physical hardware and Italian human review.

## Candidate review

Baseline for English production HTML: `8994dcf7f4e8bf54235dba39be1684f9b5112406`. The Italian pages have original copy and use the existing Face Scorecard sample assets and photo engine. The round-face guide adds its own below-jaw silhouette to the same-face comparison. The illustration is a diagram of visual volume, not a measurement of the visitor.

| Route | Task and content | Interaction and technical checks |
| --- | --- | --- |
| `/it/` | Sample and selected-file results, photo warning and retake options, three measurements, and a worked comparison. | The Sofia sample returned 7,5–8,0 on desktop and mobile emulation. A non-image gives Italian recovery guidance. Comparative state and visibility-based completion events were exercised locally. |
| `/it/forma-del-viso/` | Six task-specific portraits, four manual measures, close-shape distinctions, and a link for round profiles. | Maya changes from an oval photo-only match to round with the sample’s rounded-jaw cue. Users can remove the cue, clear the photo, choose a file and reach the Italian haircut guide. |
| `/it/tagli-capelli-viso-tondo/` | Two stylist instructions per length, a same-face volume diagram and a request that can be copied. | The three length links and clipboard work at 1440px and 390px Chromium emulation; the text is readable even when the clipboard is unavailable. |
| `/it/psl-scale/` | Photo estimate, lookup, six bands, a boundary example, weights, and interpretation across scales. | Sofia returned 6,3–6,4. Tested comma and point inputs, 3,9 / 4,0, 8,0, too many decimals, out-of-range, and retry after an invalid file. Sample, lookup and photo completion events are distinct. |

All four routes were visually reviewed at 1440px and 390px. Production-build comparison covered all existing English HTML. The only differences after removing the three Italian footer links were the additional sitemap relationships and Italian routes. The production sitemap has four new locations and three reciprocal alternatives; every Italian route has a self-canonical. In preview, both the HTTP header and page meta indicate noindex and the build has no sitemap. The guide intentionally has no language alternate.

The browser checks exercised a bundled portrait through the normal file input as well as the sample button. They establish functional parity, not scoring accuracy. Camera permission fallback can be simulated; physical camera use, human Italian editorial review, external competitor uploads and GA4 delivery are separate checks. User authorization is required for production publication.
