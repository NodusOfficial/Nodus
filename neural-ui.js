(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const navs = [...document.querySelectorAll(".nav nav, .site-header nav, header:not(.top) nav")];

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
    scrim.className = "neural-drawer-scrim";
    scrim.setAttribute("aria-hidden", "true");
    const drawerNav = nav.cloneNode(true);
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
    }
    function close() {
      scrim.classList.remove("open");
      scrim.setAttribute("aria-hidden", "true");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation");
      document.body.style.overflow = "";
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
})();