/* MangaFire — motion that stays out of the way.
 * No libraries, no scroll hijacking. Everything here is additive: without
 * JavaScript the page is still complete and readable.
 */
(() => {
  "use strict";

  const doc = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const topbar = document.getElementById("topbar");
  const bar = document.getElementById("scroll-progress");
  const leave = document.getElementById("leave");
  const stage = leave && leave.querySelector(".leave-stage");
  const captions = leave ? Array.from(leave.querySelectorAll(".leave-captions p")) : [];
  const dots = leave ? Array.from(leave.querySelectorAll(".leave-rail i")) : [];
  const thresholds = [0, 0.34, 0.68];

  let ticking = false;

  function paint() {
    ticking = false;
    const y = window.scrollY || 0;

    if (topbar) topbar.classList.toggle("is-scrolled", y > 8);

    if (bar) {
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0;
      bar.style.transform = `scaleX(${p.toFixed(4)})`;
    }

    if (!leave || !stage || reduce) return;

    const total = leave.offsetHeight - window.innerHeight;
    const p = total > 0
      ? Math.min(Math.max(-leave.getBoundingClientRect().top / total, 0), 1)
      : 0;
    stage.style.setProperty("--p", p.toFixed(4));

    let active = 0;
    for (let i = 0; i < thresholds.length; i += 1) {
      if (p >= thresholds[i]) active = i;
    }
    captions.forEach((caption, i) => {
      caption.classList.toggle("is-active", i === active);
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-on", i === active);
    });
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(paint);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  paint();

  /* Section reveals. One observer, unobserved after it fires. */
  const revealables = document.querySelectorAll(".reveal");
  if (reduce || !("IntersectionObserver" in window)) {
    revealables.forEach((el) => el.classList.add("is-in"));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.08 },
    );
    revealables.forEach((el) => observer.observe(el));
  }

  /* A restrained pointer light on the hero. Position only; no layout work. */
  const hero = document.querySelector(".hero");
  const glow = document.querySelector(".hero-glow");
  if (hero && glow && !reduce && window.matchMedia("(pointer: fine)").matches) {
    hero.addEventListener(
      "pointermove",
      (event) => {
        const rect = hero.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width - 0.5) * 18;
        const y = ((event.clientY - rect.top) / rect.height - 0.5) * 18;
        glow.style.setProperty("--gx", `${x.toFixed(2)}px`);
        glow.style.setProperty("--gy", `${y.toFixed(2)}px`);
      },
      { passive: true },
    );
    hero.addEventListener("pointerleave", () => {
      glow.style.removeProperty("--gx");
      glow.style.removeProperty("--gy");
    });
  }
})();
