import script from "./scrollspy.js?raw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ids = ["first", "second", "nested", "last"];
let frames;
let listeners;
let page;
let headerBottom;
let resizeCallback;
let scrollingElementDescriptor;
let fontsDescriptor;

function flushFrames() {
  while (frames.length) frames.shift()();
}

function initialize() {
  new Function(script)();
  document.dispatchEvent(new Event("DOMContentLoaded"));
  flushFrames();
}

function scrollTo(top) {
  page.scrollTop = top;
  window.dispatchEvent(new Event("scroll"));
  flushFrames();
}

function expectActive(id) {
  for (const toc of document.querySelectorAll(".local-toc")) {
    const active = [...toc.querySelectorAll("a.active")];
    expect(active.map((link) => link.getAttribute("href"))).toEqual([`#${id}`]);
    expect(active[0].getAttribute("aria-current")).toBe("location");
    expect(toc.querySelectorAll("[aria-current]")).toHaveLength(1);
  }
}

beforeEach(() => {
  const toc = `<nav class="local-toc"><a href="#">Page title</a>${ids
    .map((id) => `<a href="#${id}">${id}</a>`)
    .join("")}</nav>`;
  document.body.innerHTML = `
    <header id="main-header"></header>
    <main style="padding-top: 48px">
      <article><main role="main"><section id="page">
        <h1>Page title</h1>
        <section id="first"><h2>First</h2></section>
        <section id="second"><h2>Second</h2>
          <section id="nested"><h3>Nested</h3></section>
        </section>
        <section id="last"><h2>Last</h2></section>
      </section></main></article>
    </main>${toc}${toc}`;

  frames = [];
  listeners = [];
  headerBottom = 72;
  page = { scrollTop: 0, clientHeight: 900, scrollHeight: 2500 };
  vi.spyOn(window, "scrollY", "get").mockImplementation(() => page.scrollTop);
  scrollingElementDescriptor = Object.getOwnPropertyDescriptor(
    document,
    "scrollingElement",
  );
  fontsDescriptor = Object.getOwnPropertyDescriptor(document, "fonts");
  Object.defineProperty(document, "scrollingElement", {
    configurable: true,
    value: page,
  });
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: undefined,
  });
  vi.spyOn(document, "readyState", "get").mockReturnValue("complete");
  vi.stubGlobal("requestAnimationFrame", (callback) => frames.push(callback));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback) {
        resizeCallback = callback;
      }
      observe() {}
    },
  );
  const addListener = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation(
    (type, callback, options) => {
      listeners.push([type, callback]);
      addListener(type, callback, options);
    },
  );
  vi.spyOn(
    document.getElementById("main-header"),
    "getBoundingClientRect",
  ).mockImplementation(() => ({ bottom: headerBottom }));
  for (const [index, id] of ids.entries()) {
    const top = [200, 800, 1100, 2200][index];
    vi.spyOn(
      document.getElementById(id),
      "getBoundingClientRect",
    ).mockImplementation(() => ({ top: top - window.scrollY }));
  }
});

afterEach(() => {
  for (const [type, callback] of listeners)
    window.removeEventListener(type, callback);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (scrollingElementDescriptor) {
    Object.defineProperty(
      document,
      "scrollingElement",
      scrollingElementDescriptor,
    );
  } else {
    delete document.scrollingElement;
  }
  if (fontsDescriptor)
    Object.defineProperty(document, "fonts", fontsDescriptor);
  else delete document.fonts;
  document.body.innerHTML = "";
});

describe("scrollspy", () => {
  it("highlights the first section before later visible sections in both TOCs", () => {
    initialize();
    expectActive("first");
  });

  it("follows section starts when scrolling down and back up", () => {
    initialize();
    scrollTo(700);
    expectActive("second");
    scrollTo(1000);
    expectActive("nested");
    scrollTo(700);
    expectActive("second");
    scrollTo(0);
    expectActive("first");
  });

  it("selects a short final section when the page reaches its bottom", () => {
    initialize();
    scrollTo(page.scrollHeight - page.clientHeight);
    expectActive("last");
  });

  it("keeps the first section selected when the entire page fits the viewport", () => {
    page.scrollHeight = page.clientHeight;
    initialize();
    expectActive("first");
  });

  it("recalculates the reading area after the header is resized", () => {
    initialize();
    scrollTo(500);
    expectActive("first");
    headerBottom = 300;
    window.dispatchEvent(new Event("resize"));
    flushFrames();
    expectActive("second");
  });

  it("updates after navigation to a section fragment", () => {
    initialize();
    page.scrollTop = 700;
    window.dispatchEvent(new Event("hashchange"));
    flushFrames();
    expectActive("second");
  });

  it("updates after layout changes such as loaded images", () => {
    initialize();
    page.scrollTop = 1000;
    resizeCallback();
    flushFrames();
    expectActive("nested");
  });

  it("initializes when loaded before DOMContentLoaded", () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    initialize();
    expectActive("first");
  });

  it("does nothing on pages without a local table of contents", () => {
    for (const toc of document.querySelectorAll(".local-toc")) toc.remove();
    expect(initialize).not.toThrow();
    expect(frames).toHaveLength(0);
    expect(listeners).toHaveLength(0);
  });
});
