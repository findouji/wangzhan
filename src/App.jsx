import { useEffect, useRef, useState } from "react";

/* ---------------- Aurora + mouse glow ---------------- */
function Aurora() {
  const glowRef = useRef(null);
  useEffect(() => {
    const glow = glowRef.current;
    if (!glow || matchMedia("(hover: none)").matches) return;
    let raf, tx = innerWidth / 2, ty = innerHeight / 2, x = tx, y = ty;
    const move = (e) => { tx = e.clientX; ty = e.clientY; };
    const loop = () => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      glow.style.left = x + "px"; glow.style.top = y + "px";
      raf = requestAnimationFrame(loop);
    };
    addEventListener("mousemove", move);
    loop();
    return () => { removeEventListener("mousemove", move); cancelAnimationFrame(raf); };
  }, []);
  return (
    <>
      <div className="aurora" aria-hidden="true"><span className="grain" /></div>
      <div className="cursor-glow" ref={glowRef} aria-hidden="true" />
    </>
  );
}

/* ---------------- Custom cursor ---------------- */
function CustomCursor() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  useEffect(() => {
    const dot = dotRef.current, ring = ringRef.current;
    if (!dot || !ring || matchMedia("(hover: none)").matches) return;
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, raf;
    const move = (e) => { mx = e.clientX; my = e.clientY; dot.style.left = mx + "px"; dot.style.top = my + "px"; };
    const loop = () => { rx += (mx - rx) * 0.55; ry += (my - ry) * 0.55; ring.style.left = rx + "px"; ring.style.top = ry + "px"; raf = requestAnimationFrame(loop); };
    addEventListener("mousemove", move); loop();
    const enter = () => ring.classList.add("hover");
    const leave = () => ring.classList.remove("hover");
    const targets = document.querySelectorAll("a, button, .work-card, .capabilities li, .marquee-track span span");
    targets.forEach((el) => { el.addEventListener("mouseenter", enter); el.addEventListener("mouseleave", leave); });

    // titles: ring grows large (content is NOT scaled)
    const titleEnter = () => ring.classList.add("title");
    const titleLeave = () => ring.classList.remove("title");
    const titles = document.querySelectorAll(".hero h1, .section-head h2, .cta h2, .about .lead");
    titles.forEach((el) => { el.addEventListener("mouseenter", titleEnter); el.addEventListener("mouseleave", titleLeave); });

    return () => {
      removeEventListener("mousemove", move); cancelAnimationFrame(raf);
      targets.forEach((el) => { el.removeEventListener("mouseenter", enter); el.removeEventListener("mouseleave", leave); });
      titles.forEach((el) => { el.removeEventListener("mouseenter", titleEnter); el.removeEventListener("mouseleave", titleLeave); });
    };
  }, []);
  return (<><div className="cursor-dot" ref={dotRef} /><div className="cursor-ring" ref={ringRef} /></>);
}

/* ---------------- Interactions: reveal, header, hero intro, spotlight, magnetic ---------------- */
function useInteractions() {
  useEffect(() => {
    const header = document.getElementById("header");
    const onScroll = () => header && header.classList.toggle("scrolled", scrollY > 40);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });

    // hero line reveal
    document.querySelectorAll(".hero h1 .ln > span").forEach((s, i) => {
      s.style.transition = "transform 1.05s cubic-bezier(0.22,1,0.36,1)";
      s.style.transitionDelay = 0.15 + i * 0.12 + "s";
      requestAnimationFrame(() => { s.style.transform = "translateY(0)"; });
    });

    // scroll reveal
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { threshold: 0.14 }
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

    const cleanups = [];

    // tilt + spotlight on work cards
    document.querySelectorAll("[data-tilt] .thumb").forEach((card) => {
      const onMove = (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `translateY(-8px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg)`;
        card.style.transformStyle = "preserve-3d";
        card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
        card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
      };
      const onLeave = () => { card.style.transform = ""; };
      card.addEventListener("mousemove", onMove);
      card.addEventListener("mouseleave", onLeave);
      cleanups.push(() => { card.removeEventListener("mousemove", onMove); card.removeEventListener("mouseleave", onLeave); });
    });

    // magnetic buttons
    document.querySelectorAll(".magnetic").forEach((btn) => {
      const onMove = (e) => {
        const r = btn.getBoundingClientRect();
        const mx = e.clientX - r.left - r.width / 2;
        const my = e.clientY - r.top - r.height / 2;
        btn.style.transform = `translate(${mx * 0.3}px, ${my * 0.4}px)`;
      };
      const onLeave = () => { btn.style.transform = ""; };
      btn.addEventListener("mousemove", onMove);
      btn.addEventListener("mouseleave", onLeave);
      cleanups.push(() => { btn.removeEventListener("mousemove", onMove); btn.removeEventListener("mouseleave", onLeave); });
    });

    return () => { removeEventListener("scroll", onScroll); io.disconnect(); cleanups.forEach((fn) => fn()); };
  }, []);
}

/* ---------------- Hover sound: synthesized metallic weapon "clash" ---------------- */
function useHoverSound() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let ctx = null;
    let masterIn = null; // shared compressor input node
    let lastPlay = 0;

    // Lazily create / resume the AudioContext only after a user gesture,
    // so the browser autoplay policy doesn't keep us muted.
    const ensureCtx = () => {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        // master bus: compressor keeps the mix punchy without clipping
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 5;
        comp.attack.value = 0.002;
        comp.release.value = 0.12;
        const master = ctx.createGain();
        master.gain.value = 0.95;
        comp.connect(master);
        master.connect(ctx.destination);
        masterIn = comp;
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    };

    const unlock = () => ensureCtx();
    addEventListener("pointerdown", unlock);
    addEventListener("keydown", unlock);

    // One metallic strike = bright contact "chink" (filtered noise burst) +
    // inharmonic metal ring (non-integer partials) with a fast decay.
    const strike = (baseFreq, peak, dur) => {
      const ac = ensureCtx();
      if (!ac || ac.state !== "running") return;
      const now = ac.currentTime;

      const out = ac.createGain();
      out.gain.value = peak;
      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 260;
      out.connect(hp);
      hp.connect(masterIn);

      // metallic inharmonic partials
      const ratios = [1, 2.0, 2.76, 3.99, 5.4, 8.93];
      const detune = 1 + (Math.random() - 0.5) * 0.05;
      ratios.forEach((ratio, i) => {
        const osc = ac.createOscillator();
        osc.type = i === 0 ? "triangle" : "sine";
        osc.frequency.value = baseFreq * ratio * detune;
        const g = ac.createGain();
        const partialPeak = 0.85 / (i + 1);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(partialPeak, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      });

      // bright noise transient — the "chink" of two blades meeting
      const nLen = Math.floor(ac.sampleRate * 0.06);
      const buf = ac.createBuffer(1, nLen, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < nLen; i++) data[i] = Math.random() * 2 - 1;
      const noise = ac.createBufferSource();
      noise.buffer = buf;
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 2600 + Math.random() * 1400;
      bp.Q.value = 0.7;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.55, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.08);
    };

    // Throttle so fast pointer sweeps don't machine-gun the speakers.
    const play = (baseFreq, peak, dur) => {
      const t = performance.now();
      if (t - lastPlay < 50) return;
      lastPlay = t;
      strike(baseFreq, peak, dur);
    };

    // Different element classes get slightly different timbres for layering.
    const groups = [
      { sel: ".nav-cta, .mailbtn", base: 440, peak: 0.32, dur: 0.3 },   // buttons: heavier clang
      { sel: ".nav-links a, footer .cols a", base: 680, peak: 0.22, dur: 0.18 }, // nav links: light tap
      { sel: ".work-card", base: 860, peak: 0.34, dur: 0.32 },          // cards: bright clash
      { sel: ".capabilities li", base: 740, peak: 0.24, dur: 0.2 },     // capabilities
      { sel: ".marquee-track span span", base: 820, peak: 0.2, dur: 0.16 }, // marquee words
    ];

    const bound = [];
    groups.forEach(({ sel, base, peak, dur }) => {
      document.querySelectorAll(sel).forEach((el) => {
        const onEnter = () => play(base, peak, dur);
        el.addEventListener("mouseenter", onEnter);
        bound.push(() => el.removeEventListener("mouseenter", onEnter));
      });
    });

    return () => {
      removeEventListener("pointerdown", unlock);
      removeEventListener("keydown", unlock);
      bound.forEach((fn) => fn());
      if (ctx) ctx.close();
    };
  }, []);
}

/* ---------------- Count-up ---------------- */
function CountUp({ to, prefix = "", suffix = "", pad = false }) {
  const [val, setVal] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        const start = performance.now(), dur = 1400;
        const tick = (now) => {
          const p = Math.min((now - start) / dur, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          setVal(Math.round(to * eased));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        io.disconnect();
      }
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [to]);
  const shown = pad ? String(val).padStart(2, "0") : val;
  return <span ref={ref}>{prefix}{shown}{suffix}</span>;
}

/* ---------------- Data ---------------- */
const WORKS = [
  { title: "Solace 香氛", cat: "品牌识别 · 包装", year: "2025", img: "/works/work-solace.png" },
  { title: "Northwind 银行", cat: "数字产品 · 设计系统", year: "2025", img: "/works/work-northwind.png" },
  { title: "Kindred 出版", cat: "视觉系统 · 网站", year: "2024", img: "/works/work-kindred.png" },
  { title: "Atlas 旅宿", cat: "品牌策略 · 空间", year: "2024", img: "/works/work-atlas.png" },
];

const STEPS = [
  { n: "01", h: "倾听与发掘", p: "在动手之前，我们先理解你的业务、用户与野心，把模糊的直觉变成清晰的设计命题。" },
  { n: "02", h: "策略先行", p: "定位、叙事与设计原则。让后续每一个视觉决策都有据可依，而非凭空发挥。" },
  { n: "03", h: "设计与打磨", p: "在足够多的探索后做减法。我们相信，最终方案的优雅来自被舍弃的那些。" },
  { n: "04", h: "落地与交付", p: "完整的设计系统、规范与可交付文件，确保品牌在团队手中也能始终如一。" },
];

const CAPS = [
  ["品牌策略与命名", "Strategy"],
  ["视觉识别系统", "Identity"],
  ["网站与数字产品", "Product"],
  ["动态与影像", "Motion"],
];

/* ---------------- Sections ---------------- */
function Header() {
  return (
    <header id="header">
      <div className="wrap nav">
        <a href="#" className="logo"><span className="mark" />ÉCLAT</a>
        <nav className="nav-links">
          <a href="#work">作品</a>
          <a href="#studio">工作室</a>
          <a href="#approach">理念</a>
          <a href="#contact" className="nav-cta magnetic">开启合作</a>
        </nav>
        <button className="menu-btn" aria-label="菜单">
          <svg width="18" height="12" viewBox="0 0 18 12"><path d="M0 1h18M0 6h18M0 11h18" stroke="currentColor" strokeWidth="1.4" /></svg>
        </button>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero">
      <span className="klein-haze" aria-hidden="true" />
      <div className="wrap">
        <div className="eyebrow" data-reveal><span className="pulse" />独立设计工作室 · 自 2014 年</div>
        <h1>
          <span className="ln"><span>我们为品牌</span></span>
          <span className="ln"><span>塑造 <em>未来感</em> 的</span></span>
          <span className="ln"><span>数字体验。</span></span>
        </h1>
        <div className="hero-bottom">
          <p data-reveal>ÉCLAT 是一间专注品牌策略、视觉系统与数字产品的设计工作室。我们用克制的美学，去构建令人过目不忘的体验。</p>
          <a href="#work" className="scroll-cue" data-reveal>
            向下浏览
            <span className="arrow"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 1v12M2 8l5 5 5-5" stroke="currentColor" strokeWidth="1.3" fill="none" /></svg></span>
          </a>
        </div>
      </div>
    </section>
  );
}

function Marquee() {
  const items = ["品牌识别", "视觉系统", "数字产品", "动态影像", "空间体验"];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        <span>{[...items, ...items].map((t, i) => <span key={i}>{t}</span>)}</span>
      </div>
    </div>
  );
}

function Work() {
  return (
    <section id="work" className="pad">
      <div className="wrap">
        <div className="section-head">
          <h2 data-reveal>精选作品</h2>
          <span className="idx" data-reveal>（ 01 — 精选项目 ）</span>
        </div>
        <div className="work-grid">
          {WORKS.map((w) => (
            <article className="work-card" data-reveal data-tilt key={w.title}>
              <div className="thumb">
                <img className="ph" src={w.img} alt={w.title} loading="lazy" />
                <span className="tag-view">↗</span>
              </div>
              <div className="work-meta">
                <div><h3>{w.title}</h3><span className="cat">{w.cat}</span></div>
                <span className="yr">{w.year}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Studio() {
  return (
    <section id="studio" className="pad" style={{ paddingTop: 0 }}>
      <div className="wrap">
        <div className="about" data-reveal>
          <div className="about-inner">
            <div>
              <p className="lead">我们不追逐潮流，而是为品牌找到 <em>属于它自己</em> 的声音——并让它在每一处细节里被听见。</p>
            </div>
            <div className="copy">
              <p>由策略师、设计师与工程师组成的小团队，意味着每个项目都由资深成员亲自参与，不外包、不流水线。</p>
              <p>从一个标志到一整套数字产品，我们用同一种严谨与好奇心对待每一件事。</p>
              <ul className="capabilities">
                {CAPS.map(([t, en]) => (<li key={t}>{t} <span>{en}</span></li>))}
              </ul>
            </div>
          </div>
        </div>

        <div className="figures">
          <div className="fig" data-reveal><div className="n"><CountUp to={10} suffix="+" /></div><div className="d">年专注品牌与数字设计</div></div>
          <div className="fig" data-reveal><div className="n"><CountUp to={120} /></div><div className="d">个交付的合作项目</div></div>
          <div className="fig" data-reveal><div className="n"><CountUp to={6} pad /></div><div className="d">座城市的客户伙伴</div></div>
        </div>
      </div>
    </section>
  );
}

function Approach() {
  return (
    <section id="approach" className="pad" style={{ paddingTop: 0 }}>
      <div className="wrap">
        <div className="section-head">
          <h2 data-reveal>我们的工作方式</h2>
          <span className="idx" data-reveal>（ 02 — 四个阶段 ）</span>
        </div>
        <div className="steps">
          {STEPS.map((s) => (
            <div className="step" data-reveal key={s.n}>
              <span className="num">{s.n}</span>
              <div className="body"><h3>{s.h}</h3><p>{s.p}</p></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section id="contact" className="cta">
      <span className="klein-haze" aria-hidden="true" />
      <div className="wrap">
        <div className="small" data-reveal>有想法了？</div>
        <h2 data-reveal>让我们 <em>一起</em><br />创造点什么。</h2>
        <a href="mailto:hello@eclat.studio" className="mailbtn magnetic">hello@eclat.studio
          <svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 13L13 3M5 3h8v8" stroke="currentColor" strokeWidth="1.4" fill="none" /></svg>
        </a>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer>
      <div className="wrap foot">
        <a href="#" className="logo" style={{ fontSize: 22 }}><span className="mark" />ÉCLAT</a>
        <div className="cols">
          <a href="#">Instagram</a>
          <a href="#">Behance</a>
          <a href="#">LinkedIn</a>
          <a href="#">Newsletter</a>
        </div>
        <span className="cr">© 2026 ÉCLAT Design Studio · 上海</span>
      </div>
    </footer>
  );
}

export default function App() {
  useInteractions();
  useHoverSound();
  return (
    <>
      <Aurora />
      <CustomCursor />
      <Header />
      <Hero />
      <Marquee />
      <Work />
      <Studio />
      <Approach />
      <CTA />
      <Footer />
    </>
  );
}
