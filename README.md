# Question Range Updater

Tampermonkey userscript for AMBOSS and UWorld. It adds compact, source-labeled adult reference ranges beside lab values in question stems and tables, with low/high flags (blue = within range, amber = low, red = high).

## Install (once)

Open this link with Tampermonkey installed and click Install:

https://raw.githubusercontent.com/albaniandoktor-coder/question-range-updater/main/amboss-uworld-reference-ranges.user.js

## Updating

Edit `amboss-uworld-reference-ranges.user.js`, raise `@version` in its header, and push to `main`. Tampermonkey checks for updates on its own (Dashboard > Settings > Script update interval), or use "Check for userscript updates".

## Notes

- Course ranges keep their original source labels. Added Step 1 ranges are tagged with their source in each badge's hover text; confirm against your First Aid edition.
- Vitals ranges are off by default (Tampermonkey menu: Toggle vitals ranges).
- No network requests.
