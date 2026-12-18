import React from "react";
import { useEffect, useState } from "react";
import BlurText from "./components/BlurText/BlurText";
import AnimatedContent from "./components/AnimatedContent/AnimatedContent";
import SpotlightCard from "./components/SpotlightCard";
import "./style.css";
import "./material-expressive.css";

const capabilities = {
  reality: {
    eyebrow: "BUSINESS REALITY",
    title: "One connected picture of the business.",
    body: "Bring authorised records, customer activity, projects and commitments into a shared operating context. Missing information stays visible instead of being silently filled in.",
    rows: [["Source records", "Customers · projects · activity"], ["Relationships", "Owners · obligations · dependencies"], ["Data quality", "Known · missing · uncertain"]],
    stats: [["Connected", "Context"], ["Traceable", "Sources"], ["Visible", "Unknowns"]]
  },
  opportunities: {
    eyebrow: "OPPORTUNITIES",
    title: "See where momentum is building.",
    body: "Surface emerging opportunities and changes in customer or pipeline activity, with the underlying evidence and confidence visible.",
    rows: [["Signals", "Activity · intent · changes"], ["Context", "Customer · owner · history"], ["Confidence", "Supported · uncertain · missing"]],
    stats: [["Relevant", "Signals"], ["Linked", "Evidence"], ["Ranked", "Priorities"]]
  },
  commitments: {
    eyebrow: "COMMITMENTS",
    title: "Make every important promise visible.",
    body: "Connect commitments to the people, projects, dates and evidence that define them. Track what is due, what changed and what needs attention.",
    rows: [["Ownership", "Person · team · responsibility"], ["Dependencies", "Inputs · milestones · blockers"], ["Status", "Open · at risk · completed"]],
    stats: [["Owned", "Actions"], ["Tracked", "Dates"], ["Clear", "Dependencies"]]
  },
  execution: {
    eyebrow: "EXECUTION",
    title: "Move work forward with control.",
    body: "Turn supported findings into internal tasks and reviewable work products. Keep permissions explicit and distinguish preparation from verified completion.",
    rows: [["Work items", "Task · brief · deliverable"], ["Authority", "Assigned · reviewed · permitted"], ["Outcome", "Prepared · completed · verified"]],
    stats: [["Clear", "Ownership"], ["Reviewable", "Work"], ["Verified", "Outcomes"]]
  }
};

const stories = [
  ["01 / REALITY", "Understand what is happening.", "A connected view of customers, relationships, activity, projects, commitments and the quality of the information behind them.", "/product", "Explore the operating system"],
  ["02 / INTELLIGENCE", "Know what matters.", "Opportunity signals, emerging risks, exceptions, priorities and evidence-backed recommendations.", "/intelligence-system", "Explore intelligence"],
  ["03 / EXECUTION", "Move the right work.", "Internal tasks, specialist work, customer briefs and operational deliverables with clear ownership and review.", "/work-products", "Explore work products"],
  ["04 / CONTINUITY", "Keep the thread.", "Commitment history, operational memory, feedback and outcome records that remain useful beyond a single interaction.", "/product#section-4", "See how continuity works"]
];

const cycle = [
  ["01 / OBSERVE", "Gather context", "Read authorised business records, events, activity and evidence."],
  ["02 / UNDERSTAND", "Interpret reality", "Detect changes, missing information, exceptions and relevant relationships."],
  ["03 / PRIORITISE", "Decide what matters", "Rank supported opportunities and risks with reasons and confidence."],
  ["04 / COORDINATE", "Prepare execution", "Assign permitted work, create deliverables and request review when needed."],
  ["05 / VERIFY", "Check the outcome", "Inspect evidence, persistence and recorded results. Preserve uncertainty."]
];

function ThemeToggle({ theme, onToggle }) {
  return <button className="theme-toggle" type="button" onClick={onToggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
    <span className="theme-toggle-icon" aria-hidden="true">{theme === "dark" ? "☼" : "◐"}</span>
    <span className="theme-toggle-label">{theme === "dark" ? "Light" : "Dark"}</span>
  </button>;
}

function Header({ theme, onToggle }) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const close = event => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const links = [["The system", "/product"], ["Experience", "#experience"], ["Intelligence", "/intelligence-system"], ["Trust", "/trust"]];
  return <header className="site-header">
    <div className="site-nav">
      <a className="brand" href="/" aria-label="NODUS home"><img src="/assets/nodus-mark.svg" alt="" /><span>NODUS</span></a>
      <nav className={`desktop-links ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
        {links.map(([label, href]) => <a key={label} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}
      </nav>
      <div className="nav-actions">
        <ThemeToggle theme={theme} onToggle={onToggle} />
        <a className="button button-primary nav-cta" href="/work">Use NODUS <span>↗</span></a>
      </div>
      <button className="mobile-toggle" type="button" aria-expanded={menuOpen} aria-controls="mobile-nav" onClick={() => setMenuOpen(v => !v)}>
        <span></span><span></span><span className="sr-only">Toggle navigation</span>
      </button>
    </div>
    <div className={`mobile-nav ${menuOpen ? "is-open" : ""}`} id="mobile-nav" aria-hidden={!menuOpen}>
      {links.map(([label, href], i) => <a key={label} href={href} style={{ "--item": i }} onClick={() => setMenuOpen(false)}>{label}<span>↗</span></a>)}
      <ThemeToggle theme={theme} onToggle={onToggle} />
      <a className="button button-primary" href="/work">Use NODUS ↗</a>
    </div>
  </header>;
}

function ProductWindow({ active, setActive }) {
  const item = capabilities[active];
  return <div className="product-window">
    <div className="window-top">
      <div className="window-brand"><span className="window-mark">N</span> NODUS <span className="window-separator">/</span> BUSINESS INTELLIGENCE</div>
      <span className="window-status"><i></i> PRODUCT MODEL</span>
    </div>
    <div className="window-content">
      <aside className="window-sidebar">
        <span className="window-label">WORKSPACE</span>
        {Object.keys(capabilities).map((key, index) => <button key={key} className={active === key ? "active" : ""} onClick={() => setActive(key)}><span>0{index + 1}</span>{key}</button>)}
        <span className="window-sidebar-foot">ILLUSTRATIVE VIEW</span>
      </aside>
      <div className="window-main">
        <div className="window-main-head"><span>{item.eyebrow}</span><span className="window-tag">OVERVIEW ↗</span></div>
        <h3>{item.title}</h3>
        <p>{item.body}</p>
        <div className="window-metrics">{item.stats.map(([value, label]) => <div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>
        <div className="window-evidence">{item.rows.map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</div>
      </div>
    </div>
    <div className="window-bottom"><span>PRODUCT CONCEPT / NOT LIVE CUSTOMER DATA</span><span>SELECT A CAPABILITY TO EXPLORE</span></div>
  </div>;
}

function App() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || localStorage.getItem("nodus-theme") || "dark");
  const [active, setActive] = useState("reality");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("nodus-theme", theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#090d15" : "#f7f9fd");
  }, [theme]);
  const toggleTheme = () => setTheme(value => value === "dark" ? "light" : "dark");
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <div className="topline"><span>BUSINESS INTELLIGENCE / COMMITMENT INTELLIGENCE</span><a href="/trust">Evidence before assertion ↗</a></div>
    <Header theme={theme} onToggle={toggleTheme} />
    <main id="main">
      <section className="hero">
        <div className="hero-grid">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line"></span> THE BUSINESS REALITY &amp; EXECUTION SYSTEM</div>
            <h1 className="sr-only">See the business. Move it forward.</h1>
            <div className="hero-title" aria-hidden="true"><BlurText text="See the business." className="hero-title-line" delay={34} stepDuration={0.32} blur={7} distance={22} effect="focus" /><BlurText text="Move it forward." className="hero-title-line hero-title-accent" delay={42} stepDuration={0.34} blur={7} distance={22} effect="focus" /></div>
            <p className="hero-lede">NODUS connects business reality, commitments, evidence and execution. Understand what matters, identify what is at risk and move the right work forward.</p>
            <div className="hero-actions"><a className="button button-primary" href="/work">Start with a real task <span>↗</span></a><a className="text-link" href="/product">Explore the system <span>↘</span></a></div>
            <div className="hero-footnote"><span className="status-dot"></span> Intelligence first. Conversation when useful. Execution with control.</div>
          </div>
          <div className="hero-product">
            <div className="product-kicker"><span>INTERACTIVE PRODUCT MODEL</span><span>01 — 04</span></div>
            <ProductWindow active={active} setActive={setActive} />
            <div className="product-caption"><span>EXPLORE THE SYSTEM</span><span>SELECT A CAPABILITY ↗</span></div>
          </div>
        </div>
        <div className="hero-index"><span>01 / BUSINESS CONTEXT</span><span>02 / EVIDENCE</span><span>03 / CONTROLLED EXECUTION</span></div>
      </section>

      <section className="trust-rail" aria-label="NODUS principles">
        <div><span>01</span> One connected business context</div><div><span>02</span> Evidence-linked intelligence</div><div><span>03</span> Human-directed execution</div><div><span>04</span> Explicit operating boundaries</div>
      </section>

      <section className="section experience-section" id="experience">
        <div className="section-heading">
          <AnimatedContent trigger="scroll" distance={24} duration={0.7}><div className="eyebrow">HOW PEOPLE WORK WITH NODUS</div><h2>Not another place<br />to <em>ask questions.</em></h2></AnimatedContent>
          <AnimatedContent trigger="scroll" distance={18} delay={0.12}><p>People should not have to interrogate their business to discover that something important has happened. NODUS makes the operating picture visible, then gives people direct ways to investigate, decide and act.</p></AnimatedContent>
        </div>
        <div className="capability-explorer">
          <div className="capability-tabs" role="tablist" aria-label="NODUS capabilities">
            {Object.entries(capabilities).map(([key, value], index) => <button key={key} role="tab" aria-selected={active === key} aria-controls="capability-panel" id={`tab-${key}`} onClick={() => setActive(key)}><span>0{index + 1}</span>{value.eyebrow}</button>)}
          </div>
          <div className="capability-panel" id="capability-panel" role="tabpanel" aria-labelledby={`tab-${active}`} key={active}>
            <div className="capability-main"><span className="panel-eyebrow">{capabilities[active].eyebrow}</span><h3>{capabilities[active].title}</h3><p>{capabilities[active].body}</p><div className="evidence-rows">{capabilities[active].rows.map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}</div></div>
            <div className="capability-aside"><span className="panel-eyebrow">WHAT THIS MEANS IN PRACTICE</span>{capabilities[active].stats.map(([value, label], index) => <div className="capability-stat" key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
          </div>
        </div>
      </section>

      <section className="section story-section">
        <div className="section-heading">
          <AnimatedContent trigger="scroll" distance={24}><div className="eyebrow">ONE INTELLIGENCE ENVIRONMENT</div><h2>Different questions.<br /><em>One business.</em></h2></AnimatedContent>
          <AnimatedContent trigger="scroll" distance={18} delay={0.12}><p>Each surface works from the same authorised business context. A finding in one area can be understood alongside the customer, project, commitment or outcome it affects.</p></AnimatedContent>
        </div>
        <div className="story-grid">{stories.map(([number, title, body, href, label], index) => <AnimatedContent key={number} trigger="scroll" distance={28} delay={index * 0.07}><SpotlightCard className="story-card" theme={theme} spotlightColor={theme === "dark" ? "#7e9bff" : "#315ee8"} intensity={0.12} spotlightSize={220} borderGlow={0.25} smoothing={0.36}><span className="story-number">{number}</span><h3>{title}</h3><p>{body}</p><a href={href}>{label} <span>↗</span></a></SpotlightCard></AnimatedContent>)}</div>
      </section>

      <section className="section cycle-section">
        <div className="section-heading">
          <AnimatedContent trigger="scroll" distance={24}><div className="eyebrow">THE OPERATING CYCLE</div><h2>From signal<br />to <em>verified reality.</em></h2></AnimatedContent>
          <AnimatedContent trigger="scroll" distance={18} delay={0.12}><p>NODUS connects intelligence to execution through a repeatable cycle. It does not confuse a generated recommendation with a completed task or a claimed outcome with a verified result.</p></AnimatedContent>
        </div>
        <div className="cycle-track">{cycle.map(([index, title, body], i) => <AnimatedContent key={index} trigger="scroll" distance={20} delay={i * 0.06}><article className="cycle-step"><span>{index}</span><div className="cycle-marker"><i></i></div><h3>{title}</h3><p>{body}</p></article></AnimatedContent>)}</div>
      </section>

      <section className="section trust-section">
        <div className="section-heading">
          <AnimatedContent trigger="scroll" distance={24}><div className="eyebrow">DESIGNED FOR TRUST</div><h2>Intelligence with<br /><em>boundaries.</em></h2></AnimatedContent>
          <AnimatedContent trigger="scroll" distance={18} delay={0.12}><p>Business intelligence is only useful when people can inspect its reasoning, understand its authority and distinguish what the system knows from what it merely suggests.</p></AnimatedContent>
        </div>
        <div className="principle-grid">
          <AnimatedContent trigger="scroll" distance={18}><SpotlightCard className="principle-card" theme={theme} spotlightColor="#d2ad67" intensity={0.08} borderGlow={0.2}><span>01 / EVIDENCE</span><h3>Every finding has a basis.</h3><p>Recommendations should show their reason, supporting records and confidence. Missing evidence remains missing.</p></SpotlightCard></AnimatedContent>
          <AnimatedContent trigger="scroll" distance={18} delay={0.08}><SpotlightCard className="principle-card" theme={theme} spotlightColor="#7392ff" intensity={0.08} borderGlow={0.2}><span>02 / AUTHORITY</span><h3>People keep the final say.</h3><p>NODUS prepares and coordinates permitted internal work. External actions require the appropriate authority and controls.</p></SpotlightCard></AnimatedContent>
          <AnimatedContent trigger="scroll" distance={18} delay={0.16}><SpotlightCard className="principle-card" theme={theme} spotlightColor="#7392ff" intensity={0.08} borderGlow={0.2}><span>03 / VERIFICATION</span><h3>Claims must survive checks.</h3><p>Task completion, operator feedback and independently verified business outcomes are separate states.</p></SpotlightCard></AnimatedContent>
        </div>
      </section>

      <section className="closing">
        <div><div className="eyebrow">A CLEARER WAY TO RUN THE BUSINESS</div><h2>Start with the real<br /><em>operating problem.</em></h2><p>We begin by understanding the business context, the commitments that matter and the work that needs better visibility. Start with a real task. Use NODUS without an account or client gate.</p></div>
        <a className="button button-primary" href="/contact">Discuss your operation <span>↗</span></a>
      </section>
    </main>
    <footer className="footer"><div className="footer-main"><div className="footer-brand"><a className="brand" href="/"><img src="/assets/nodus-mark.svg" alt="" /><span>NODUS</span></a><p>Business reality, intelligence and accountable execution in one connected operating environment.</p></div><div className="footer-col"><b>THE SYSTEM</b><a href="/product">How it works</a><a href="/intelligence-system">Intelligence</a><a href="/work-products">Work products</a><a href="/work">Public workbench</a></div><div className="footer-col"><b>OPERATE</b><a href="/docs">Documentation</a><a href="/trust">Trust and control</a><a href="/work">Work with NODUS</a></div><div className="footer-col"><b>POLICIES</b><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a><a href="/pricing">Engagement</a></div></div><div className="footer-bottom"><span>© 2026 NODUS</span><span>BUSINESS INTELLIGENCE / EVIDENCE BEFORE ASSERTION</span><a href="#top">BACK TO TOP ↑</a></div></footer>
  </>;
}

export default App;
