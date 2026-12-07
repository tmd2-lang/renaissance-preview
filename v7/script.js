/* =========================================================
   Renaissance Capital Management: page behavior (v7)
   (the 3D hero film lives in film.js)
   Shared by every page: each part below only runs if its section is on the page.
   ========================================================= */

gsap.registerPlugin(ScrollTrigger);

// people who turn motion off on their device get the calm version: no opening,
// no smooth scroll, nothing scrubbed; everything is simply in place
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
const onPage = (selector) => document.querySelector(selector) !== null;

/* ---------- Smooth scroll (Lenis), driven by GSAP's clock so ScrollTrigger stays in sync ---------- */
let lenis;

if (!reduceMotion) {
  lenis = new Lenis({ lerp: 0.1 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
} else {
  // the same few calls, done with plain browser scrolling
  lenis = {
    on() {},
    stop() {},
    start() {},
    scrollTo(target, { offset = 0 } = {}) {
      const y = target.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo(0, y);
    },
  };
}

/* =========================================================
   MOTION SYSTEM: one easing family, one way for headlines to arrive
   ========================================================= */
const EASE_IN = "power4.out";

// wrap each line of a headline in a mask, so it can rise from behind it
function splitLines(el) {
  const original = el.innerHTML;
  const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  // every word, remembering whether it sits in the quieter second voice (<span class="tone">)
  const words = [];
  el.childNodes.forEach((node) => {
    const tone = node.nodeType === 1 && node.classList.contains("tone");
    node.textContent.split(/\s+/).filter(Boolean).forEach((text) => words.push({ text, tone }));
  });
  const wordHtml = (word) => (word.tone ? `<span class="tone">${escape(word.text)}</span>` : escape(word.text));

  // first set each word on its own, to see where the lines break
  el.innerHTML = words.map((word) => `<span class="w">${wordHtml(word)}</span>`).join(" ");
  const lines = [];
  let lastTop = null;
  el.querySelectorAll(".w").forEach((wordEl, index) => {
    if (wordEl.offsetTop !== lastTop) {
      lines.push([]);
      lastTop = wordEl.offsetTop;
    }
    lines[lines.length - 1].push(wordHtml(words[index]));
  });

  el.innerHTML = lines
    .map((line) => `<span class="line"><span class="line__inner">${line.join(" ")}</span></span>`)
    .join("");
  el.classList.add("is-split");

  return {
    inners: el.querySelectorAll(".line__inner"),
    // put the plain text back once it has arrived, so it rewraps freely on resize
    revert: () => {
      el.innerHTML = original;
    },
  };
}

function riseLines(el, options = {}) {
  const split = splitLines(el);
  return gsap.fromTo(
    split.inners,
    { yPercent: 110 },
    {
      yPercent: 0,
      duration: 1.1,
      ease: EASE_IN,
      stagger: 0.09,
      ...options,
      onComplete: split.revert,
    }
  );
}

/* ---------- Headlines: every one rises line by line as it reaches the screen ---------- */
function setUpHeadlines() {
  document.querySelectorAll("[data-split]").forEach((el) => {
    if (el.hasAttribute("data-hero-title")) {
      return; // the first headline plays after the opening (or straight away on other pages)
    }
    riseLines(el, {
      scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none none" },
    });
  });
}

/* ---------- Hero: the headline and its card arrive ---------- */
function heroIn() {
  const title = document.querySelector("[data-hero-title]");
  if (title) {
    riseLines(title, { delay: 0.05 });
  }
  if (onPage("[data-hero-side]")) {
    gsap.fromTo("[data-hero-side]", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1, ease: EASE_IN, delay: 0.35 });
  }
}

/* ---------- Opening: the logo draws itself in a silver line, then the curtain lifts ---------- */
const intro = document.querySelector(".intro");

function rememberIntro() {
  try {
    sessionStorage.setItem("rcm-intro", "1");
  } catch (error) {
    // private browsing may refuse storage; the opening just plays again next time
  }
}

function playIntro() {
  return new Promise((done) => {
    lenis.stop();
    const svg = intro.querySelector(".intro__logo");

    // the curtain lifts and the page comes up underneath
    const lift = () => {
      gsap.to(intro, {
        clipPath: "inset(0% 0% 100% 0%)",
        duration: 1,
        ease: "power4.inOut",
        onStart: done,
        onComplete: () => {
          intro.remove();
          lenis.start();
          rememberIntro();
        },
      });
    };

    // borrow the logo's own shapes, so the drawing is the real mark
    fetch("assets/logo.svg")
      .then((response) => response.text())
      .then((text) => {
        const doc = new DOMParser().parseFromString(text, "image/svg+xml");
        doc.querySelectorAll("path").forEach((path) => {
          const copy = document.importNode(path, true);
          copy.removeAttribute("fill");
          // pathLength 1 lets one dash cover every shape, however long it is
          copy.setAttribute("pathLength", "1");
          svg.appendChild(copy);
        });
        const paths = svg.querySelectorAll("path");
        const timeline = gsap.timeline({ onComplete: lift });
        timeline.to(paths, { strokeDashoffset: 0, duration: 1.4, ease: "power2.inOut", stagger: 0.15 });
        timeline.to(paths, { fillOpacity: 1, duration: 0.5, ease: "power1.out" }, "-=0.35");
        timeline.to(paths, { strokeOpacity: 0, duration: 0.4 }, "<0.2");
      })
      .catch(lift);
  });
}

// wait for the headline font, so the line breaks are measured in the real type
document.fonts.ready.then(() => {
  setUpHeadlines();
  if (!intro || root.classList.contains("no-intro")) {
    heroIn();
  } else {
    playIntro().then(heroIn);
  }
});

/* =========================================================
   NAV
   ========================================================= */
const nav = document.querySelector(".nav");
// the home page's film, or the dark band at the top of the other pages
const hero = document.querySelector(".hero, .page-hero");

/* ---------- Clear over the dark top, a solid ivory bar once it has scrolled away ---------- */
ScrollTrigger.create({
  trigger: hero,
  start: () => "top+=" + (hero.offsetHeight - 80) + " top",
  end: "max",
  toggleClass: { targets: nav, className: "is-solid" },
});

/* ---------- Hides when you scroll down, comes back when you scroll up ---------- */
const navHide = gsap.to(nav, { yPercent: -110, duration: 0.4, ease: "sine.inOut", paused: true });

lenis.on("scroll", ({ direction, scroll }) => {
  if (scroll < window.innerHeight * 0.5) {
    navHide.reverse();
  } else if (direction === 1) {
    navHide.play();
  } else if (direction === -1) {
    navHide.reverse();
  }
});

/* ---------- Live folio: "§ III of X" ticks over as each section takes the middle of the screen ---------- */
const folioNum = document.querySelector(".nav__folio-num");
const folioName = document.querySelector(".nav__folio-name");
const topLinks = document.querySelectorAll(".topnav__link");
// each section names its own folio: <section data-folio="III" data-folio-name="Principles">
const chapters = [...document.querySelectorAll("[data-folio]")];

function setFolio(chapter) {
  const numeral = chapter.dataset.folio;
  if (folioNum.dataset.numeral === numeral) {
    return;
  }
  folioNum.dataset.numeral = numeral;
  folioNum.textContent = "§ " + numeral;
  folioName.textContent = chapter.dataset.folioName;
  gsap.fromTo([folioNum, folioName], { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.45, ease: "power3.out" });
  topLinks.forEach((link) => link.classList.toggle("is-current", chapter.id !== "" && link.getAttribute("href") === "#" + chapter.id));
}

chapters.forEach((chapter) => {
  ScrollTrigger.create({
    trigger: chapter,
    start: "top 50%",
    end: "bottom 50%",
    onToggle: (self) => self.isActive && setFolio(chapter),
  });
});

/* ---------- Links to sections scroll smoothly (and land below the nav bar) ---------- */
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    const target = document.querySelector(link.getAttribute("href"));
    if (!target) {
      return;
    }
    event.preventDefault();
    closeMenu();
    lenis.start();
    lenis.scrollTo(target, { offset: link.getAttribute("href") === "#top" ? 0 : -60 });
  });
});

/* =========================================================
   MENU: the table of contents
   ========================================================= */
const menu = document.querySelector(".menu");
const openButton = document.querySelector(".topnav__menu");
const closeButton = menu.querySelector(".menu__close");
const tocRows = menu.querySelectorAll(".toc__row");
const previewImg = menu.querySelector(".menu__preview-img");
const previewCap = menu.querySelector(".menu__preview-cap");
let menuTimeline = null;

function openMenu() {
  lenis.stop();
  menu.classList.add("is-open");
  menu.setAttribute("aria-hidden", "false");
  openButton.setAttribute("aria-expanded", "true");

  if (menuTimeline) {
    menuTimeline.kill();
  }
  // the sheet comes down from the top, then each line of the contents is set
  menuTimeline = gsap.timeline();
  menuTimeline.fromTo(menu, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: reduceMotion ? 0 : 0.75, ease: "power4.inOut" });
  if (!reduceMotion) {
    menuTimeline.fromTo(tocRows, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", stagger: 0.05 }, 0.3);
    menuTimeline.fromTo(menu.querySelectorAll(".toc__leader"), { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: "power2.out", stagger: 0.05 }, 0.45);
    menuTimeline.fromTo(".menu__preview", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 0.5);
  }
  closeButton.focus({ preventScroll: true });
}

function closeMenu() {
  if (!menu.classList.contains("is-open")) {
    return;
  }
  if (menuTimeline) {
    menuTimeline.kill();
  }
  // the sheet lifts back up
  menuTimeline = gsap.to(menu, {
    clipPath: "inset(0% 0% 100% 0%)",
    duration: reduceMotion ? 0 : 0.55,
    ease: "power3.inOut",
    onComplete: () => {
      menu.classList.remove("is-open");
      menu.setAttribute("aria-hidden", "true");
      lenis.start();
    },
  });
  openButton.setAttribute("aria-expanded", "false");
  openButton.focus({ preventScroll: true });
}

openButton.addEventListener("click", openMenu);
closeButton.addEventListener("click", closeMenu);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMenu();
  }
});

/* ---------- Hovering a line of the contents shows a preview of that section ---------- */
tocRows.forEach((row) => {
  row.addEventListener("mouseenter", () => {
    if (previewImg.getAttribute("src") === row.dataset.preview) {
      return;
    }
    previewImg.src = row.dataset.preview;
    previewCap.textContent = row.querySelector(".toc__num").textContent + " · " + row.querySelector(".toc__title").textContent;
    gsap.fromTo(previewImg, { opacity: 0.3, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.5, ease: "power2.out" });
  });
});

/* =========================================================
   SECTIONS
   ========================================================= */

/* ---------- Who We Work With: three tabs (click, or arrow keys to move between them) ---------- */
const tabs = [...document.querySelectorAll(".audiences__tab")];

function selectTab(tab) {
  tabs.forEach((other) => {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
    document.getElementById(other.getAttribute("aria-controls")).hidden = !selected;
  });
  gsap.fromTo("#" + tab.getAttribute("aria-controls"), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" });
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (step) {
      event.preventDefault();
      const next = tabs[(index + step + tabs.length) % tabs.length];
      next.focus();
      selectTab(next);
    }
  });
});

if (!reduceMotion) {
  /* ---------- Dark sections: the film still drifts slower than the page, so the paper seems laid over it ---------- */
  gsap.utils.toArray(".section-bg").forEach((still) => {
    gsap.fromTo(
      still,
      { yPercent: -7, scale: 1.14 },
      {
        yPercent: 7,
        scale: 1.14,
        ease: "none",
        scrollTrigger: { trigger: still.parentElement, start: "top bottom", end: "bottom top", scrub: true },
      }
    );
  });

  /* ---------- II. Letter: the still of the R drifts slowly inside its frame ---------- */
  onPage(".letter__img") && gsap.fromTo(
    ".letter__img",
    { yPercent: 0 },
    { yPercent: -15, ease: "none", scrollTrigger: { trigger: ".letter__figure", start: "top bottom", end: "bottom top", scrub: true } }
  );

  /* ---------- Eyebrows: the short rule draws, then the label fades up ---------- */
  gsap.utils.toArray(".eyebrow").forEach((eyebrow) => {
    gsap.fromTo(
      eyebrow,
      { opacity: 0, x: -12 },
      { opacity: 1, x: 0, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: eyebrow, start: "top 90%" } }
    );
  });

  /* ---------- III. Principles: each big name inks in from a pale impression as it rises ---------- */
  gsap.utils.toArray(".creed__name").forEach((name) => {
    gsap.fromTo(
      name,
      { color: "rgba(10, 36, 54, 0.12)" },
      { color: "rgba(10, 36, 54, 1)", ease: "none", scrollTrigger: { trigger: name, start: "top 88%", end: "top 50%", scrub: true } }
    );
  });

  /* ---------- V. Our Approach: the swoosh draws across "No exit date." ---------- */
  onPage(".statement__swoosh") && gsap.fromTo(
    ".statement__swoosh",
    { clipPath: "inset(0 100% 0 0)" },
    { clipPath: "inset(0 0% 0 0)", ease: "none", scrollTrigger: { trigger: ".statement__line", start: "top 80%", end: "bottom 45%", scrub: true } }
  );

  /* ---------- V. ...then each fund answer is struck out, row by row ---------- */
  gsap.utils.toArray(".compare__table tbody tr").forEach((row) => {
    const timeline = gsap.timeline({ scrollTrigger: { trigger: row, start: "top 82%" } });
    timeline.from(row, { opacity: 0, y: 20, duration: 0.6, ease: "power2.out" });
    timeline.to(row.querySelector(".strike"), { "--strike": 1, duration: 0.55, ease: "power2.inOut" }, "+=0.15");
  });

  /* ---------- VI. How It Works: the five stills rise in one after another ---------- */
  onPage(".path__step") && gsap.from(".path__step", {
    opacity: 0,
    y: 70,
    duration: 1,
    ease: "power3.out",
    stagger: 0.12,
    scrollTrigger: { trigger: ".path__steps", start: "top 80%" },
  });

  /* ---------- VIII. Criteria: the term sheet grows from a small card to full size ---------- */
  onPage(".sheet") && gsap.fromTo(
    ".sheet",
    { scale: 0.86, y: 60 },
    { scale: 1, y: 0, ease: "none", scrollTrigger: { trigger: ".terms", start: "top 75%", end: "top 5%", scrub: true } }
  );

  /* ---------- X. Footer: the big name rises into place as you reach the bottom ---------- */
  onPage(".footer__word") && gsap.from(".footer__word", {
    yPercent: 45,
    ease: "none",
    scrollTrigger: { trigger: ".footer", start: "top bottom", end: "bottom bottom", scrub: true },
  });
} else {
  // calm version: the struck-out answers are simply struck out
  onPage(".strike") && gsap.set(".strike", { "--strike": 1 });
}

/* =========================================================
   VI. HOW IT WORKS: a strip you can drag, swipe, arrow through or scroll
   ========================================================= */
const strip = document.querySelector(".path__steps");

if (strip) {
  const steps = [...strip.querySelectorAll(".path__step")];
  const bar = document.querySelector(".path__bar");
  const [prevArrow, nextArrow] = document.querySelectorAll(".path__arrow");

  // where the strip's scroll position puts each card at the page margin
  const stepStops = () => steps.map((step) => step.offsetLeft - steps[0].offsetLeft);
  const maxScroll = () => strip.scrollWidth - strip.clientWidth;

  function updateStrip() {
    const max = maxScroll();
    const visible = strip.clientWidth / strip.scrollWidth;
    const progress = max > 0 ? strip.scrollLeft / max : 1;
    // the bar shows how much you can see, and grows as you move along
    gsap.set(bar, { scaleX: visible + (1 - visible) * progress });
    prevArrow.disabled = strip.scrollLeft < 4;
    nextArrow.disabled = strip.scrollLeft > max - 4;
  }

  function goToStep(direction) {
    const stops = stepStops();
    const now = strip.scrollLeft;
    const target = direction > 0 ? stops.find((stop) => stop > now + 4) : [...stops].reverse().find((stop) => stop < now - 4);
    strip.scrollTo({ left: Math.min(target ?? (direction > 0 ? maxScroll() : 0), maxScroll()), behavior: reduceMotion ? "auto" : "smooth" });
  }

  strip.addEventListener("scroll", updateStrip, { passive: true });
  window.addEventListener("resize", updateStrip);
  updateStrip();

  prevArrow.addEventListener("click", () => goToStep(-1));
  nextArrow.addEventListener("click", () => goToStep(1));

  strip.addEventListener("keydown", (event) => {
    const direction = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (direction) {
      event.preventDefault();
      goToStep(direction);
    }
  });

  /* ---------- Mouse drag, with a little throw when you let go ---------- */
  let drag = null;

  strip.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) {
      return; // touch already scrolls natively
    }
    gsap.killTweensOf(strip);
    drag = { x: event.clientX, scroll: strip.scrollLeft, lastX: event.clientX, lastTime: performance.now(), velocity: 0, moved: false };
  });

  window.addEventListener("pointermove", (event) => {
    if (!drag) {
      return;
    }
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 4) {
      drag.moved = true;
      strip.classList.add("is-dragging");
    }
    if (drag.moved) {
      strip.scrollLeft = drag.scroll - dx;
      const now = performance.now();
      drag.velocity = (event.clientX - drag.lastX) / Math.max(1, now - drag.lastTime);
      drag.lastX = event.clientX;
      drag.lastTime = now;
    }
  });

  window.addEventListener("pointerup", () => {
    if (!drag) {
      return;
    }
    const moved = drag.moved;
    const thrown = strip.scrollLeft - drag.velocity * 260;
    drag = null;
    if (!moved) {
      return;
    }
    // settle on the nearest card to where the throw would land
    const stops = stepStops().concat(maxScroll());
    const target = stops.reduce((best, stop) => (Math.abs(stop - thrown) < Math.abs(best - thrown) ? stop : best), 0);
    gsap.to(strip, {
      scrollLeft: Math.min(target, maxScroll()),
      duration: reduceMotion ? 0 : 0.7,
      ease: "power3.out",
      onComplete: () => strip.classList.remove("is-dragging"),
    });
  });
}

/* =========================================================
   VII. PARTNERS: the cursor portrait, and the partner file
   ========================================================= */
const peek = document.querySelector(".peek");

if (peek) {
  const peekImg = peek.querySelector(".peek__img");
  const rosterList = document.querySelector(".roster__list");
  const canPeek = window.matchMedia("(hover: hover) and (min-width: 992px)");
  const peekX = gsap.quickTo(peek, "x", { duration: 0.55, ease: "power3.out" });
  const peekY = gsap.quickTo(peek, "y", { duration: 0.55, ease: "power3.out" });
  gsap.set(peek, { xPercent: -50, yPercent: -50 });

  // the portrait lives to the right of the names, following the cursor up and down
  rosterList.addEventListener("mousemove", (event) => {
    peekX(window.innerWidth * 0.68 + (event.clientX - window.innerWidth * 0.3) * 0.08);
    peekY(event.clientY);
  });

  document.querySelectorAll(".roster__row").forEach((row) => {
    row.addEventListener("mouseenter", () => {
      if (!canPeek.matches) {
        return;
      }
      // v6: the floating portrait is the dotted version
      makeHalftone(row.dataset.photo).then((url) => {
        peekImg.src = url;
      });
      gsap.to(peek, { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" });
    });
  });

  rosterList.addEventListener("mouseleave", () => {
    gsap.to(peek, { opacity: 0, scale: 0.85, duration: 0.3, ease: "power2.in" });
  });

  // v7: scrolling with the wheel moves the names out from under a still mouse without a
  // mouseleave, so check after each scroll whether the cursor is still over the list
  let pointer = null;
  window.addEventListener("mousemove", (event) => {
    pointer = { x: event.clientX, y: event.clientY };
  });
  lenis.on("scroll", () => {
    if (!pointer || gsap.getProperty(peek, "opacity") === 0) {
      return;
    }
    const under = document.elementFromPoint(pointer.x, pointer.y);
    if (!under || !rosterList.contains(under)) {
      gsap.to(peek, { opacity: 0, scale: 0.85, duration: 0.3, ease: "power2.in" });
    }
  });
}

/* ---------- The partner file slides in from the right, filled from the row you pick ---------- */
const dossier = document.querySelector(".dossier");
const dossierSheet = dossier.querySelector(".dossier__sheet");
// any partner on the page: <li data-partner> holding [data-open] (with data-photo), [data-name], [data-role], [data-bio]
const rosterItems = [...document.querySelectorAll("[data-partner]")];
const pad = (n) => String(n).padStart(2, "0");

function openDossier(item, index) {
  dossier.querySelector(".dossier__photo").src = item.querySelector("[data-open]").dataset.photo;
  dossier.querySelector(".dossier__name").textContent = item.querySelector("[data-name]").textContent;
  dossier.querySelector(".dossier__role").textContent = item.querySelector("[data-role]").textContent;
  dossier.querySelector(".dossier__body").innerHTML = item.querySelector("[data-bio]").innerHTML;
  dossier.querySelector(".dossier__count").textContent = "File " + pad(index + 1) + " of " + pad(rosterItems.length);
  dossier.querySelector(".dossier__scroll").scrollTop = 0;

  if (peek) {
    gsap.to(peek, { opacity: 0, duration: 0.2 });
  }
  dossier.showModal();
  lenis.stop();

  if (reduceMotion) {
    return;
  }
  gsap.fromTo(dossierSheet, { xPercent: 104 }, { xPercent: 0, duration: 0.75, ease: "power4.out" });
  // the portrait fades up, then the text is set
  gsap.fromTo(".dossier__frame", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, delay: 0.2, ease: "power3.out" });
  gsap.fromTo(
    dossier.querySelectorAll(".dossier__name, .dossier__role, .dossier__body p"),
    { y: 18, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", stagger: 0.06, delay: 0.3 }
  );
}

function closeDossier() {
  if (!dossier.open) {
    return;
  }
  if (reduceMotion) {
    dossier.close();
    return;
  }
  gsap.to(dossierSheet, { xPercent: 104, duration: 0.45, ease: "power3.in", onComplete: () => dossier.close() });
}

rosterItems.forEach((item, index) => {
  item.querySelector("[data-open]").addEventListener("click", () => openDossier(item, index));
});

dossier.querySelector(".dossier__close").addEventListener("click", closeDossier);

// Escape: slide it out instead of vanishing
dossier.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeDossier();
});

// a click on the dimmed page outside the file closes it
dossier.addEventListener("click", (event) => {
  if (event.target === dossier) {
    closeDossier();
  }
});

dossier.addEventListener("close", () => {
  gsap.set(dossierSheet, { clearProps: "transform" });
  lenis.start();
});

/* ---------- IX. Contact: there's no server, so Send opens the visitor's email app with the message filled in ---------- */
const form = document.querySelector(".contact__form");

if (form) {
  const formError = form.querySelector(".contact__error");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = data.get("name").trim();
    const email = data.get("email").trim();
    const message = data.get("message").trim();
    formError.hidden = Boolean(name && email.includes("@") && message);
    if (!formError.hidden) {
      return;
    }
    const company = data.get("company").trim();
    const subject = data.get("who") + ": " + name + (company ? ", " + company : "");
    const body = message + "\n\n" + name + "\n" + email + (company ? "\n" + company : "");
    window.location.href =
      "mailto:info@renaissancecapitalmanagement.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  });
}

/* =========================================================
   v6 · HERO SETTLES: as the first screen scrolls away, the film draws in
   from the edges and rounds its corners, becoming a panel on the page.
   Driven by the scroll position; nothing is pinned.
   ========================================================= */
// the home page's film, or the dark band at the top of the other pages
const filmTrack = document.querySelector(".hero__film-track, .page-hero");

if (filmTrack && !reduceMotion) {
  const inset = () => Math.round(13.4 + window.innerWidth * 0.0072);
  gsap.fromTo(
    filmTrack,
    { clipPath: "inset(0px 0px 0px 0px round 0px)" },
    {
      clipPath: () => `inset(0px ${inset()}px ${inset()}px ${inset()}px round 28px)`,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true, invalidateOnRefresh: true },
    }
  );
}

/* =========================================================
   v6 · HALFTONE PORTRAITS: each partner photo redrawn as navy dots on paper.
   The real photo shows on hover and in the partner file.
   ========================================================= */
const halftoneCache = new Map();

function makeHalftone(src) {
  if (halftoneCache.has(src)) {
    return halftoneCache.get(src);
  }
  const job = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const width = 770;
      const height = Math.round((width * img.naturalHeight) / img.naturalWidth);
      const cell = 9;
      const cols = Math.ceil(width / cell);
      const rows = Math.ceil(height / cell);

      // read the photo at one pixel per dot
      const sample = document.createElement("canvas");
      sample.width = cols;
      sample.height = rows;
      const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
      sampleCtx.drawImage(img, 0, 0, cols, rows);
      const pixels = sampleCtx.getImageData(0, 0, cols, rows).data;

      const out = document.createElement("canvas");
      out.width = width;
      out.height = height;
      const ctx = out.getContext("2d");
      ctx.fillStyle = "#ebe7da";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#0a2436";

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const i = (row * cols + col) * 4;
          const light = (0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]) / 255;
          // a little extra contrast, so faces read clearly
          const dark = Math.min(1, Math.max(0, (1 - light - 0.08) * 1.25));
          const radius = Math.sqrt(dark) * cell * 0.58;
          if (radius > 0.4) {
            ctx.beginPath();
            ctx.arc(col * cell + cell / 2, row * cell + cell / 2, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      resolve(out.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = src;
  });
  halftoneCache.set(src, job);
  return job;
}

// about-page portraits: the dots sit over the photo and fade away on hover
document.querySelectorAll(".portrait__frame").forEach((frame) => {
  const photo = frame.querySelector(".portrait__img");
  makeHalftone(photo.getAttribute("src")).then((url) => {
    const dots = document.createElement("img");
    dots.className = "portrait__dots";
    dots.src = url;
    dots.alt = "";
    frame.appendChild(dots);
  });
});

// home page: the small phone thumbnails and the floating portrait use the dots too
document.querySelectorAll(".roster__thumb").forEach((thumb) => {
  makeHalftone(thumb.getAttribute("src")).then((url) => {
    thumb.src = url;
  });
});

/* =========================================================
   v6 · THE R IN POINTS OF LIGHT (v7: in its bento box): a few thousand dots that
   gather into the mark as the box arrives, then breathe gently.
   ========================================================= */
const markCanvas = document.querySelector(".bento__mark");

if (markCanvas) {
  const ctx = markCanvas.getContext("2d");
  let points = [];
  let gather = reduceMotion ? 1 : 0;
  let running = false;
  let cssWidth = 0;
  let cssHeight = 0;

  const img = new Image();
  img.onload = () => {
    build();
    draw(0);
  };
  img.src = "assets/mark.svg";

  function build() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    cssWidth = markCanvas.clientWidth;
    cssHeight = markCanvas.clientHeight;
    markCanvas.width = Math.round(cssWidth * ratio);
    markCanvas.height = Math.round(cssHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    // draw the mark small, then keep a point wherever it is inked
    // the mark sits in the upper part of the box, clear of the title below it
    const fit = Math.min((cssWidth * 0.55) / img.width, (cssHeight * 0.44) / img.height);
    const w = Math.round(img.width * fit);
    const h = Math.round(img.height * fit);
    const step = Math.max(2, Math.round(w / 150));
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const offCtx = off.getContext("2d", { willReadFrequently: true });
    offCtx.drawImage(img, 0, 0, w, h);
    const alpha = offCtx.getImageData(0, 0, w, h).data;
    const left = (cssWidth - w) / 2;
    const top = cssHeight * 0.32 - h / 2;

    points = [];
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (alpha[(y * w + x) * 4 + 3] > 128) {
          const angle = Math.random() * Math.PI * 2;
          const far = 0.35 + Math.random() * 0.65;
          points.push({
            x: left + x,
            y: top + y,
            fromX: cssWidth / 2 + Math.cos(angle) * cssWidth * far,
            fromY: cssHeight / 2 + Math.sin(angle) * cssHeight * far,
            size: 0.6 + Math.random() * 1.1,
            phase: Math.random() * Math.PI * 2,
            delay: Math.random() * 0.35,
          });
        }
      }
    }
  }

  function draw(time) {
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    const t = time / 1000;
    points.forEach((p) => {
      // each point leaves a little later than the last, then eases in
      const local = Math.min(1, Math.max(0, (gather - p.delay) / (1 - p.delay)));
      const ease = 1 - Math.pow(1 - local, 3);
      const drift = reduceMotion ? 0 : Math.sin(t * 0.8 + p.phase) * 1.2;
      const x = p.fromX + (p.x - p.fromX) * ease + drift;
      const y = p.fromY + (p.y - p.fromY) * ease + Math.cos(t * 0.7 + p.phase) * (reduceMotion ? 0 : 1.2);
      ctx.globalAlpha = 0.25 + 0.6 * ease * (0.75 + 0.25 * Math.sin(t * 1.3 + p.phase));
      ctx.fillStyle = "#d1cea9";
      ctx.fillRect(x, y, p.size, p.size);
    });
    ctx.globalAlpha = 1;
  }

  function loop(time) {
    if (!running) {
      return;
    }
    draw(time);
    requestAnimationFrame(loop);
  }

  if (!reduceMotion) {
    // only animate while the section is on screen
    ScrollTrigger.create({
      trigger: markCanvas,
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => {
        running = self.isActive;
        if (running) {
          requestAnimationFrame(loop);
        }
      },
    });
    gsap.to({ value: 0 }, {
      value: 1,
      ease: "none",
      onUpdate() {
        gather = this.targets()[0].value;
      },
      scrollTrigger: { trigger: markCanvas, start: "top 95%", end: "top 40%", scrub: true },
    });
  }

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (img.complete) {
        build();
        draw(performance.now());
      }
    }, 200);
  });
}

/* =========================================================
   v7 · BENTO (Why Renaissance) and the three Who We Work With boxes
   ========================================================= */
// the five partner faces in the "Operators" box, as dots
document.querySelectorAll(".bento__face").forEach((face) => {
  makeHalftone(face.getAttribute("src")).then((url) => {
    face.src = url;
  });
});

if (!reduceMotion) {
  // boxes rise in one after another as the grid arrives
  gsap.set(".bento__box, .who__box, .pillar, .profile__box", { opacity: 0 });
  ScrollTrigger.batch(".bento__box, .who__box, .pillar, .profile__box", {
    start: "top 88%",
    once: true,
    onEnter: (boxes) => {
      gsap.fromTo(boxes, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08, clearProps: "transform" });
    },
  });

  // the swoosh draws under "No exit date."
  onPage(".bento__swoosh") && gsap.fromTo(
    ".bento__swoosh",
    { clipPath: "inset(0 100% 0 0)" },
    { clipPath: "inset(0 0% 0 0)", duration: 1.4, ease: "power2.inOut", delay: 0.4, scrollTrigger: { trigger: ".bento__box--exit", start: "top 70%" } }
  );

  // the fund's answer is struck out
  onPage(".bento__struck .strike") && gsap.to(".bento__struck .strike", {
    "--strike": 1,
    duration: 0.6,
    ease: "power2.inOut",
    delay: 0.6,
    scrollTrigger: { trigger: ".bento__box--timing", start: "top 80%" },
  });
}
