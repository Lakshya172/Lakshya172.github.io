# Lakshya Agarwal · Engineering portfolio

[Public site](https://lakshya172.github.io/) · GitHub Pages serves the root of main.
The five HTML files are committed build output. GitHub Pages needs no npm or Python environment.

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

Open http://127.0.0.1:4173/. Commit source changes and regenerated HTML together.
The browser suite starts its own local HTTP server and saves desktop and mobile captures to artifacts/.
It uses Chrome with WebGL enabled and can use Edge via CHROME_CHANNEL=msedge.

## Architecture and content

- tools/build.py renders navigation, home, work, about, journal, resume and footer from shared Python functions. tools/projects.py supplies the case data. Edit those files before rebuilding. Content strings are trusted authored HTML.
- Four case studies include a problem, role, architecture steps, verification and source links. Each step uses native details and summary. The work archive keeps attendance, adityanet and astra fragment URLs. The old journal topics are short notes.
- Resume content and metrics follow the owner-selected TrackMyTech document. The PDF is published at assets/files/lakshya-agarwal-resume.pdf. Replace that asset and review skills, experience, dates, contact details and case metrics together when updating it.
- [Cartograph PR](https://github.com/Rexy-5097/cartograph/pull/291) describes the CI work. [PratiBimb experiment](https://github.com/Lakshya172/pratibimb/commit/7ebe99f011aadccc0068dba6795c0fc332700660) covers browser memory. [EligiCore](https://github.com/Lakshya172/eligicore) and [Rinky](https://github.com/Lakshya172/rinky-commerce-engine) provide additional implementation context.
- assets/css/site.css defines tokens, responsive layouts and native scroll and page transitions. Manrope and IBM Plex Mono are local Latin WOFF2 subsets with licenses in assets/fonts. Shared assets use normal HTTP caching under the Pages cache policy.
- assets/js/site.js handles navigation, focus, pointer effects and the optional renderer. Native scrolling and anchor history work without the script. The earlier wheel interception, boot sequence, scroll polling, counter animations and third-party font requests were removed.
- assets/js/sculpture.js uses a WebGL 2 triangle strip generated from vertex IDs. Four weighted paths share one shader program. Pointer movement tilts the surface, horizontal drag rotates it and form buttons or project focus change the geometry. A screen derivative softens the rib pattern when projected spacing gets tight.
- The initial frame is a WebP capture. Interaction triggers the dynamic import. The backing store caps at 1280 square pixels per side on desktop and 700 on coarse pointers or lower concurrency. Rendering stops at rest, offscreen or on a hidden tab. Reduced motion, two or fewer logical processors and unsupported WebGL use the poster. Navigation and motion changes release listeners, observers and GPU program. The social JPEG is a 1200 × 630 capture of the hero.
- ESLint and strict TypeScript check browser JavaScript. tools/test.mjs checks links, IDs, headings, layouts, menu focus, details selection, graphics switching, idle frames, WebGL errors, reduced motion, missing WebGL, disabled JavaScript and desktop axe violations.

## Release measurements

One local mobile Lighthouse 13.9.1 navigation per version, default simulated throttling, headless Chrome on Windows and Python HTTP server on loopback. Baseline ac9cb94 and final site, before interaction. Run Lighthouse against / in a fresh Chrome profile for each checkout. Field results depend on hardware, network and hosting.

| Metric | Baseline | Redesign |
| --- | ---: | ---: |
| Performance | 67 | 100 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| LCP | 3.79 s | 1.73 s |
| CLS | 0.00830 | 0.00002 |
| Total blocking time | 894 ms | 0 ms |
| Total transfer | 292,641 B | 172,457 B |

The last Chrome motion sample recorded 55 animation callbacks and 55 draws in 902 ms on a 634 px buffer. Zero draws in the subsequent 250 ms idle window. This is a short lab sample, with software WebGL allowed. GPU memory, sustained device FPS and field INP were not measured. Chrome viewport checks covered 320, 390, 820, 1280, 1440 and 2560 px. Safari, Firefox and physical devices remain untested. LinkedIn blocked automated link verification with HTTP 999. Other external anchor targets returned 200.

## Release

Review a feature branch through a pull request. Merging into main triggers the existing Pages deployment. No hosting configuration or deployment credentials are required.
