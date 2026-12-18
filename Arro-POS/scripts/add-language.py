"""
Adds a language whose strings are not translated yet.

Usage: python3 scripts/add-language.py <code> <EnglishName> <NativeName> [rtl]

The gate (scripts/check-i18n.mjs) requires every locale to carry every key, so a
half-added language breaks the build. This script therefore copies the English
strings as placeholders and marks the file so nobody mistakes it for a finished
translation. A shopkeeper who selects the language sees English for the untranslated
rows rather than a blank screen or a raw 'billing.title' key.

Labels that are already language-neutral (product names, 'ARRO POS') are copied
verbatim; that is correct, not a placeholder.
"""
import re
import sys
from pathlib import Path

LOCALES = Path('src/i18n/locales')
INDEX = Path('src/i18n/index.ts')

COPY_AS_IS = {'en', 'si', 'ta', 'ar'}


def parse_locale(path: Path) -> list[tuple[str, str]]:
    """Return (key, raw value expression) pairs, preserving the source text."""
    text = path.read_text(encoding='utf-8')
    rows = []
    for m in re.finditer(r"^  '([^']+)':\s*(.+?),\s*$", text, re.M):
        rows.append((m.group(1), m.group(2)))
    return rows


def main() -> None:
    if len(sys.argv) < 4:
        print(__doc__)
        sys.exit(1)
    code, english, native = sys.argv[1], sys.argv[2], sys.argv[3]
    rtl = len(sys.argv) > 4 and sys.argv[4].lower() == 'rtl'

    target = LOCALES / f'{code}.ts'
    if target.exists():
        print(f'{target} already exists')
        sys.exit(1)

    rows = parse_locale(LOCALES / 'en.ts')
    body = '\n'.join(f'  {k!r}: {v},'.replace("'", "'", 1) for k, v in rows)
    # Write keys with single quotes to match the existing style.
    lines = [f"  '{k}': {v}," for k, v in rows]

    header = f'''/**
 * {english} ({code}) — PLACEHOLDER TRANSLATION.
 *
 * Every string below is still English. The file exists so the language can be
 * selected and the app stays usable; it is not a translation and should not be
 * presented as one. Replace the values with real {english} to finish it.
 */

export const {code} = {{
'''
    target.write_text(header + '\n'.join(lines) + '\n} as const;\n', encoding='utf-8')

    # Register it in index.ts: the import, the resource map, and the picker.
    src = INDEX.read_text(encoding='utf-8')
    src = src.replace(
        "import { ar } from './locales/ar';",
        f"import {{ ar }} from './locales/ar';\nimport {{ {code} }} from './locales/{code}';",
    )
    src = src.replace(
        "  ar: { translation: ar },",
        f"  ar: {{ translation: ar }},\n  {code}: {{ translation: {code} }},",
    )
    src = src.replace(
        "  { code: 'ar', label: 'Arabic', native: 'العربية', rtl: true },",
        f"  {{ code: 'ar', label: 'Arabic', native: 'العربية', rtl: true }},\n"
        f"  {{ code: '{code}', label: '{english}', native: '{native}', rtl: {'true' if rtl else 'false'} }},",
    )
    INDEX.write_text(src, encoding='utf-8')
    print(f'added {code} with {len(rows)} placeholder keys')


if __name__ == '__main__':
    main()
