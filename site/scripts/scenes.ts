/// <reference lib="dom" />
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

let mounted = false;

// Timeline positions are distances in viewport heights. Sticky holds the
// stage, so resizing needs neither pin spacers nor scroll compensation.
export function scenes() {
  const body = document.body;
  const length = 7.8;
  const navigation = performance.getEntriesByType("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  const firstVisit = !mounted;
  mounted = true;
  const focused = document.activeElement?.closest(".pair, .sheet, .foot");
  const reading =
    scrollY > 0 && (!firstVisit || !location.hash)
      ? focused &&
        focused.getBoundingClientRect().top < innerHeight &&
        focused.getBoundingClientRect().bottom > 0
        ? focused
        : Array.from(document.querySelectorAll(".pair, .sheet")).find((el) => {
            const rect = el.getBoundingClientRect();
            return (
              !el.querySelector(".pair") &&
              rect.top <= innerHeight / 2 &&
              rect.bottom > innerHeight / 2
            );
          })
      : null;
  body.style.setProperty("--length", `${(length + 1) * 100}vh`);
  body.classList.add("scenes");
  const timeline = gsap.timeline({ paused: true, defaults: { ease: "sine.inOut" } });
  const stops = new Map<Element, number>();
  const sheets = document.querySelectorAll<HTMLElement>(".sheet");
  const pairs = document.querySelectorAll<HTMLElement>(".pair");

  function turn(page: Element, at: number, duration = 0.36) {
    timeline.from(page, { yPercent: 101, duration }, at);
    const previous = page.previousElementSibling;
    if (previous && !previous.querySelector(".hero")) {
      timeline.to(previous, { yPercent: -12, duration }, at);
    }
  }
  function appear(target: gsap.TweenTarget, at: number, duration = 0.15) {
    timeline.from(target, { opacity: 0, y: 16, duration }, at);
  }
  function stamp(parent: Element, at: number) {
    const cite = parent.querySelector(".cite");
    if (!cite) return;
    appear(cite, at, 0.1);
    timeline.from(
      cite.querySelector(".cite-ref"),
      { opacity: 0, scale: 1.12, duration: 0.08 },
      at + 0.04,
    );
  }

  timeline
    .from(".progress", { scaleX: 0, ease: "none", duration: length }, 0)
    .to(".readings", { scale: 0.93, yPercent: -12, opacity: 0.14, duration: 0.38 }, 0)
    .to(".invitation", { opacity: 0, y: 24, duration: 0.2 }, 0)
    .to(".vista", { yPercent: -118, scale: 1.35, duration: 0.48 }, 0);
  stops.set(sheets[0]!, 0);
  turn(sheets[1]!, 0.14);
  stops.set(sheets[1]!, 0.52);
  pairs.forEach((pair, i) => {
    const at = 0.5 + i * 0.96;
    if (i) turn(pair, at - 0.22, 0.22);
    stops.set(pair, at + 0.67);
    const within = (s: string) => pair.querySelector(s);
    const memory = within(".memory");
    timeline
      .from(within(".case-title"), { xPercent: 30, scale: 1.23, duration: 0.28 }, at + 0.11)
      .from(
        memory,
        {
          scale: 1.46,
          xPercent: 71,
          y: () => (pair.querySelector<HTMLElement>(".note")!.offsetHeight + 24) / 2,
          duration: 0.23,
        },
        at + 0.12,
      )
      .to(memory, { opacity: 0.76, duration: 0.19 }, at + 0.21)
      .from(within(".transfer"), { scaleX: 0, transformOrigin: "left", duration: 0.14 }, at + 0.24);
    appear(within(".note"), at + 0.33);
    appear(within(".sourced h4"), at + 0.34, 0.09);
    const flame = within(".ember");
    const beam = within(".beam");
    if (flame)
      timeline.from(
        flame,
        { scaleY: 0.35, transformOrigin: "50% 100%", duration: 0.23 },
        at - 0.08,
      );
    if (beam) timeline.from(beam, { rotation: -6, svgOrigin: "90 27", duration: 0.26 }, at - 0.05);
    if (within(".searched")) {
      appear(within(".searched code"), at + 0.36, 0.09);
      appear(within(".result"), at + 0.47, 0.07);
      appear(within(".searched p:last-child"), at + 0.53, 0.08);
    } else {
      timeline.from(
        pair.querySelectorAll(".sourced blockquote p span"),
        { opacity: 0, duration: 0.09, stagger: { amount: 0.09 } },
        at + 0.345,
      );
      stamp(pair, at + 0.49);
    }
  });

  const journey = sheets[2]!;
  turn(journey, 3.17);
  stops.set(journey, 4.26);
  appear(".journey li:first-child", 3.42);
  journey.querySelectorAll(".thread").forEach((thread, i) => {
    const at = 3.57 + i * 0.22;
    timeline.from(thread, { scaleY: 0, transformOrigin: "top", duration: 0.13 }, at);
    appear(thread.nextElementSibling, at + 0.1, 0.08);
  });
  appear(".journey code, .unchanged", 3.71, 0.1);
  timeline
    .from(".leaf", { scaleX: 0, opacity: 0, duration: 0.16 }, 3.93)
    .from(".leaf span", { opacity: 0, duration: 0.07, stagger: { amount: 0.09 } }, 4.05);
  stamp(journey, 4.16);

  turn(sheets[3]!, 4.39);
  stops.set(sheets[3]!, 4.85);
  turn(sheets[4]!, 5.06);
  timeline.from(".sources li", { opacity: 0, y: 36, stagger: 0.075, duration: 0.18 }, 5.33);
  appear(".more", 5.73);
  stops.set(sheets[4]!, 5.91);
  turn(sheets[5]!, 6.04);
  stops.set(sheets[5]!, 6.48);
  turn(sheets[6]!, 6.68);
  timeline.from(
    ".reliances .columns span span",
    { opacity: 0, duration: 0.075, stagger: { amount: 0.44 } },
    6.98,
  );
  stamp(sheets[6]!, 7.43);
  appear(".rendering", 7.52);
  timeline.from(".foot", { yPercent: 110, duration: 0.16 }, 7.53);
  stops.set(sheets[6]!, length);
  stops.set(document.querySelector(".foot")!, length);

  let height = innerHeight;
  let position = scrollY / height;
  const driver = ScrollTrigger.create({
    animation: timeline,
    trigger: body,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    onUpdate: (self) => {
      if (innerHeight === height) position = self.progress * length;
    },
    onRefresh: () => {
      if (height === innerHeight) return;
      height = innerHeight;
      window.scrollTo(0, Math.round(position * height));
    },
  });
  const events = new AbortController();
  const options = { signal: events.signal };
  function jump(target: Element) {
    const page = target.closest(".pair, .sheet, .foot");
    if (!page) return;
    const stop = stops.get(page);
    if (stop === undefined) return;
    window.scrollTo(0, Math.round((driver.end * stop) / length));
    ScrollTrigger.update();
  }
  document.addEventListener(
    "focusin",
    (event) => {
      const el = event.target;
      if (el instanceof HTMLElement && el.matches(":focus-visible")) jump(el);
    },
    options,
  );
  function anchor() {
    const section = document.getElementById(location.hash.slice(1));
    if (section) jump(section);
  }
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.bar a[href^="#"]')) {
    link.addEventListener(
      "click",
      (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, "", link.hash);
        anchor();
        const section = document.getElementById(link.hash.slice(1));
        section?.focus({ preventScroll: true });
      },
      options,
    );
  }
  window.addEventListener("hashchange", anchor, options);
  // The native restoration limit is the shorter static document until
  // this bundle loads. Retain the exact beat on reload, including the close.
  const key = "scene:" + location.pathname;
  window.addEventListener(
    "pagehide",
    () => {
      try {
        sessionStorage.setItem(key, String(scrollY / innerHeight));
      } catch {}
    },
    options,
  );
  const frame = requestAnimationFrame(() => {
    ScrollTrigger.refresh();
    if (firstVisit && navigation?.type === "reload") {
      try {
        const previous = sessionStorage.getItem(key);
        if (previous !== null) window.scrollTo(0, Math.round(Number(previous) * innerHeight));
      } catch {}
    } else if (firstVisit && navigation?.type === "navigate" && location.hash) anchor();
    else if (reading) jump(reading);
    ScrollTrigger.update();
  });
  return () => {
    cancelAnimationFrame(frame);
    events.abort();
    const closest = Array.from(stops).reduce((a, b) =>
      Math.abs(a[1] - position) <= Math.abs(b[1] - position) ? a : b,
    );
    body.classList.remove("scenes");
    body.style.removeProperty("--length");
    if (position > 0)
      requestAnimationFrame(() => {
        if (!body.classList.contains("scenes")) closest[0].scrollIntoView({ block: "center" });
      });
  };
}
