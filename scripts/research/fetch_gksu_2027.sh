#!/usr/bin/env bash
# Download the attachments of the official 2027 GKS-U notice from Study in Korea
# and check them against the copies the app's content was verified with.
#
# Usage: scripts/research/fetch_gksu_2027.sh OUT_DIR
#
# A checksum mismatch means NIIED has replaced a file since 2026-12-06.
# Read the new file, update the content and the checksums below.
set -euo pipefail
OUT=${1:?usage: fetch_gksu_2027.sh OUT_DIR}
mkdir -p "$OUT"
JAR="$OUT/.cookies"
BASE=https://www.studyinkorea.go.kr
ATCH=FILE_000000000673717   # notice "2027 Global Korea Scholarship for Undergraduate Degrees", posted 2026-09-09

# fileSn | sha256 (as downloaded 2026-12-06) | file name
FILES=$(cat <<'LIST'
1|de133f3fbcb626540deec0f8b6722d2cef10c80e14c6d318ac19c5003fc5fcd5|2027 GKS-U Application Guidelines (English) 0914.pdf
2|fab5b6ab4637c1fefc07d9011d1c2e668c0d515fbdd96c09f03d66bf943bf37c|2027 GKS-U Application Guidelines (Korean) 0914.pdf
3|60dfe9f87bac2bc5e3423e9d11019454c62632a0c03075ced0fb520e8f9f12a9|2027 GKS-U Application Forms 0914.zip
4|90defabec718fd8d48cbc6ce566e502eaa2a603e0b489f1b196ee5fb1efc6120|University Information_Embassy Track (Type A).zip
5|b130bb0d185107d52325ff21216366204bba027f2fcdc3c26d30a379f82f3844|University Information_Embassy Track (Type B) A-C.zip
6|0af5ff4efbc284983018ec2771fe5cd4fd919b657df32e2a0e3cfe5b6223a094|University Information_Embassy Track (Type B) D-G.zip
7|2905d736504796a42b0f7ba139497aa8547a54af0069617bd5eacb9de36ca368|University Information_Embassy Track (Type B) H-K.zip
8|77001b59644a4d976b25999df17df0560359f4b118870a295c3363ca06699639|University Information_Embassy Track (Type B) M-Y.zip
9|02f01a3d3c5811c6c5fdb63af8809b289da3139dacf6031bcb3e8988f0368485|University Information_University Track.zip
LIST
)

curl -sS -c "$JAR" -o /dev/null --max-time 60 "$BASE/" || true
status=0
while IFS='|' read -r sn sum name; do
  dest="$OUT/$name"
  for try in 1 2 3 4 5; do
    if curl -sS -L -b "$JAR" --max-time 600 -o "$dest" "$BASE/cmm/fms/FileDown.do?atchFileId=$ATCH&fileSn=$sn" \
       && [ "$(stat -c %s "$dest" 2>/dev/null || echo 0)" -gt 1000 ]; then break; fi
    echo "retry $try: $name" >&2; sleep $((try * 3))
  done
  got=$(sha256sum "$dest" | cut -d' ' -f1)
  if [ "$got" = "$sum" ]; then echo "OK        $name"; else echo "CHANGED   $name  (sha256 $got)"; status=1; fi
done <<< "$FILES"

# Unzip each University Information file into a folder with the same name.
for z in "$OUT"/University\ Information_*.zip; do
  d="${z%.zip}"; rm -rf "$d"; mkdir -p "$d"; unzip -q -O cp949 "$z" -d "$d" 2>/dev/null || unzip -q "$z" -d "$d"
done
rm -f "$JAR"
exit $status
