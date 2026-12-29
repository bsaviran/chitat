"""בניית data/rambam.json (לוחות) ו-data/rambam-N.json (טקסט לכל הלכות).  שימוש: python3 build_rambam.py raw.json"""
import json, os, re, sys
raw = json.load(open(sys.argv[1]))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
def dump(name, obj):
    with open(os.path.join(OUT, name), "w") as f: json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))

def clean(s):
    s = s.replace("\u200e", "").replace("<img>", "").replace("&nbsp;", " ")
    s = re.sub(r"\s+", " ", s).strip()
    left = set(re.findall(r"<[^>]+>", re.sub(r'<img src="data:image/png;base64,[A-Za-z0-9+/=]+">', "", s)))
    assert left <= {"<small>", "</small>", "<b>", "</b>", "<br>"}, left
    return s

books = []
for i, b in enumerate(raw["books"]):
    te, ws = b["te"], b["ws"]
    if i == 2:      # אחרי שס"ה מצוות לא תעשה — דברי הסיום, כפרק שני. מנקים שאריות מספור ("א .", " .")
        ch = [ws[:365], [re.sub(r" \.(?=\S)", " ", re.sub(r"^[א-ו] \.", "", s)) for s in ws[365:]]]
    elif i < 4: ch = ws if isinstance(ws[0], list) else [ws]
    else: ch = [[h if h.strip() else ws[c][v] for v, h in enumerate(row)] for c, row in enumerate(te)] + ws[len(te):]
    ch = [[clean(h) for h in row] for row in ch]
    # תלמוד תורה ז, ח ריקה בכל הנוסחים בספריא (כנראה אוחדה עם הלכה סמוכה) — האפליקציה מדלגת עליה
    empty = [(i, c + 1, v + 1) for c, row in enumerate(ch) for v, h in enumerate(row) if not h]
    assert all(ch) and empty == ([(6, 7, 8)] if i == 6 else []), empty
    books.append({"title": b["title"].replace("Mishneh Torah, ", "").lower(), "name": b["he"].replace("משנה תורה, ", ""), "sefer": b["sefer"], "ch": ch})
    dump(f"rambam-{i}.json", ch)

by_title = {b["title"]: i for i, b in enumerate(books)}
def parse(title):
    """'Rebels 7, Mourning 1-2' → [[ספר, מפרק, עד פרק]]; במניין המצוות: [ספר, 1, 1, מהלכה, עד הלכה]"""
    out = []
    for name, ref in re.findall(r"(\D+?) (\d[\d:\-]*)(?:, |$)", title):
        b = by_title[name.lower()]
        a, z = (ref.split("-") + [ref])[:2]
        if ":" in a:
            (a, first), (z, last) = a.split(":"), z.split(":")
            assert first == "1" and int(last) == len(books[b]["ch"][int(z) - 1])
        a, z = int(a), int(z)
        if b < 3: out.append([b, 1, 1, a, z])
        else: out.append([b, a, z])
        if b == 2 and z == 365: out.append([2, 2, 2])
    assert out, title
    return out

EPOCH = "2023-04-23"        # תחילת מחזור של שני המסלולים
sched = {}
for key, days in (("dr1", 1017), ("dr3", 339)):
    rows = [parse(t) for k, d, t in raw["schedule"] if k == key and d >= EPOCH]
    assert len(rows) > days + 50 and all(r == rows[i % days] for i, r in enumerate(rows))       # הלוח מחזורי
    sched[key] = rows[:days]
    # כל פרק נלמד בדיוק פעם אחת, לפי הסדר
    seen = [(b, c) for r in sched[key] for b, a, z, *v in r for c in range(a, z + 1) if not v or v[0] == 1]
    assert seen == [(b, c + 1) for b, bk in enumerate(books) for c in range(len(bk["ch"]))], key
dump("rambam.json", {"books": [{"name": b["name"], "sefer": b["sefer"]} for b in books], "epoch": 2460058, "d1": sched["dr1"], "d3": sched["dr3"]})
print(len(books), "הלכות", sum(len(b["ch"]) for b in books[4:]), "פרקים", {k: len(v) for k, v in sched.items()})
