"""Render the GitHub Pages root with Python 3.10+ and no third-party packages."""
from hashlib import sha256
from html import escape, unescape
import json
import re
from pathlib import Path
from projects import cases
from journal import reports, studies
from systems import feature, lab, stories

root = Path(__file__).resolve().parents[1]
pdf = "assets/files/lakshya-agarwal-resume.pdf"
email = "agarwallakshya172@gmail.com"
github = "https://github.com/Lakshya172"
linkedin = "https://www.linkedin.com/in/lakshyaagarwal17/"
base = "https://lakshya172.github.io/"
pages = {"index":"Home","work":"Work","about":"About","journal":"Journal","resume":"Resume"}
arrow = '<span aria-hidden="true">↗</span>'


def link(label, url):
    return f'<a class="textlink" href="{escape(url)}">{label} {arrow}</a>'


def stamp_assets():
    # Pages serves these files directly. Normalize previous stamps before
    # hashing so rebuilding the same checkout produces byte-identical files.
    files = [root / "assets/css/site.css", *sorted((root / "assets/js").glob("*.js"))]
    sources = {f: re.sub(r"\?v=[a-f0-9]{12}", "", f.read_text(encoding="utf8")) for f in files}
    digest = sha256()
    for source in sources.values():
        digest.update(source.encode("utf8"))
    for path in sorted((root / "assets").rglob("*")):
        if path.suffix in {".woff2", ".webp", ".svg", ".jpg"}:
            digest.update(path.read_bytes())
    version = "?v=" + digest.hexdigest()[:12]
    for path, source in sources.items():
        # Dynamic imports and worker URLs inherit the entry module query.
        pattern = r'(from "\./[\w-]+\.js|url\(\.\./[\w./-]+|assets/matte/\w+\.webp)(?=["\)])'
        updated = re.sub(pattern, lambda m: m[0] + version, source)
        if updated != path.read_text(encoding="utf8"):
            path.write_text(updated, encoding="utf8", newline="\n")
    return version


revision = stamp_assets()
published = []
person = {"@type": "Person", "@id": base + "#lakshya", "name": "Lakshya Agarwal",
          "url": base, "sameAs": [github, linkedin]}


def render(page, desc, content, article_title=None):
    nav = ""
    for slug,label in pages.items():
        current = ' aria-current="page"' if (page == slug or (article_title and slug=="journal")) else ""
        nav += f'<a href="{slug}.html"{current}>{label}</a>'
    title = ("Lakshya Agarwal — Backend & Full-Stack Developer" if page=="index"
             else (article_title or pages.get(page, "Page unavailable"))+" — Lakshya Agarwal").replace("&","&amp;")
    url = base + ("" if page=="index" else page+".html")
    if page != "404":
        published.append(url)
    schema = ({"@type": "Article", "headline": unescape(article_title), "author": person,
               "mainEntityOfPage": url, "description": unescape(desc)} if article_title else person)
    data = json.dumps({"@context": "https://schema.org", **schema}, ensure_ascii=False).replace("<", r"\u003c")
    metadata = ('<meta name="robots" content="noindex">' if page == "404" else
                f'<link rel="canonical" href="{url}"><script type="application/ld+json">{data}</script>')
    desc = escape(unescape(desc))
    preload = ""
    if page == "index":
        preload = '<link rel="preload" href="assets/quantum.webp" as="image">'
        preload += "".join(f'<link rel="modulepreload" href="assets/js/{module}.js{revision}" fetchpriority="low">'
                           for module in ("sculpture", "core", "gimbal", "workflow"))
    html = f"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><link rel="preload" href="assets/css/site.css{revision}" as="style"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}">
{metadata}<meta name="theme-color" content="#040915">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">
<meta property="og:type" content="{'article' if article_title else 'website'}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{base}assets/preview.jpg"><meta name="twitter:card" content="summary_large_image">
<noscript><style>header{{position:static}}.stage,.hero figure,.theme[hidden]{{display:none}}.bar nav{{display:flex!important}}.hero{{grid-template-columns:1fr}}</style></noscript>
<script>try{{if(localStorage.getItem('portfolio-theme')==='light')document.documentElement.dataset.theme='light';if(localStorage.getItem('portfolio-motion')==='paused')document.documentElement.classList.add('quiet')}}catch{{}}</script>
<link rel="icon" href="assets/mark.svg"><link rel="preload" href="assets/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>{preload}
<link rel="stylesheet" href="assets/css/site.css{revision}"><script type="module" src="assets/js/site.js{revision}"></script>
</head><body>
<a class="skip" href="#main">Skip to content</a>
<div class="material" aria-hidden="true"><div><i></i><b></b></div></div>
<header><div class="wrap bar">
<a class="brand" href="index.html" aria-label="Lakshya Agarwal home"><img src="assets/mark.svg" width="46" height="36" alt=""><span>Lakshya Agarwal</span></a>
<nav id="nav-links" aria-label="Main">{nav}
<div class="preferences"><button type="button" id="nav-theme" aria-pressed="false">Light theme</button><button type="button" id="nav-motion" aria-pressed="false">Pause background</button></div></nav>
<div class="tools"><button hidden class="still" aria-label="Pause background" aria-pressed="false"></button><button hidden class="theme" aria-label="Light theme" aria-pressed="false">
<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"><g><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g><path d="M20.7 14a9 9 0 0 1-10.8-10.7A8.5 8.5 0 0 0 20.7 14Z"/></svg></button>
<a class="btn small" href="#contact">Contact {arrow}</a></div>
<button id="menu" hidden aria-controls="nav-links" aria-expanded="false">Menu</button>
</div></header>
<main id="main" class="wrap">{content}</main>
<footer id="contact"><div class="wrap" id="reach">
<div class="label">Contact</div><h2>Let’s talk<span>.</span></h2><p>Get in touch about a software role, a project or a technical question.</p>
<div class="links">{link(email,"mailto:"+email)}{link("GitHub",github)}{link("LinkedIn",linkedin)}<a class="textlink" href="{pdf}" download>Download Resume ↓</a></div>
<nav aria-label="Explore" class="links">{"".join(link(label,slug+".html") for slug,label in pages.items())}</nav><div class="bottom">© Lakshya Agarwal <a href="#main">Back to top ↑</a></div>
</div></footer></body></html>"""
    html = re.sub(r'assets/[\w./-]+\.(?:webp|woff2|svg|jpg)', lambda m: m[0] + revision, html)
    if page == "404":
        # Missing URLs can be arbitrarily deep. Keep same-page fragments local.
        html = re.sub(r'((?:href|src)=")(?=assets/|[\w-]+\.html)', r'\1/', html)
    (root/(page+".html")).write_text(html+"\n", encoding="utf8", newline="\n")


def heading(label,title,summary):
    return f'<section class="lead"><div class="label">{label}</div><h1>{title}<span>.</span></h1><p>{summary}</p></section>'


def section(anchor,title,body):
    return f'<section class="block" id="{anchor}"><h2>{title}</h2><div>{body}</div></section>'


def item(title, detail, date=""):
    return f'<article><small>{date}</small><h3>{title}</h3><p>{detail}</p></article>'


def experience():
    roles = [
        "I maintain security checks for the Rust project’s automated reviews. I isolated two corrupt fixtures in temporary copies and verified four parse-error scenarios across revisions.",
        "I manage the storefront, admin workflows and deployment for a catalogue of 60+ products. I secured staff access with server-side sessions and restored browsing after a failed database sort."
    ]
    return section("experience","Experience",'<div class="timeline">'+''.join(
        item(c["name"], f'<b>{c["role"]}</b><br>{summary}<br><small>{c["stack"]}</small><br>'+link("Read case study","work.html#"+c["id"]),c["date"])
        for c,summary in zip(cases[2:],roles))+'</div>')


skills = [
    ("Programming languages","I use Python for matching, TypeScript for browser inference, JavaScript for services and SQL for storage. My coursework also covers Java and C++."),
    ("Backend engineering","I use FastAPI, Pydantic and OpenAPI for EligiCore’s request contracts. In Express I protect admin routes with session and role checks."),
    ("Databases","I manage SQLite and PostgreSQL schemas with SQLAlchemy and Alembic, and index MongoDB queries for the store."),
    ("Frontend development","I built the React interface for job matching and the product browsing and editing workflows for Rinky Jewellers."),
    ("Performance engineering","I reuse fitted catalogue models across requests and trim product responses to reduce transfer size."),
    ("AI and numerical computing","I rank jobs with scikit-learn and compare ONNX Runtime Web tensors with Python outputs to catch preprocessing drift."),
    ("Testing and quality","I use pytest for service contracts, Vitest for browser logic and Playwright to exercise complete user interactions."),
    ("Delivery and tools","I use Git and GitHub Actions to review changes and deploy the store backend on Render. My development tools include Linux, WSL2 and Claude Code."),
    ("Computer science fundamentals","I apply data structures and concurrency to cache eviction, database theory to query plans and networking concepts to HTTP diagnostics."),
]
expertise = section("skills","Technical expertise","".join(item(*s) for s in skills))
education = section("education","Education",
    item("Lovely Professional University","Bachelor of Technology in Computer Science and Engineering · CGPA 8.38/10","Aug 2024 – Jun 2028 · Punjab")+
    item("Gulmohar Public School","Class XII · 71% (2023) &nbsp; / &nbsp; Class X · 90% (2021)","Apr 2020 – Mar 2023 · Kanpur"))
awards = section("credentials","Milestones",
    item("Smart India Hackathon","Final round with PratiBimb among 1,100+ teams.","Sep 2026")+
    item("ISRO Bharatiya Antariksh Hackathon","Finalist","Aug 2026")+
    item("Programming in Java","iamneo · LPU","Certificate · May 2026")+
    item("Data Structures and Algorithms","iamneo · LPU","Certificate · Jan 2026")+
    item("Python","Coding Tantra · LPU","Certificate · Dec 2025"))

def diagram(c):
    return '<div class="flow" aria-label="Architecture steps" role="group">'+''.join(
        f'<details name="{c["id"]}-steps" {"open" if i==1 else ""}><summary>0{i} &nbsp; {name}</summary><p>{detail}</p></details>'
        for i,(name,detail) in enumerate(c["flow"],1))+'</div>'


def evidence(key):
    # Keep the worked examples next to the exact implementation or test.
    source = reports[key]["sources"]
    if key == "eligicore":
        file, url = "test_corpus_cache.py", source[1][1] + "#L101-L109"
        rows = [("First request", "Fit and store one entry"),
                ("Same input again", "Reuse it and compare every result field")]
    elif key == "pratibimb":
        file, url = "preprocess.ts", source[1][1] + "#L102-L107"
        rows = [("402.5 pixels", "402 rows · round to even"),
                ("403.5 pixels", "404 rows · round to even")]
    elif key == "cartograph":
        file = "prepare-review.js"
        url = "https://github.com/Rexy-5097/cartograph/blob/7a8d23e79c82187ec36434d9e2fa2e5843c8eb73/.github/scripts/prepare-review.js#L9-L35"
        rows = [("Known path and bytes", "Omit from the temporary review tree"),
                ("One changed byte", "Keep the file for analysis")]
    elif key == "rinky":
        file, url = "routes/products.js", source[0][1] + "#L13-L18"
        rows = [("Projection", "Exclude images and video fields"),
                ("Sort", "Read createdAt in descending order")]
    else:
        return ""
    examples = "".join(f"<div><dt>{label}</dt><dd>{value}</dd></div>" for label, value in rows)
    return f'<div class="source-note">{link(file,url)}<dl>{examples}</dl></div>'


def case(i,c):
    report = reports[c["id"]]
    links = link("GitHub",github+"/"+c["repo"])
    if "extra" in c:
        links += link(*c["extra"])
    if "live" in c:
        links += link("Live site",c["live"])
    return f"""<section class="case" id="{c['id']}">
<div><small>0{i} / {c['kind']}</small><h2>{c['name']}</h2>
<p>{c['role']}<br>{c['date']}</p><div class="links">{links}</div></div>
<div><h3>{stories[c['id']][1]}</h3><p>{c['summary']} {c['problem']}</p>
{lab(c)}
<h4>Engineering decisions</h4><p>{c["decision"]}</p>
<h4>Architecture · select a step</h4>{diagram(c)}
{c.get("visual","")}<h4>Verification</h4><strong>{c['result']}</strong><p>{c['check']}</p>
<h4>What I learned</h4><p>{c["lesson"]}</p>
<div class="evidence"><small>Inside the implementation</small><h3>{report["question"]}</h3>
<p>{report["detail"]}</p>{evidence(c["id"])}<div class="links">{link("Read the field note",report["slug"]+".html")}{link(*report["sources"][0])}</div></div>
<p class="tags">{c['tags']}</p></div></section>"""


rows = "".join(feature(i,c) for i,c in enumerate(cases,1))
disciplines = [
    ("Backend &amp; systems","Cache shared job data while keeping each applicant’s resume separate.","M3 4H21V10H3ZM3 14H21V20H3ZM6 7H9M6 17H9"),
    ("Full-stack development","Connect a live shop and its admin tools to 31 REST endpoints.","M2 4H22V20H2ZM2 9H22M9 9V20"),
    ("AI &amp; intelligent systems","Run vision models locally and mask private fields before planning actions.","M4 8L12 3L20 8V16L12 21L4 16ZM4 8L12 13L20 8M12 13V21"),
    ("Quality &amp; security","Check untrusted pull requests without hiding unexpected parse failures.","M12 2L21 6Q21 18 12 22Q3 18 3 6ZM8 11L11 14L16 9"),
]
overview = "".join(f'<a href="work.html#{cases[i]["id"]}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="{path}"/></svg><h3>{name}</h3><p>{description}</p></a>' for i,(name,description,path) in zip((0,3,1,2),disciplines))
hero = f"""<section class="hero" id="intro"><div class="copy">
<div class="label">Software developer · Kanpur, India</div>
<h1><span>Lakshya</span> <span>Agarwal<i>.</i></span></h1>
<h2>Backend, full-stack &amp; AI engineering</h2>
<p>I build reliable APIs and privacy-conscious AI tools. I study computer science at Lovely Professional University, class of 2028.</p>
<div class="actions"><a class="btn primary" href="#work">Explore work <span>↓</span></a>
<a class="btn" href="{pdf}" download>Download Resume <span>↓</span></a></div>
<div class="links">{link("GitHub",github)}{link("LinkedIn",linkedin)}</div></div>
<figure class="quantum"><div class="stage" aria-hidden="true"></div>
<figcaption hidden>
<button aria-label="Pause animation" class="pause"></button>
<button class="explore" aria-expanded="false" aria-controls="workflow">Explore Quantum Core</button>
<div id="workflow" hidden><template>
<select aria-label="Simulated workflow"><option>AI request</option>{"".join('<option>'+c["name"].split()[0]+'</option>' for c in cases)}</select>
<button class="run">Run</button>
<div role="group" aria-label="Inspect a stage" class="layers">{"".join('<button></button>' for _ in range(5))}</div>
<p class="explanation" aria-live="polite"></p>
</template></div></figcaption></figure></section>
<section class="overview" aria-label="Engineering practice">{overview}</section>
<section id="work"><div class="headline"><h2>Selected work<sup>04</sup></h2>{link("All case studies","work.html")}</div>{rows}</section>"""
featured = reports["rinky"]
render("index","Lakshya Agarwal builds backend systems and AI tools. Explore four engineering case studies, experience and resume.",
       hero+'<div id="record">'+experience()+'</div>'+section("engineer","About me",'<p id="method">I study computer science at Lovely Professional University. My favorite debugging question is simple. What changed between a working request and a failing one?</p>'+link("More about me","about.html"))+
       section("reading","From the journal",item(featured["title"],featured["intro"],featured["topic"])+
               '<div class="links">'+link("Read the field note",featured["slug"]+".html")+link("Explore all notes","journal.html")+"</div>"))
archive = section("archive","Earlier work",
    '<div id="attendance">'+item("Facial Attendance System","An early local prototype using OpenCV, scikit-learn and CSV check-ins. "+link("Repository",github+"/Attendence-System"))+'</div>'+
    '<div id="adityanet">'+item("AdityaNet","Contributor to the Astro interface and verification checks for Aditya-L1 research data.")+'</div>'+
    '<div id="astra">'+item("ASTRA","Contributor to a stellar transient classification project using ONNX inference and WebGL visualisation.")+'</div>')
render("work","Engineering case studies covering APIs, on-device inference, CI security and database performance.",
       heading("Engineering case studies","Selected work","Trace a request, test a safety check or compare the cost of a production query.")+
       '<nav class="jump" aria-label="Projects">'+''.join(f'<a href="#{c["id"]}">{c["name"]}</a>' for c in cases)+'</nav>'+
       "".join(case(i,c) for i,c in enumerate(cases,1))+archive+'<div id="stack">'+expertise+'</div>')
render("about","Lakshya Agarwal’s background, experience, education and engineering interests.",
       '<div id="profile">'+heading("About me","How I build software","I’m a computer science student from Kanpur. I work on backend systems and the parts of AI applications that decide what software is allowed to do.")+'</div>'+
       section("interests","How I work",item("Start with a failing case","A store outage taught me to distinguish database memory from network payload. Measuring both made the right fix much clearer.")+
               item("Test the boundary","In PratiBimb, the page can change while a model is deciding where to click. I focus on the gap between permission and action, especially when tasks run concurrently.")+
               item("Compare the same input","When browser and Python results disagree, I compare the intermediate values before changing the model. A half-pixel rounding case in PratiBimb is a good example. "+link("Follow the investigation","half-pixel.html"))+
               item("Learn from the fix","I like backend work because a small change to a query or cache can affect every request. I turn failures into regression tests and keep notes on the trade-offs. "+link("Read my journal","journal.html"))+
               item("Where I’m headed","I’m interested in backend and full-stack roles where I can own a feature through deployment, investigate production issues and build AI tools that keep sensitive data local."))+
       experience()+expertise+education+awards)
render("resume","Read or download Lakshya Agarwal’s resume, including experience, projects, skills and education.",
       '<div id="target">'+heading("Resume","Lakshya Agarwal","Backend &amp; full-stack developer · Kanpur, India")+
       f'<div class="actions"><a class="btn primary" href="{pdf}" download>Download PDF ↓</a>{link("Open PDF",pdf)}</div><div class="links">{link(email,"mailto:"+email)}{link("+91 9557505737","tel:+919557505737")}{link("GitHub",github)}{link("LinkedIn",linkedin)}</div></div>'+
       experience()+section("projects","Projects","".join(item(c["name"],c["summary"]+" "+c["check"]+" "+link("Case study","work.html#"+c["id"]),c["date"]) for c in cases[:2]))+expertise+awards+education)

def entry_list(notes):
    entries = []
    for n in notes:
        entries.append(f"""<article class="entry"><a href="{n['slug']}.html">
<small>{n['topic']}</small><h3>{n['title']} {arrow}</h3><p>{n['intro']}</p></a></article>""")
    return "".join(entries)


def article(n, following, project):
    toc, body = [], []
    for number, (subtitle, *paragraphs) in enumerate(n["sections"], 1):
        anchor = f"part-{number}"
        toc.append(f'<a href="#{anchor}">{subtitle}</a>')
        example = f'<pre><code>{escape(n["example"])}</code></pre>' if number == 2 else ""
        text = "".join(f"<p>{paragraph}</p>" for paragraph in paragraphs)
        body.append(f'<section id="{anchor}"><h2>{subtitle}</h2>{text}{example}</section>')
    related = list(n["sources"])
    if project:
        related.append((project["name"]+" case study", "work.html#"+project["id"]))
    return f"""<article class="story">
<div class="lead"><a class="label" href="journal.html">← Journal</a>
<h1>{n['title']}</h1><p>{n['intro']}</p><small>Lakshya Agarwal · {n['topic']}</small></div>
<div class="reading"><nav aria-label="In this note"><small>In this note</small>{"".join(toc)}</nav>
<div>{"".join(body)}
<section class="sources"><h2>Further reading</h2><div class="links">{"".join(link(*source) for source in related)}</div></section>
<div class="next"><small>Next note</small>{link(following["title"],following["slug"]+".html")}</div></div>
</div></article>"""


render("journal","Engineering notes on production debugging, browser inference, concurrency, databases and API design.",
       heading("Engineering journal","Field notes","Four investigations from my projects and four systems questions I’m studying. Each note follows one example through the code or a proposed experiment.")+
       '<nav class="jump" aria-label="Journal sections"><a href="#reports">Project notes ↓</a><a href="#notes">Systems studies ↓</a></nav>'+
       section("reports","Project notes",entry_list(reports.values()))+
       section("notes","Systems studies",entry_list(studies)))

all_notes = [*reports.values(), *studies]
projects_by_slug = {reports[c["id"]]["slug"]: c for c in cases}
for index, note in enumerate(all_notes):
    following = all_notes[(index + 1) % len(all_notes)]
    render(note["slug"],note["intro"],article(note,following,projects_by_slug.get(note["slug"])),note["title"])


render("404", "This page could not be found.",
       heading("Error 404", "Page not found", "This address may have changed. You can still explore my projects and engineering notes.") +
       '<div class="links">' + link("Home", "index.html") + link("Work", "work.html") + link("Journal", "journal.html") + '</div>')

entries = "".join(f"  <url><loc>{escape(url)}</loc></url>\n" for url in published)
(root / "sitemap.xml").write_text(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries + '</urlset>\n', encoding="utf8", newline="\n")
(root / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {base}sitemap.xml\n",
                                 encoding="utf8", newline="\n")
