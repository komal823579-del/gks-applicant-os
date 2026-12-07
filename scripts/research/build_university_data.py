"""Build the University and Department Explorer data from the official
2027 GKS-U "University Information" files.

Usage (from the repository root):

    python3 -I scripts/research/build_university_data.py EXTRACTED_DIR

EXTRACTED_DIR holds the six official "University Information" zip files,
each unzipped into a folder named like the zip (see SOURCE_ZIPS). Each
university folder
contains "1. ... Available Departments(...).xlsx" and "2. ... Overview of
University(...).pdf". Folders under a path containing
"University Track(UIC)" or "University Track(Associate Degree)" are the
University Track programmes; every other folder is the Embassy Track.

Writes:
  src/content/data/gksu-2027-universities.json
  src/content/data/gksu-2027-departments.json
  docs/research/data/gksu-2027-data-quality.md

The script never invents data. It copies the text as published, adds
normalised keys for filtering, and logs every correction it makes.
Requires openpyxl.
"""

import collections
import json
import os
import re
import sys

import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
META = os.path.join(ROOT, "scripts", "research", "gksu-2027-universities.meta.json")
OUT_UNI = os.path.join(ROOT, "src", "content", "data", "gksu-2027-universities.json")
OUT_DEPT = os.path.join(ROOT, "src", "content", "data", "gksu-2027-departments.json")
OUT_REPORT = os.path.join(ROOT, "docs", "research", "data", "gksu-2027-data-quality.md")

# The six "University Information" attachments of the official notice.
# Unzip each one into a folder with the same name (without ".zip").
SOURCE_ZIPS = [
    "University Information_Embassy Track (Type A).zip",
    "University Information_Embassy Track (Type B) A-C.zip",
    "University Information_Embassy Track (Type B) D-G.zip",
    "University Information_Embassy Track (Type B) H-K.zip",
    "University Information_Embassy Track (Type B) M-Y.zip",
    "University Information_University Track.zip",
]

# ---------------------------------------------------------------- headers

def norm(v):
    if v is None:
        return ""
    s = str(v).replace("\r", "\n").replace(" ", " ")
    s = re.sub(r"[ \t]+", " ", s)
    s = "\n".join(line.strip() for line in s.split("\n"))
    return re.sub(r"\n+", "\n", s).strip()


def one_line(s):
    return re.sub(r"\s+", " ", s).strip()


def key_for(h):
    h1 = " ".join(h.split()).lower()
    if h1 in ("no.", "no"):
        return "no"
    if h1 == "대학명":
        return "uniKo"
    if h1.startswith("university"):
        return "uniEn"
    if h1 in ("application track", "application track type"):
        return "track"
    if h1 == "embassy track type":
        return "embassyType"
    if h1 == "univ. track applicable programs":
        return "univProgram"
    if h1 == "campus location":
        return "campus"
    if h1 == "단과대학":
        return "collegeKo"
    if h1 == "college":
        return "college"
    if h1.startswith("학과명") or h1.startswith("모집단위"):
        return "deptKo"
    if h1.startswith("department"):
        return "deptEn"
    if h1.replace(" ", "") == "학과계열":
        return "fieldKo"
    if h1.startswith("field of study"):
        return "field"
    if h1 == "degree program":
        return "degree"
    if h1.startswith("period"):
        return "years"
    if h1 == "medium of instruction":
        return "medium"
    if h1.startswith("required topik"):
        return "topik"
    if h1 == "program starts":
        return "starts"
    if h1.startswith("website url"):
        return "url"
    if h1.startswith("website for application"):
        return "applyUrl"
    if h1.startswith("telephone"):
        return "phone"
    if h1.startswith("email"):
        return "email"
    if h1.startswith("remarks"):
        return "remarks"
    return None


def read_rows(path, problems):
    """Yield (sheet_index, sheet_title, row_number, record) for every row
    that has a department name in English or Korean."""
    wb = openpyxl.load_workbook(path, data_only=True)
    for si, ws in enumerate(wb.worksheets):
        merged = {}
        for rng in ws.merged_cells.ranges:
            tl = ws.cell(rng.min_row, rng.min_col).value
            for r in range(rng.min_row, rng.max_row + 1):
                for c in range(rng.min_col, rng.max_col + 1):
                    merged[(r, c)] = tl

        def val(r, c):
            return merged[(r, c)] if (r, c) in merged else ws.cell(r, c).value

        hdr_row, headers = None, None
        for r in range(1, min(ws.max_row, 15) + 1):
            vals = [norm(val(r, c)) for c in range(1, ws.max_column + 1)]
            if vals and vals[0].lower().startswith("no") and any(v.startswith("Department") for v in vals):
                hdr_row, headers = r, vals
                break
        if hdr_row is None:
            problems.append(f"Sheet '{ws.title.strip()}' in {os.path.basename(path)} has no department table (not read as departments)")
            continue
        cols = {}
        for c, h in enumerate(headers, start=1):
            k = key_for(h)
            if k is None:
                if h:
                    problems.append(f"Unknown column '{one_line(h)}' in sheet '{ws.title}' of {os.path.basename(path)}")
                continue
            if k == "remarks" and "remarks" in cols:
                cols.setdefault("remarks2", c)
            else:
                cols.setdefault(k, c)
        for r in range(hdr_row + 1, ws.max_row + 1):
            rec = {k: norm(val(r, c)) for k, c in cols.items()}
            if "remarks2" in rec:
                extra = rec.pop("remarks2")
                rec["remarks"] = "\n".join(x for x in [rec.get("remarks", ""), extra] if x)
            if not rec.get("deptEn") and not rec.get("deptKo"):
                continue
            yield si, ws.title.strip(), r, rec

# ---------------------------------------------------------------- normalisers

REGIONS = {
    "seoul": "Seoul",
    "incheon-gyeonggi": "Incheon & Gyeonggi",
    "gangwon": "Gangwon",
    "chungcheong": "Chungcheong (incl. Daejeon & Sejong)",
    "jeolla": "Jeolla (incl. Gwangju)",
    "gyeongsang": "Gyeongsang (incl. Busan, Daegu & Ulsan)",
    "jeju": "Jeju",
}

# Campus text exactly as published (lower-cased, spaces collapsed) -> region.
# Unknown values stop the build so that a person reviews them.
CAMPUS_REGION = {
    "seoul": "seoul", "seooul": "seoul", "seoul / sinchon": "seoul", "seoul(sinchon)": "seoul",
    "seoul/ gwanak": "seoul", "seoul /yeongeon": "seoul", "seoul / dongjak": "seoul",
    "nowon-gu / seoul": "seoul", "humanities&social sciences/seoul": "seoul",
    "incheon": "incheon-gyeonggi", "incheon / gyeyang": "incheon-gyeonggi",
    "gyeonggi / suwon": "incheon-gyeonggi", "natural sciences/gyeonggi, suwon": "incheon-gyeonggi",
    "da vinci(anseong)": "incheon-gyeonggi", "gyeonggi / goyang": "incheon-gyeonggi",
    "yong-in": "incheon-gyeonggi", "gyeonggi / yongin": "incheon-gyeonggi",
    "gyeonggi-do / uiwang": "incheon-gyeonggi", "gyeonggi/ namyangju": "incheon-gyeonggi",
    "gyeonggi / namyangju": "incheon-gyeonggi", "gyeonggi / yangju": "incheon-gyeonggi",
    "osan, gyeonggi-do": "incheon-gyeonggi", "bucheon-si, /gyeonggi-do": "incheon-gyeonggi",
    # Kyung Hee's "Global" campus: the overview PDF gives its address in Yongin, Gyeonggi-do.
    "global": "incheon-gyeonggi",
    "gangwon / chuncheon": "gangwon", "gangwon / samcheok": "gangwon", "gangwon / dogye": "gangwon",
    "gangwon / gangneung": "gangwon", "gangwon / wonju": "gangwon",
    "daejeon": "chungcheong", "daejeon /yuseong": "chungcheong", "sejong": "chungcheong",
    "cheongju": "chungcheong", "gaesin / cheongju": "chungcheong",
    "cheonan /chungnam": "chungcheong", "asan /chungnam": "chungcheong",
    "chungnam / cheonan": "chungcheong", "chungnam / gongju": "chungcheong",
    "chungnam / yesan": "chungcheong", "chungnam / nonsan": "chungcheong",
    "chungnam / asan": "chungcheong", "chungnam/asan": "chungcheong",
    "chungbuk / chungju": "chungcheong", "chungbuk / jeungpyeong": "chungcheong",
    "chungbuk / jecheon": "chungcheong",
    "gwangju": "jeolla", "yeosu": "jeolla", "jeollanamdo / suncheon": "jeolla",
    "jeonbuk state / jeonju": "jeolla", "jeonbuk state/ iksan": "jeolla", "jeonju/ namwon": "jeolla",
    "gunsan/jeollabuk-do": "jeolla", "jeonbuk / iksan": "jeolla",
    "busan": "gyeongsang", "busan / seunghak": "gyeongsang", "busan / bumin": "gyeongsang",
    "busan / seunghak campus": "gyeongsang", "busan / sasang-gu": "gyeongsang",
    "daeyeon / busan": "gyeongsang", "yangsan": "gyeongsang", "miryang": "gyeongsang",
    "changwon/ gyeongsangnam-do": "gyeongsang", "gyeongnam / gimhae": "gyeongsang",
    "jinju/gajwa": "gyeongsang", "jinju/chilam": "gyeongsang", "jinju/gajwa/chilam": "gyeongsang",
    "tongyeong": "gyeongsang", "ulsan": "gyeongsang",
    "daegu": "gyeongsang", "seongseo / daegu": "gyeongsang", "daemyung / daegu": "gyeongsang",
    "daegu / nam-gu": "gyeongsang", "sangju": "gyeongsang",
    "gyeongbuk/ gyeongsan": "gyeongsang", "gyeongbuk / gyeongsan": "gyeongsang",
    "gyeonbuk / gyeongsan": "gyeongsang", "gyeongbuk / andong": "gyeongsang",
    "gyeongbuk / yechon": "gyeongsang", "gyeongbuk / pohang": "gyeongsang",
    "gyeongsangbuk-do/gumi": "gyeongsang",
    "ara / jeju": "jeju", "jeju / jejusi": "jeju",
}

FIELDS = {
    "engineering": "Engineering",
    "natural-sciences": "Natural Sciences",
    "social-sciences": "Social Sciences",
    "humanities": "Humanities",
    "humanities-social": "Humanities & Social Sciences",
    "arts-sports": "Arts & Sports",
    "ai": "Artificial Intelligence (AI)",
    "education": "Education",
    "medicine": "Medicine",
    "nursing-health": "Nursing & Health",
    "unspecified": "Not specified",
}
FIELD_KO = {
    "공학": "engineering", "자연": "natural-sciences", "사회": "social-sciences", "인문": "humanities",
    "인문·사회": "humanities-social", "인문사회": "humanities-social", "예체능": "arts-sports",
    "인공지능(AI)": "ai", "교육": "education", "의학": "medicine", "간호보건": "nursing-health",
}
FIELD_EN = {
    "engineering": "engineering", "engneering": "engineering",
    "natural sciences": "natural-sciences", "natural science": "natural-sciences",
    "social sciences": "social-sciences", "social science": "social-sciences",
    "humanities": "humanities",
    "humanities and social science": "humanities-social", "humanities and social sciences": "humanities-social",
    "humanities & social sciences": "humanities-social",
    "arts & sports": "arts-sports", "entertainment & sports": "arts-sports",
    "arts and physical education": "arts-sports",
    "artificial intelligence(ai)": "ai", "artificial intelligence (ai)": "ai",
    "education": "education", "medicine": "medicine", "nursing, health": "nursing-health",
}


def field_key(en, ko, log, where):
    k_ko = FIELD_KO.get(re.sub(r"\s+", "", ko)) if ko and ko != "-" else None
    k_en = FIELD_EN.get(one_line(en).lower()) if en and en != "-" else None
    if en and en != "-" and k_en is None:
        log("field", f"{where}: unknown English field '{one_line(en)}'")
    if ko and ko != "-" and k_ko is None:
        log("field", f"{where}: unknown Korean field '{one_line(ko)}'")
    if k_ko and k_en and k_ko != k_en:
        log("field-mismatch", f"{where}: English field '{one_line(en)}' differs from Korean '{one_line(ko)}'; the Korean value is used for filtering")
    return k_ko or k_en or "unspecified"


def english_share(medium):
    m = one_line(medium).lower()
    if not m:
        return "unknown"
    if re.search(r"english\s*100\s*%", m) or m == "english":
        return "full"
    if "english" in m:
        return "partial"
    return "none"


def topik_min(text):
    levels = [int(x) for x in re.findall(r"TOPIK\s*(?:level\s*)?(\d)", text, re.I)]
    return min(levels) if levels else None


def also_english(text):
    return bool(re.search(r"TOEFL|IELTS|TEPS|TOEIC|CEFR|English", text, re.I))


def start_key(s):
    t = s.lower()
    has_m, has_s = "march" in t, "september" in t
    if has_m and has_s:
        return "march-or-september"
    if has_m:
        return "march"
    if has_s:
        return "september"
    return "unknown"


def degree_key(s, program):
    t = s.lower()
    if "associate" in t:
        return "associate"
    if "bachelor" in t:
        return "bachelor"
    return "associate" if program == "associate" else "bachelor"


URL_RE = re.compile(r"^https?://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?$")
EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
# An e-mail address in remarks whose domain was cut short (".ac.k"). It is
# completed only when the same address domain, complete, appears elsewhere in
# the university's files, and every completion is logged.
TRUNCATED_EMAIL = re.compile(r"([\w.+-]+@[\w-]+\.ac)\.k\b(?!r)")


def complete_emails(text, known_domains, log, where):
    def fix(m):
        domain = m.group(1).split("@")[1] + ".kr"
        if domain not in known_domains:
            return m.group(0)
        log("email-fixed", f"{where}: '{m.group(0)}' -> '{m.group(1)}.kr' (domain cut short in the file; completed from the university's other addresses)")
        return m.group(1) + ".kr"
    return TRUNCATED_EMAIL.sub(fix, text)
URL_IN_TEXT = re.compile(r"(?:https?://|www\.)[^\s,;<>\"'()\[\]]+", re.I)
BARE_DOMAIN = re.compile(r"^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(?:/\S*)?$")

# Published addresses with an obvious typo. Each correction was checked by
# opening the corrected address on 2026-12-06 (HTTP 200).
KNOWN_URL_FIXES = {
    "http://ereligion.sogang.ac.k/": "http://ereligion.sogang.ac.kr/",
    "https://logistics.jnu.ac.k": "https://logistics.jnu.ac.kr",
}


def fix_one(u, log, where):
    u = u.rstrip(".,;:)")
    if u in KNOWN_URL_FIXES:
        log("url-fixed", f"{where}: '{u}' -> '{KNOWN_URL_FIXES[u]}' (typo in the file; corrected address checked)")
        u = KNOWN_URL_FIXES[u]
    m = re.match(r"^((?:https?://)+)(.*)$", u, re.I)
    if m:
        schemes = re.findall(r"https?://", m.group(1), re.I)
        fixed = schemes[-1].lower() + m.group(2)
        if fixed != u:
            log("url-fixed", f"{where}: '{u}' -> '{fixed}'")
    else:
        # Published without a scheme (e.g. "www.example.ac.kr"). http:// works for
        # sites with or without HTTPS, because HTTPS sites redirect.
        fixed = "http://" + u
    if not URL_RE.match(fixed):
        log("url-dropped", f"{where}: '{u}' is not a usable web address")
        return None
    return fixed


def clean_urls(raw, log, where):
    """Every web address in a cell, in the order published."""
    text = one_line(raw or "")
    if not text or text in ("-", "N/A", "n/a"):
        return []
    found = URL_IN_TEXT.findall(text)
    if not found:
        # e.g. "fineart.kangwon.ac.kr icd.kangwon.ac.kr"
        found = [t for t in re.split(r"[\s,;]+", text) if BARE_DOMAIN.match(t)]
    if not found:
        log("url-dropped", f"{where}: '{text[:120]}' has no web address")
        return []
    out = []
    for u in found:
        for k, v in KNOWN_URL_FIXES.items():
            if u.rstrip(".,;:)") == k:
                u = k
        f = fix_one(u, log, where)
        if f and f not in out:
            out.append(f)
    return out


# ---------------------------------------------------------------- build


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = os.path.abspath(sys.argv[1])
    meta = json.load(open(META, encoding="utf-8"))
    unis = meta["universities"]
    by_folder = {}
    for u in unis:
        for f in u["folders"]:
            if f in by_folder and by_folder[f] != u["id"]:
                sys.exit(f"Folder name '{f}' is mapped twice")
            by_folder[f] = u["id"]
    uni_by_id = {u["id"]: u for u in unis}

    log_entries = collections.defaultdict(list)

    def log(kind, msg):
        log_entries[kind].append(msg)

    problems = []
    departments = []
    uni_notes = collections.defaultdict(list)
    uni_ko = collections.defaultdict(collections.Counter)
    uni_campuses = collections.defaultdict(list)
    uni_files = collections.defaultdict(set)
    seen_folders = collections.defaultdict(set)

    xlsx_files = []
    for dp, _, fn in os.walk(src):
        for f in fn:
            if f.lower().endswith(".xlsx") and not f.startswith("~$"):
                xlsx_files.append(os.path.join(dp, f))
    xlsx_files.sort()

    # The overview PDF in each university folder is a source file too.
    for dp, _, fn in os.walk(src):
        for f in fn:
            rel = os.path.relpath(os.path.join(dp, f), src)
            top = rel.split(os.sep)[0]
            folder = os.path.basename(dp)
            if f.lower().endswith(".pdf") and folder in by_folder and top + ".zip" in SOURCE_ZIPS:
                uni_files[by_folder[folder]].add((top + ".zip", os.path.relpath(os.path.join(dp, f), os.path.join(src, top)).replace(os.sep, "/")))

    for path in xlsx_files:
        rel = os.path.relpath(path, src)
        folder = os.path.basename(os.path.dirname(path))
        if folder not in by_folder:
            sys.exit(f"Unmapped university folder '{folder}' ({rel}). Add it to {META}.")
        uid = by_folder[folder]
        u = uni_by_id[uid]
        if "University Track(UIC)" in rel:
            program = "uic"
        elif "University Track(Associate Degree)" in rel:
            program = "associate"
        else:
            program = "embassy"
        if program == "embassy" and not u["embassyType"]:
            sys.exit(f"{uid} has Embassy Track files but no embassyType in the guideline list")
        if program == "uic" and not u["uic"]:
            sys.exit(f"{uid} has UIC files but is not a UIC institution in the guideline list")
        if program == "associate" and not u["associate"]:
            sys.exit(f"{uid} has Associate files but is not an Associate institution in the guideline list")
        seen_folders[uid].add(program)
        top = rel.split(os.sep)[0]
        if top + ".zip" not in SOURCE_ZIPS:
            sys.exit(f"'{top}' is not named after an official zip file. Unzip each file into a folder named like the zip (without .zip): {SOURCE_ZIPS}")
        uni_files[uid].add((top + ".zip", os.path.relpath(path, os.path.join(src, top)).replace(os.sep, "/")))

        rows = list(read_rows(path, problems))
        applicable_in_sheet = collections.defaultdict(list)  # sheet index -> department dicts
        second_year_mode = {}  # sheet index -> header text
        p = {"embassy": "e", "uic": "u", "associate": "a"}[program]

        for si, sheet, rnum, rec in rows:
            where = f"{u['nameEn']} ({program}) sheet '{sheet}' row {rnum}"
            name_en, name_ko = rec.get("deptEn", ""), rec.get("deptKo", "")

            # Footnote rows: the same note text merged across the whole row.
            if name_en.startswith(("*", "※")) and rec.get("no", "") == name_en:
                note = one_line(name_en.lstrip("*※ "))
                if note not in uni_notes[uid]:
                    uni_notes[uid].append(note)
                log("footnote", f"{where}: kept as a university note: '{note[:90]}'")
                continue

            # "Choose from the 2nd year" lists: header row, then reference-only rows.
            if name_en.startswith("※") or name_ko.startswith("※"):
                second_year_mode[si] = one_line(name_en.lstrip("※ ↓").rstrip("↓ "))
                log("second-year", f"{where}: start of a reference-only list: '{second_year_mode[si][:100]}'")
                continue
            if si in second_year_mode:
                option = one_line(name_en) if name_en else one_line(name_ko)
                lines = [x.strip() for x in name_en.split("\n") if x.strip()]
                head = re.sub(r"\s+", "", lines[0].lower()) if lines else ""
                target = None
                cands = applicable_in_sheet[si]
                for d in cands:
                    if head and re.sub(r"\s+", "", d["nameEn"].lower()) == head:
                        target = d
                if target is None and len(cands) == 1:
                    target = cands[0]
                if target is not None:
                    opts = lines[1:] if (len(lines) > 1 and target is not None and head == re.sub(r"\s+", "", target["nameEn"].lower())) else [option]
                    target.setdefault("secondYearOptions", []).extend(o.lstrip("- ").strip() for o in opts)
                    target["secondYearNote"] = second_year_mode[si]
                    log("second-year", f"{where}: '{option[:60]}' attached to '{target['nameEn']}'")
                else:
                    note = f"{second_year_mode[si]}: {option}"
                    uni_notes[uid].append(note)
                    log("second-year", f"{where}: no matching department; kept as a university note")
                continue

            # Keimyung publishes "Keimyung Adams College" in the Korean column and "-" in English.
            if name_en in ("", "-") and re.match(r"^[A-Za-z][A-Za-z .,&()'-]+$", name_ko):
                log("name-fixed", f"{where}: English name was '{name_en}', Korean column holds '{name_ko}'; used it as the English name")
                name_en, name_ko = name_ko, ""
            if not name_en:
                log("name-missing", f"{where}: no English name; Korean name '{one_line(name_ko)}' shown instead")

            if rec.get("uniKo"):
                uni_ko[uid][rec["uniKo"].replace("\n", "")] += 1
            if program == "embassy":
                t = rec.get("embassyType", "")
                if t and t not in ("A", "B"):
                    log("type", f"{where}: unexpected Embassy Track type '{one_line(t)}'")
                elif t and t != u["embassyType"]:
                    log("type-mismatch", f"{where}: file says Type {t}, guideline says Type {u['embassyType']}; guideline used")

            campus = one_line(rec.get("campus", ""))
            region = CAMPUS_REGION.get(campus.lower()) if campus else None
            if campus and region is None:
                sys.exit(f"Unmapped campus '{campus}' at {where}. Add it to CAMPUS_REGION after checking the overview PDF.")
            if campus and campus not in uni_campuses[uid]:
                uni_campuses[uid].append(campus)

            medium = one_line(rec.get("medium", ""))
            topik = rec.get("topik", "").strip()
            d = {
                "id": f"{uid}-{p}{si + 1}-{rnum}",
                "uni": uid,
                "program": program,
                "nameEn": one_line(name_en) or one_line(name_ko),
            }
            if name_ko:
                d["nameKo"] = one_line(name_ko)
            if rec.get("college"):
                d["college"] = one_line(rec["college"])
            d["field"] = field_key(rec.get("field", ""), rec.get("fieldKo", ""), log, where)
            d["degree"] = degree_key(rec.get("degree", ""), program)
            if not rec.get("degree"):
                log("degree-missing", f"{where}: degree column empty; '{d['degree']}' assumed from the programme")
            if rec.get("years"):
                d["years"] = one_line(rec["years"])
            if medium:
                d["medium"] = medium
            d["english"] = english_share(medium)
            if re.search(r"korean\s*1[01][0-9]\s*%", medium, re.I) and not re.search(r"korean\s*100\s*%", medium, re.I):
                log("medium-typo", f"{where}: medium of instruction published as '{medium}'")
            if topik:
                d["topik"] = topik
            d["topikMin"] = topik_min(topik)
            if topik and d["topikMin"] is None:
                log("topik-none", f"{where}: no TOPIK level in '{one_line(topik)[:90]}'")
            d["alsoEnglish"] = also_english(topik)
            if rec.get("starts"):
                d["starts"] = one_line(rec["starts"])
            d["startKey"] = start_key(rec.get("starts", ""))
            if campus:
                d["campus"] = campus
                d["region"] = region
            urls = clean_urls(rec.get("url", ""), log, where)
            if urls:
                d["urls"] = urls
            if program != "embassy":
                apply_urls = clean_urls(rec.get("applyUrl", ""), log, where)
                if apply_urls:
                    d["applyUrls"] = apply_urls
                if rec.get("phone"):
                    d["phone"] = one_line(rec["phone"])
                em = one_line(rec.get("email", ""))
                if em:
                    if EMAIL_RE.match(em):
                        d["email"] = em
                    else:
                        log("email-dropped", f"{where}: '{em}' is not a single e-mail address")
            if rec.get("remarks"):
                d["remarks"] = rec["remarks"]
            departments.append(d)
            applicable_in_sheet[si].append(d)

    # Complete e-mail addresses cut short in remarks, from each university's own complete addresses.
    for uid in {d["uni"] for d in departments}:
        known = set()
        for d in departments:
            if d["uni"] == uid and d.get("remarks"):
                known |= {m.split("@")[1] for m in re.findall(r"[\w.+-]+@[\w.-]+\.kr\b", d["remarks"])}
        for d in departments:
            if d["uni"] == uid and d.get("remarks"):
                d["remarks"] = complete_emails(d["remarks"], known, log, f"{d['id']}")
    # Every institution in the guideline must have files for each of its programmes.
    for u in unis:
        expected = set()
        if u["embassyType"]:
            expected.add("embassy")
        if u["uic"]:
            expected.add("uic")
        if u["associate"]:
            expected.add("associate")
        missing = expected - seen_folders[u["id"]]
        if missing:
            sys.exit(f"{u['id']}: no official files for {sorted(missing)}")

    out_unis = []
    for u in unis:
        uid = u["id"]
        deps = [d for d in departments if d["uni"] == uid]
        counts = collections.Counter(d["program"] for d in deps)
        regions = sorted({d["region"] for d in deps if d.get("region")}, key=list(REGIONS).index)
        links = []
        for raw in u["links"]:
            for cu in clean_urls(raw, log, f"{u['nameEn']} website"):
                if cu not in links:
                    links.append(cu)
        ko = uni_ko[uid].most_common(1)[0][0] if uni_ko[uid] else ""
        rec = {
            "id": uid,
            "nameEn": u["nameEn"],
            "nameKo": ko,
            "embassyType": u["embassyType"],
            "uic": u["uic"],
            "associate": u["associate"],
            "campuses": uni_campuses[uid],
            "regions": regions,
            "links": links,
            "departmentCounts": {k: counts.get(k, 0) for k in ("embassy", "uic", "associate") if counts.get(k, 0)},
            "sourceFiles": [{"zip": z, "file": f} for z, f in sorted(uni_files[uid])],
        }
        if u.get("uicQuotas"):
            rec["uicQuotas"] = u["uicQuotas"]
        if u.get("nameInGuideline"):
            rec["nameInGuideline"] = u["nameInGuideline"]
        if u.get("linkNote"):
            rec["linkNote"] = u["linkNote"]
        if uni_notes[uid]:
            rec["notes"] = uni_notes[uid]
        out_unis.append(rec)

    provenance = {
        "programYear": 2027,
        "program": "GKS-U",
        "sourceNotice": "https://www.studyinkorea.go.kr/ko/notice/scholarshipsList.do (Scholarship notices, '2027 Global Korea Scholarship for Undergraduate Degrees Application Guidelines', posted 2026-09-09)",
        "sourceAttachments": SOURCE_ZIPS,
        "lastVerified": "2026-12-06",
    }
    os.makedirs(os.path.dirname(OUT_UNI), exist_ok=True)
    with open(OUT_UNI, "w", encoding="utf-8") as f:
        json.dump({**provenance, "regions": REGIONS, "fields": FIELDS, "universities": out_unis}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    with open(OUT_DEPT, "w", encoding="utf-8") as f:
        json.dump({**provenance, "departments": departments}, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")

    # ------------------------------------------------------------ report
    os.makedirs(os.path.dirname(OUT_REPORT), exist_ok=True)
    pc = collections.Counter(d["program"] for d in departments)
    lines = [
        "# 2027 GKS-U university files — data quality log",
        "",
        "Generated by `scripts/research/build_university_data.py`. Do not edit by hand.",
        "",
        f"- Institutions: {len(out_unis)} (Type A {sum(1 for u in out_unis if u['embassyType'] == 'A')}, "
        f"Type B {sum(1 for u in out_unis if u['embassyType'] == 'B')}, "
        f"UIC {sum(1 for u in out_unis if u['uic'])}, Associate {sum(1 for u in out_unis if u['associate'])})",
        f"- Department entries: {len(departments)} (Embassy Track {pc['embassy']}, UIC {pc['uic']}, Associate {pc['associate']})",
        f"- Excel files read: {len(xlsx_files)}",
        "",
        "Every value shown in the app is the text the university published. The build only adds",
        "normalised keys for filtering (field, region, TOPIK minimum, English share, start month)",
        "and records each correction below.",
        "",
    ]
    if problems:
        lines += ["## Sheets without a department table", ""] + [f"- {p}" for p in problems] + [""]
    titles = {
        "footnote": "Footnote rows kept as university notes",
        "second-year": "Reference-only '2nd year' department lists (not selectable when applying)",
        "name-fixed": "Department names corrected",
        "name-missing": "Department names missing in English",
        "field-mismatch": "English and Korean field of study disagree",
        "field": "Unknown field values",
        "type": "Unexpected Embassy Track type values",
        "type-mismatch": "Type A/B in file differs from the guideline",
        "degree-missing": "Degree column empty",
        "medium-typo": "Medium of instruction with impossible percentages (published as-is)",
        "topik-none": "Language requirement without a TOPIK level",
        "url-fixed": "Web addresses corrected",
        "url-dropped": "Web addresses dropped",
        "email-dropped": "E-mail values dropped",
        "email-fixed": "E-mail addresses completed",
    }
    for kind, title in titles.items():
        items = log_entries.get(kind)
        if not items:
            continue
        lines += [f"## {title} ({len(items)})", ""] + [f"- {x}" for x in items] + [""]
    with open(OUT_REPORT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"universities: {len(out_unis)}  departments: {len(departments)}  {dict(pc)}")
    for kind, items in sorted(log_entries.items()):
        print(f"  {kind}: {len(items)}")
    if problems:
        print("structural problems:", len(problems))


if __name__ == "__main__":
    main()
