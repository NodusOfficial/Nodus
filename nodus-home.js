(()=> {
  document.documentElement.classList.add("js-ready");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) document.documentElement.classList.add("no-motion");

  const icons = () => {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons({attrs:{"stroke-width":1.7}});
    }
  };
  icons();

  document.querySelectorAll(".brand-logo").forEach(card => {
    const image = card.querySelector("img");
    const label = card.querySelector("b");
    if (label) card.dataset.brand = label.textContent.trim();
    if (image) image.addEventListener("error", () => card.classList.add("logo-fallback"), {once:true});
  });

  const header = document.querySelector("[data-header]");
  const menu = document.querySelector("[data-menu]");
  if (header && menu) {
    menu.addEventListener("click", () => {
      const open = header.classList.toggle("menu-open");
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      menu.innerHTML = open ? '<i data-lucide="x"></i>' : '<i data-lucide="menu"></i>';
      icons();
    });
    header.querySelectorAll(".main-nav a").forEach(link => link.addEventListener("click", () => {
      header.classList.remove("menu-open");
      menu.setAttribute("aria-expanded", "false");
      menu.setAttribute("aria-label", "Open navigation");
      menu.innerHTML = '<i data-lucide="menu"></i>';
      icons();
    }));
  }

  const updateHeader = () => {
    if (header) header.classList.toggle("scrolled", window.scrollY > 30);
  };
  updateHeader();
  window.addEventListener("scroll", updateHeader, {passive:true});

  const revealItems = [...document.querySelectorAll(".reveal")];
  if (!reduceMotion && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, {threshold:.14, rootMargin:"0px 0px -35px 0px"});
    revealItems.forEach(item => observer.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add("is-visible"));
  }

  const tabs = [...document.querySelectorAll("[data-view]")];
  const panels = [...document.querySelectorAll("[data-panel]")];
  tabs.forEach(tab => tab.addEventListener("click", () => {
    tabs.forEach(item => {
      const active = item === tab;
      item.classList.toggle("active", active);
      item.setAttribute("aria-selected", String(active));
    });
    panels.forEach(panel => {
      const active = panel.dataset.panel === tab.dataset.view;
      panel.hidden = !active;
      panel.classList.toggle("active", active);
    });
  }));

  const canvas = document.querySelector("[data-network]");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let frame = 0;
    let nodes = [];
    let pointer = {x:-1000,y:-1000};
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const count = Math.max(34, Math.min(86, Math.round(width * height / 14500)));
      nodes = Array.from({length:count},(_,i)=>({
        x:Math.random()*width,
        y:Math.random()*height,
        vx:(Math.random()-.5)*.22,
        vy:(Math.random()-.5)*.22,
        r:i%11===0?2.3:1.15,
        phase:Math.random()*Math.PI*2
      }));
    };
    const draw = () => {
      ctx.clearRect(0,0,width,height);
      const maxDistance = width < 700 ? 105 : 155;
      nodes.forEach((node,i) => {
        if (!reduceMotion) {
          node.x += node.vx;
          node.y += node.vy;
          if (node.x < -10 || node.x > width+10) node.vx *= -1;
          if (node.y < -10 || node.y > height+10) node.vy *= -1;
        }
        const dx = node.x-pointer.x;
        const dy = node.y-pointer.y;
        const distance = Math.sqrt(dx*dx+dy*dy);
        if (distance > 0 && distance < 150) {
          node.x += dx/distance * .18;
          node.y += dy/distance * .18;
        }
        for (let j=i+1;j<nodes.length;j++) {
          const other = nodes[j];
          const ox = node.x-other.x;
          const oy = node.y-other.y;
          const d = Math.sqrt(ox*ox+oy*oy);
          if (d < maxDistance) {
            ctx.beginPath();
            ctx.moveTo(node.x,node.y);
            ctx.lineTo(other.x,other.y);
            ctx.strokeStyle = "rgba(126,174,226,"+(1-d/maxDistance)*.2+")";
            ctx.lineWidth = .7;
            ctx.stroke();
          }
        }
        const pulse = .6 + Math.sin(frame*.018+node.phase)*.3;
        ctx.beginPath();
        ctx.arc(node.x,node.y,node.r,0,Math.PI*2);
        ctx.fillStyle = i%13===0 ? "rgba(185,255,104,"+pulse+")" : "rgba(144,190,236,"+(pulse*.68)+")";
        ctx.fill();
      });
      frame++;
      if (!reduceMotion) requestAnimationFrame(draw);
    };
    resize();
    draw();
    window.addEventListener("resize",resize,{passive:true});
    canvas.addEventListener("pointermove",event=>{
      const rect=canvas.getBoundingClientRect();
      pointer={x:event.clientX-rect.left,y:event.clientY-rect.top};
    });
    canvas.addEventListener("pointerleave",()=>{pointer={x:-1000,y:-1000};});
  }

  const heroTitle = document.querySelector("[data-hero-title]");
  if (heroTitle && !reduceMotion) {
    const lines = heroTitle.innerHTML.split("<br>");
    heroTitle.innerHTML = lines.map(line => '<span class="line-mask"><span class="line-inner">'+line+'</span></span>').join("");
  }

  const initMotion = () => {
    if (reduceMotion || !window.gsap) {
      document.querySelectorAll(".hero-description,.hero-actions,.hero-footnote,.hero-visual").forEach(el=>{el.style.opacity="1";el.style.transform="none";});
      return;
    }
    if (window.ScrollTrigger) window.gsap.registerPlugin(window.ScrollTrigger);
    const gsap = window.gsap;
    const intro = gsap.timeline({defaults:{ease:"power4.out"}});
    intro.to("[data-hero-title] .line-inner",{y:0,duration:1.1,stagger:.13})
      .to(".hero-description",{opacity:1,y:0,duration:.8},"-=.65")
      .to(".hero-actions",{opacity:1,y:0,duration:.7},"-=.55")
      .to(".hero-footnote",{opacity:1,y:0,duration:.7},"-=.5")
      .to(".hero-visual",{opacity:1,scale:1,rotateY:0,duration:1.4},"-=1.05");

    if (window.ScrollTrigger) {
      gsap.utils.toArray(".manifesto-line").forEach((line,i)=>{
        gsap.fromTo(line,{x:i%2===0?-80:80,opacity:0},{x:0,opacity:1,duration:1,ease:"power3.out",scrollTrigger:{trigger:line,start:"top 82%",end:"top 48%",scrub:.8}});
      });
      gsap.to("[data-workflow-progress]",{width:"100%",ease:"none",scrollTrigger:{trigger:".workflow-track",start:"top 68%",end:"bottom 62%",scrub:1}});
      gsap.to(".closing-orbit",{rotate:180,ease:"none",scrollTrigger:{trigger:".closing-section",start:"top bottom",end:"bottom top",scrub:1}});
      gsap.to(".capability-constellation",{y:-18,ease:"none",scrollTrigger:{trigger:".capability-constellation",start:"top bottom",end:"bottom top",scrub:1}});
      gsap.fromTo(".ecosystem-heading",{y:35,opacity:0},{y:0,opacity:1,duration:1,ease:"power3.out",scrollTrigger:{trigger:".ecosystem-section",start:"top 82%"}});
      gsap.fromTo(".brand-logo",{y:18,opacity:0},{y:0,opacity:1,duration:.7,stagger:.045,ease:"power3.out",scrollTrigger:{trigger:".ecosystem-rails",start:"top 88%"}});
    }
  };

  let motionWaits = 0;
  const waitForMotionLibraries = () => {
    if (window.gsap || motionWaits > 40) initMotion();
    else { motionWaits++; setTimeout(waitForMotionLibraries,80); }
  };
  waitForMotionLibraries();

  if (!reduceMotion && window.Lenis) {
    const lenis = new window.Lenis({duration:1.15,easing:t=>Math.min(1,1.001-Math.pow(2,-10*t)),smoothWheel:true,orientation:"vertical"});
    const raf = time => {lenis.raf(time);requestAnimationFrame(raf);};
    requestAnimationFrame(raf);
    if (window.gsap && window.ScrollTrigger) {
      lenis.on("scroll",window.ScrollTrigger.update);
    }
  }
})();