# Lakshya Agarwal · Engineering portfolio

[Public site](https://lakshya172.github.io/) · GitHub Pages serves the root of main.
The five main pages, eight Journal articles, 404 page, sitemap and robots file are committed build output. GitHub Pages needs no npm or Python environment.

## Development

Use Python 3.10+, Node 24+ and Chrome. All npm packages are development tools.

```sh
npm ci
npm run build
npm run lint
npm run typecheck
npm test
python -m http.server 4173 --bind 127.0.0.1
```

Open http://127.0.0.1:4173/. Commit source changes and generated files together. The build normalizes line endings, hashes the asset set and updates the versioned URLs in the HTML, stylesheet and background preload. The module graph and worker propagate that revision at runtime. Run the build before previewing edits.
The browser suite starts its own local HTTP server and saves desktop and mobile captures to artifacts/.
It uses Chrome with WebGL enabled and can use Edge via CHROME_CHANNEL=msedge.

## Architecture and content

- tools/build.py renders navigation, home, work, about, journal, resume and footer from shared Python functions. tools/projects.py supplies the case data. Edit those files before rebuilding. Content strings are trusted authored HTML.
- Four case studies include a problem, role, architecture steps, verification and source links. Each step uses native details and summary. The work archive keeps attendance, adityanet and astra fragment URLs.
- tools/journal.py holds the project notes and systems studies. The project keys match the Work section IDs. Each article slug becomes a public HTML filename. Keep existing slugs stable when editing an entry. The browser suite discovers the article URLs from the Journal index.
- Resume content and metrics follow the owner-selected TrackMyTech document. The PDF is published at assets/files/lakshya-agarwal-resume.pdf. Replace that asset and review skills, experience, dates, contact details and case metrics together when updating it.
- [Cartograph PR](https://github.com/Rexy-5097/cartograph/pull/291) describes the CI work. [PratiBimb experiment](https://github.com/Lakshya172/pratibimb/commit/7ebe99f011aadccc0068dba6795c0fc332700660) covers browser memory. [EligiCore](https://github.com/Lakshya172/eligicore) and [Rinky](https://github.com/Lakshya172/rinky-commerce-engine) provide additional implementation context.
- assets/css/site.css defines tokens, responsive layouts and native scrolling. Manrope and IBM Plex Mono are local Latin WOFF2 subsets with licenses in assets/fonts. Shared assets use normal HTTP caching under the Pages cache policy.
- assets/js/site.js handles navigation, theme persistence and lazy loading. The inline theme check in the shared head runs before paint. The dark palette is the default. Theme, background motion and model pause are independent preferences. The compact menu includes the first two. All preferences use local storage where available.
- Quantum Core is a simulated software workflow. Tap the gyroscope or use Explore Quantum Core to separate the rings. Select a stage to inspect it, choose another example, or use Run to replay. Close, Escape and a second tap return to the assembled pose. Reduced motion and pause both allow manual steps. Drag rotates the assembled model. Vertical touch gestures scroll the document.
- assets/js/sculpture.js owns the timeline, input and one visibility-aware scheduler. assets/js/workflow.js contains illustrative steps for the general request and four projects in tools/projects.py order. No requests leave the browser to run a simulation.
- assets/js/gimbal.js produces indexed meshes and instance placements at initialization and quality changes. assets/js/core.js draws the gimbals, rotor, pinions, processor and signals with one WebGL 2 program. The Canvas 2D projection shares its pose and stage timing.
- assets/js/core-worker.js renders in an OffscreenCanvas where available, with one frame in flight. A missing initialization or frame response allows one bounded retry before moving to a fresh direct WebGL canvas. Context loss and sustained low quality use temporary 2D projection until recovery. Without WebGL, 2D remains interactive. Offscreen and hidden pages stop submitting frames. Teardown releases the worker or the direct renderer and listeners.
- Low, balanced, high and ultra use 40, 64, 96 and 128 radial segments. Pixel density is capped at 1.5 and resolution has a per-tier ceiling. Sustained slow frames lower quality before switching to the canvas projection. Recovery requires a longer fast interval.
- assets/preview.jpg is only for social metadata. assets/quantum.webp is a still of the assembled model that covers startup until the first rendered frame. All interaction and animation use live geometry or the Canvas 2D projection.
- The Chrome suite checks both palettes, internal links, responsive menus, details panels, reduced motion, stage selection, reversal, context restoration, pausing, disabled JavaScript, missing WebGL and desktop axe results. Screenshots are in the ignored artifacts directory.

## V6 production refinement

See the [production audit](PRODUCTION-AUDIT.md) for the current before-and-after measurements, limitations and regression coverage. The following sections document earlier releases.

## Initial Quantum Core verification

Chrome on Windows, loopback HTTP, a 1.5 second warm-up and 5.2 second sampling windows. The baseline was the particle renderer on the merged Journal branch. The interactive window includes opening the assembly and closing it during the simulated request.

| Chrome viewport | Baseline idle | Core idle | Core interactive | Interactive p95 submission interval |
| --- | ---: | ---: | ---: | ---: |
| 1366 × 768 | 60.0/s | 60.0/s | 60.0/s | 17.8 ms |
| 390 × 844 with touch emulation | 60.0/s | 59.9/s | 57.6/s | 20.2 ms |

These are worker submissions. Displayed frames depend on the GPU and compositor. The mobile scheduler deliberately yields time for touch and scrolling. Peak sampled click durations were 56 ms and 32 ms respectively. The desktop run recorded one 73 ms startup task. Neither run recorded a long task during interaction.

A separate stress check with 4× CPU throttling, two reported cores, mobile touch and the regression suite running concurrently reached 184 ms for a click and 69 ms for an interaction task. It also recorded two startup tasks of 235 ms and 88 ms. These local runs cannot establish field INP, battery usage or sustained performance. Safari, physical phones and Mac hardware remain unverified.

The Edge touch check exercised native swiping, interrupted reassembly, dark and light accessibility scans, project selection and offscreen suspension. The Chrome suite also checks direct WebGL context restoration and the 2D fallback. To reproduce the interactive path, open the model, let the five stages run, select a stage manually, change the example and press Escape during a transition.

## V4 surface and engineering diagrams

The only external visual study was Eloqwnt. Browser inspection showed image-based drift with fine overlay grain. The portfolio uses original height-field shading, generated independently. Desktop uses two WebP light maps, a grain plane and a reading shadow. Both themes have distinct base maps. Below 741 pixels a single precomposed relief follows native scrolling, leaving continuous motion to the hero. This avoids repeated full-screen blending on phones. The header pause control stops background motion and section entrances. The sculpture has separate playback controls. Reduced motion covers both.

The retained WebGL worker draws the sculpture. Pointer and scroll inputs share one pending material update, independent of the visible-only sculpture loop. IntersectionObserver triggers one perspective entrance per section. The page never intercepts wheel or touch scroll. tools/systems.py generates responsive inline SVG diagrams with native radio groups. Arrow keys select cases. Explanatory text describes the selected state without requiring the visual.

### V3 versus V4

Two fresh mobile Lighthouse runs per revision on headless Chrome, Windows, same local Python server and simulated throttling. V3 was exported from feature/portfolio-v3 at 649f7d9. These are lab samples. The new page transfers more data and total blocking time increased despite similar load times.

| Measure | V3 | V4 |
| --- | --- | --- |
| Performance | 100 / 100 | 99 / 100 |
| Accessibility, best practices, SEO | 100 throughout | 100 throughout |
| Largest contentful paint | 973 / 906 ms | 986 / 993 ms |
| Cumulative layout shift | 0 / 0 | 0 / 0 |
| Total blocking time | 0 / 36 ms | 121 / 60 ms |
| Transfer | 89,462 B | 145,892 B |

Early versions scored 75 and 73. Removing the animated material for an isolation test restored 100. Replacing the mobile compositing stack with a single shaded field and displaying the hero heading immediately provided the final results. A separate WebGL2 timer query around drawArrays in direct-render Chrome measured a median of 0.352 ms over 235 samples. This excludes composition, worker communication and display latency. The browser was launched with software fallback allowed. These numbers cannot predict physical phone performance.

## V3 lab comparison

Chrome on Windows, Python loopback server, one simulated mobile Lighthouse 13.9.1 run per revision. All four scores stayed at 100. CLS and total blocking time stayed at zero. No new runtime packages. Lighthouse still flagged unminified CSS and local caching.

| Measurement | Main 17c793a | V3 |
| --- | ---: | ---: |
| Largest contentful paint | 1565 ms | 904 ms |
| Transfer | 81,020 B | 87,694 B |
| Button geometry reads | 41 | 1 |
| Style recalculations desktop / mobile | 226 / 239 | 123 / 123 |
| Peak click duration desktop / mobile | 56 / 112 ms | 56 / 96 ms |
| Total task time desktop / mobile | 566 / 2843 ms | 606 / 2628 ms |
| Median Work navigation to visible summary | 161 ms | 127 ms |

DevTools Protocol samples covered four theme changes, 96 scroll steps and either a 40-move pointer sweep at 1366 × 768 or four menu taps at 390 × 844 with 4× CPU throttling and two reported cores. The button now measures once on entry and moves only its arrow. Removing scroll timelines and page snapshots reduces style work during navigation. Four navigation cycles include automation overhead. Main JS heap after forced collection settled near 1.20 MB in both runs. Event Timing samples cannot establish field INP. V3 adds 49 home DOM elements. Long tasks included one desktop event of 57 ms and two simulated mobile events of 59 and 54 ms, compared with one desktop event of 60 ms and none on mobile before.

Five-second samples counted 59.8 high and 60.2 low worker submissions per second. A 30-second sample reached Ultra and averaged 59.8 submissions per second. All stopped offscreen. Actual displayed FPS depends on the GPU. Direct WebGL recovered after simulated context loss. Chrome checks covered 320–2560 CSS pixels. Firefox and Edge passed form switching and theme persistence. Physical devices, Safari and long-term thermal behavior remain untested.

The owner brief supplements the selected resume for PratiBimb mutation counts. See the team’s [operator report](https://github.com/ronitsaha11/pratibimb/blob/HEAD/agentos/registry/model-registry.md) and [input comparison](https://github.com/ronitsaha11/pratibimb/blob/HEAD/artifacts/experiments/W1-QG03a-t1-production-robustness/decision.md).

## Earlier graphics revision measurements

Local mobile Lighthouse 13.9.1, default simulated throttling, headless Chrome on Windows, both revisions via Python HTTP server on loopback. One comparison run per build. Use the root URL with fresh browser profiles. These are lab measurements and individual runs vary.

| Metric | Copper 0e6bf7b | Blue particles |
| --- | ---: | ---: |
| Performance | 99 | 100 |
| Accessibility / SEO / Best practices | 100 / 100 / 100 | 100 / 100 / 100 |
| LCP | 1.76 s | 1.56 s |
| CLS | 0.0611 | 0 |
| Total blocking time | 0 ms | 9 ms |
| Transfer | 173,267 B | 80,531 B |

Five-second Chrome worker samples at 1440 x 960 counted 57.6 submitted frames/s on high and 59.0 on low with two reported cores and 4x CPU throttling. These count submissions, not displayed GPU frames. Main-thread script time was 48 ms and 227 ms respectively. After forced collection the main JS heap moved from 2.32 to 2.32 MB and 2.08 to 2.30 MB. Neither sample submitted frames during the subsequent offscreen second. A synthetic 32 ms worker message delay exercised high to balanced to low. Direct GL loss and restoration were tested separately.

Desktop Chrome checks covered 320, 390, 820, 1280, 1440 and 2560 CSS pixels. Firefox and Edge smoke checks covered form switching and theme persistence on navigation. Safari and physical devices, field INP, battery, thermal behavior, GPU memory and long-session stability remain unverified.

## Release

Review a feature branch through a pull request. Merging into main triggers the existing Pages deployment.
