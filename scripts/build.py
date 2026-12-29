"""בניית תיקיית data מתוך האפליקציות הקיימות ורש"י שהורד ע"י dl.py.
שימוש: python3 build.py rashi.json <תיקיית האפליקציות: tanach, tanya, mishna, היום יום>"""
import json, os, re, sys
rashi = json.load(open(sys.argv[1])); apps = sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
load = lambda *p: json.load(open(os.path.join(apps, *p)))
def dump(name, obj):
    with open(os.path.join(OUT, name), "w") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))

tanach = load("tanach", "tanach.json")

# חומש: קובץ לכל ספר — ch = פסוקים, rashi = רשימת דיבורים לכל פסוק
for b in range(5):
    book = tanach["books"][b]
    rows = []
    for c, ch in enumerate(book["ch"]):
        src = rashi[b][c] if c < len(rashi[b]) else []
        assert len(src) <= len(ch), (b, c)
        rows.append([[r.strip() for r in (src[v] if v < len(src) else []) if r.strip()] for v in range(len(ch))])
    left = set(re.findall(r"<[^>]+>", json.dumps(rows, ensure_ascii=False)))
    assert left <= {"<b>", "</b>", "<small>", "</small>"}, left
    dump(f"chumash-{b}.json", {"name": book["name"], "ch": book["ch"], "rashi": rows})

# פרשות מחוברות: תחילת כל עליה (מפתח = אינדקס הפרשה הראשונה)
COMBINED = {
    21: [[35,1],[35,30],[37,17],[38,1],[39,2],[39,22],[40,1]],      # ויקהל־פקודי
    26: [[12,1],[13,24],[13,40],[13,55],[14,21],[14,33],[15,16]],   # תזריע־מצורע
    28: [[16,1],[16,25],[17,8],[18,22],[19,15],[19,33],[20,8]],     # אחרי־קדושים
    31: [[25,1],[25,19],[25,29],[25,39],[26,10],[27,1],[27,16]],    # בהר־בחוקותי
    41: [[30,2],[31,13],[32,1],[32,20],[33,50],[34,16],[35,9]],     # מטות־מסעי
    50: [[29,9],[30,1],[30,7],[30,15],[31,7],[31,14],[31,20]],      # נצבים־וילך
}
parashot = [{k: p[k] for k in ("name", "b", "a")} for p in tanach["parashot"]]
for i, a in COMBINED.items():
    assert a[0] == parashot[i]["a"][0] and a == sorted(a) and parashot[i]["b"] == parashot[i + 1]["b"]
    ch = tanach["books"][parashot[i]["b"]]["ch"]
    assert all(v <= len(ch[c - 1]) for c, v in a), i
dump("parashot.json", {"parashot": parashot, "combined": COMBINED})

psalms = next(b for b in tanach["books"] if b["k"] == "psalms")["ch"]
assert len(psalms) == 150
dump("tehillim.json", psalms)
dump("tanya.json", load("tanya", "tanya.json"))
avot = next(t for t in load("mishna", "mishna.json")["tractates"] if t["k"] == "pirkei-avot")["ch"]
assert len(avot) == 6 and all(m.strip() for c in avot for m in c)
dump("avot.json", avot)

# היום יום: הטקסטים יושבים בתוך index.html
s = open(os.path.join(apps, "היום יום", "index.html")).read()
i = s.index("const LOCAL_DATA = {") + len("const LOCAL_DATA = ")
hy = json.loads(re.sub(r",\s*}$", "}", s[i:s.index("};", i) + 1]))
assert len(hy) == 384 and all(v.strip() for v in hy.values())
dump("hayomyom.json", hy)
print({f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))})
