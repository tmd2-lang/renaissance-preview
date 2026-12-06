/* =========================================================
   Renaissance Capital Management: page behavior
   (the 3D hero film lives in film.js)
   ========================================================= */

gsap.registerPlugin(ScrollTrigger);

/* ---------- Smooth scroll (Lenis), driven by GSAP's clock so ScrollTrigger stays in sync ---------- */
const lenis = new Lenis({
  lerp: 0.1,
});

lenis.on("scroll", ScrollTrigger.update);

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});

gsap.ticker.lagSmoothing(0);

/* ---------- Nav: clear over the hero film, a solid ivory bar once the first screen is gone ---------- */
const nav = document.querySelector(".nav");
const hero = document.querySelector(".hero");

ScrollTrigger.create({
  trigger: hero,
  // switch when the bottom of the first screen reaches the bar
  start: () => "top+=" + (window.innerHeight - 80) + " top",
  end: "max",
  toggleClass: { targets: nav, className: "is-solid" },
});

/* ---------- Nav: hides when you scroll down, comes back when you scroll up ---------- */
const navHide = gsap.to(nav, { yPercent: -110, duration: 0.4, ease: "sine.inOut", paused: true });

lenis.on("scroll", ({ direction, scroll }) => {
  // always visible over the hero
  if (scroll < window.innerHeight * 0.5) {
    navHide.reverse();
  } else if (direction === 1) {
    navHide.play();
  } else if (direction === -1) {
    navHide.reverse();
  }
});

/* ---------- Links to sections scroll smoothly (and land below the nav bar) ---------- */
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    const target = document.querySelector(link.getAttribute("href"));
    if (!target) {
      return;
    }
    event.preventDefault();
    // from the menu: close it and turn smooth scroll back on right away (the menu pauses it)
    closeMenu();
    lenis.start();
    lenis.scrollTo(target, { offset: link.getAttribute("href") === "#top" ? 0 : -60 });
  });
});

/* ---------- Who We Work With: three tabs (click, or arrow keys to move between them) ---------- */
const tabs = [...document.querySelectorAll(".audiences__tab")];

function selectTab(tab) {
  tabs.forEach((other) => {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
    document.getElementById(other.getAttribute("aria-controls")).hidden = !selected;
  });
  // the new panel fades in
  gsap.fromTo(
    "#" + tab.getAttribute("aria-controls"),
    { opacity: 0, y: 12 },
    { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }
  );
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

/* ---------- Menu: open / close ---------- */
const menu = document.querySelector(".menu");
const openButton = document.querySelector(".topnav__menu");
const closeButton = document.querySelector(".menu__close");
const panel = menu.querySelector(".menu__panel");
const backdrop = menu.querySelector(".menu__backdrop");
const items = menu.querySelectorAll(".menu__items li");
const fadeLast = menu.querySelectorAll(".menu__legal-col, .menu__tile");

let menuTimeline = null;
let closeTween = null;

function openMenu() {
  lenis.stop();
  menu.classList.add("is-open");
  menu.setAttribute("aria-hidden", "false");
  openButton.setAttribute("aria-expanded", "true");

  // The panel grows out of the Menu button: it starts at the button's left edge
  const buttonBox = openButton.getBoundingClientRect();
  const panelBox = panel.getBoundingClientRect();

  // stop any close that is still fading out, so it can't hide the menu we're opening
  if (closeTween) {
    closeTween.kill();
    closeTween = null;
    gsap.set([panel, backdrop], { clearProps: "opacity" });
  }

  if (menuTimeline) {
    menuTimeline.kill();
  }

  menuTimeline = gsap.timeline();

  menuTimeline.fromTo(
    backdrop,
    { opacity: 0 },
    { opacity: 1, duration: 0.4, ease: "power2.out" },
    0
  );

  // clip-path reveals the panel: full height at once, growing leftward from the button's left edge
  const fromLeft = Math.max(0, buttonBox.left - panelBox.left);
  menuTimeline.fromTo(
    panel,
    { clipPath: `inset(0px 0px 0px ${fromLeft}px)` },
    { clipPath: "inset(0px 0px 0px 0px)", duration: 0.35, ease: "power3.out" },
    0
  );

  // links slide in from the right, one after another
  menuTimeline.fromTo(
    items,
    { x: 60, opacity: 0 },
    { x: 0, opacity: 1, duration: 0.6, ease: "power3.out", stagger: 0.08 },
    0.15
  );

  // the small links and tiles fade in last; the divider line is already there
  menuTimeline.fromTo(
    fadeLast,
    { opacity: 0 },
    { opacity: 1, duration: 0.4, ease: "power2.out" },
    0.55
  );

  closeButton.focus({ preventScroll: true });
}

function closeMenu() {
  if (!menu.classList.contains("is-open")) {
    return;
  }

  if (menuTimeline) {
    menuTimeline.kill();
  }

  closeTween = gsap.to([panel, backdrop], {
    opacity: 0,
    duration: 0.25,
    ease: "power2.in",
    onComplete: () => {
      menu.classList.remove("is-open");
      menu.setAttribute("aria-hidden", "true");
      gsap.set([panel, backdrop], { clearProps: "opacity" });
      closeTween = null;
      lenis.start();
    },
  });

  openButton.setAttribute("aria-expanded", "false");
  openButton.focus({ preventScroll: true });
}

openButton.addEventListener("click", openMenu);
closeButton.addEventListener("click", closeMenu);
backdrop.addEventListener("click", closeMenu);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMenu();
  }
});

/* ---------- Menu: hovering a link shows its big number bottom left ---------- */
const menuLinks = menu.querySelectorAll(".menu__item");
const numbers = menu.querySelectorAll(".menu__number");

menuLinks.forEach((link, index) => {
  link.addEventListener("mouseenter", () => {
    numbers.forEach((number, i) => {
      number.classList.toggle("is-active", i === index);
    });
  });

  link.addEventListener("mouseleave", () => {
    numbers[index].classList.remove("is-active");
  });
});

/* =========================================================
   v4 MOTION (nothing is pinned: every moment plays as you scroll past)
   ========================================================= */

/* ---------- II. Letter: the still of the R drifts slowly inside its frame ---------- */
gsap.fromTo(
  ".letter__img",
  { yPercent: 0 },
  {
    yPercent: -15,
    ease: "none",
    scrollTrigger: { trigger: ".letter__figure", start: "top bottom", end: "bottom top", scrub: true },
  }
);

/* ---------- III. Principles: each big name inks in from a pale impression as it rises up the screen ---------- */
gsap.utils.toArray(".creed__name").forEach((name) => {
  gsap.fromTo(
    name,
    { color: "rgba(10, 36, 54, 0.12)" },
    {
      color: "rgba(10, 36, 54, 1)",
      ease: "none",
      scrollTrigger: { trigger: name, start: "top 88%", end: "top 50%", scrub: true },
    }
  );
});

/* ---------- V. Our Approach: the swoosh draws across "No exit date.", then each fund answer is struck out ---------- */
gsap.fromTo(
  ".statement__swoosh",
  { clipPath: "inset(0 100% 0 0)" },
  {
    clipPath: "inset(0 0% 0 0)",
    ease: "none",
    scrollTrigger: { trigger: ".statement__line", start: "top 80%", end: "bottom 45%", scrub: true },
  }
);

gsap.utils.toArray(".compare__table tbody tr").forEach((row) => {
  const timeline = gsap.timeline({
    scrollTrigger: { trigger: row, start: "top 82%", toggleActions: "play none none none" },
  });
  timeline.from(row, { opacity: 0, y: 20, duration: 0.6, ease: "power2.out" });
  // the pen line goes through after the row has settled
  timeline.to(row.querySelector(".strike"), { "--strike": 1, duration: 0.55, ease: "power2.inOut" }, "+=0.15");
});

/* ---------- VI. How It Works: the five stills rise in one after another ---------- */
gsap.from(".path__step", {
  opacity: 0,
  y: 70,
  duration: 1,
  ease: "power3.out",
  stagger: 0.12,
  scrollTrigger: { trigger: ".path__steps", start: "top 80%", toggleActions: "play none none none" },
});

/* ---------- VII. Partners: on desktop the hovered partner's portrait follows the cursor ---------- */
const peek = document.querySelector(".peek");
const peekImg = peek.querySelector(".peek__img");
const rosterList = document.querySelector(".roster__list");
const canPeek = window.matchMedia("(hover: hover) and (min-width: 992px)");
// quickTo: a light, eased follow; the portrait trails the mouse a little
const peekX = gsap.quickTo(peek, "x", { duration: 0.55, ease: "power3.out" });
const peekY = gsap.quickTo(peek, "y", { duration: 0.55, ease: "power3.out" });
gsap.set(peek, { xPercent: -50, yPercent: -50 });

// it lives to the right of the names (over the roles column), following the cursor up and down
// and drifting only a little sideways, so it never covers a name
rosterList.addEventListener("mousemove", (event) => {
  peekX(window.innerWidth * 0.68 + (event.clientX - window.innerWidth * 0.3) * 0.08);
  peekY(event.clientY);
});

document.querySelectorAll(".roster__row").forEach((row) => {
  row.addEventListener("mouseenter", () => {
    if (!canPeek.matches) {
      return;
    }
    peekImg.src = row.dataset.photo;
    gsap.to(peek, { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" });
  });
});

rosterList.addEventListener("mouseleave", () => {
  gsap.to(peek, { opacity: 0, scale: 0.85, duration: 0.3, ease: "power2.in" });
});

/* ---------- VII. Partners: a row opens one shared bio dialog, filled from that row ---------- */
const bio = document.querySelector(".bio");

document.querySelectorAll(".roster__item").forEach((item) => {
  const row = item.querySelector(".roster__row");
  row.addEventListener("click", () => {
    bio.querySelector(".bio__photo").src = row.dataset.photo;
    bio.querySelector(".bio__name").textContent = item.querySelector(".roster__name").textContent;
    bio.querySelector(".bio__role").textContent = item.querySelector(".roster__role").textContent;
    bio.querySelector(".bio__body").innerHTML = item.querySelector(".roster__bio").innerHTML;
    bio.querySelector(".bio__text").scrollTop = 0;
    gsap.to(peek, { opacity: 0, duration: 0.2 });
    bio.showModal();
    lenis.stop();
  });
});

bio.querySelector(".bio__close").addEventListener("click", () => bio.close());

// a click on the dark wash outside the box closes it
bio.addEventListener("click", (event) => {
  const box = bio.getBoundingClientRect();
  const inside =
    event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  if (!inside) {
    bio.close();
  }
});

// Escape and the close button both end here
bio.addEventListener("close", () => lenis.start());

/* ---------- VIII. Criteria: the term sheet grows from a small card to full size as the section arrives ---------- */
gsap.fromTo(
  ".sheet",
  { scale: 0.7, y: 60, rotation: -1.5 },
  {
    scale: 1,
    y: 0,
    rotation: 0,
    ease: "none",
    scrollTrigger: { trigger: ".terms", start: "top 75%", end: "top 5%", scrub: true },
  }
);

/* ---------- X. Footer: the big name rises into place as you reach the bottom ---------- */
gsap.from(".footer__word", {
  yPercent: 45,
  ease: "none",
  scrollTrigger: { trigger: ".footer", start: "top bottom", end: "bottom bottom", scrub: true },
});

/* ---------- Contact: there's no server, so Send opens the visitor's email app with the message filled in ---------- */
const form = document.querySelector(".contact__form");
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
    "mailto:info@renaissancecapitalmanagement.com?subject=" +
    encodeURIComponent(subject) +
    "&body=" +
    encodeURIComponent(body);
});
