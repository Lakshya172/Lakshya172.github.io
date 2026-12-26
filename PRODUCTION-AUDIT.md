# Portfolio V6 production audit

The comparison starts at `a6d7572`, the merge of PR #7. The public page and the local export had the same entry revision, `738f7881ed47`. I reviewed PRs #1–7, the release notes, browser tests, page generator, CSS, observer callbacks and both rendering paths. No repository AGENTS.md was present. The candidate is a static GitHub Pages build on `fix/final-production-optimization`.

All 13 original main content blocks and the PDF matched the baseline byte for byte. Work retains the implementation examples and diagrams, with no additional project imagery or dependencies. The model occupies the same hero space, with a smaller fit in short landscape windows. The matte texture, typography and both palettes are unchanged.

## Defects and decisions in priority order

| Priority | Finding and cause | Change and verification |
| --- | --- | --- |
| High | A silent worker left no usable renderer. A missing acknowledgement held the in-flight flag indefinitely. | Guard initialization for 3.5 s and frames for 1.8 s. Retry once, then use a fresh direct WebGL canvas. Ignore callbacks from superseded workers and terminate them on teardown. Test both timeouts and a successful retry. |
| High | Explicit worker failure sent WebGL-capable hardware straight to 2D. A slowdown could permanently demote a healthy device. | Try direct WebGL before permanent fallback. Keep 2D interactive during context loss and sustained overload. Restore on the context event, replace a lost context after 4.5 s and retry GL after a 15 s performance cooldown. Exclude pauses, hidden tabs, deliberate 30 Hz intervals and large scheduler gaps from quality decisions. |
| High | Pausing before separation finished froze travel before the layer controls could appear. | Keep mechanical travel independent from simulation time. Let the assembly finish, preserve manual stepping and reverse from the current position. Test pause, Escape, 31 rapid toggles, all five simulations and theme changes. |
| High | A partial deployment could mix a new entry script, old nested modules and old CSS. | Generate a shared asset revision. Carry the query through dynamic imports, workers, CSS URLs and preloads across the 13 pages and the new 404. Verify versioned requests and repeated loads with stale URLs intercepted. |
| Medium | Updating the workflow on pointer release forced hit testing against a changed layout before click dispatch. | Activate on native click after validating tap distance and pointer identity. Isolate the caption and defer absolute overlays until ready. Preserve horizontal drag, native vertical scroll and pinch zoom. |
| Medium | Startup included hidden navigation layout and offscreen project text and graphics. Deferring every diagram shifted the cost into the first swipe. | Skip closed menu layout. Defer the last two projects’ inner layouts independently on small screens. In the 2.05 s isolation sweep, median scroll layout was 35 ms with all four deferred and 13 ms with the final two deferred. |
| Medium | Repeatedly shading rear faces wasted GPU work. Mixed triangle winding made global culling unsafe. | Correct outward winding, cull only solid batches and preserve two-sided screw seats and etched surfaces. Verify winding at 40, 64, 96 and 128 segments. Refine axial alignment, lighting, signal contrast and the fallback processor. |
| Medium | Header controls disappeared in compact mode. Focus could land on hidden controls, state reset across loads and short screens clipped the workflow. | Expose the same actions in the compact menu, restore focus, persist background and model settings separately, allow menu scrolling and reserve header space in landscape. Check 568 × 320, 844 × 390 and 2× CSS magnification. |
| Medium | Section entrances used a single flat timing curve across device classes. | Keep native scrolling, the matte scroll timeline and one-shot perspective entrances. Stagger selected visuals by 45 ms and reduce translation on constrained devices. Respect reduced motion and background pause. Keep the 60 Hz model budget on faster panels. |
| Low | Missing discovery files, structured data and custom error handling. | Generate sitemap, robots, canonical links, social tags, Person and Article JSON-LD and a noindex 404 with root-relative assets. Validate all 13 published URLs and a nested missing path. |

## Lab conditions

One pre-change GitHub Pages visit measured 988 ms desktop LCP and 644 ms on the 4× touch profile. Peak sampled clicks were 32 and 88 ms. The mobile visit recorded a 55 ms startup task. This observation used an uncontrolled connection. The candidate has not been deployed.

The comparison uses local Python servers on Windows and headless Chrome 159. Each paired run alternates order. Desktop uses 1366 × 768. Touch uses 390 × 844 with two reported cores. The slow profile adds 120 ms latency and 200,000 B/s down at 2× CPU throttling. The 6× profile reports four cores and 1 GB of memory to test low-memory selection. This does not reproduce physical memory pressure.

Fresh desktop and 4× touch results use three runs per revision. Warm cache, slow connection and 6× use two per revision. The warm loads revisit the site in the same browser context. Measurements start at navigation, wait for a worker draw acknowledgement and allow 450 ms to settle. They then toggle both themes, sample idle animation for 1.45 seconds, open the model, choose a stage, close it and scroll 1,900 CSS pixels down and back over four seconds.

## Results

Each cell reads main → V6. Timings are milliseconds. Load and main-thread measurements are medians. Click p95 uses all recorded clicks per profile. With 10–15 events the nearest-rank p95 equals the maximum. Open delay is the median wait for the model click handler. It excludes the wait for paint.

| Profile | LCP | First worker ack | Startup task time | Startup layout | Open delay | Click p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | 236 → 272 | 342.4 → 446.2 | 299 → 354 | 123 → 147 | 14 → 3 | 56 → 64 |
| Touch 4× | 660 → 632 | 971.1 → 907.3 | 1,024 → 951 | 420 → 378 | 60 → 26 | 104 → 96 |
| Warm 4× | 222 → 198 | 440.1 → 429.6 | 441 → 422.5 | 46.5 → 37.5 | 70.5 → 27 | 112 → 120 |
| Slow link 2× | 1,132 → 1,280 | 1,922.8 → 1,515.5 | 504.5 → 472.5 | 169 → 161 | 38 → 19 | 56 → 56 |
| Low memory 6× | 780 → 818 | 1,452.8 → 1,580.3 | 1,500 → 1,670.5 | 556 → 580 | 135 → 46.5 | 184 → 144 |

| Profile | 4 s scroll task time | Scroll layout | Scroll callback p95 | Idle submission p95 | Scroll gaps >25 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Desktop | 576 → 625 | 22 → 23 | 17.1 → 17.2 | 17.3 → 17.4 | 3 → 4 |
| Touch 4× | 1,431 → 1,661 | 53 → 32 | 16.8 → 16.8 | 17.5 → 17.7 | 10 → 13 |
| Warm 4× | 1,590 → 1,640.5 | 56.5 → 35 | 16.8 → 16.9 | 17.7 → 18.1 | 10 → 4 |
| Slow link 2× | 726 → 638 | 21.5 → 13 | 16.8 → 16.8 | 17.4 → 17.1 | 4 → 0 |
| Low memory 6× | 1,974.5 → 2,491.5 | 84.5 → 49.5 | 16.8 → 16.8 | 17.8 → 17.6 | 5 → 6 |

| Profile | Max CLS | Boot long tasks | Peak long task | Boot blocking | Transfer kB | JS heap MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | 0.0000 → 0.0019 | 0 → 4 | 0 → 100 | 0 → 50 | 193.7 → 200.7 | 4.3 → 4.2 |
| Touch 4× | 0.0000 → 0.0000 | 4 → 2 | 87 → 62 | 7 → 4 | 234.1 → 241.1 | 4.2 → 4.2 |
| Warm 4× | 0.0000 → 0.0000 | 1 → 1 | 58 → 51 | 4 → 0.5 | 0 → 0 | 5.7 → 5.7 |
| Slow link 2× | 0.0000 → 0.0000 | 0 → 0 | 0 → 0 | 0 → 0 | 234.1 → 241.1 | 4.2 → 4.2 |
| Low memory 6× | 0.0000 → 0.0000 | 2 → 3 | 159 → 126 | 96.5 → 49.5 | 234.1 → 241.1 | 4.2 → 4.2 |

Blocking is the median sum of observed startup task time above 50 ms per task. This window is a diagnostic proxy for total blocking time. Lighthouse uses its own window. Long-task counts and callback gaps sum across runs. A zero peak means no task reached the Long Tasks API threshold. Heap is the page JS heap after scrolling, exclusive of workers and GPU allocations. Transfer uses page Resource Timing through startup and excludes requests invisible to the page. The idle column times messages to the worker. It cannot establish displayed frame rate. CLS is the maximum sum of unexpected shifts observed per run.

### What improved and what remains

- On the cold 4× touch profile, median opening input delay fell from 60 to 26 ms. The peak sampled click fell from 104 to 96 ms. Scroll layout dropped from 53 to 32 ms. Total scroll task time rose from 1,431 to 1,661 ms, so the improvement is specific to layout. Two V6 startup tasks of 54 and 62 ms remained.
- On the 6× low-memory profile, the peak click fell from 184 to 144 ms and scroll layout fell from 84.5 to 49.5 ms. Main-thread work increased. The warm 4× peak click rose from 112 to 120 ms. Theme switching was still a source of long tasks in the most constrained profile.
- Desktop had four observed V6 startup tasks from 67 to 100 ms across three runs, versus none on main. Median LCP rose by 36 ms and peak click by 8 ms. The slow-network worker acknowledged sooner while median LCP moved from 1,132 to 1,280 ms. The first desktop baseline load was an outlier at 1,048 ms. All runs are included.
- The trace with the longest V6 mobile task included two browser layout passes of about 212 and 118 ms. Native scrolling and interaction remain usable, but the results do not establish stutter-free rendering. Recheck cold startup, theme paints and long frame tails on actual devices before making broad performance claims.


## Browser traces and GPU timing

Chrome DevTools traces covered startup, opening, closing and a 2,400 px scroll down and back. The event counters below are browser trace signals. They can include multiple frame producers. They cannot establish how many frames a physical display presented.

| Trace | DrawFrame | DroppedFrame | Peak renderer task | Peak layout |
| --- | ---: | ---: | ---: | ---: |
| desktop-before | 581 | 61 | 80.4 ms | 79.0 ms |
| desktop-v6 | 572 | 2 | 52.6 ms | 41.2 ms |
| mobile-before | 364 | 17 | 365.3 ms | 201.0 ms |
| mobile-v6 | 362 | 11 | 378.1 ms | 211.6 ms |

A separate GPU test rendered the assembled, 96-segment model into a 690 × 690 WebGL2 canvas. Each revision had four runs with 20 warm-up frames and 149 timer results per run. Median run medians improved from **1.06 to 0.85 ms**. The median run p95 increased from **1.26 to 16.34 ms**. The elevated tail appeared in three V6 runs and one baseline run. This test excludes page compositing, worker messages and monitor presentation. A second check interleaved one draw per revision per frame, swapping draw order each frame across two contexts. That sample had 459 baseline and 458 V6 results. Medians were 1.19 and 0.83 ms, with p95 values of 17.56 and 1.93 ms. The tail reversed direction between protocols. Treat it as unresolved. Chrome allowed software fallback. There is no evidence here of stable frame delivery across all GPUs.

## Regression results

- Build, ESLint, strict JS type checks and the complete Chrome suite passed. The suite checked each of 13 pages at 320, 360, 375, 390, 414, 480, 540, 768, 820, 1024, 1280, 1366, 1440, 1920 and 2560 CSS pixels. It checked both themes, fragment alignment, compact navigation, keyboard controls, site preferences, case panels, internal links and the PDF download.
- The renderer passed the blocked-worker poster check, 31 rapid changes of direction, immediate pause, manual stepping, five workflows, Escape, drag suppression, native touch scrolling, timeout recovery, worker rejection, a fresh direct canvas, lost and restored WebGL, disabled WebGL, reduced motion, stale modules, reload and history navigation. Ordinary navigation remained usable with JavaScript disabled. A separate worker context loss injected during separation preserved the selected stage through 2D and restoration.
- The extended session ran 62.6 seconds with simulated 72 ms scheduler stalls. The temporary 2D fallback returned to WebGL with the selection preserved. It submitted zero frames during an 800 ms offscreen sample. After forced collection the page heap went from 2.39 to 2.75 MB through the test. This short sample cannot exclude leaks. No page exceptions were recorded during that run.
- Windows Firefox 155 and Edge 159 passed desktop smoke tests for initial drawing, selection, Escape, theme persistence, compact navigation and Work evidence. The Chrome checks were broader. At 2× CSS magnification in a 1280 px viewport, all 14 pages passed the horizontal overflow check. The workflow control bounds and overlap checks covered portrait and landscape.
- Desktop axe scans passed in both themes. Sixteen additional Chrome scans at 320 px used WCAG tags through 2.2 AA for the pages, open workflow and compact menu. They returned zero automated violations. Contrast over background artwork needs human review. Keyboard focus and semantics were exercised without a physical screen reader.
- The sitemap includes 13 canonical pages. JSON-LD, social metadata, robots and the custom nested 404 were checked. Of 26 external destinations, 25 returned HTTP 200. LinkedIn returned 999 to an automated request and remains unverified. The four linked implementation examples still resolve.

## Release limits

Review before merging. No automatic deployment or merge. Physical Android, iPhone, Safari, dedicated versus integrated GPU comparisons, 90/120 Hz panels, battery drain and heat were unavailable. No automated test certifies WCAG conformance. Browser zoom and pinch zoom on real devices remain manual checks. Local LCP, CLS and Event Timing are lab observations. They cannot establish real-user INP or 75th percentile Core Web Vitals. Check field data after release.
