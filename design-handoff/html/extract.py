"""Extract readable markup from a design-canvas HTML export into design-handoff/html layout.

python3 -I extract.py <export.html> <out-dir> <names-from-dir>

The export is a bundle: a manifest of gzip+base64 pages, each page itself a bundle whose
__bundler/template holds the page markup. Names come from the existing extract (same order).
"""
import base64
import gzip
import hashlib
import html
import json
import os
import re
import sys


def script_block(s, kind):
    m = re.search(r'<script type="' + re.escape(kind) + r'">', s)
    start = m.end()
    return s[start : s.find('</script>', start)]


def unpack(blob):
    data = base64.b64decode(blob['data'])
    return gzip.decompress(data) if blob.get('compressed') else data


def pages(export_path):
    s = open(export_path, encoding='utf-8').read()
    manifest = json.loads(script_block(s, '__bundler/manifest'))
    template = json.loads(script_block(s, '__bundler/template'))
    for key, title in re.findall(r'<iframe src="about:blank#([0-9a-f-]+)" title="([^"]*)"', template):
        inner = unpack(manifest[key]).decode('utf-8')
        yield title, json.loads(script_block(inner, '__bundler/template'))


VOID = {'meta', 'link', 'br', 'hr', 'img', 'input', 'source', 'col', 'area', 'base', 'wbr'}
RAW = {'style', 'script'}
TOKEN = re.compile(r'<!--.*?-->|<!DOCTYPE[^>]*>|</?[a-zA-Z][^>]*>', re.S)


def camel_attrs(tag):
    return re.sub(r'sc-camel-([a-z-]+)=', lambda m: re.sub(r'-([a-z])', lambda c: c.group(1).upper(), m.group(1)) + '=', tag)


def shorten_icons(tag):
    def repl(m):
        d = html.unescape(m.group(1))
        return f'd="…icon:{hashlib.sha1(d.encode()).hexdigest()[:6]}"'

    return re.sub(r'd="([^"]{%d,})"' % MIN_ICON, repl, tag)


MIN_ICON = int(os.environ.get('MIN_ICON', '60'))


def clean(markup):
    # Fonts, the page runtime, preconnect links. The page's own logic (text/x-dc) stays, without
    # the token values.
    markup = re.sub(r'<script\b(?![^>]*text/x-dc).*?</script>', '', markup, flags=re.S)
    markup = re.sub(r'const __THEMES = \{.*?\};\n', 'const __THEMES = {/* token values: see unistyles/theme.ts */};\n', markup, flags=re.S)
    markup = re.sub(r'<link\b[^>]*>', '', markup)
    markup = re.sub(r'<style>(?:(?!</style>).)*@font-face(?:(?!</style>).)*</style>', '', markup, flags=re.S)
    # The theme token list on the root element.
    markup = re.sub(r'--bg-canvas:\{\{.*?(?=")', '/* theme tokens set here */', markup, flags=re.S)
    return markup


def format_markup(markup):
    out = []
    line = ''
    pos = 0
    raw_until = None
    for m in TOKEN.finditer(markup):
        text = markup[pos : m.start()]
        tag = m.group(0)
        pos = m.end()
        if raw_until:
            if tag.lower() == raw_until:
                body = text.strip('\n')
                if line:
                    out.append(line)
                    line = ''
                if body:
                    out.extend(body.split('\n'))
                out.append(tag)
                raw_until = None
            continue
        if text.strip():
            line += text
        is_close = tag.startswith('</')
        name = re.match(r'</?([a-zA-Z0-9-]+)', tag)
        is_raw = bool(name) and not is_close and name.group(1).lower() in RAW
        # Text right before a tag keeps the tag on its line: inline markup inside running text.
        if text.strip() and not is_raw:
            line += tag if is_close else shorten_icons(camel_attrs(tag))
            continue
        if line:
            out.append(line)
        line = shorten_icons(camel_attrs(tag)) if not is_close else tag
        if is_raw:
            out.append(line)
            line = ''
            raw_until = f'</{name.group(1).lower()}>'
    tail = markup[pos:]
    if tail.strip():
        line += tail
    if line:
        out.append(line)
    return '\n'.join(l.rstrip() for l in out)


def title_of(markup):
    m = re.search(r'<title>(.*?)</title>', markup, re.S)
    return m.group(1) if m else None


def main():
    export_path, out_dir, names_dir = sys.argv[1:4]
    by_title = {}
    for root, _, files in os.walk(names_dir):
        for f in files:
            if f.endswith('.html'):
                path = os.path.join(root, f)
                by_title[title_of(open(path, encoding='utf-8').read())] = os.path.relpath(path, names_dir)
    written, unknown = 0, []
    for title, markup in pages(export_path):
        rel = by_title.get(title_of(markup))
        if not rel:
            unknown.append((title, title_of(markup)))
            continue
        path = os.path.join(out_dir, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, 'w', encoding='utf-8').write(format_markup(clean(markup)))
        written += 1
    print('written', written, 'unknown', unknown)


main()
