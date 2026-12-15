// ===== Cases: rendered on demand, switched smoothly =====
const menu = document.querySelector(".menu");
const items = [...menu.querySelectorAll(".menu__item")];
const pill = menu.querySelector(".menu__pill");
const stage = document.getElementById("stage");
const inner = stage.querySelector(".stage__inner");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
let current = null;
let token = 0;

// the grey highlight slides to the active item
function movePill(btn, instant = false) {
  const m = menu.getBoundingClientRect();
  const b = btn.getBoundingClientRect();
  if (instant) pill.style.transition = "none";
  pill.style.width = b.width + "px";
  pill.style.height = b.height + "px";
  pill.style.transform = `translate(${b.left - m.left + menu.scrollLeft}px, ${b.top - m.top + menu.scrollTop}px)`;
  pill.style.opacity = 1;
  if (instant) { void pill.offsetWidth; pill.style.transition = ""; }
}

// images fade in once they have actually arrived
function watchImages(root) {
  root.querySelectorAll("video[autoplay]").forEach((v) => { v.muted = true; v.play().catch(() => {}); });
  root.querySelectorAll("img").forEach((img) => {
    const done = () => img.classList.add("is-loaded");
    if (img.complete && img.naturalWidth) done();
    else { img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true }); }
  });
}

// warm up a case's images when the pointer comes near its tab
const warmed = new Set();
function prefetch(id) {
  if (warmed.has(id)) return;
  warmed.add(id);
  const tpl = document.getElementById("case-" + id);
  tpl.content.querySelectorAll("img").forEach((img) => { const i = new Image(); i.src = img.getAttribute("src"); });
}

async function open(id, { instant = false, push = true } = {}) {
  if (id === current) return;
  const btn = items.find((b) => b.dataset.case === id);
  if (!btn) return;
  const my = ++token;
  current = id;

  items.forEach((b) => { const on = b === btn; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
  stage.setAttribute("aria-labelledby", btn.id);
  movePill(btn, instant);
  if (menu.scrollWidth > menu.clientWidth) menu.scrollTo({ left: btn.offsetLeft - 8, behavior: instant || reduce ? "auto" : "smooth" });
  if (push) history.replaceState(null, "", "#" + id);

  const tpl = document.getElementById("case-" + id);
  if (instant || !inner.firstElementChild) {
    inner.replaceChildren(tpl.content.cloneNode(true));
    watchImages(inner);
    return;
  }

  // 1) fade the old case out, keeping the card at its current height
  const from = stage.offsetHeight;
  stage.style.height = from + "px";
  inner.classList.add("is-leaving");
  await wait(220);
  if (my !== token) return;

  // 2) swap in the new case (its images start loading only now)
  inner.replaceChildren(tpl.content.cloneNode(true));
  watchImages(inner);
  inner.classList.remove("is-leaving");
  inner.classList.add("is-entering");

  // 3) animate the card to the new height and fade the new case in
  stage.style.height = "auto";
  const to = stage.offsetHeight;
  stage.style.height = from + "px";
  void stage.offsetHeight;
  stage.style.height = to + "px";
  requestAnimationFrame(() => requestAnimationFrame(() => inner.classList.remove("is-entering")));
  await wait(520);
  if (my !== token) return;
  stage.style.height = "";
}

items.forEach((btn, i) => {
  btn.addEventListener("click", () => open(btn.dataset.case));
  btn.addEventListener("pointerenter", () => prefetch(btn.dataset.case));
  btn.addEventListener("focus", () => prefetch(btn.dataset.case));
  btn.addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    let next = null;
    if (step) next = (i + step + items.length) % items.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    items[next].focus();
    open(items[next].dataset.case);
  });
});

const fromHash = () => location.hash.slice(1);
open(items.some((b) => b.dataset.case === fromHash()) ? fromHash() : "identity", { instant: true, push: false });
window.addEventListener("hashchange", () => { if (fromHash()) open(fromHash(), { push: false }); });
const realign = () => { const b = items.find((x) => x.dataset.case === current); if (b) movePill(b, true); };
window.addEventListener("resize", realign);
// Fonts: keep the skeletons up until the real fonts are in, so the text does not jump
const fontsIn = document.fonts
  ? Promise.all(["700 24px Montserrat", "400 16px Onest", "600 16px Onest", "400 16px Inter"].map((f) => document.fonts.load(f, "Аа"))).then(() => document.fonts.ready)
  : Promise.resolve();
Promise.race([fontsIn, new Promise((r) => setTimeout(r, 3000))]).finally(() => {
  document.documentElement.classList.replace("is-loading", "fonts-in");
  realign();
});
watchImages(document.querySelector(".hero"));

// ===== Lightbox =====
const box = document.querySelector(".lightbox");
const boxImg = box.querySelector("img");
const boxVid = box.querySelector("video");
stage.addEventListener("click", (e) => {
  const el = e.target.closest(".zoom");
  if (!el) return;
  const isVid = el.tagName === "VIDEO";
  // same size for every picture: as big as the screen allows, keeping its proportions
  const ar = (isVid ? el.videoWidth / el.videoHeight : el.naturalWidth / el.naturalHeight) || el.width / el.height || 16 / 9;
  const size = `min(94vw, ${(92 * ar).toFixed(2)}vh)`;
  boxImg.style.width = boxVid.style.width = size;
  boxImg.hidden = isVid;
  boxVid.hidden = !isVid;
  if (isVid) {
    boxVid.src = el.currentSrc || el.src;
    boxVid.currentTime = el.currentTime;
    boxVid.play().catch(() => {});
  } else {
    boxImg.src = el.currentSrc || el.src;
    boxImg.alt = el.alt;
  }
  box.showModal();
});
box.addEventListener("close", () => { boxVid.pause(); });
box.addEventListener("click", (e) => { if (e.target === box || e.target.closest(".lightbox__close")) box.close(); });

// ===== Contact links still to be filled in =====
document.querySelectorAll("[data-todo]").forEach((a) => {
  a.title = "Ссылка ещё не указана";
  a.addEventListener("click", (e) => { if (a.getAttribute("href") === "#") e.preventDefault(); });
});
