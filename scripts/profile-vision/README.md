# Profile photo vision trial

Run this isolated CLI with Node.js 22+ and Python 3 with Pillow. GitHub and Cloudflare Pages previews do not run it.

- Dry run: `node scripts/profile-vision/try.mjs`. The CLI decodes and re-encodes fixed synthetic examples locally, validates dimensions and prints fixture hashes and the schema. It makes zero requests.
- Live smoke test: `node scripts/profile-vision/try.mjs --live`. Run only inside the approved private project environment with `OPENAI_API_KEY` provisioned through secure configuration. It sends one consented synthetic pair. Personal photos, file arguments and URLs are outside the CLI inputs.
- Matrix: `node scripts/profile-vision/try.mjs --matrix`. Five ready pairs × two scenarios × two orders. A paired change in pose or smile on the same generated person still needs an approved fixture. The other pairs cover digital lighting, background, crop, identical images and insufficient evidence.
- Review `.qa/profile-vision/usage.jsonl` privately. It records attempt reservations, order, elapsed time, API status, token counts, cost and output. Each response still needs human verification against both photos. Use the inverse A/B mapping for order consistency and keep the site’s self-assessment flow as the comparison baseline.
- The trial sends a two-image Responses API payload with `store: false`, one fixed schema, no tools, no retry and no key in any logged field. The app reserves $0.05 per attempt and stops by 24 attempts or $5, whichever comes first. It stops on failure without a usage receipt and carries the reservation forward. A new ledger is not a reason to restart a stopped trial. The trial has no connection to the report, photo picker, CMP or GA4.

The cost calculation uses the OpenAI pricing for GPT-5.4 mini, $0.75 standard input, $0.075 cached input, and $4.50 output per million tokens. A completed dry run corresponds to $0 billed. Review actual usage fields after a live call. [Model pricing](https://developers.openai.com/api/docs/models/gpt-5.4-mini) · [Retention and controls](https://developers.openai.com/api/docs/guides/your-data)
