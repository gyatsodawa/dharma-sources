/// <reference lib="dom" />
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

gsap.matchMedia().add(
  {
    motion: "(prefers-reduced-motion: no-preference)",
    desktop: "(min-width: 901px) and (hover: hover) and (pointer: fine)",
  },
  (context) => {
    if (!context.conditions?.motion) return;
    const desktop = context.conditions.desktop;
    const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector);

    // Only prepare entrances below the viewport. Leave restored positions and
    // direct links alone, and finish immediately when focus skips ahead.
    function entrance(el: HTMLElement, start = "clamp(top 94%)", trigger: Element = el) {
      if (el.getBoundingClientRect().top < innerHeight) return;
      const animation = gsap.timeline({
        paused: true,
        defaults: { duration: 0.65, ease: "power2.out" },
      });
      ScrollTrigger.create({
        trigger,
        start,
        animation,
        once: true,
        onEnter: (self) => {
          if (self.progress === 1 || el.matches(":target, :focus-within")) animation.progress(1);
        },
        onLeave: () => animation.progress(1),
      });
      el.addEventListener("focusin", () => animation.progress(1), {
        once: true,
        signal: events.signal,
      });
      return animation;
    }
    const events = new AbortController();
    const arrive = { y: desktop ? 14 : 6, opacity: 0.22 };
    for (const el of all(".heading, .flow h2, .setup, #notes")) {
      entrance(el)?.from(el, arrive);
    }

    function imprint(timeline: gsap.core.Timeline, el: Element, at: number) {
      const citation = el.querySelector(".cite");
      if (citation) {
        timeline
          .from(citation, { opacity: 0, duration: 0.42 }, at)
          .from(
            citation.querySelector(".cite-ref"),
            { scale: 1.065, opacity: 0, duration: 0.36 },
            at + 0.06,
          );
      }
    }

    // The archive text is often taller than the memory. Start them together
    // on one clock so the answer never precedes the question.
    for (const pair of all(".pair")) {
      const title = pair.querySelector<HTMLElement>(".case-title");
      const memory = pair.querySelector<HTMLElement>(".said");
      const source = pair.querySelector<HTMLElement>(".sourced");
      if (!title || !memory || !source) continue;
      if (!desktop) {
        entrance(title)?.from(title, arrive);
        entrance(memory)?.from(memory, arrive);
        entrance(source)?.from(source, arrive);
        continue;
      }
      const timeline = entrance(pair, "center 97%");
      if (!timeline) continue;
      timeline
        .from(title, arrive)
        .from(memory, arrive, 0.1)
        .from(
          pair.querySelector(".transfer i"),
          { scaleX: 0, duration: 0.52, ease: "sine.inOut" },
          0.32,
        )
        .from(pair.querySelector(".transfer b"), { scale: 0, duration: 0.22 }, 0.75)
        .from(source.children, { ...arrive, stagger: 0.09 }, 0.68);
      const flame = title.querySelector(".ember");
      const beam = title.querySelector(".beam");
      if (flame)
        timeline.from(flame, { scaleY: 0.35, transformOrigin: "50% 100%", duration: 0.82 }, 0.12);
      if (beam) timeline.from(beam, { rotation: -6, svgOrigin: "90 27", duration: 1.05 }, 0.12);
      const result = source.querySelector(".result");
      if (result) timeline.from(result, { opacity: 0 }, 1);
      imprint(timeline, source, 1.06);
    }

    for (const step of all(".journey li")) {
      const line = desktop ? step.querySelector(".thread") : null;
      if (line) {
        gsap.from(line.firstElementChild, {
          scaleY: 0,
          ease: "none",
          scrollTrigger: {
            trigger: line,
            start: "top 98%",
            end: "bottom 84%",
            scrub: true,
          },
        });
      }
      const timeline = line ? entrance(step, "bottom 84%", line) : entrance(step);
      if (!timeline) continue;
      timeline.from(step.querySelectorAll(":scope > :not(.thread)"), { ...arrive, stagger: 0.12 });
      imprint(timeline, step, 0.55);
    }
    if (desktop) {
      gsap.to(".vista .landscape", {
        yPercent: 9,
        ease: "none",
        scrollTrigger: { trigger: ".vista", start: "top bottom", end: "bottom top", scrub: true },
      });
    }
    for (const el of all(desktop ? ".sources" : ".sources li")) {
      entrance(el)?.from(desktop ? el.children : el, { ...arrive, stagger: 0.105 });
    }
    for (const el of all(".reliances .columns")) {
      entrance(el)?.from(
        el.children,
        desktop
          ? { clipPath: "inset(0% 0% 100% 0%)", duration: 0.87, stagger: 0.24, ease: "sine.inOut" }
          : { opacity: 0.16, duration: 0.66, stagger: 0.16 },
      );
    }

    // A different client can change the height of Use after initial layout.
    const observer = new ResizeObserver(() => ScrollTrigger.refresh(true));
    observer.observe(document.body);
    document.fonts.ready.then(() => ScrollTrigger.refresh(true));
    return () => {
      events.abort();
      observer.disconnect();
    };
  },
);
