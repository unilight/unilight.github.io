(function () {
  const page = document.querySelector("[data-about-page]");
  const controls = page.querySelector(".language-switch");
  const buttons = controls.querySelectorAll("[data-language]");
  const content = page.querySelectorAll("[data-about-content]");

  function showLanguage(language) {
    content.forEach(function (section) {
      section.hidden = section.dataset.aboutContent !== language;
    });
    buttons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.language === language));
    });
  }

  function showLanguageFromUrl() {
    const url = new URL(window.location.href);
    showLanguage(url.searchParams.get("lang") === "ja" ? "ja" : "en");
  }

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      const language = button.dataset.language;
      const url = new URL(window.location.href);
      if (language === "ja") {
        url.searchParams.set("lang", "ja");
      } else {
        url.searchParams.delete("lang");
      }
      history.replaceState(history.state, "", url.href);
      showLanguage(language);
    });
  });

  showLanguageFromUrl();
  controls.hidden = false;
})();
