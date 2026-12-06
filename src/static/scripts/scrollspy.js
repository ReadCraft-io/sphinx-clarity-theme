/** Highlight the section at the top of the reading area in every local ToC. */
(() => {
  function initialize() {
    const links = [...document.querySelectorAll('.local-toc a[href^="#"]')];
    const sectionLinks = new Map();

    for (const link of links) {
      let id;
      try {
        id = decodeURIComponent(link.getAttribute("href").slice(1));
      } catch {
        continue;
      }
      const section = document.getElementById(id);
      if (!section?.matches("article section[id]")) continue;
      if (!sectionLinks.has(section)) sectionLinks.set(section, []);
      sectionLinks.get(section).push(link);
    }

    const sections = [
      ...document.querySelectorAll("article section[id]"),
    ].filter((section) => sectionLinks.has(section));
    if (!sections.length) return;

    const header = document.getElementById("main-header");
    const main = document.querySelector("main");
    let pending = false;
    let activeSection = null;

    function update() {
      pending = false;
      const headerBottom = Math.max(
        0,
        header?.getBoundingClientRect().bottom || 0,
      );
      const padding = main
        ? parseFloat(getComputedStyle(main).paddingTop) || 0
        : 0;
      const readingTop = headerBottom + padding + 2;
      let current = sections[0];

      // Section starts give a stable answer even when several sections are visible.
      for (const section of sections) {
        if (section.getBoundingClientRect().top > readingTop) break;
        current = section;
      }

      // The final section may be too short to reach the top of the viewport.
      const page = document.scrollingElement;
      if (
        page &&
        page.scrollHeight > page.clientHeight + 2 &&
        page.scrollTop + page.clientHeight >= page.scrollHeight - 2
      ) {
        current = sections[sections.length - 1];
      }

      if (current === activeSection) return;
      activeSection = current;
      for (const link of links) {
        link.classList.remove("active");
        link.removeAttribute("aria-current");
      }
      for (const link of sectionLinks.get(current)) {
        link.classList.add("active");
        link.setAttribute("aria-current", "location");
      }
    }

    function schedule() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(update);
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", schedule);
    window.addEventListener("load", schedule, { once: true });
    document.fonts?.ready.then(schedule);
    if (window.ResizeObserver)
      new ResizeObserver(schedule).observe(document.body);
    schedule();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
