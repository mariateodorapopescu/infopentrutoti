/**
 * Motorul de animații al site-ului.
 *
 * - Lenis: „smooth scroll” — scroll-ul devine lin, cu inerție, ca în aplicațiile native.
 * - GSAP + ScrollTrigger: leagă animațiile de poziția scroll-ului („scrub”).
 *
 * Totul trece prin gsap.matchMedia('(prefers-reduced-motion: no-preference)'):
 * dacă utilizatorul a cerut în sistem „reducere mișcare”, NICIO animație nu pornește,
 * iar conținutul rămâne static și complet vizibil (accesibilitate, WCAG 2.3.3).
 *
 * Animațiile generice se declară direct în HTML, prin atribute:
 *   data-reveal="up | fade | rotate | zoom | clip"  → apare când intră în ecran
 *   data-parallax="0.2"                              → se mișcă mai lent/rapid decât pagina
 *   data-split                                       → textul apare cuvânt cu cuvânt la scroll
 *   data-spin="180"                                  → se rotește odată cu scroll-ul
 * Animațiile speciale (hero, scroll orizontal, zoom-out) își au codul în componentele lor
 * și se înregistrează cu onMotion().
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

const MOTION_OK = '(prefers-reduced-motion: no-preference)';
export const mm = gsap.matchMedia();

let lenis: Lenis | null = null;
export const getLenis = () => lenis;

type Setup = (ctx: { isDesktop: boolean }) => void | (() => void);
const queue: Setup[] = [];
let booted = false;

/** Componentele își înregistrează aici animațiile speciale. */
export function onMotion(setup: Setup) {
  if (booted) run(setup);
  else queue.push(setup);
}

function run(setup: Setup) {
  mm.add(
    { motion: MOTION_OK, desktop: `${MOTION_OK} and (min-width: 900px)` },
    (ctx) => {
      const c = ctx.conditions as { motion: boolean; desktop: boolean };
      if (!c.motion) return;
      return setup({ isDesktop: c.desktop });
    },
  );
}

/** Împarte textul unui element în cuvinte (span-uri), păstrând textul accesibil. */
function splitWords(el: HTMLElement) {
  if (el.dataset.splitDone) return el.querySelectorAll<HTMLElement>('.w');
  const text = el.textContent ?? '';
  el.setAttribute('aria-label', text.trim());
  el.innerHTML = text
    .split(/(\s+)/)
    .map((part) => (part.trim() ? `<span class="w" aria-hidden="true">${part}</span>` : part))
    .join('');
  el.dataset.splitDone = '1';
  return el.querySelectorAll<HTMLElement>('.w');
}

function genericEffects() {
  // 1) Reveal la intrarea în ecran
  const presets: Record<string, gsap.TweenVars> = {
    up: { y: 60, opacity: 0 },
    fade: { opacity: 0 },
    rotate: { y: 80, rotate: 6, opacity: 0, transformOrigin: '0% 100%' },
    zoom: { scale: 0.82, opacity: 0 },
    tilt: { rotateX: -55, y: 60, opacity: 0, transformPerspective: 900, transformOrigin: '50% 0%' },
    clip: { clipPath: 'inset(0 0 100% 0)', opacity: 1 },
  };
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    const from = presets[el.dataset.reveal || 'up'] ?? presets.up;
    const delay = Number(el.dataset.delay || 0);
    gsap.fromTo(
      el,
      { ...from },
      {
        y: 0, x: 0, rotate: 0, rotateX: 0, scale: 1, opacity: 1, clipPath: 'inset(0 0 0% 0)',
        duration: 1.1, delay, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      },
    );
  });

  // 2) Parallax
  gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((el) => {
    const speed = Number(el.dataset.parallax || 0.2);
    gsap.to(el, {
      yPercent: -100 * speed,
      ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });

  // 3) Text care se „aprinde” cuvânt cu cuvânt
  gsap.utils.toArray<HTMLElement>('[data-split]').forEach((el) => {
    const words = splitWords(el);
    gsap.fromTo(
      words,
      { opacity: 0.12 },
      {
        opacity: 1, stagger: 0.05, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
      },
    );
  });

  // 4) Rotație legată de scroll
  gsap.utils.toArray<HTMLElement>('[data-spin]').forEach((el) => {
    gsap.to(el, {
      rotate: Number(el.dataset.spin || 180),
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
    });
  });

  // 5) Bara de progres a citirii (dacă există pe pagină)
  const bar = document.querySelector<HTMLElement>('[data-progress]');
  if (bar) {
    gsap.fromTo(bar, { scaleX: 0 }, {
      scaleX: 1, ease: 'none', transformOrigin: '0 50%',
      scrollTrigger: { trigger: document.documentElement, start: 'top top', end: 'bottom bottom', scrub: 0.3 },
    });
  }
}

export function boot() {
  if (booted) return;
  booted = true;

  mm.add(MOTION_OK, () => {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    genericEffects();
    return () => {
      gsap.ticker.remove(tick);
      lenis?.destroy();
      lenis = null;
    };
  });

  queue.splice(0).forEach(run);

  // după ce se încarcă fonturile și imaginile, pozițiile se schimbă → recalculăm
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}
