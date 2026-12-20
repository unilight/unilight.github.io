// リンクの標準動作を保ち，図ごとにツールチップを管理する．
function initCareerChart(figure, { margin = 12, gap = 10 } = {}) {
  const view = figure.ownerDocument.defaultView;
  const controller = new view.AbortController();
  const { signal } = controller;
  const on = (type, listener) => figure.addEventListener(type, listener, { signal });
  let active = null;
  const tooltips = new Map(Array.from(figure.querySelectorAll('[role="tooltip"]'), node => [node.id, node]));
  const tooltip = point => tooltips.get(point.getAttribute('aria-describedby'));
  function hide() {
    if (active) tooltip(active).hidden = true;
    active = null;
  }
  function place() {
    if (!active) return;
    const detail = tooltip(active);
    const anchor = active.getBoundingClientRect();
    const box = detail.getBoundingClientRect();
    const left = Math.max(margin, Math.min(anchor.left + anchor.width / 2 - box.width / 2, view.innerWidth - box.width - margin));
    const above = anchor.top - box.height - gap;
    const top = above >= margin ? above : Math.min(anchor.bottom + gap, view.innerHeight - box.height - margin);
    detail.style.left = `${left}px`;
    detail.style.top = `${Math.max(margin, top)}px`;
  }
  function show(point) {
    if (!point || !figure.contains(point)) return;
    hide();
    active = point;
    tooltip(point).hidden = false;
    place();
  }
  on('pointerover', event => show(event.target.closest('[data-chart-point]')));
  on('pointerout', event => {
    if (active && !active.contains(event.relatedTarget) && active !== figure.ownerDocument.activeElement) hide();
  });
  on('focusin', event => {
    const point = event.target.closest('[data-chart-point]');
    if (point?.matches(':focus-visible')) {
      // 期間線が表示幅を超える場合も，中央のラベルを読める位置まで移動する．
      const target = point.querySelector('.river-grant-label, .river-career-label') ?? point;
      target.scrollIntoView({ container: 'nearest', block: 'nearest', inline: 'nearest' });
    }
    show(point);
  });
  on('click', event => {
    const point = event.target.closest('[data-chart-point]');
    if (point?.tagName === 'BUTTON') {
      point.focus({ preventScroll: true });
      show(point);
    }
  });
  on('focusout', hide);
  // ホバーだけで開いたときは，図の外にキーボードフォーカスがある．
  view.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); }, { signal });
  view.addEventListener('resize', place, { signal });
  view.addEventListener('scroll', place, { capture: true, passive: true, signal });
  return () => {
    hide();
    controller.abort();
  };
}

const page = document.querySelector("[data-publications-page]");
const buttons = [...page.querySelectorAll("[data-language]")];
const titles = page.querySelectorAll("[data-publication-title]");
const panels = new Map([...page.querySelectorAll("[data-panel]")].map((panel) => [panel.lang, panel]));
let language = "en";
let dispose = initCareerChart(panels.get(language).querySelector("[data-career-chart]"));

function setLanguage(nextLanguage) {
  if (nextLanguage === language || !panels.has(nextLanguage)) return;
  const current = panels.get(language);
  const next = panels.get(nextLanguage);
  const currentScroll = current.querySelector(".river-scroll");
  const currentCounts = current.querySelector(".annual-counts details");
  const currentLists = [...current.querySelectorAll("[data-list-section]")];
  const scrollLeft = currentScroll.scrollLeft;
  const openCounts = currentCounts.open;
  const viewportY = window.scrollY;
  dispose();
  current.querySelectorAll("[data-anchor]").forEach((node) => node.removeAttribute("id"));
  next.querySelectorAll("[data-anchor]").forEach((node) => {
    node.id = node.dataset.anchor;
  });
  current.hidden = true;
  next.hidden = false;
  next.querySelector(".river-scroll").scrollLeft = scrollLeft;
  next.querySelector(".annual-counts details").open = openCounts;
  next.querySelectorAll("[data-list-section]").forEach((list, index) => {
    list.open = currentLists[index].open;
  });
  language = nextLanguage;
  titles.forEach((title) => (title.hidden = title.lang !== language));
  buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.language === language)));
  dispose = initCareerChart(next.querySelector("[data-career-chart]"));
  window.scrollTo(0, viewportY);
}

buttons.forEach((button) => button.addEventListener("click", () => setLanguage(button.dataset.language)));
page.querySelector(".language-switch").hidden = false;
const initialScroll = panels.get(language).querySelector(".river-scroll");
if (initialScroll.scrollWidth > initialScroll.clientWidth) {
  initialScroll.scrollLeft = initialScroll.scrollWidth - initialScroll.clientWidth;
}

const paperLists = [...panels.values()].map((panel) => {
  const button = panel.querySelector("[data-paper-filter]");
  const sections = [...panel.querySelectorAll("[data-paper-count]")].map((count) => {
    const section = count.closest(".record-section");
    return { count, papers: [...section.querySelectorAll("[data-paper-authorship]")] };
  });
  return { button, sections };
});
let firstAuthorOnly = false;

function setPaperFilter(enabled) {
  firstAuthorOnly = enabled;
  for (const { button, sections } of paperLists) {
    button.setAttribute("aria-pressed", String(enabled));
    for (const { count, papers } of sections) {
      let visible = 0;
      for (const paper of papers) {
        paper.hidden = enabled && paper.dataset.paperAuthorship !== "first";
        if (!paper.hidden) visible++;
      }
      count.textContent = String(visible);
    }
  }
}

function revealTarget(hash) {
  const target = document.getElementById(hash.slice(1));
  if (!target || !page.contains(target)) return null;
  if (target.hidden && target.dataset.paperAuthorship === "other") setPaperFilter(false);
  const list = target.closest("[data-list-section]");
  if (list) list.open = true;
  return target;
}

for (const { button } of paperLists) {
  button.hidden = false;
  button.addEventListener("click", () => setPaperFilter(!firstAuthorOnly));
}
page.addEventListener("click", (event) => {
  const href = event.target.closest("a")?.getAttribute("href");
  if (href?.startsWith("#")) revealTarget(href);
});
window.addEventListener("hashchange", () => revealTarget(window.location.hash)?.scrollIntoView());
if (window.location.hash) revealTarget(window.location.hash)?.scrollIntoView();
