(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const navs = [...document.querySelectorAll(".nav nav, .site-header nav, header:not(.top) nav")];
  document.querySelectorAll(".nav,.site-header,header:not(.top)").forEach(header => header.classList.add("floating-pill"));
  document.querySelectorAll(".hero,.page-hero").forEach(hero => hero.classList.add("ambient-gradient-surface"));
  document.querySelectorAll(".hero h1,.page-hero h1,.final-cta h2").forEach(title => title.classList.add("expressive-headline"));
  document.querySelectorAll(".visual,.hero-visual,.guardrails-visual,.flow-graphic").forEach(surface => {
    surface.classList.add("superellipse-container","soft-ambient-glow");
    if (!surface.querySelector(".gradient-orb")) {
      const orb = document.createElement("span");
      orb.className = "gradient-orb";
      orb.setAttribute("aria-hidden", "true");
      surface.append(orb);
    }
    if (surface.classList.contains("visual") && !surface.querySelector(".waveform-capsule")) {
      const wave = document.createElement("span");
      wave.className = "waveform-capsule";
      wave.setAttribute("aria-hidden", "true");
      wave.innerHTML = Array.from({length: 11}, (_, index) => `<i style="--wave:${6 + (index * 7 % 18)}px"></i>`).join("");
      surface.append(wave);
    }
  });
  document.querySelectorAll(".system-card,.module,.data-card,.price-card,.step,.arch-flow div,.panel").forEach(card => card.classList.add("floating-surface-card","fluid-morph"));
  document.querySelectorAll(".module-grid").forEach(carousel => carousel.classList.add("horizontal-media-carousel"));
  document.querySelectorAll(".system-grid,.module-grid,.data-grid,.capabilities,.pricing,.protocol").forEach(grid => grid.classList.add("staggered-reveal"));
  document.querySelectorAll("#demo-chat").forEach(capsule => {
    capsule.classList.add("prompt-capsule");
    const action = capsule.querySelector("button");
    if (action) action.classList.add("circular-action-button");
  });
  document.querySelectorAll(".final-cta,.demo").forEach(surface => surface.classList.add("dynamic-color-surface","soft-ambient-glow"));
  document.querySelectorAll("svg").forEach(icon => icon.classList.add("thin-outline-icon"));
  document.querySelectorAll(".btn,.button,.button-light,.nav-cta").forEach(action => action.classList.add("elastic-transition"));

  for (const nav of navs) {
    const header = nav.closest("header");
    if (!header || header.querySelector(".neural-menu-toggle")) continue;
    const toggle = document.createElement("button");
    toggle.className = "neural-menu-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", "Open navigation");
    toggle.setAttribute("aria-expanded", "false");
    toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    header.append(toggle);

    const scrim = document.createElement("div");
    scrim.className = "neural-drawer-scrim full-screen-drawer";
    scrim.setAttribute("aria-hidden", "true");
    const drawerNav = nav.cloneNode(true);
    drawerNav.classList.add("rounded-bottom-sheet");
    drawerNav.removeAttribute("id");
    drawerNav.querySelectorAll("a").forEach(link => link.addEventListener("click", close));
    scrim.append(drawerNav);
    document.body.append(scrim);

    function open() {
      scrim.classList.add("open");
      scrim.setAttribute("aria-hidden", "false");
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Close navigation");
      document.body.style.overflow = "hidden";
      const firstLink = drawerNav.querySelector("a");
      if (firstLink) firstLink.focus();
    }
    function close() {
      scrim.classList.remove("open");
      scrim.setAttribute("aria-hidden", "true");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation");
      document.body.style.overflow = "";
      toggle.focus();
    }
    toggle.addEventListener("click", () => scrim.classList.contains("open") ? close() : open());
    scrim.addEventListener("click", event => { if (event.target === scrim) close(); });
    document.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
  }

  const revealItems = document.querySelectorAll(".reveal, [data-neural-stagger], .staggered-reveal");
  if (!reduceMotion && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" });
    revealItems.forEach(item => observer.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add("visible"));
  }

  document.querySelectorAll(".system-grid,.module-grid,.data-grid,.capabilities,.pricing,.protocol").forEach(grid => {
    grid.setAttribute("data-neural-stagger", "");
    if (reduceMotion) grid.classList.add("visible");
  });

  document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
    const main = document.querySelector(".demo-main");
    if (!main) return;
    main.classList.remove("fade-through");
    requestAnimationFrame(() => main.classList.add("fade-through"));
  }));
})();