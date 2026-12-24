"""Interactive engineering illustrations. Each radio group works without JS."""

stories = {
    "eligicore": (
        "Eligibility and matching engine", "Can a strong match still fail a requirement?",
        "Applicants need to know which requirement rules out a job, even when their resume uses all the right keywords.",
        "3,030 tests · 98% statement coverage", "Follow a resume",
        [("Parse","Extract structured fields from PDF or DOCX. The API validates the record before matching."),
         ("Evaluate","Rules check mandatory requirements. Separately, cosine similarity ranks the resume against TF-IDF catalogue vectors."),
         ("Deliver","The React client receives a verdict and a relevance score. A strong score cannot reverse a failed rule.")]),
    "pratibimb": (
        "On-device AI browser agent", "What can an AI planner see and do?",
        "A form can contain private values. A button can change while the model plans its next step. Our team addressed both risks in the browser.",
        "150+ commits · SIH finalist", "Trace a proposed click",
        [("Mask","On-device vision interprets the page. Only a masked representation crosses the boundary to the planner."),
         ("Permit","The plan returns to the browser. My gate binds a short-lived permit to the checked target."),
         ("Replay","After one use the permit is spent. A second attempt is blocked. A changed target or expired permit also requires a new check.")]),
    "cartograph": (
        "Rust code analysis · CI security", "Which files should a review bot ignore?",
        "Two intentionally broken files made every review look incomplete. My fix keeps unexpected changes visible to the analysis engine.",
        "Merged PR #291 · 4 parse cases", "Choose a fixture in the review copy",
        [("Exact","Expected path and exact invalid bytes. Only the known fixture is omitted from the temporary copy."),
         ("Modified","Different bytes at the same path. Keep the file for analysis so a change cannot hide behind its filename."),
         ("Symlink","A link in the path stops cleanup. The helper refuses to traverse it or delete the destination.")]),
    "rinky": (
        "Production commerce · Kanpur", "How much should a product list carry?",
        "I restored a client’s storefront by indexing its newest-first sort. Separately, trimming media from the list made the catalogue about 88% smaller.",
        "60+ products · 31 REST endpoints", "Compare catalogue responses",
        [("Before","The original list included product media. The 53 MB figure measures response size."),
         ("After","The list query excludes images and video. That saves 46.4 MB per comparable response. The database sort limit was a separate issue.")])
}


def chart(key):
    def node(x,y,label,step,w=124):
        return f'<g class="s{step}"><rect x="{x-w/2}" y="{y-20}" width="{w}" height="40" rx="5"/><text x="{x}" y="{y+5}">{label}</text></g>'
    def wire(path,step):
        return f'<path class="s{step}" d="{path}"/>'
    if key=="eligicore":
        return (wire("M180 48V75H91V96M180 75H269V96",2)+
                wire("M91 134V158H180V180M269 134V158H180",3)+
                node(180,28,"Resume → API",1,156)+node(91,115,"Hard rules",2,144)+
                node(269,115,"TF-IDF + LRU",2,144)+node(180,200,"Verdict + rank",3,166))
    if key=="pratibimb":
        return ('''<path stroke-dasharray="4 4" d="M202 0V228"/><text x="91" y="22">ON DEVICE</text><text x="283" y="22">REMOTE</text>'''+
                wire("M166 63H223m-8 -6l8 6 -8 6",1)+wire("M283 82V127H166m8 -6l-8 6 8 6",2)+wire("M91 147V180",3)+
                node(91,63,"[PRIVATE]",1,150)+node(283,63,"Planner",1,120)+node(91,127,"Permit × 1",2,150)+node(91,200,"No replay",3,150))
    if key=="cartograph":
        return (wire("M180 48V76H86V101M154 121H191",1)+wire("M269 141V171H180V183",2)+
                node(180,28,"Review copy",1,150)+node(86,121,"Safe path?",3,137)+node(269,121,"Bytes match?",2,155)+
                node(180,203,"Omit exact fixture",1,224)+
                node(180,203,"Keep for analysis",2,224)+
                node(180,203,"Stop cleanup",3,224))
    return '''<g class="s1"><text x="180" y="45">Before · 53 MB</text><rect x="21" y="61" width="318" height="29"/></g>
    <g class="s2"><text x="180" y="137">After · 6.6 MB</text><rect x="21" y="153" width="39.6" height="29"/></g>
    <path stroke-dasharray="2 4" d="M21 91V194M339 91V194M21 194H339"/>'''


def lab(c):
    key=c["id"]
    *_,title,steps=stories[key]
    buttons=copy=""
    for i,(label,detail) in enumerate(steps,1):
        buttons+=f'<label><input type="radio" name="{key}" value="{i}" {"checked" if i==1 else ""}>{label}</label>'
        copy+=f'<p class="s{i}">{detail}</p>'
    return f"""<fieldset class="lab {key}"><legend>{title}</legend>
    <svg viewBox="0 0 360 230" aria-hidden="true">{chart(key)}</svg>
    <div>{buttons}</div>{copy}</fieldset>"""


def feature(i,c):
    category,title,detail,result,_,_=stories[c["id"]]
    return f"""<section class="feature"><div><small>0{i} / {category}</small><h3>{c["name"]}</h3>
    <h4>{title}</h4><p>{detail}</p><strong>{result}</strong><small>{c["stack"]}</small>
    <a class="btn" href="work.html#{c["id"]}">Read case study <span>↗</span></a></div>{lab(c)}</section>"""
