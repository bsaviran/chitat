"""הורדת רש"י על התורה מספריא (נחלת הכלל).  שימוש: python3 dl.py rashi.json"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

def get(book):
    r = subprocess.run(["curl", "-sfL", "--retry", "3", "--max-time", "90",
                        f"https://www.sefaria.org/api/v3/texts/Rashi_on_{book}?version=hebrew"], capture_output=True, check=True)
    v = json.loads(r.stdout)["versions"][0]
    print(book, v["versionTitle"], v["license"])
    return v["text"]

with ThreadPoolExecutor(5) as ex:
    res = list(ex.map(get, ["Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy"]))
json.dump(res, open(sys.argv[1], "w"), ensure_ascii=False)
