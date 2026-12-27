# Reply Loom

Which reply wins when search results arrive backwards? Edit a burst of requests, replay the screen one response at a time, and turn a failing example into a runnable Node.js regression test.

![Reply Loom showing the oldest result overwriting the newest search](lab-1440.png)

## Trace update · 27 December 2026

The [original submission](https://github.com/TomHaoZi/reply-loom/tree/08bc8b1980275ba35f9da249b0841e193fee5cf5) remains available. This revision separates crossing lines, highlights the current arrival, labels the source panel in mixed traces and marks the steps on a taller scrubber. The model and exported test logic are unchanged.

In headless Chromium, the updated trace for order 719 showed six panel labels at widths of 320, 390, 640, 720 and 1440 CSS pixels. With reduced motion enabled, tapping Previous left no active animations. The 720 × 450 check approximates a 1440 × 900 layout at 200% zoom.

## Try it in a minute

Open **index.html** directly in a modern browser. No build, server, API key or network access is needed.

On narrow screens, **Edit requests & rule** opens the editor. **View replay** returns to the trace.

1. Press **Replay**. The latest search, “maple”, arrives first. The old result “ma” eventually overwrites it.
2. Press the right arrow to wrap to order 1. The screen finishes correctly, but two outdated results flashed first. **Show next failure** jumps to a wrong finish.
3. Choose **Same query, new data**. Request 1 and request 3 both say “map”. Matching strings cannot distinguish their versions.
4. Choose **Two independent panels**. A single global ID leaves Preview empty. Download the test and run `node reply.test.cjs` with Node 22. The report lists the selected order, expected versions and visible versions.
5. Choose **Apply fix**. Use **Undo fix** to compare the same order again, then reapply the fix. Download again under a fresh filename and run it. The latest ID for each panel passes all six orders. Change the exported accept function to try another rule.

[Mobile view](lab-390.png) · [Submission description](SUBMISSION.md)

## Reproduce a two-panel race

Choose **Two panels, six replies**. Search runs map → maple → map while Preview runs lake → river → lake. Both panels can show the right text from the wrong request.

Press the previous-order arrow once. Order 719 arrives as 6 → 5 → 4 → 3 → 1 → 2. Download the test and run `node reply.test.cjs`. With text matching, Search ends on request 1 and Preview on 2. The report identifies both stale writes and exits with a failure. Across 720 orders, 540 end incorrectly and all 720 show at least one stale write.

Choose **Apply fix**, download under a separate filename and rerun. Order 719 now keeps requests 5 and 6. Both counts fall to zero. Each of the two repeated labels has two matching versions. Only one of the four possible pairs of final versions is current in both panels, so 180 orders finish correctly under text matching.

## Model and boundaries

Each row represents a separate version, even for identical labels. All requests launch in row order before any reply arrives. Each succeeds exactly once. Each panel starts empty. A stale write means accepting a version older than that panel's last launch. An incorrect finish means at least one panel is blank or shows the wrong version. A stale write can occur in an otherwise correct finish.

- **model.js** indexes the last launch per panel, enumerates permutations recursively, and replays four filters over each order. For n requests this costs O(n × n!) time and space. Six requests cap the search at 720 orders.
- **ui.js** maintains the selected order and step, draws an SVG path per request, and generates a self-contained test. The export stores the requests and selected order. It evaluates that order first, independently generates every permutation, reuses the first result once, then checks both aggregate counts against zero. Each run starts from empty panels.
- **index.html** and **style.css** provide native controls, a text alternative to the paths and a responsive layout. Use synthetic labels. The page retains edits in memory and includes them in any downloaded test.

Counts describe exhaustive coverage of this finite model. They do not estimate real-world probabilities or certify an application. The test exercises a synchronous decision function. It does not call your backend or inspect actual application code. The model excludes interleaved launches, failures, cancellation, caching, retries and incremental results. The fix assumes only the latest result per panel is wanted.

Query fields allow 24 UTF-16 code units. Blank or invisible-only queries and explicit bidirectional formatting controls are rejected. Ordinary right-to-left text is supported. Downloads contain your synthetic labels. If either JavaScript file fails to load, restore both files alongside index.html and reload.

## Reproduce the checks

Run `node oracle.test.cjs` to independently enumerate orders by insertion and reconstruct each visible panel from the received prefix. The cross-check covers 360 input sets, 66,560 traces and 339,328 intermediate states across all four rules.

Run `node --test model.test.cjs`. Six tests cover transient writes, repeated queries, missing panels, six-request coverage, input validation and all 124 panel assignments for two to six requests.

For the optional browser suite, from this directory on macOS or Linux, with Node 22 and npm installed, run

```sh
npm install --prefix .qa playwright@1.66.1 axe-core@4.14.1
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.qa/browsers"
.qa/node_modules/.bin/playwright install chromium --only-shell
NODE_PATH="$PWD/.qa/node_modules" node browser.test.cjs
NODE_PATH="$PWD/.qa/node_modules" node quality.test.cjs
```

The suite regenerates both PNGs, checks horizontal overflow at 320, 390, 768, 880, 1024 and 1440 pixels, interacts with the real page, and executes the eight generated tests from the built-in examples. Run only on trusted project code. Tested locally with Node 22.23.3 and Playwright 1.66.1 in headless Chromium. The additional quality suite checks ten viewport sizes, performs twelve axe-core accessibility scans, and exercises keyboard navigation, undo, invalid input, two repeated runs of each order-719 export, a custom 720-order download and simulated export failure. Its captures go to .qa/evidence. These checks passed in headless Chromium. Other browser engines and real screen readers remain unverified.

| Scenario and starting rule | Wrong finishes | Orders with stale writes | Wrong finishes after fix |
| --- | ---: | ---: | ---: |
| Search / accept every reply | 4/6 | 6/6 | 0/6 |
| Repeated query / match text | 3/6 | 6/6 | 0/6 |
| Two panels / global ID | 6/6 | 0/6 | 0/6 |
| Two panels, six replies / match text | 540/720 | 720/720 | 0/720 |

## Authorship and tools

Built for Syntax Hacks 2026 during the event window. At the entrant's direction, OpenAI Codex designed and implemented the project, wrote the tests and documentation, and generated the screenshots from the running app. The entrant does not claim to have hand-coded it. Codex used the design-taste-frontend skill for design guidance and tom-industrial-ui for the trace update, Node.js for tests, and axe-core for automated accessibility checks and Playwright with headless Chromium for browser checks and captures. The shipped app uses standard browser APIs, system fonts and original inline SVG. No third-party runtime packages, external assets or starter repository.
