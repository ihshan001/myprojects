"""
Appends translation keys to all four locales at once.

Usage: python3 scripts/add-keys.py <file.json>
where file.json is {"key": ["en", "si", "ta", "ar"], ...}

The key checker (scripts/check-i18n.mjs) is the safety net: if a screen uses a
key that is missing here, `npm run check` fails rather than shipping a raw key
to the user.
"""
import json
import sys

import glob
import os

# Every locale file, not a hard-coded four: a placeholder language added later
# must still receive new keys or the gate fails with a gap nobody expects.
LANGS = ['en'] + sorted(
    os.path.basename(p)[:-3]
    for p in glob.glob('src/i18n/locales/*.ts')
    if os.path.basename(p)[:-3] != 'en'
)


def main() -> None:
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(1)
    with open(sys.argv[1], encoding='utf-8') as fh:
        keys = json.load(fh)

    for idx, code in enumerate(LANGS):
        # Placeholder languages get the English text rather than nothing.
        value_idx = idx if idx < 4 else 0
        path = f'src/i18n/locales/{code}.ts'
        src = open(path, encoding='utf-8').read()
        marker = src.rindex('} as const;')
        existing_block = src[:marker]

        lines = []
        added = 0
        for key, values in keys.items():
            if f"'{key}':" in existing_block:
                continue  # never duplicate a key; TS would take the last one silently
            value = values[value_idx].replace("'", "\\'")
            lines.append(f"  '{key}': '{value}',")
            added += 1

        if lines:
            src = src[:marker] + '\n'.join(lines) + '\n' + src[marker:]
            open(path, 'w', encoding='utf-8').write(src)
        print(f'{code}: +{added} (skipped {len(keys) - added} existing)')


if __name__ == '__main__':
    main()
