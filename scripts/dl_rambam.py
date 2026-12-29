"""הורדת משנה תורה (ספריא) ולוחות הלימוד (Hebcal).  שימוש: python3 dl_rambam.py raw.json
נוסח ההלכות: תורת אמת, מנוקד (CC-BY-NC). ההקדמה, ומה שחסר בתורת אמת: ויקיטקסט (CC-BY-SA)."""
import json, subprocess, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor

def get(url):
    return json.loads(subprocess.run(["curl", "-sfL", "--retry", "3", "--max-time", "60", url], capture_output=True, check=True).stdout)

index = get("https://www.sefaria.org/api/index")
halakhah = next(c for c in index if c.get("category") == "Halakhah")
root = next(c for c in halakhah["contents"] if c.get("category") == "Mishneh Torah")
books = []
def walk(node, sefer):
    for c in node["contents"]:
        if "title" in c:
            if sefer and c["order"] <= 88: books.append((c["order"], c["title"], c["heTitle"], sefer))
        elif "Commentar" not in c.get("category", ""): walk(c, sefer or c["heCategory"])
walk(root, "")
books.sort()
assert [b[0] for b in books] == list(range(1, 89))

def book(b):
    d = get("https://www.sefaria.org/api/v3/texts/" + urllib.parse.quote(b[1].replace(" ", "_")) + "?version=hebrew|all")
    pick = lambda name: next((v["text"] for v in d["versions"] if v["versionTitle"].startswith(name)), None)
    return {"title": b[1], "he": b[2], "sefer": b[3], "te": pick("Torat Emet"), "ws": pick("Wikisource Mishneh Torah")}

def learning(job):
    k, start, end = job
    d = get(f"https://www.hebcal.com/hebcal?v=1&cfg=json&start={start}&end={end}&{k}=on&maj=off&min=off&mod=off&nx=off&mf=off&ss=off")
    return [[k, i["date"], i["title"]] for i in d["items"] if i["category"].startswith("dailyRambam")]

jobs = [(k, f"{y}-{a}", f"{y}-{b}") for k in ("dr1", "dr3") for y in range(2023, 2027) for a, b in (("01-01", "06-29"), ("06-30", "12-31"))]
with ThreadPoolExecutor(5) as ex:
    res = {"books": list(ex.map(book, books)), "schedule": sorted(x for r in ex.map(learning, jobs) for x in r)}
json.dump(res, open(sys.argv[1], "w"), ensure_ascii=False)
