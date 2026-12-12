/// <reference lib="dom" />
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { scenes } from "./scenes.ts";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

gsap.matchMedia().add(
  {
    motion: "(prefers-reduced-motion: no-preference)",
    desktop: "(min-width: 1200px) and (min-height: 850px) and (hover: hover) and (pointer: fine)",
  },
  (context) => {
    if (!context.conditions?.motion) return;
    if (context.conditions.desktop && !navigator.maxTouchPoints) return scenes();
    const all = (selector: string) => document.querySelectorAll<HTMLElement>(selector);

    // Only prepare entrances below the viewport. Leave restored positions and
    // direct links alone, and finish immediately when focus skips ahead.
    function entrance(el: HTMLElement) {
      if (el.getBoundingClientRect().top < innerHeight) return;
      const animation = gsap.timeline({
        paused: true,
        defaults: { duration: 0.65, ease: "power2.out" },
      });
      ScrollTrigger.create({
        trigger: el,
        start: "clamp(top 94%)",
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
    for (const el of all(
      ".heading, .flow h2, .setup, #notes, .case-title, .said, .sourced, .journey li, .sources li",
    )) {
      entrance(el)?.from(el, { y: 6, opacity: 0.22 });
    }
    for (const el of all(".reliances .columns")) {
      entrance(el)?.from(el.children, { opacity: 0.16, duration: 0.66, stagger: 0.16 });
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
