"""Read the homepage BibTeX fields used by the publication timeline."""
import calendar
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MONTHS = {
    name.lower(): index
    for names in (calendar.month_abbr, calendar.month_name)
    for index, name in enumerate(names)
    if name
}
MONTHS['sept'] = 9


def field(entry, name):
    value = re.search(
        rf'^\s*{name}\s*=\s*(.*?)(?=,\s*\n\s*\w+\s*=|,?\s*\n\s*\}}\s*$)',
        entry,
        re.I | re.S | re.M,
    )
    if not value:
        return ''
    return ' '.join(value[1].strip().rstrip(',').strip().strip('"').replace('{', '').replace('}', '').split())


def author_names(authors):
    if ' and ' not in authors:
        return [name.strip() for name in authors.split(',') if name.strip()]
    names = []
    for name in authors.split(' and '):
        surname, comma, given = name.partition(',')
        names.append(f'{given.strip()} {surname.strip()}' if comma else name.strip())
    return names


def publications():
    bib = (ROOT / '_bibliography/papers.bib').read_text()
    parts = re.split(r'^@(inproceedings|article)\{([^,]+),', bib, flags=re.M | re.I)
    for kind, key, body in zip(parts[1::3], parts[2::3], parts[3::3]):
        entry = body.split('\n}', 1)[0] + '\n}'
        title = field(entry, 'title')
        authors = author_names(field(entry, 'author'))
        venue = field(entry, 'journal') or field(entry, 'booktitle')
        if not title or not authors or not venue:
            raise ValueError(f'Missing title, author, or venue for {key}')
        year = int(field(entry, 'year'))
        month = MONTHS.get(field(entry, 'month').lower().rstrip('.'))
        doi, arxiv = (field(entry, name) for name in ('doi', 'arxiv'))
        url = f'https://doi.org/{doi}' if doi else field(entry, 'url')
        if not url and arxiv:
            url = f'https://arxiv.org/abs/{arxiv}'
        links = [
            {'label': label, 'url': value}
            for label in ('pdf', 'code', 'demo', 'website')
            if (value := field(entry, label)).startswith(('https://', 'http://'))
        ]
        yield dict(
            id=key, kind='journal' if kind.lower() == 'article' else 'conference',
            title=title, authors=', '.join(authors), venue=venue, year=year, month=month,
            firstAuthor=authors[0].casefold() == 'wen-chin huang', href=f'#{key}', url=url, links=links,
        )


if __name__ == '__main__':
    print(json.dumps(list(publications()), ensure_ascii=False))
