// One-page resume. Build: typst compile --root . --input variant=<name> src/resume.typ out.pdf
#let variant = sys.inputs.at("variant", default: "general")
#let data = yaml("data.yaml")
#let cfg = yaml("variants/" + variant + ".yaml")

#let titles = (
  summary: "Summary",
  experience: "Experience",
  oss: "Open Source · merged PRs",
  leadership: "Leadership",
  projects: "Projects",
  skills: "Skills",
  education: "Education",
)
// check.sh reads this to confirm the rendered section order.
#metadata(cfg.sections.map(s => titles.at(s))) <sections>

#let ink = rgb("#111111")
#let muted = rgb("#555555")
#let accent = rgb("#1f4e8c")
#let size = cfg.at("font-size", default: 9.6) * 1pt

#set document(title: data.contact.name + " — Resume", author: data.contact.name)
#set page(paper: "a4", margin: (x: 1.45cm, top: 1.2cm, bottom: 1.0cm))
#set text(font: "Inter", size: size, fill: ink, hyphenate: false)
#set par(leading: 0.5em, justify: false)
#show link: set text(fill: accent)

#let sep = h(0.45em) + text(fill: muted)[·] + h(0.45em)

// ---------- header ----------
#let c = data.contact
#align(left)[
  #text(size: 21pt, weight: "bold", tracking: 0.2pt)[#c.name]
  #v(-0.55em)
  #text(size: 10.5pt, fill: muted)[#cfg.headline]
  #v(-0.4em)
  #{
    let items = (c.location,)
    if cfg.at("phone", default: true) { items.push(link("tel:" + c.phone.replace(" ", ""))[#c.phone]) }
    items.push(link("mailto:" + c.email)[#c.email])
    for l in c.links { items.push(link(l.url)[#l.label]) }
    text(size: 8.8pt, items.join(sep))
  }
]

// ---------- helpers ----------
#let section(title, body) = {
  v(0.45em)
  block(below: 0.4em, width: 100%)[
    #text(size: 9.5pt, weight: "bold", tracking: 0.8pt, fill: accent)[#upper(title)]
    #v(-0.65em)
    #line(length: 100%, stroke: 0.6pt + accent)
  ]
  body
}

#let pick-bullets(entry) = {
  let explicit = cfg.at("bullets", default: (:)).at(entry.id, default: none)
  let over = cfg.at("override", default: (:))
  let chosen = if explicit != none {
    explicit.map(id => entry.bullets.find(b => b.id == id))
  } else {
    entry.bullets.filter(b => cfg.tag in b.tags)
  }
  chosen.map(b => if b.id in over { b + (text: over.at(b.id)) } else { b })
}

#let render-bullet(b) = {
  let body = b.text
  let lead = if "bold" in b { [*#b.bold* ] } else { [] }
  let tail = if "pr" in b { [ (#link(b.pr.url)[#b.pr.label])] } else { [] }
  let more = if "url" in b and not "pr" in b { [ #link(b.url)[↗]] } else { [] }
  [#lead#body#tail#more]
}

#let entry(e) = {
  let name = if "url" in e { link(e.url)[#text(fill: ink)[*#e.title*]] } else { [*#e.title*] }
  let meta = ()
  if "role" in e and e.role != "" { meta.push(e.role) }
  if "stack" in e { meta.push(e.stack) }
  block(below: 0.62em, breakable: false)[
    #grid(
      columns: (1fr, auto),
      [#name#if meta.len() > 0 [ #text(fill: muted)[— #meta.join("  ·  ")]]],
      text(fill: muted, size: 0.95em)[#e.at("dates", default: "")],
    )
    #v(-0.62em)
    #let bs = pick-bullets(e)
    #assert(bs.len() > 0, message: "entry '" + e.id + "' has no bullets in variant '" + variant + "'")
    #if bs.len() > 0 {
      set list(indent: 0.6em, body-indent: 0.45em, spacing: 0.42em, marker: text(fill: muted)[•])
      list(..bs.map(render-bullet))
    }
  ]
}

#let entries(key) = {
  let pool = data.at(key)
  let ids = cfg.include.at(key, default: pool.map(e => e.id))
  for id in ids { entry(pool.find(e => e.id == id)) }
}

// ---------- sections ----------
#for s in cfg.sections {
  if s == "summary" {
    section(titles.summary, par(justify: true)[#cfg.summary])
  } else if s == "skills" {
    let ids = cfg.at("skills_order", default: data.skills.map(k => k.id))
    section(titles.skills, grid(
      columns: (auto, 1fr), column-gutter: 0.9em, row-gutter: 0.42em,
      ..ids.map(id => data.skills.find(k => k.id == id)).map(k => ([*#k.label*], k.items)).flatten(),
    ))
  } else if s == "education" {
    section(titles.education, {
      for e in data.education {
        grid(
          columns: (1fr, auto),
          [*#e.school*#if e.place != "" [, #e.place] #text(fill: muted)[— #e.degree]],
          text(fill: muted, size: 0.95em)[#e.dates],
        )
        v(-0.15em)
      }
      [*Certifications* #h(0.4em) #data.certifications]
    })
  } else {
    section(titles.at(s), entries(s))
  }
}
