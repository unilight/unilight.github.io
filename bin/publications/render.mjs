import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = new URL("../../", import.meta.url);
const sracc = pathToFileURL(resolve(process.argv[2]) + "/src/");
const [{ buildChart, renderChart }, { placePeriods }, { default: japaneseLabels }, { escape }] = await Promise.all(
  ["index.js", "chart/periods.js", "locales/ja.js", "render/html.js"].map((path) => import(new URL(path, sracc)))
);
const [extra, chartCss, customCss, browser, client] = await Promise.all([
  readFile(new URL("_data/publications_extra.json", root), "utf8").then(JSON.parse),
  readFile(new URL("style.css", sracc), "utf8"),
  readFile(new URL("./page.css", import.meta.url), "utf8"),
  readFile(new URL("browser.js", sracc), "utf8"),
  readFile(new URL("./page.js", import.meta.url), "utf8"),
]);
const papers = [...JSON.parse(readFileSync(0, "utf8")), ...extra.papers];
const input = extra.records;
const sectionKeys = ["journal", "conference", "domestic", "presentation", "organizing", "award", "grant", "education", "career"];
const firstYear = 2018;
const firstMonth = String(firstYear) + "-01";
const text = {
  en: {
    title: "Publications",
    chartLabel: "Research output by year",
    archive: "Original publication list",
    sections: {
      journal: "Journal articles",
      conference: "International conference papers",
      domestic: "Japanese domestic conference",
      presentation: "Invited talks, tutorials, guest lectures",
      grant: "Funding",
      award: "Awards",
      education: "Education",
      career: "Appointments",
    },
    kinds: {
      journal: "Journal articles",
      conference: "Conference papers",
      domestic: "Japanese domestic conference",
      presentation: "Invited talks, tutorials, guest lectures",
    },
    more: "Paper or citation",
    related: "Related record",
    paper: "Paper",
    website: "Website",
    eventWebsite: "Event website",
    education: "Education",
    funding: "Funding",
    career: "Career",
    organizing: "Organizing roles",
    challengeSpan: "Challenge period",
    organizingEvent: "Session, workshop or committee role",
    organizingRoles: {
      organizer: "Organizing Committee",
      challengeSession: "Challenge session organizing committee",
      specialSession: "Special session organizing committee",
      workshop: "Workshop co-chair",
      committee: "Special Session Co-Chair",
    },
    first: "First author",
    other: "Co-author",
    principal: "PI",
    coInvestigator: "Co-investigator",
    filter: "First-author papers only",
    fullTime: "Full-time",
    partTime: "Intern / part-time",
    awards: "Awards",
    received: "Received",
    source: "Source",
    budgetTotal: "Project total",
    present: "present",
    browse: "Browse records",
  },
  ja: {
    title: "研究業績",
    chartLabel: "年度別の研究業績",
    archive: "従来の論文一覧",
    sections: {
      journal: "学術誌論文",
      conference: "国際会議論文",
      domestic: "国内会議・研究会",
      presentation: "招待講演・チュートリアル・ゲスト講義",
      grant: "研究費",
      award: "受賞",
      education: "学歴",
      career: "職歴",
    },
    kinds: { journal: "学術誌論文", conference: "国際会議論文", domestic: "国内会議・研究会", presentation: "招待講演・チュートリアル・ゲスト講義" },
    more: "論文・書誌情報",
    related: "関連項目",
    paper: "論文",
    website: "ウェブサイト",
    eventWebsite: "開催情報",
    education: "学歴",
    funding: "研究費",
    career: "職歴",
    organizing: "学術活動",
    challengeSpan: "チャレンジ期間",
    organizingEvent: "セッション・ワークショップ・委員",
    organizingRoles: {
      organizer: "運営委員",
      challengeSession: "チャレンジセッション運営委員",
      specialSession: "特別セッション運営委員",
      workshop: "ワークショップ共同委員長",
      committee: "特別セッション共同委員長",
    },
    first: "筆頭著者",
    other: "共著",
    principal: "代表",
    coInvestigator: "分担",
    filter: "筆頭著者の論文のみ",
    fullTime: "常勤",
    partTime: "インターン・非常勤",
    awards: "受賞",
    received: "受領",
    source: "出典",
    budgetTotal: "課題全体の配分額",
    present: "現在",
    browse: "項目一覧",
  },
};
const recordOrder = (record) =>
  record.date ?? record.start_date ?? (record.year ? String(record.year) + (record.month ? "-" + String(record.month).padStart(2, "0") : "") : "");
const order = (a, b) => recordOrder(b).localeCompare(recordOrder(a));
const localized = (values, lang) => values?.[lang] ?? values?.ja ?? values?.en;
const displayTitle = (item, lang) =>
  item.type === "domestic" ? (item.title.ja ?? item.title.en) : (item.title?.[lang] ?? localized(item.label, lang) ?? localized(item.title, lang));
const inLanguage = (content, lang) => "<span" + (lang ? ' lang="' + lang + '"' : "") + ">" + escape(content) + "</span>";

function itemsOf(type) {
  return input.filter((record) => record.type === type).sort(order);
}

function dateLabel(record, lang) {
  if (record.year) return String(record.year);
  if (record.type === "grant" && record.date) {
    return lang === "ja" ? record.date + " " + text[lang].received : text[lang].received + " " + record.date;
  }
  const end = record.current ? text[lang].present : record.end_date;
  return end ? record.start_date + " – " + end : (record.date ?? record.start_date ?? "");
}

const familyFirstNames = new Set(["Cooper Erica", "Hayashi Tomoki", "Hsu Wei-Ning", "Liu Cheng", "Tjandra Andros", "Wang Hui", "Wu Yi-Chiao"]);

const japaneseName = /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u;
const japaneseHuang = /^ホワン\s+ウェンチン$/;

function formatAuthors(authors) {
  const names = authors
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (!names.some((name) => !japaneseHuang.test(name) && japaneseName.test(name))) return authors;

  return names
    .map((name) => {
      if (/^Huang Wen-Chin$/i.test(name) || /^(?:Wen-Chin|W\.-C\.) Huang$/i.test(name) || japaneseHuang.test(name)) return "HUANG Wen-Chin";
      if (japaneseName.test(name) || /^et al\.$/i.test(name)) return name;

      if (familyFirstNames.has(name)) {
        const [surname, ...given] = name.split(" ");
        return [surname.toUpperCase(), ...given].join(" ");
      }

      const match = name.match(/^(.+?)\s+((?:(?:de|van|Lumban)\s+)?\S+)$/i);
      return match ? match[2].toUpperCase() + " " + match[1] : name.toUpperCase();
    })
    .join(", ");
}

function officialRecord(url) {
  if (!url) return false;
  const { protocol, hostname, pathname } = new URL(url);
  if (!["http:", "https:"].includes(protocol)) return false;
  const host = hostname.replace(/^www\./, "");
  switch (host) {
    case "doi.org":
      return pathname.startsWith("/10.");
    case "arxiv.org":
      return /^\/(?:abs|pdf)\//.test(pathname);
    case "ieeexplore.ieee.org":
      return /\/document\/\d+/.test(pathname);
    case "isca-archive.org":
      return /\.html$/.test(pathname) && pathname !== "/index.html";
    case "aclanthology.org":
      return /^\/[^/]+\/$/.test(pathname);
    case "apsipa.org":
      return pathname.startsWith("/proceedings/") && pathname.endsWith(".pdf");
    case "dcase.community":
      return pathname.startsWith("/documents/workshop") && pathname.endsWith(".pdf");
    case "jstage.jst.go.jp":
      return pathname.startsWith("/article/");
    case "sciencedirect.com":
      return pathname.startsWith("/science/article/");
    case "ken.ieice.org":
      return pathname.startsWith("/ken/program/") || pathname.startsWith("/ken/paper/");
    case "ieice.org":
      return pathname === "/iss/sp/jpn/special/sp-prize.html";
    case "ieee-jp.org":
      return pathname === "/section/tokyo/chapter/SP-01/sp.htm";
    case "kaken.nii.ac.jp":
      return pathname.includes("/grant/KAKENHI-PROJECT-");
    default:
      return false;
  }
}

function renderBudget(budget, lang) {
  const yen = (row) => {
    const amount = (row.direct + (row.indirect ?? 0)).toLocaleString("en-US");
    return lang === "ja" ? amount + "円" : "¥" + amount;
  };
  const separator = lang === "ja" ? "：" : " ";
  const allocation = budget.total
    ? text[lang].budgetTotal + separator + yen(budget.total)
    : budget.years.map((row) => (lang === "ja" ? row.year + "年度" : "FY" + row.year) + separator + yen(row)).join(lang === "ja" ? "、" : ", ");
  return allocation ? `<p class="grant-budget">${escape(allocation)}</p>` : "";
}

function renderRecord(record, lang) {
  const paper = !record.type;
  const title = paper ? record.title : displayTitle(record, lang);
  const secondary = paper ? record.venue : localized(record.venue, lang);
  const original = !paper && record.title.ja !== title ? record.title.ja : "";
  const employment = record.employment === "full-time" ? text[lang].fullTime : record.employment === "intern-part-time" ? text[lang].partTime : "";
  const shownLanguage = paper ? "en" : title === record.title.ja ? "ja" : title === record.title.en ? "en" : lang;
  const related = record.publication_id ?? record.related ?? input.find((item) => item.publication_id === record.id)?.id;
  const relatedLabel = record.type === "award" ? text[lang].paper : text[lang].related;
  const labels = {
    paper: text[lang].paper,
    slides: lang === "ja" ? "スライド" : "Slides",
    pdf: "PDF",
    code: lang === "ja" ? "コード" : "Code",
    demo: lang === "ja" ? "デモ" : "Demo",
    website: lang === "ja" ? "ウェブサイト" : "Website",
  };
  const supplements = record.links ?? [];
  const url = officialRecord(record.url) ? record.url : supplements.find((link) => link.label !== "paper" && officialRecord(link.url))?.url;
  const resourceLabels = new Set(["slides", "pdf", "code", "demo", "website"]);
  const links = supplements
    .filter((link) => link.url !== url && (officialRecord(link.url) || resourceLabels.has(link.label) || link.label?.en === "Slides"))
    .map((link) => '<a class="record-link" href="' + escape(link.url) + '">' + escape(labels[link.label] ?? localized(link.label, lang)) + "</a>")
    .join("");
  const id = lang === "en" ? ' id="' + escape(record.id) + '"' : "";
  const firstAuthor = paper ? record.firstAuthor : record.first_author;
  const authorship = paper || record.type === "domestic" ? ' data-paper-authorship="' + (firstAuthor ? "first" : "other") + '"' : "";
  return `<article class="record" data-anchor="${escape(record.id)}"${id}${authorship}>
    <span class="record-date">${escape(dateLabel(record, lang))}</span>
    <div><h3>${inLanguage(title, shownLanguage)}</h3>
      ${original ? '<p lang="ja">' + escape(original) + "</p>" : ""}
      ${record.authors ? '<p class="record-authors"' + (paper ? ' lang="en"' : "") + ">" + escape(formatAuthors(record.authors)) + "</p>" : ""}
      ${secondary ? "<p>" + escape(secondary) + "</p>" : ""}
      ${employment ? "<p>" + escape(employment) + "</p>" : ""}
      ${record.budget ? renderBudget(record.budget, lang) : ""}
      ${related ? '<a class="record-link" href="#' + escape(related) + '">' + relatedLabel + "</a>" : ""}
      ${url ? '<a class="record-link" href="' + escape(url) + '">' + (paper ? text[lang].more : text[lang].source) + "</a>" : ""}
      ${links}
    </div>
  </article>`;
}

function placeFundingGifts(chart) {
  const gifts = chart.funding.filter((record) => record.role === "gift");
  // Give adjacent dots their own lanes where their hit areas would overlap.
  for (const gift of gifts) gift.end = gift.start + 0.25;
  chart.fundingLaneCount = placePeriods(chart.funding, chart.firstYear, chart.lastYear);
  for (const gift of gifts) {
    gift.end = null;
    gift.widthPercent = null;
  }
}

function renderOrganizingRecord(record, lang) {
  const strings = text[lang];
  const role = strings.organizingRoles[record.date ? "committee" : "organizer"];
  const anchor = (id) => `data-anchor="${escape(id)}"${lang === "en" ? ' id="' + escape(id) + '"' : ""}`;
  const link = (url, label) => `<a class="record-link" href="${escape(url)}">${escape(label)}</a>`;
  const event = record.event;
  return `<article class="record" ${anchor(record.id)}>
    <span class="record-date">${escape(dateLabel(record, lang))}</span>
    <div>
      <h3 lang="en">${escape(record.title)}</h3>
      <p>${escape(role)}</p>
      ${link(record.url, strings.website)}${record.paper_url ? "\n      " + link(record.paper_url, strings.paper) : ""}${
        event
          ? `
      <div class="organizing-event" ${anchor(record.id + "-event")}>
        <p><span class="record-date">${escape(event.date)}</span> · <strong lang="en">${escape(event.venue)}</strong></p>
        <p>${escape(strings.organizingRoles[event.kind])}</p>
        ${link(event.url, strings.eventWebsite)}
      </div>`
          : ""
      }
    </div>
  </article>`;
}

function organizingPeriods(strings) {
  return extra.organizing.flatMap((record) => {
    const item = {
      id: record.id,
      activityId: record.id,
      label: record.title,
      shortLabel: record.short_label,
      startDate: record.start_date ?? record.date,
      endDate: record.end_date,
      roleLabel: strings.organizingRoles[record.date ? "committee" : "organizer"],
      href: "#" + record.id,
    };
    if (!record.event) return [item];
    const { kind, venue, date } = record.event;
    const eventId = record.id + "-event";
    return [
      item,
      {
        ...item,
        id: eventId,
        label: kind === "workshop" ? venue : record.title + " · " + venue,
        startDate: date,
        endDate: undefined,
        roleLabel: strings.organizingRoles[kind],
        href: "#" + eventId,
      },
    ];
  });
}

function placeOrganizingPeriods(chart) {
  const group = chart.periodGroups.find(({ id }) => id === "organizing");
  const datePosition = (value, end = false) => {
    const [year, month, day] = value.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const fraction = day ? (day - 1 + Number(end)) / daysInMonth : 0.5;
    return year + (month - 1 + fraction) / 12;
  };
  const labelHalfWidth = 34 / chart.layout.yearWidth;
  const activityBounds = new Map();
  for (const item of group.items) {
    item.start = datePosition(item.startDate);
    item.end = item.endDate ? datePosition(item.endDate, true) : null;
    const end = item.end ?? item.start;
    const center = (item.start + end) / 2;
    const bounds = activityBounds.get(item.activityId) ?? { id: item.activityId, start: Infinity, end: -Infinity };
    bounds.start = Math.min(bounds.start, item.start, center - labelHalfWidth);
    bounds.end = Math.max(bounds.end, end, center + labelHalfWidth);
    activityBounds.set(item.activityId, bounds);
  }
  placePeriods(group.items, chart.firstYear, chart.lastYear);
  group.laneCount = placePeriods([...activityBounds.values()], chart.firstYear, chart.lastYear);
  for (const item of group.items) item.lane = activityBounds.get(item.activityId).lane;
}

function outputBounds(figure) {
  const start = figure.indexOf('<div class="river-output">');
  const end = figure.indexOf('<div class="river-funding">', start);
  assert(start >= 0 && end > start, "The chart output and funding sections must be present.");
  return [start, end];
}

function rowHeading(label, items) {
  const keys = items.map(([kind, text]) => `<span><i class="row-key-${kind}" aria-hidden="true"></i>${escape(text)}</span>`).join("");
  return `<div class="river-section-label"><div class="row-heading"><h3>${escape(label)}</h3>${keys ? '<div class="row-legend">' + keys + "</div>" : ""}</div></div>`;
}

function addRowLegend(markup, label, items) {
  const original = '<div class="river-section-label"><h3>' + escape(label) + "</h3></div>";
  assert(markup.includes(original), "Missing row heading: " + label);
  return markup.replace(original, rowHeading(label, items));
}

function renderTrackFigure(chart, options, strings) {
  const figure = renderChart(chart, options);
  const [start, end] = outputBounds(figure);
  const organizingStart = figure.indexOf('<div class="river-funding" data-period-group="organizing"', end);
  const organizingEnd = figure.indexOf('<div class="river-funding" data-period-group="education"', organizingStart);
  assert(organizingStart >= end && organizingEnd > organizingStart, "Missing chart period groups");
  const organizingTrack = addRowLegend(figure.slice(organizingStart, organizingEnd), strings.organizing, [
    ["challenge", strings.challengeSpan],
    ["organizing-event", strings.organizingEvent],
  ]);
  const tracks = [
    ...chart.rows.map((row) => ({ id: row.id, label: row.label })),
    { id: "organizing", label: strings.organizing },
    { id: "awards", label: strings.awards },
  ];
  const output = tracks
    .map(({ id, label }) => {
      if (id === "organizing") return organizingTrack;
      const awards = id === "awards";
      const track = renderChart(
        {
          ...chart,
          columns: chart.columns.map((column) => ({ ...column, groups: column.groups.filter((group) => group.kind === id) })),
          eventRows: awards ? chart.eventRows : 0,
        },
        {
          ...options,
          labels: { ...options.labels, outputs: label },
          idPrefix: options.idPrefix + "-" + id,
        }
      );
      const [trackStart, trackEnd] = outputBounds(track);
      const markup = track.slice(trackStart, trackEnd).replace('class="river-output"', 'class="river-output" data-output-track="' + id + '"');
      const items =
        awards || id === "presentation"
          ? []
          : [
              ["primary", strings.first],
              ["other", strings.other],
            ];
      return addRowLegend(markup, label, items);
    })
    .join("");
  const legendStart = figure.indexOf('<div class="river-legend">');
  const plotStart = figure.indexOf('<div class="river-plot">', legendStart);
  assert(legendStart >= 0 && plotStart > legendStart);
  let tail = figure.slice(end, organizingStart) + figure.slice(organizingEnd);
  tail = addRowLegend(tail, strings.funding, [
    ["principal", strings.principal],
    ["co-investigator", strings.coInvestigator],
  ]);
  tail = addRowLegend(tail, strings.career, [
    ["full-time", strings.fullTime],
    ["part-time", strings.partTime],
  ]);
  tail = addRowLegend(tail, strings.education, []);
  return figure.slice(0, legendStart) + figure.slice(plotStart, start) + '<div class="river-output-tracks">' + output + "</div>" + tail;
}

function panel(lang) {
  const strings = text[lang];
  const grants = itemsOf("grant");
  const organizing = organizingPeriods(strings);
  const starts = (record) => ({
    id: record.id,
    label: localized(record.label, lang) ?? displayTitle(record, lang),
    shortLabel: localized(record.short_label, lang),
    startDate: record.start_date < firstMonth ? firstMonth : record.start_date,
    originalStartDate: record.start_date,
    endDate: record.end_date,
    current: record.current,
    section: record.employment,
    area: record.employment === "full-time" ? strings.fullTime : record.employment === "intern-part-time" ? strings.partTime : undefined,
    href: "#" + record.id,
  });
  const pointRecord = (record) => ({
    id: record.id,
    kind: record.type,
    title: displayTitle(record, lang),
    firstAuthor: record.first_author ?? true,
    year: Number(record.date.slice(0, 4)),
    date: record.date.length > 4 ? record.date : undefined,
    venue: localized(record.venue, lang),
    href: "#" + record.id,
  });
  const chart = buildChart({
    publications: [
      ...papers.map((paper) => ({ ...paper, month: paper.month ?? undefined })),
      ...["domestic", "presentation"].flatMap(itemsOf).map(pointRecord),
    ],
    awards: itemsOf("award").map((record) => ({
      id: record.id,
      title: displayTitle(record, lang),
      date: record.date,
      publicationId: record.publication_id,
      href: "#" + record.id,
    })),
    funding: grants.map((record) => ({
      ...starts(record),
      ...(record.date ? { startDate: record.date } : {}),
      role: record.date ? "gift" : record.funding_role,
      title: localized(record.title, lang),
      roleLabel: localized(record.venue, lang),
    })),
    career: itemsOf("career").map(starts),
    periodGroups: [
      { id: "organizing", label: strings.organizing, color: "#8a5179", items: organizing },
      { id: "education", label: strings.education, color: "#685480", items: itemsOf("education").map(starts) },
    ],
    categories: [
      { id: "journal", label: strings.kinds.journal, color: "#315b92" },
      { id: "conference", label: strings.kinds.conference, color: "#24765f" },
      { id: "domestic", label: strings.kinds.domestic, color: "#655389" },
      { id: "presentation", label: strings.kinds.presentation, color: "#a54c36", totalOnly: true },
    ],
    lastYear: Math.max(
      ...papers.map((paper) => paper.year),
      ...input.map((record) => Number((record.date ?? record.start_date).slice(0, 4))),
      ...organizing.map((item) => Number((item.endDate ?? item.startDate).slice(0, 4)))
    ),
    awardColor: "#a87108",
    layout: { yearWidth: 72, barHeight: 8, barPitch: 11, otherBarHeight: 6, otherBarPitch: 9 },
  });
  for (const period of [...chart.career.items, ...chart.periodGroups.flatMap((group) => group.items)]) {
    if (period.originalStartDate) period.startDate = period.originalStartDate;
  }
  placeFundingGifts(chart);
  placeOrganizingPeriods(chart);
  const options = {
    labels: { ...(lang === "ja" ? japaneseLabels : {}), label: strings.chartLabel, funding: strings.funding, career: strings.career },
    idPrefix: lang,
    credit: {
      text: lang === "en" ? "Chart generated with" : "年表生成",
      links: [
        { text: "sracc-taishi © 2026 taishi-n", href: "https://github.com/taishi-n/sracc-taishi" },
        { text: "Notices", href: "https://github.com/taishi-n/sracc-taishi/blob/6b630b3f22bc7470131b5eba046036f5651c304a/NOTICE.md" },
        { text: "CC BY-NC 4.0", href: "https://creativecommons.org/licenses/by-nc/4.0/" },
      ],
    },
  };
  const rendered = renderTrackFigure(chart, options, strings);
  const annualCounts = rendered.match(/<details class="river-notes">[\s\S]*?<\/details>/)?.[0];
  assert(annualCounts, "Missing annual counts");
  const figure = rendered.replace(annualCounts, "");
  const sectionLabels = { ...strings.sections, organizing: strings.organizing };
  const sections = sectionKeys
    .map((key) => {
      const id = "section-" + key;
      const isBibliographySection = key === "journal" || key === "conference";
      const hasPaperFilter = isBibliographySection || key === "domestic";
      const entries =
        key === "organizing"
          ? [...extra.organizing].sort(order)
          : isBibliographySection
            ? papers.filter((paper) => paper.kind === key).sort(order)
            : itemsOf(key);
      const renderEntry = key === "organizing" ? renderOrganizingRecord : renderRecord;
      return `<details class="record-section" data-list-section data-anchor="${id}"${lang === "en" ? ' id="' + id + '"' : ""}>
      <summary><h2>${sectionLabels[key]} <small${hasPaperFilter ? " data-paper-count" : ""}>${entries.length}</small></h2></summary>${entries.map((entry) => renderEntry(entry, lang)).join("\n")}
    </details>`;
    })
    .join("\n");
  return `<div data-panel="${lang}" lang="${lang}"${lang === "ja" ? " hidden" : ""}>
    <section class="timeline-card">
      ${figure}
    </section>
    <div class="annual-counts">${annualCounts}</div>
    <nav class="index-nav" aria-label="${strings.browse}">
      ${sectionKeys.map((key) => '<a href="#section-' + key + '">' + sectionLabels[key] + "</a>").join("\n")}
    </nav>
    <div class="paper-controls" data-anchor="section-papers"${lang === "en" ? ' id="section-papers"' : ""}>
      <button type="button" class="paper-filter" data-paper-filter aria-pressed="false" hidden>${strings.filter}</button>
    </div>
    ${sections}
    <p class="publication-archive"><a href="{{ '/publications/archive/' | relative_url }}">${strings.archive}</a></p>
  </div>`;
}

const html = `<!-- Generated by bin/generate-publications. -->
<div class="publication-timeline" data-publications-page>
  <header class="publication-heading">
    <h1 class="post-title">
      <span data-publication-title lang="en">${text.en.title}</span>
      <span data-publication-title lang="ja" hidden>${text.ja.title}</span>
    </h1>
    {% include language-switch.html %}
  </header>
  ${panel("en")}
  ${panel("ja")}
</div>
`;
await Promise.all([
  writeFile(new URL("_includes/publications-timeline.html", root), html),
  writeFile(new URL("assets/css/publications-timeline.css", root), chartCss + "\n" + customCss),
  writeFile(new URL("assets/js/publications-timeline.js", root), browser.replace("export function ", "function ") + "\n" + client),
]);
