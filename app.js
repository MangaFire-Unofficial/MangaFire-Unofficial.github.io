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
  const capture = document.getElementById("capture");
  const viewButtons = Array.from(document.querySelectorAll(".capture-toggle button"));

  function setPressed(view) {
    if (capture) capture.dataset.view = view;
    viewButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    });
  }

  let ticking = false;
  let manualY = null;

  function paint() {
    ticking = false;
    const y = window.scrollY || 0;

    if (topbar) topbar.classList.toggle("is-scrolled", y > 8);

    if (bar) {
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0;
      bar.style.transform = `scaleX(${p.toFixed(4)})`;
    }

    /* A deliberate toggle wins until the page actually moves. Small thumb
     * drift right after a tap must not snap the frame back to scrolled state. */
    if (manualY !== null) {
      if (Math.abs(y - manualY) < 40) return;
      manualY = null;
      if (capture) {
        capture.style.removeProperty("--p");
        capture.classList.remove("is-snapping");
      }
    }

    if (!leave || !stage || reduce) return;

    const total = leave.offsetHeight - window.innerHeight;
    const p = total > 0
      ? Math.min(Math.max(-leave.getBoundingClientRect().top / total, 0), 1)
      : 0;
    stage.style.setProperty("--p", p.toFixed(4));
    setPressed(p < 0.5 ? "chrome" : "app");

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

  /* Chrome / App toggle. Snaps the frame without waiting for scroll precision. */
  function setView(view) {
    setPressed(view);
    if (!leave || !stage || reduce) return;
    /* Only the figure gets the forced value, so the heading keeps its own
     * scroll position instead of fading out with the band. */
    if (capture) {
      capture.classList.add("is-snapping");
      capture.style.setProperty("--p", view === "chrome" ? "0" : "1");
    }
    const active = view === "chrome" ? 0 : 2;
    captions.forEach((caption, i) => caption.classList.toggle("is-active", i === active));
    dots.forEach((dot, i) => dot.classList.toggle("is-on", i === active));
  }

  viewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setView(button.dataset.view);
      manualY = window.scrollY || 0;
    });
  });

  if (reduce && viewButtons.length) setView("app");

  /* The install QR reads as a popover: a click anywhere else, or Escape,
   * closes it and puts focus back on its summary. */
  const scan = document.querySelector(".scan");
  if (scan) {
    const summary = scan.querySelector("summary");
    document.addEventListener("click", (event) => {
      if (scan.open && !scan.contains(event.target)) scan.open = false;
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !scan.open) return;
      scan.open = false;
      if (summary) summary.focus();
    });
  }

  /* Hash copy buttons on the technical page. The visible label and the
   * accessible name both change to "Copied" for 1.5 s, and a live region
   * announces it for anyone who is not looking at the button. */
  const status = document.getElementById("copy-status");
  Array.from(document.querySelectorAll(".copy")).forEach((button) => {
    const base = button.getAttribute("aria-label") || "Copy";
    const name = button.dataset.name || "Value";
    let timer = 0;

    function reset() {
      button.textContent = "Copy";
      button.setAttribute("aria-label", base);
      delete button.dataset.copied;
    }

    button.addEventListener("click", async () => {
      const text = button.dataset.copy || "";
      let copied = true;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.top = "-1000px";
        document.body.appendChild(area);
        area.select();
        try { copied = document.execCommand("copy"); } catch { copied = false; }
        area.remove();
      }
      window.clearTimeout(timer);
      if (!copied) {
        button.textContent = "Failed";
        button.setAttribute("aria-label", `${name} could not be copied`);
        if (status) status.textContent = `${name} could not be copied`;
        timer = window.setTimeout(reset, 1500);
        return;
      }
      button.textContent = "Copied";
      button.setAttribute("aria-label", `${name} copied`);
      button.dataset.copied = "true";
      if (status) status.textContent = `${name} copied to the clipboard`;
      timer = window.setTimeout(reset, 1500);
    });
  });

  /* Gesture recordings: only load and play near the viewport, and honour
   * reduced motion. A rejected play (data saver, policy) leaves the poster. */
  const videos = Array.from(document.querySelectorAll(".gesture-video"));

  videos.forEach((video) => {
    const button = video.parentElement.querySelector(".gesture-play");
    if (!button) return;
    const reflect = () => {
      const playing = !video.paused && !video.ended;
      button.dataset.playing = String(playing);
      button.setAttribute(
        "aria-label",
        playing ? button.dataset.pauseLabel : button.dataset.playLabel,
      );
    };
    video.addEventListener("play", reflect);
    video.addEventListener("pause", reflect);
    button.addEventListener("click", () => {
      if (video.paused) {
        const started = video.play();
        if (started && typeof started.catch === "function") started.catch(reflect);
      } else {
        video.pause();
      }
    });
    reflect();
  });

  if (!reduce && "IntersectionObserver" in window) {
    const player = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = entry.target;
          if (!entry.isIntersecting) {
            video.pause();
            return;
          }
          const started = video.play();
          if (started && typeof started.catch === "function") started.catch(() => {});
        });
      },
      { rootMargin: "300px 0px" },
    );
    videos.forEach((video) => player.observe(video));
  }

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
