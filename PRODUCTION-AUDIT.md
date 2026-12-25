# Production refinement audit

The baseline is the published Quantum Core revision `405e7a9`. The reviewed build keeps the five main pages, eight Journal articles, original workflows and résumé file. No dependency changes.

## What changed

- A Journal title could sit directly behind Contact and Menu. A single feathered surface now covers the controls when the header contracts. It uses the existing theme texture, without a backdrop filter. Text and background switch palettes together.
- The hero used to wait for the worker to display anything. The homepage preloads a 23 KB transparent WebP rendered from the same model. It stays in place until a frame is drawn, including the direct WebGL and 2D paths.
- Closed rings previously submitted mesh batches for invisible parts. At 96 segments the assembled view now draws 9 batches and 23,940 triangles per frame, down from 17 and 29,852. At 40 segments it draws 8 and 14,260, down from 16 and 16,668. Vertex array objects cache the instance offsets. Engraved marks use two faces each.
- Bevels, chiplets, pins and bus traces use the existing shader and geometry pipeline. The rings align before separating. Reversals use the same position and ease through zero velocity. After manual selection the model stops submitting frames once settled. Frequent missed frames also lower quality.
- Native scroll timelines now handle background depth where supported. Other browsers retain a passive scroll listener. Removed redundant layer hints and the per-section observer for theme changes. Chrome attributed no forced layout to scripts in the sampled long animation frames. Browser hit testing and layout still take time.
- Deferring the whole Work section introduced a 57–64 ms task in three throttled scroll runs. Dropped that experiment. Individual cards retain their existing deferral. Work now includes short examples linked to specific source lines in all four case studies.

## Measurements

Windows, headless Chrome 159, software rendering allowed. Both revisions used local Python HTTP servers. The phone profile used touch emulation at 390 × 844 with two reported cores and 4× CPU throttling. Desktop was 1366 × 768 at native CPU speed. Network shaping was off. Times are milliseconds unless marked otherwise.

| Median or specified statistic | Desktop main | Desktop review | Phone main | Phone review |
| --- | ---: | ---: | ---: | ---: |
| LCP | 112 | 104 | 394 | 394 |
| First worker draw acknowledgement | 158 | 147 | 550 | 532 |
| Startup layout time | 40 | 41 | 237 | 230 |
| Scroll task time over 4 seconds | 335 | 276 | 833 | 824 |
| Scroll script time | 44 | 36 | 155 | 139 |
| Scroll layout time | 9 | 10 | 21 | 28 |
| Scroll style recalculations | 491 | 480 | 322 | 325 |
| Idle worker submissions per second | 59.5 | 59.9 | 59.0 | 59.9 |
| Peak sampled click across all runs | 64 | 32 | 64 | 96 |
| Maximum observed CLS | 0.00073 | 0 | 0 | 0 |

Startup uses eight fresh browser contexts per revision and profile, alternating order. Each sample ends about 320 ms after the worker acknowledges its first frame. One reviewed desktop load reached 684 ms LCP. One of eight reviewed mobile starts reported a 124 ms long task. The other starts and the baseline reported none.

The remaining rows use three interaction runs per build and profile. Each recorded 2.9 seconds of idle animation, opened the model, selected a step, closed it, toggled the theme twice and scrolled 1,900 px down and back over four seconds. No Long Tasks API entries appeared in these final interaction runs. Median scroll callback rates changed from 59.6 to 58.1/s on desktop and 59.9 to 61.1/s on mobile. Worker submissions and callbacks cannot establish displayed FPS. The highest mobile click increased, and mobile layout cost during scroll also rose.

A separate, instrumented 4× trace showed a long startup frame on both builds. The largest renderer task rose from 159 to 257 ms, including text shaping and two layout passes. Initial layout touched 145 objects on main and 117 on review. The longest GPU process task measured 82 and 96 ms respectively. These single traces include browser startup work and tracing overhead. They do not demonstrate a GPU speedup.

In a separate WebGL timer test, median draw time increased from 0.60 to 0.72 ms despite fewer triangles. Four runs per revision rendered the assembled model at 690 × 690 with 96 segments. Each run warmed up for 20 frames and returned 148–149 valid samples. These figures are medians of run medians. The timer covers direct drawing only. It excludes worker communication, compositing and display. The first reviewed run had an 8.65 ms p95 compared with 1.10–1.85 ms in the subsequent three.

## Scope and limitations

A single pre-change visit to GitHub Pages measured 1,112 ms desktop LCP and 4,724 ms throttled mobile LCP. The latter exceeded 2.5 seconds. Network and cache conditions were uncontrolled. Local timings do not predict public LCP. Click Event Timing samples cannot establish field INP. The release needs field data after deployment to evaluate the 75th percentile targets. Physical phones, battery use, thermal throttling and Safari remain untested.

## Regression results

- Build, lint, strict JS type checks and the Chrome suite passed. The suite exercised 13 pages, 11 widths from 320 to 2560 px, both themes, axe scans, navigation, keyboard controls, links and case details. Both homepage and résumé downloads matched the checked-in PDF byte for byte at 320 and 1366 px. All four new implementation links returned HTTP 200.
- Chrome passed a blocked worker startup, nine rapid toggles, interrupted transitions, idle suspension and restart, stale cache, reduced motion, no JavaScript, WebGL disabled and direct context restoration. A separate injected worker context loss restored the selected stage. A 320 px touch swipe moved the page 102 px without opening the workflow. Pausing and manual stepping also passed at 4×.
- Desktop Edge 159 and Firefox 155 passed smoke checks for the renderer, layer selection, Escape, theme persistence, the compact menu and source examples. These were narrower checks than the Chrome suite.
