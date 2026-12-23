#!/usr/bin/env python3
"""Builds quran-data.js from the public Al Quran Cloud API (edition: quran-uthmani).

The Quran text is never edited by hand: it is downloaded from the API and written
out as-is, one array entry per ayah. The only change made here is a *display* split:
the basmala that the source includes at the start of the first ayah of most surahs
is cut off into its own field so the reader can show it as a heading. Ayah 1 of
surah 1 keeps its basmala (it is ayah 1), and surah 9 has none.

Usage:  python3 tools/build-quran-data.py > quran-data.js
"""
import json
import re
import sys
import urllib.request
from datetime import date

API = "https://api.alquran.cloud/v1/quran/quran-uthmani"
# Marks that carry no letter: harakat, shadda, sukun, dagger alef, small marks.
MARKS = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")


def bare(text):
    return MARKS.sub("", text)


def split_basmala(first, basmala):
    """Returns (rest, True) when `first` opens with the basmala, else (first, False).

    Matches on the letters only, because the source spells the basmala of surahs
    95 and 97 with a shadda on the baa that shifts the diacritics around.
    """
    target = bare(basmala)
    seen = ""
    for i, ch in enumerate(first):
        if not MARKS.match(ch):
            seen += ch
            if not target.startswith(seen):
                return first, False
            if seen == target:
                rest = first[i + 1:]
                while rest and (MARKS.match(rest[0]) or rest[0] == " "):
                    rest = rest[1:]
                return (rest, True) if rest else (first, False)
    return first, False


def main() -> None:
    with urllib.request.urlopen(API, timeout=60) as resp:
        payload = json.load(resp)
    surahs = payload["data"]["surahs"]

    canonical = surahs[0]["ayahs"][0]["text"].lstrip("\ufeff")

    out = []
    for s in surahs:
        name = s["name"]
        if name.startswith("سُورَةُ "):
            name = name[len("سُورَةُ "):]
        ayahs = [a["text"].lstrip("\ufeff") for a in s["ayahs"]]
        basmala = None
        if s["number"] not in (1, 9):
            ayahs[0], cut = split_basmala(ayahs[0], canonical)
            if cut:
                basmala = canonical
        out.append({
            "n": s["number"],
            "name": name,
            "type": "مكية" if s["revelationType"] == "Meccan" else "مدنية",
            "ayahs": ayahs,
            "basmala": basmala,
        })

    data = {
        "edition": payload["data"]["edition"]["identifier"],
        "source": API,
        "fetched": date.today().isoformat(),
        "surahs": out,
    }
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    sys.stdout.write(
        "/* القرآن الكريم — رسم عثماني. مصدر النص: %s\n"
        "   تم التنزيل في %s. النص منقول كما هو من المصدر بدون أي تعديل؛\n"
        "   البسملة اللي المصدر بيحطها في أول آية اتنقلت لمكان لوحدها للعرض بس.\n"
        "   لإعادة التوليد: python3 tools/build-quran-data.py > quran-data.js */\n"
        "window.QURAN_DATA=%s;\n" % (API, data["fetched"], body)
    )


if __name__ == "__main__":
    main()
