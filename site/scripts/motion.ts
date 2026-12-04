/// <reference lib="dom" />
/**
 * The page's motion, with GSAP. Seen once per visit, so it may take its time,
 * but nothing waits on it: every link and button works while it plays.
 *
 * Hero:  the quotation is the lead and arrives word by word (character by
 *        character in Chinese), with gaps that shrink as it goes; its
 *        citation, the rule and the statement follow, overlapping.
 * Compare: in each pair, what is said from memory comes first and the source
 *        answers it a moment later.
 * Flow:  a thread draws through the three steps, and each step comes in as
 *        the thread reaches it: ask causes fetch causes cite.
 * Coda:  the four reliances are written column by column, right to left, as
 *        they are read.
 * Else:  each block rises a little as it comes into view, once.
 *
 * Under reduced motion nothing moves; everything is simply there.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

declare global {
  interface Window {
    __motion?: boolean;
  }
}

gsap.registerPlugin(ScrollTrigger, SplitText);
// Keep to the clock: if frames drop, skip ahead rather than slow down, so
// the words are never held back behind a stalled entrance.
gsap.ticker.lagSmoothing(0);
window.__motion = true;

/** A strong ease-out for entrances, and an ease-in-out for things drawn across the page. */
const OUT = "expo.out";
const DRAW = "power3.inOut";
const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string) => gsap.utils.toArray<T>(sel);

function hero() {
  const quote = $("[data-hero='quote']");
  if (!quote) return;
  const cjk = !quote.closest("[lang='en']");
  const split = SplitText.create(quote, { type: cjk ? "chars" : "words", aria: "auto" });
  const pieces = cjk ? split.chars : split.words;
  gsap.set(quote, { opacity: 1 });

  const tl = gsap.timeline({ defaults: { ease: OUT } });
  tl.to("[data-hero='kicker']", { opacity: 1, duration: 0.9 }, 0)
    .from(
      pieces,
      {
        opacity: 0,
        y: cjk ? 0 : 10,
        // each word, or each character, comes into focus as it arrives; the clock
        // keeps time (lagSmoothing above), so a slow repaint never holds the line back
        filter: cjk ? "blur(5px)" : "blur(6px)",
        duration: 1.2,
        stagger: { amount: cjk ? 1.1 : 1.3, ease: "power2.out" },
      },
      0.15,
    )
    .to("[data-hero='cite']", { opacity: 1, duration: 0.8 }, "-=0.7")
    .fromTo(
      "[data-hero='rule']",
      { scaleX: 0 },
      { scaleX: 1, opacity: 1, duration: 0.9, ease: DRAW },
      "<",
    )
    .fromTo("[data-hero='title']", { y: 14 }, { y: 0, opacity: 1, duration: 1 }, "-=0.55")
    .fromTo("[data-hero='lede']", { y: 10 }, { y: 0, opacity: 1, duration: 1 }, "-=0.85")
    .fromTo("[data-hero='endpoint']", { y: 8 }, { y: 0, opacity: 1, duration: 1 }, "-=0.9")
    // the parallel in the margin is a gloss: it fades in place, with the statement
    .to("[data-hero='margin']", { opacity: 1, duration: 1.4, ease: "power1.out" }, "<-0.2");
}

function reveals() {
  for (const el of $$("[data-reveal]")) {
    gsap.fromTo(
      el,
      { y: 16 },
      {
        y: 0,
        opacity: 1,
        duration: 1,
        ease: OUT,
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      },
    );
  }
}

function compare() {
  // In each pair what was said arrives first, then the source answers it.
  for (const pair of $$("[data-pair]")) {
    const [label, said, sourced] = Array.from(pair.children);
    gsap
      .timeline({ scrollTrigger: { trigger: pair, start: "top 82%", once: true } })
      .fromTo(label ?? [], { y: 8 }, { y: 0, opacity: 1, duration: 0.8, ease: OUT }, 0)
      .fromTo(said ?? [], { y: 14 }, { y: 0, opacity: 1, duration: 1, ease: OUT }, 0.08)
      .fromTo(sourced ?? [], { y: 14 }, { y: 0, opacity: 1, duration: 1, ease: OUT }, 0.32);
  }
}

function flow(wide: boolean) {
  const thread = $(".thread");
  if (!thread) return;
  const steps = $$(".thread [data-step]");
  const nodes = $$(".thread .node");
  const tl = gsap.timeline({ scrollTrigger: { trigger: thread, start: "top 75%", once: true } });
  tl.fromTo(
    ".thread-line",
    wide ? { scaleX: 0 } : { scaleY: 0 },
    { ...(wide ? { scaleX: 1 } : { scaleY: 1 }), duration: 1.6, ease: DRAW },
    0,
  );
  // each step arrives as the thread reaches its node: at its start, near its middle, at its end
  [0, 0.62, 1.2].forEach((at, i) => {
    tl.fromTo(
      nodes[i] ?? [],
      { scale: 0.4, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2)" },
      at,
    ).fromTo(steps[i] ?? [], { y: 12 }, { y: 0, opacity: 1, duration: 0.9, ease: OUT }, at + 0.05);
  });
}

function coda() {
  const columns = $$(".reliances [data-column]");
  if (!columns.length) return;
  gsap.fromTo(
    columns,
    { clipPath: "inset(0% 0% 100% 0%)", opacity: 1 },
    {
      clipPath: "inset(0% 0% 0% 0%)",
      duration: 1.4,
      ease: DRAW,
      stagger: { each: 0.32, ease: "power1.in" },
      scrollTrigger: { trigger: ".reliances", start: "top 78%", once: true },
    },
  );
}

const mm = gsap.matchMedia();
mm.add(
  {
    motion: "(prefers-reduced-motion: no-preference)",
    wide: "(min-width: 821px)",
  },
  (context) => {
    const { motion, wide } = context.conditions ?? {};
    if (!motion) {
      document.documentElement.classList.remove("motion");
      return;
    }
    hero();
    reveals();
    compare();
    flow(Boolean(wide));
    coda();
    safetyNet();
  },
);

/**
 * Nothing that waits for the scroll may stay hidden. A trigger's position is
 * measured once; if the page's height changes afterwards, the position can go
 * stale and the trigger never fire. So once a hidden block has been on screen
 * for a moment and its entrance has still not started, start it.
 */
function safetyNet() {
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        seen.unobserve(entry.target);
        setTimeout(() => {
          for (const st of ScrollTrigger.getAll()) {
            if (st.trigger === entry.target && st.animation?.progress() === 0) st.animation.play();
          }
        }, 1200);
      }
    },
    { threshold: 0.15 },
  );
  for (const st of ScrollTrigger.getAll()) if (st.trigger) seen.observe(st.trigger);
}

// The figures, fonts and sections settle the page's height after load, and it
// changes again with the window; measure the triggers again whenever it does.
let pending = 0;
new ResizeObserver(() => {
  clearTimeout(pending);
  pending = window.setTimeout(() => ScrollTrigger.refresh(), 150);
}).observe(document.body);
document.fonts?.ready.then(() => ScrollTrigger.refresh());
