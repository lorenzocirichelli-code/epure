/* ==========================================================================
   Épure · interactions
   ========================================================================== */

/* Numéro WhatsApp au format international, sans + ni espaces (ex. "33612345678").
   Tant qu'il est vide, les boutons WhatsApp mènent à la réservation. */
const WHATSAPP_NUMBER = "33636158053";

/* Adresse d'envoi des réservations : FormSubmit transmet chaque demande par email.
   Au tout premier envoi, FormSubmit envoie un email d'activation à cette adresse :
   il faut cliquer sur le lien pour recevoir les réservations suivantes. */
const FORM_ENDPOINT = "https://formsubmit.co/ajax/lorenzo.cirichelli@icloud.com";

/* Créneaux proposés, du lundi au vendredi */
const SLOTS = ["10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
// Créneaux déjà pris : 1 ou 2 le matin, 1 ou 2 en fin de journée, fixes pour une date donnée.
function bookedSlots(d) {
  let h = (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) >>> 0;
  const rnd = () => {
    h = (h + 0x6D2B79F5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (pool) => {
    const list = pool.slice();
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list.slice(0, rnd() < .5 ? 1 : 2);
  };
  return new Set([...pick(["10:00", "11:00", "12:00"]), ...pick(["16:00", "17:00", "18:00"])]);
}
const BOOKING_DAYS_AHEAD = 60;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/* ---------- WhatsApp ---------- */
$$("[data-whatsapp]").forEach((a) => {
  if (WHATSAPP_NUMBER) {
    a.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Bonjour Épure, j'aimerais parler d'un projet d'automatisation.")}`;
  } else {
    a.href = "#rdv";
    a.removeAttribute("target");
  }
});

/* ---------- Navigation flottante ---------- */
const nav = $("#nav");
const burger = $("#burger");
const mobileMenu = $("#mobile-menu");

const setMenu = (open) => {
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
  mobileMenu.hidden = !open;
  if (open) nav.classList.remove("hide");
};
burger.addEventListener("click", () => setMenu(mobileMenu.hidden));
$$("a", mobileMenu).forEach((a) => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

// Se cache quand on descend, revient dès qu'on remonte
let lastY = window.scrollY;
function updateNav() {
  const y = window.scrollY;
  const delta = y - lastY;
  if (Math.abs(delta) > 4) {
    if (delta > 0 && y > 160 && mobileMenu.hidden) nav.classList.add("hide");
    else if (delta < 0) nav.classList.remove("hide");
    lastY = y;
  }
  if (y < 40) nav.classList.remove("hide");
}

// Lien actif selon la section visible
const navLinks = $$(".nav__links a");
const sectionObserver = new IntersectionObserver(
  (entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${entry.target.id}`));
  }),
  { rootMargin: "-45% 0px -50% 0px" }
);
["solutions", "exemple", "methode", "fondateur", "rdv", "faq"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) sectionObserver.observe(el);
});

/* ---------- Apparitions au défilement ---------- */
const revealObserver = new IntersectionObserver(
  (entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("in");
    revealObserver.unobserve(entry.target);
  }),
  { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
);
$$(".reveal, .stack__card, .branches").forEach((el) => revealObserver.observe(el));

/* ---------- Compteurs ---------- */
const formatNumber = (n, decimals) => n.toFixed(decimals).replace(".", ",");

function countUp(el, target, decimals = 0, duration = 1500) {
  if (reduceMotion) { el.textContent = formatNumber(target, decimals); return; }
  const start = performance.now();
  const tick = (now) => {
    const t = clamp((now - start) / duration, 0, 1);
    el.textContent = formatNumber(target * (1 - Math.pow(1 - t, 3)), decimals);
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const counterObserver = new IntersectionObserver(
  (entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    countUp(el, parseFloat(el.dataset.count), parseInt(el.dataset.decimals || "0", 10));
    counterObserver.unobserve(el);
  }),
  { threshold: 0.6 }
);
$$(".count").forEach((el) => counterObserver.observe(el));

/* ---------- Effets liés au défilement ---------- */
const pains = $$(".pain");
const stackCards = $$(".stack__card");
let ticking = false;

function onScroll() {
  ticking = false;
  const vh = window.innerHeight;
  updateNav();

  // Les irritants s'allument un par un
  pains.forEach((p) => p.classList.toggle("on", reduceMotion || p.getBoundingClientRect().top < vh * 0.72));

  // Cartes empilées : la précédente recule quand la suivante arrive
  if (!reduceMotion) {
    stackCards.forEach((card, i) => {
      const next = stackCards[i + 1];
      if (!next) return;
      const r = card.getBoundingClientRect();
      const n = next.getBoundingClientRect();
      const p = clamp((r.bottom - n.top) / r.height, 0, 1);
      card.style.transform = `scale(${1 - p * 0.05})`;
      card.style.opacity = String(1 - p * 0.35);
    });
  }
}
const requestScroll = () => {
  if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
};
window.addEventListener("scroll", requestScroll, { passive: true });
window.addEventListener("resize", requestScroll);
onScroll();

/* ---------- FAQ ---------- */
const questions = $$(".qa");
const setOpen = (qa, open) => {
  qa.classList.toggle("open", open);
  $(".qa__q", qa).setAttribute("aria-expanded", String(open));
};
questions.forEach((qa, i) => {
  $(".qa__q", qa).addEventListener("click", () => {
    const willOpen = !qa.classList.contains("open");
    questions.forEach((other) => other !== qa && setOpen(other, false));
    setOpen(qa, willOpen);
  });
  if (i === 0) setOpen(qa, true);
});

/* ---------- Réservation d'un créneau ---------- */
const today = new Date();
today.setHours(0, 0, 0, 0);
const lastDay = new Date(today);
lastDay.setDate(lastDay.getDate() + BOOKING_DAYS_AHEAD);

const isOpenDay = (d) => d > today && d <= lastDay && d.getDay() !== 0 && d.getDay() !== 6;
const sameDay = (a, b) => a && b && a.toDateString() === b.toDateString();
const longDate = (d) => d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const prettyTime = (t) => t.replace(":", " h ").replace(" h 00", " h");
const endTime = (t) => {
  const [h, m] = t.split(":").map(Number);
  const total = h * 60 + m + 30;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

const calGrid = $("#cal-grid");
const calMonth = $("#cal-month");
const calPrev = $("#cal-prev");
const calNext = $("#cal-next");
const slotsDay = $("#slots-day");
const slotsList = $("#slots-list");
const stepPick = $("#step-pick");
const form = $("#contact-form");
const picked = $("#picked");
const booked = $("#booked");

let view = new Date(today.getFullYear(), today.getMonth(), 1);
// Si plus aucun jour ouvré ce mois-ci, on ouvre directement le mois suivant
(() => {
  const d = new Date(today);
  for (let i = 0; i < 40; i++) {
    d.setDate(d.getDate() + 1);
    if (isOpenDay(d)) { view = new Date(d.getFullYear(), d.getMonth(), 1); break; }
  }
})();
let selDate = null;
let selTime = null;
// Le premier jour disponible est sélectionné d'office : les créneaux s'affichent tout de suite
for (let i = 1, d; i <= 40; i++) {
  d = new Date(today);
  d.setDate(d.getDate() + i);
  if (isOpenDay(d)) { selDate = d; break; }
}

function renderCalendar() {
  calMonth.textContent = view.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  calPrev.disabled = view <= new Date(today.getFullYear(), today.getMonth(), 1);
  calNext.disabled = new Date(view.getFullYear(), view.getMonth() + 1, 1) > lastDay;

  calGrid.textContent = "";
  const offset = (view.getDay() + 6) % 7;
  for (let i = 0; i < offset; i++) calGrid.appendChild(document.createElement("span"));

  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  for (let n = 1; n <= days; n++) {
    const d = new Date(view.getFullYear(), view.getMonth(), n);
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = n;
    b.className = "day";
    b.setAttribute("aria-label", longDate(d));
    if (sameDay(d, today)) b.classList.add("day--today");
    if (isOpenDay(d)) {
      b.classList.add("day--open");
      if (sameDay(d, selDate)) { b.classList.add("day--sel"); b.setAttribute("aria-pressed", "true"); }
      b.addEventListener("click", () => { selDate = d; selTime = null; renderCalendar(); renderSlots(); });
    } else {
      b.disabled = true;
    }
    calGrid.appendChild(b);
  }
}

function renderSlots() {
  slotsList.textContent = "";
  if (!selDate) return;
  const day = longDate(selDate);
  slotsDay.textContent = day.charAt(0).toUpperCase() + day.slice(1);
  const taken = bookedSlots(selDate);
  let k = 0;
  [["Matin", SLOTS.filter((t) => t < "13:00")], ["Après-midi", SLOTS.filter((t) => t >= "13:00")]].forEach(([name, times]) => {
    const group = document.createElement("div");
    group.className = "slots__group";
    const title = document.createElement("p");
    title.className = "slots__label";
    title.textContent = name;
    const grid = document.createElement("div");
    grid.className = "slots__grid";
    times.forEach((t) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "slot";
      b.style.setProperty("--k", k++);
      b.textContent = prettyTime(t);
      if (taken.has(t)) {
        b.classList.add("is-booked");
        b.disabled = true;
        b.setAttribute("aria-label", `${prettyTime(t)}, déjà réservé`);
      } else {
        b.addEventListener("click", () => chooseSlot(t));
      }
      grid.appendChild(b);
    });
    group.append(title, grid);
    slotsList.appendChild(group);
  });
}

let proposed = false;
function chooseSlot(t, isProposal = false) {
  selTime = t;
  proposed = isProposal;
  const end = endTime(t) === "24:00" ? "00:00" : endTime(t);
  const label = `${longDate(selDate)} · ${prettyTime(t)} – ${prettyTime(end)}${isProposal ? " (horaire proposé, à confirmer)" : ""}`;
  picked.textContent = label.charAt(0).toUpperCase() + label.slice(1);
  picked.hidden = false;
  const pad = (n) => String(n).padStart(2, "0");
  $("#slot-input").value = `${selDate.getFullYear()}-${pad(selDate.getMonth() + 1)}-${pad(selDate.getDate())} ${t}${isProposal ? " (proposé)" : ""}`;
  stepPick.hidden = true;
  form.hidden = false;
  $("input[name=name]", form).focus({ preventScroll: true });
}

calPrev.addEventListener("click", () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderCalendar(); });
calNext.addEventListener("click", () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderCalendar(); });
$("#back").addEventListener("click", () => {
  form.hidden = true;
  stepPick.hidden = false;
  picked.hidden = true;
});
renderCalendar();
renderSlots();

// Horaire libre proposé par le visiteur : de 00:00 à 23:30, toutes les 30 minutes
const proposeToggle = $("#propose-toggle");
const proposeBox = $("#propose-box");
const proposeTime = $("#propose-time");
for (let m = 0; m < 24 * 60; m += 30) {
  const t = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  proposeTime.add(new Option(prettyTime(t), t, false, t === "19:00"));
}
proposeToggle.addEventListener("click", () => {
  const open = proposeBox.hidden;
  proposeBox.hidden = !open;
  proposeToggle.setAttribute("aria-expanded", String(open));
  if (open) proposeTime.focus({ preventScroll: true });
});
$("#propose-ok").addEventListener("click", () => {
  if (selDate) chooseSlot(proposeTime.value, true);
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  let firstInvalid = null;
  $$("input[required], textarea[required]", form).forEach((input) => {
    const value = input.value.trim();
    const ok = input.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) : value.length > 0;
    input.closest(".field").classList.toggle("error", !ok);
    if (!ok && !firstInvalid) firstInvalid = input;
  });
  if (firstInvalid) { firstInvalid.focus(); return; }

  const submit = $("button[type=submit]", form);
  const submitHTML = submit.innerHTML;
  submit.disabled = true;
  submit.classList.add("is-loading");
  submit.setAttribute("aria-busy", "true");
  submit.innerHTML = '<span class="spinner" aria-hidden="true"></span><span class="btn__label">Envoi en cours…</span>';
  // Si l'envoi traîne, on rassure le visiteur
  const slowTimer = setTimeout(() => {
    const label = $(".btn__label", submit);
    if (label) label.textContent = "Encore quelques secondes…";
  }, 6000);
  const resetSubmit = () => {
    clearTimeout(slowTimer);
    submit.disabled = false;
    submit.classList.remove("is-loading");
    submit.removeAttribute("aria-busy");
    submit.innerHTML = submitHTML;
  };

  if (FORM_ENDPOINT) {
    try {
      const ctrl = new AbortController();
      const abort = setTimeout(() => ctrl.abort(), 90000);
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
        signal: ctrl.signal,
      });
      clearTimeout(abort);
      if (!res.ok) throw new Error(res.statusText);
    } catch {
      resetSubmit();
      alert("L'envoi n'a pas fonctionné. Réessayez dans un instant ou écrivez-nous sur WhatsApp.");
      return;
    }
  } else {
    console.warn("Réservation non branchée : renseignez FORM_ENDPOINT dans script.js.");
  }

  $("#booked-slot").textContent = picked.textContent;
  $("#booked-note").textContent = proposed
    ? "On vérifie cet horaire et on vous confirme par email, avec le lien de visio."
    : "Vous recevez la confirmation et le lien de visio par email.";
  resetSubmit();
  form.hidden = true;
  booked.hidden = false;
});

$$(".field input, .field textarea", form).forEach((input) =>
  input.addEventListener("input", () => input.closest(".field").classList.remove("error"))
);

/* ---------- Faisceaux animés (vos outils → Épure → vos outils) ---------- */
const SVG_NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
};
const BEAM = { duration: 1.5, cycle: 3.2, head: 80, outDelay: 1.15 };
const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

$$("[data-beams]").forEach((box, bi) => {
  const core = $("[data-beam-core]", box);
  const svg = svgEl("svg", { class: "beams__svg", "aria-hidden": "true" });
  const defs = svgEl("defs");
  svg.appendChild(defs);
  box.prepend(svg);

  const beams = [
    ...$$("[data-beam-from]", box).map((node, i) => ({ node, out: false, delay: i * 0.18 })),
    ...$$("[data-beam-to]", box).map((node, i) => ({ node, out: true, delay: BEAM.outDelay + i * 0.18 })),
  ];

  beams.forEach((b, i) => {
    const id = `beam-${bi}-${i}`;
    b.grad = svgEl("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: -999, x2: -999, y1: 0, y2: 0 });
    [
      ["0", "#2CF27B", "0"],
      ["0", "#2CF27B", "1"],
      [".325", "#16C463", "1"],
      ["1", "#16C463", "0"],
    ].forEach(([offset, color, opacity]) =>
      b.grad.appendChild(svgEl("stop", { offset, "stop-color": color, "stop-opacity": opacity }))
    );
    defs.appendChild(b.grad);
    b.base = svgEl("path", { class: "beam-base" });
    b.glow = svgEl("path", { class: "beam-glow", stroke: `url(#${id})` });
    svg.append(b.base, b.glow);
  });

  // Tracé : courbe douce entre le centre de l'outil et le centre d'Épure
  function layout() {
    const r = box.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
    const center = (el) => {
      const e = el.getBoundingClientRect();
      return { x: e.left - r.left + e.width / 2, y: e.top - r.top + e.height / 2 };
    };
    const c = center(core);
    beams.forEach((b) => {
      const n = center($(".beam-node__ico", b.node));
      const [s, e] = b.out ? [c, n] : [n, c];
      const mx = (s.x + e.x) / 2;
      const d = `M ${s.x},${s.y} C ${mx},${s.y} ${mx},${e.y} ${e.x},${e.y}`;
      b.base.setAttribute("d", d);
      b.glow.setAttribute("d", d);
      b.sx = s.x;
      b.len = e.x - s.x;
    });
  }

  // Animation : un éclat vert glisse le long de chaque faisceau
  let running = false;
  function frame(now) {
    if (!running) return;
    const time = now / 1000;
    beams.forEach((b) => {
      const local = (time - b.delay) % BEAM.cycle;
      const t = local / BEAM.duration;
      if (local < 0 || t > 1) {
        b.grad.setAttribute("x1", -999);
        b.grad.setAttribute("x2", -999);
        return;
      }
      const headX = b.sx + (b.len + BEAM.head) * easeInOut(t);
      b.grad.setAttribute("x1", headX);
      b.grad.setAttribute("x2", headX - BEAM.head);
    });
    requestAnimationFrame(frame);
  }

  layout();
  new ResizeObserver(layout).observe(box);
  if (reduceMotion) return;
  new IntersectionObserver((entries) => {
    const visible = entries[0].isIntersecting;
    if (visible && !running) { running = true; requestAnimationFrame(frame); }
    if (!visible) running = false;
  }).observe(box);
});

/* ---------- Année ---------- */
$("#year").textContent = new Date().getFullYear();
