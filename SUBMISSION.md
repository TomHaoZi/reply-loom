# Reply Loom

Replay an async UI bug, check every reply order and download a regression test that fails before the fix and passes after it.

## Inspiration

A search for “maple” finishes, then the screen switches back to “ma”. By the time a developer tries to reproduce it, the network has changed. Reply Loom isolates the part that matters for this example, the order in which responses update the screen.

## What it does

Send two to six synthetic requests to Search or Preview. Follow the paths, pause at a reply and compare each panel with the latest intent. Change the acceptance rule and replay the same order. Export a Node.js test to repeat the experiment outside the browser.

## How it works

A JavaScript model generates every permutation of a burst of pending replies. The UI draws the chosen order with SVG. The checker records stale writes separately from incorrect final screens. Its strongest rule saves the latest request number for each panel and checks the number again before updating that panel.

## What proved tricky

A query can change and then change back. Matching text lets an older “map” overwrite a newer “map” in three of six orders. A global request number solves that case but can leave an independent preview empty. In the two-panel example that happens in all six orders. Tracking IDs separately fixes both examples.

## Reproduce a two-panel race

Choose **Two panels, six replies**. Search runs map → maple → map while Preview runs lake → river → lake. Both panels can show the right text from the wrong request.

Press the previous-order arrow once. Order 719 arrives as 6 → 5 → 4 → 3 → 1 → 2. Download the test and run `node reply.test.cjs`. With text matching, Search ends on request 1 and Preview on 2. The report identifies both stale writes and exits with a failure. Across 720 orders, 540 end incorrectly and all 720 show at least one stale write.

Choose **Apply fix**, download under a separate filename and rerun. Order 719 now keeps requests 5 and 6. Both counts fall to zero. Each of the two repeated labels has two matching versions. Only one of the four possible pairs of final versions is current in both panels, so 180 orders finish correctly under text matching.

## Evidence and limits

Six model tests and a browser suite passed locally. The suite ran four deliberately failing exports and four corrected exports. The largest model covers 720 response orders. All requests start before the first response and all succeed. The lab cannot determine how often these orders occur in production. A next step would be to model new launches between replies.

## Credits

OpenAI Codex designed and implemented the complete app at the entrant's direction, including code, visual design, synthetic examples, tests, screenshots and documentation. The entrant does not claim manual coding. Codex used the design-taste-frontend skill for visual guidance, Node.js for testing and axe-core for automated accessibility checks and Playwright with headless Chromium for browser verification and screenshots. The browser app uses HTML, CSS, JavaScript, system fonts and original SVG, with no runtime dependencies.
