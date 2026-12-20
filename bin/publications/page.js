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
