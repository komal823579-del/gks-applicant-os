"""Check the overview contacts against the official overview PDFs.

Every phone, fax, e-mail, web address, address line and note in
src/content/data/gksu-2027-overview-contacts.json was copied by hand from the
contact section of a university's overview PDF (S6). This script reads each
PDF again and checks that every value appears in it, as printed. It also lists
the e-mail addresses in each file that the app does not show, for review.

    python3 -I scripts/research/check_overview_contacts.py /tmp/gksu27

The folder is the one fetch_gksu_2027.sh unzipped the attachments into.
Requires pdftotext (poppler-utils). Exits with status 1 if a value is missing.
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, 'src', 'content', 'data', 'gksu-2027-overview-contacts.json')
UNIVERSITIES = os.path.join(ROOT, 'src', 'content', 'data', 'gksu-2027-universities.json')

# Values that are in the file but not as one run of text (table cells split
# across lines). Each was checked by reading the PDF page.
SPLIT_IN_PDF = {
    ('hufs', 'embassy', '+82-2-2173-2065, 2659'): 'table cell split over two lines: "+82-2-2173" / "-2065, 2659"',
    ('hufs', 'embassy', 'Office of International Admissions & Management'): 'table cell split over two lines, staff names in between',
}

MAIL = re.compile(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+')


def pdf_text(path, layout):
    args = ['pdftotext', '-enc', 'UTF-8'] + (['-layout'] if layout else []) + [path, '-']
    return subprocess.run(args, check=True, capture_output=True).stdout.decode('utf-8', 'replace')


def forms(text):
    """The text with runs of white space made single, and with no white space at all."""
    return re.sub(r'\s+', ' ', text), re.sub(r'\s+', '', text)


def find_pdf(base, rel):
    for dirpath, _dirs, files in os.walk(base):
        for name in files:
            full = os.path.join(dirpath, name)
            if full.replace(os.sep, '/').endswith('/' + rel):
                return full
    return None


def values(entry):
    for key in ('office', 'hours'):
        if entry.get(key):
            yield key, entry[key]
    for key in ('phones', 'phoneLabels', 'fax', 'emails', 'mailing', 'mailingKo', 'other'):
        for v in entry.get(key) or []:
            yield key, v
    for w in entry.get('websites') or []:
        yield 'websites', w['url']
        if w.get('label'):
            yield 'website label', w['label']


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    base = sys.argv[1]
    data = json.load(open(DATA, encoding='utf-8'))
    unis = {u['id']: u for u in json.load(open(UNIVERSITIES, encoding='utf-8'))['universities']}
    problems, checked = [], 0
    by_file = {}
    for e in data['entries']:
        key = (e['source']['zip'], e['source']['file'])
        by_file.setdefault(key, []).append(e)
        u = unis.get(e['universityId'])
        if u is None or {'zip': key[0], 'file': key[1]} not in u['sourceFiles']:
            problems.append(f"{e['universityId']}: source file is not one of the university's files: {key[1]}")
    overviews = {(f['zip'], f['file']) for u in unis.values() for f in u['sourceFiles'] if f['file'].endswith('.pdf')}
    for key in sorted(overviews - set(by_file)):
        problems.append(f'no entry for {key[1]}')

    for (zip_name, rel), entries in sorted(by_file.items()):
        path = find_pdf(base, rel)
        if path is None:
            problems.append(f'PDF not found under {base}: {rel}')
            continue
        texts = [forms(pdf_text(path, layout)) for layout in (True, False)]
        for e in entries:
            for kind, value in values(e):
                checked += 1
                spaced, bare = forms(value)
                if any(spaced in t[0] or bare in t[1] for t in texts):
                    continue
                reason = SPLIT_IN_PDF.get((e['universityId'], e['programme'], value))
                if reason:
                    print(f"  known: {e['universityId']} {kind} {value!r}: {reason}")
                    continue
                problems.append(f"{e['universityId']} ({e['programme']}) {kind} not found as printed: {value!r}")
        shown = {m.lower() for e in entries for m in e.get('emails', []) + MAIL.findall(' '.join(e.get('other') or []))}
        other = sorted({m for m in MAIL.findall(texts[1][0]) if m.lower() not in shown})
        if other:
            print(f"  not shown, {entries[0]['universityId']} ({entries[0]['programme']}): {', '.join(other)}")

    print(f'{len(data["entries"])} entries, {checked} values checked against {len(by_file)} PDFs')
    for p in problems:
        print('PROBLEM', p)
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
