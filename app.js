/* ==========================================================
   PERICO A LA CARTA · app.js
   ==========================================================
   ✅ LO ÚNICO QUE NECESITÁS EDITAR ESTÁ EN ESTE BLOQUE "CONFIG".
   ========================================================== */
const CONFIG = {
  // 1) WHATSAPP DEL EQUIPO HUMANO. PICA ahora chatea dentro de la web (sin WhatsApp).
  //    Este número se usa solo para el enlace discreto "hablar con una persona" del chat
  //    y para los botones "Sumar mi local" / "Consultar pauta".
  //    Solo números, con código de país (Argentina = 549 + código de área sin 0 + número). Ej: 5493885123456
  WHATSAPP_PICA: "5493880000000",

  // Mensajes predefinidos de WhatsApp: "hola" (enlace del chat) | "b2b" y "pauta" (botones data-wa en index.html)
  MENSAJES: {
    hola:  "¡Hola PICA! Quiero información sobre Perico.",
    b2b:   "Hola, quiero sumar mi comercio a Perico A La Carta.",
    pauta: "Hola, quiero consultar por espacios destacados y pauta en Perico A La Carta."
  },

  // 2) REDES SOCIALES: reemplazá las URLs. Si dejás una vacía (""), el botón no se muestra.
  REDES: {
    Instagram: "https://instagram.com/tu_usuario",
    TikTok:    "https://tiktok.com/@tu_usuario",
    Facebook:  "https://facebook.com/tu_pagina"
  },

  // 3) ORIGEN DE LOS DATOS
  //    Por defecto lee data.json (editable desde GitHub, sin tocar código).
  //    PARA USAR GOOGLE SHEETS:
  //      a) Creá una hoja con estas columnas en la fila 1:
  //         id | nombre | categoria | rubro | descripcion | direccion | maps | whatsapp | horarios | destacado | verificado
  //         (destacado/verificado: escribí TRUE o FALSE. horarios: "1-5 09:00-13:00; 6 09:00-12:00")
  //      b) Archivo > Compartir > Publicar en la web > elegí la hoja y formato "Valores separados por comas (.csv)".
  //      c) Pegá acá abajo el enlace que te da Google. Listo: cada cambio en la hoja se ve en la web.
  //    Si queda vacío (""), se usa data.json.
  SHEET_CSV_URL: "",

  ZONA_HORARIA: "America/Argentina/Jujuy",
  CATEGORIAS: ["Ferias", "Comercios", "Espacios Productivos", "Gastronomía", "Alojamientos", "Transporte"]
};

/* ==========================================================
   CÓDIGO (no hace falta tocar de acá para abajo)
   ========================================================== */
const $ = (s) => document.querySelector(s);
const state = { items: [], cat: "Todos", q: "" };
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const waLink = (num, msg) => `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;

/* ---------- Carga de datos ---------- */
async function loadData() {
  if (CONFIG.SHEET_CSV_URL) {
    const res = await fetch(CONFIG.SHEET_CSV_URL);
    return parseCSV(await res.text()).map(normalizeItem);
  }
  const res = await fetch("data.json");
  const json = await res.json();
  return (json.items || []).map(normalizeItem);
}

function normalizeItem(r) {
  const bool = (v) => v === true || String(v).trim().toUpperCase() === "TRUE";
  return {
    id: r.id || norm(r.nombre).replace(/\W+/g, "-"),
    nombre: r.nombre || "",
    categoria: r.categoria || "Comercios",
    rubro: r.rubro || "",
    claves: Array.isArray(r.palabras_clave) ? r.palabras_clave.join(" ") : (r.palabras_clave || ""), // opcional: ayuda al buscador de PICA
    descripcion: r.descripcion || "",
    direccion: r.direccion || "",
    maps: r.maps || "",
    whatsapp: String(r.whatsapp || "").replace(/\D/g, ""),
    horarios: parseHorarios(r.horarios),
    destacado: bool(r.destacado),
    verificado: bool(r.verificado)
  };
}

// CSV simple con soporte de comillas
function parseCSV(text) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const head = rows.shift().map((h) => h.trim());
  return rows.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || "").trim()])));
}

/* ---------- Horarios ----------
   Formato: "1-5 09:00-13:00; 1-5 17:00-21:00; 6 09:00-12:00"  (1=lunes ... 7=domingo) */
function parseHorarios(str) {
  if (!str) return [];
  return String(str).split(";").map((p) => {
    const m = p.trim().match(/^(\d)(?:-(\d))?\s+(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/);
    if (!m) return null;
    return { d1: +m[1], d2: +(m[2] || m[1]), a: toMin(m[3]), c: toMin(m[4]) };
  }).filter(Boolean);
}
const toMin = (h) => { const [a, b] = h.split(":"); return +a * 60 + +b; };

function nowAR() {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: CONFIG.ZONA_HORARIA, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const g = (t) => p.find((x) => x.type === t).value;
  const day = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[g("weekday")];
  return { day, min: +g("hour") * 60 + +g("minute") };
}

function statusOf(item) {
  if (!item.horarios.length) return { cls: "", txt: "Horario a confirmar" };
  const { day, min } = nowAR();
  const today = item.horarios.filter((h) => day >= h.d1 && day <= h.d2).sort((a, b) => a.a - b.a);
  const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const open = today.find((h) => min >= h.a && min < h.c);
  if (open) return { cls: "open", txt: `Abierto · cierra ${fmt(open.c)}` };
  const next = today.find((h) => h.a > min);
  return { cls: "closed", txt: next ? `Cerrado · abre ${fmt(next.a)}` : "Cerrado ahora" };
}

/* ---------- Render ---------- */
function mapsUrl(i) {
  return i.maps || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${i.nombre} ${i.direccion} Perico Jujuy`)}`;
}

function card(i) {
  const st = statusOf(i);
  const share = `https://wa.me/?text=${encodeURIComponent(`${i.nombre} (${i.categoria}) en Perico: ${mapsUrl(i)}\nVisto en Perico A La Carta: ${location.href.split("#")[0]}`)}`;
  // Si el local tiene WhatsApp propio, consulta directa; si no, se la hace a PICA en el chat.
  const consultaBtn = i.whatsapp
    ? `<a class="act wa" href="${esc(waLink(i.whatsapp, `Hola, te escribo desde Perico A La Carta. Quería consultar por ${i.nombre}.`))}" target="_blank" rel="noopener">Consultar</a>`
    : `<button type="button" class="act wa" data-ask="${esc(i.nombre)}">Preguntar a PICA</button>`;
  return `<article class="card${i.destacado ? " featured" : ""}">
    ${i.destacado ? '<span class="badge">⭐ Destacado</span>' : ""}
    <div class="meta"><span>${esc(i.categoria)}${i.rubro ? " · " + esc(i.rubro) : ""}</span>${i.verificado ? "<span>✔ Verificado</span>" : ""}</div>
    <h3>${esc(i.nombre)}</h3>
    <p>${esc(i.descripcion)}</p>
    <div class="addr">📍 ${esc(i.direccion)}</div>
    <div><span class="status ${st.cls}">${st.txt}</span></div>
    <div class="actions">
      <a class="act primary" href="${esc(mapsUrl(i))}" target="_blank" rel="noopener">Cómo llegar</a>
      ${consultaBtn}
      <a class="act" href="${esc(share)}" target="_blank" rel="noopener" aria-label="Compartir ${esc(i.nombre)} por WhatsApp">Compartir</a>
    </div>
  </article>`;
}

function render() {
  const q = norm(state.q);
  const list = state.items
    .filter((i) => (state.cat === "Todos" || i.categoria === state.cat) && norm(`${i.nombre} ${i.rubro} ${i.descripcion} ${i.categoria} ${i.direccion}`).includes(q))
    .sort((a, b) => Number(b.destacado) - Number(a.destacado)); // destacados primero
  $("#count").textContent = `${list.length} resultado${list.length === 1 ? "" : "s"}`;
  $("#cards").innerHTML = list.length
    ? list.map(card).join("")
    : `<div class="empty">No encontramos resultados para tu búsqueda.<br>Probá con otra palabra o preguntale a <button type="button" class="chat-link" data-chat>PICA</button>.</div>`;
}

function renderPills() {
  $("#pills").innerHTML = ["Todos", ...CONFIG.CATEGORIAS].map((c) => `<button class="pill" aria-pressed="${c === state.cat}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
}

/* ---------- Eventos ---------- */
$("#pills").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cat]"); if (!b) return;
  state.cat = b.dataset.cat; renderPills(); render();
});
$("#q").addEventListener("input", (e) => { state.q = e.target.value; render(); });
$("#menu").addEventListener("click", () => {
  const open = $("#links").classList.toggle("open");
  $("#menu").setAttribute("aria-expanded", open);
});
$("#links").addEventListener("click", (e) => { if (e.target.tagName === "A") $("#links").classList.remove("open"); });

/* ==========================================================
   CHAT DE PICA · motor de búsqueda 100% local (sin servidor ni API keys)
   Busca en los datos cargados desde data.json (o Google Sheets).
   - Textos de bienvenida y botones rápidos: objeto PICA.
   - Sinónimos ("remís" → Transporte, etc.): lista INTENCIONES.
   - Campo opcional "palabras_clave" en cada local (data.json o columna en la hoja):
     palabras separadas por espacio que ayudan a encontrarlo. Ej: "empanadas humita locro"
   ========================================================== */
const PICA = {
  BIENVENIDA: "¡Hola! Soy PICA, el asistente de Perico 🦜 Contame qué necesitás y te muestro opciones de la guía.",
  SUGERENCIAS: ["¿Qué días hay feria?", "Dónde comer", "Alojamientos", "Remises y transporte"],
  MAX_RESULTADOS: 4
};
const INTENCIONES = [
  { cat: "Ferias", re: /feri|mercad|puesto/ },
  { cat: "Gastronomía", re: /\bcomer\b|comida|restaur|almorz|cenar|empanad|pizz|cafe|panader|hambur|helad|minuta|merienda/ },
  { cat: "Alojamientos", re: /aloj|hosped|hotel|dormir|cabana|hostel|posada|camping|pernoct/ },
  { cat: "Transporte", re: /remis|taxi|transport|colectivo|omnibus|\bbus\b|terminal|combi|traslad/ },
  { cat: "Comercios", re: /compr|tienda|negoci|comerci|ropa|ferreter|supermerc|kiosc|farmaci|regalo/ },
  { cat: "Espacios Productivos", re: /product|huerta|chacra|finca|tabaco|agro|cultiv|campo|artesan|taller/ }
];
const STOP = new Set(("el la los las un una unos unas de del al a en y o e u que cual cuales donde hay es son ser quiero quisiera busco buscar buscando necesito me te se mi tu su sus para por con sin como dia dias hoy cuando hora horario horarios todos todas algun alguna algo estoy esta este esto ese esa muy mas menos puedo puede podes decime dime mostrame pasame info informacion saber").split(" "));
const DIAS = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const fmtHorarios = (i) => i.horarios.map((h) => `${h.d1 === h.d2 ? DIAS[h.d1] : DIAS[h.d1] + " a " + DIAS[h.d2]} ${hhmm(h.a)}–${hhmm(h.c)}`).join(" · ");

const chat = { el: $("#chat"), log: $("#chatLog"), chips: $("#chatChips"), input: $("#chatInput"), started: false, busy: false };

function openChat(skipWelcome) {
  chat.el.hidden = false;
  document.body.classList.add("chat-open");
  $("#fab").setAttribute("aria-expanded", "true");
  if (!chat.started) {
    chat.started = true;
    if (skipWelcome) setChips(PICA.SUGERENCIAS);
    else botSay({ text: PICA.BIENVENIDA, human: true }, 450);
  }
  if (window.matchMedia("(min-width:720px)").matches) setTimeout(() => chat.input.focus(), 50);
}
function closeChat(returnFocus = true) {
  chat.el.hidden = true;
  document.body.classList.remove("chat-open");
  $("#fab").setAttribute("aria-expanded", "false");
  if (returnFocus) $("#fab").focus();
}

function addMsg(cls, html) {
  const d = document.createElement("div");
  d.className = "msg " + cls;
  d.innerHTML = html;
  chat.log.appendChild(d);
  return d;
}
function setChips(list) {
  chat.chips.innerHTML = (list || []).map((c) => `<button type="button" class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join("");
}
const humanLink = () => `<a class="human" href="${esc(waLink(CONFIG.WHATSAPP_PICA, CONFIG.MENSAJES.hola))}" target="_blank" rel="noopener">¿Preferís hablar con una persona? Escribinos por WhatsApp</a>`;

function miniCard(i) {
  const st = statusOf(i);
  const horas = i.horarios.length ? `<span>🕒 ${esc(fmtHorarios(i))}</span>` : "";
  return `<div class="mini${i.destacado ? " featured" : ""}">
    <b>${esc(i.nombre)}${i.destacado ? " ⭐" : ""}</b>
    <span class="mini-meta">${esc(i.categoria)}${i.rubro ? " · " + esc(i.rubro) : ""}</span>
    <span>📍 ${esc(i.direccion)}</span>${horas}
    <span class="status ${st.cls}">${st.txt}</span>
    <a class="act primary" href="${esc(mapsUrl(i))}" target="_blank" rel="noopener">Cómo llegar</a>
  </div>`;
}
function renderReply(r) {
  let h = `<p>${r.text}</p>`;
  if (r.items) h += r.items.map(miniCard).join("");
  if (r.guia) h += `<button type="button" class="chat-link" data-guia data-cat="${esc(r.guia.cat)}" data-q="${esc(r.guia.q)}">Ver todo en la guía</button>`;
  if (r.human) h += humanLink();
  return h;
}
function botSay(r, delay = 600) {
  chat.busy = true;
  const t = addMsg("bot typing", "<span></span><span></span><span></span>");
  chat.log.scrollTop = chat.log.scrollHeight;
  setTimeout(() => {
    t.remove();
    const m = addMsg("bot", renderReply(r));
    chat.log.scrollTop = m.offsetTop - 8;
    setChips(r.chips || PICA.SUGERENCIAS);
    chat.busy = false;
  }, delay);
}

function ask(text) {
  text = text.trim();
  if (!text || chat.busy) return;
  addMsg("user", esc(text));
  chat.log.scrollTop = chat.log.scrollHeight;
  setChips([]);
  botSay(answer(text));
}

function answer(raw) {
  const n = norm(raw).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!state.items.length) return { text: "Todavía estoy cargando la guía. Probá de nuevo en unos segundos." };
  if (/^(hola|ola|hey|buenas|buen dia|buenos dias|buenas tardes|buenas noches)$/.test(n)) return { text: "¡Hola! 🦜 ¿Qué estás buscando en Perico?" };
  if (/^(gracias|muchas gracias|genial|buenisimo|perfecto|ok|dale|listo)$/.test(n)) return { text: "¡De nada! Si necesitás algo más, acá estoy 🦜" };
  if (/\b(humano|persona|equipo|asesor|alguien)\b/.test(n)) return { text: "Claro, el equipo te atiende por WhatsApp.", human: true };

  const cats = INTENCIONES.filter((x) => x.re.test(n)).map((x) => x.cat);
  CONFIG.CATEGORIAS.forEach((c) => { if (n.includes(norm(c)) && !cats.includes(c)) cats.push(c); });
  const tokens = n.split(" ").filter((w) => w.length > 2 && !STOP.has(w) && !INTENCIONES.some((x) => x.re.test(w))).map((w) => (w.length > 4 ? w.replace(/(es|s)$/, "") : w));

  const results = state.items.map((i) => {
    const f = { nombre: norm(i.nombre), rubro: norm(i.rubro), claves: norm(i.claves), resto: norm(`${i.descripcion} ${i.direccion} ${i.categoria}`) };
    const has = (txt, t) => (" " + txt.replace(/[^a-z0-9]+/g, " ")).includes(" " + t); // coincide al inicio de una palabra
    let s = cats.includes(i.categoria) ? 5 : 0;
    tokens.forEach((t) => {
      if (has(f.nombre, t)) s += 3;
      if (has(f.rubro, t) || has(f.claves, t)) s += 2;
      if (has(f.resto, t)) s += 1;
    });
    return { i, s };
  }).filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || Number(b.i.destacado) - Number(a.i.destacado))
    .map((x) => x.i);

  if (!results.length && cats.length) {
    const lista = cats.map((c) => `<b>${esc(c)}</b>`).join(" y ");
    return { text: `Por ahora no hay lugares de ${lista} cargados en la guía 🌱 Si tenés uno, podés sumarlo desde “Sumá tu comercio”. Mientras tanto, mirá otras categorías:`, chips: CONFIG.CATEGORIAS.filter((c) => !cats.includes(c)), human: true };
  }
  if (!results.length) {
    return { text: "No encontré algo exacto para eso 🤔 Pero en la guía tenemos estas categorías. Tocá la que quieras:", chips: CONFIG.CATEGORIAS, human: true };
  }
  const shown = results.slice(0, PICA.MAX_RESULTADOS);
  const cat = cats.length === 1 ? cats[0] : "";
  const opciones = results.length === 1 ? "opción" : "opciones";
  let text = cat
    ? `Encontré ${results.length} ${opciones} en <b>${esc(cat)}</b>:`
    : `Esto es lo que encontré para “${esc(raw)}”:`;
  if (/dia|cuando|horario|hora|abre|abierto/.test(n) && shown.every((i) => !i.horarios.length)) {
    text += " Todavía no tenemos los días y horarios cargados, conviene consultarlo con el lugar.";
  }
  if (results.length > shown.length) text += ` Te muestro ${shown.length}.`;
  return { text, items: shown, guia: { cat, q: cat ? "" : raw }, human: true };
}

/* Eventos del chat */
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-chat]")) { openChat(); return; }
  const a = e.target.closest("[data-ask]");
  if (a) { openChat(true); ask(a.dataset.ask); return; }
  const c = e.target.closest("[data-chip]");
  if (c) { ask(c.dataset.chip); return; }
  const g = e.target.closest("[data-guia]");
  if (g) {
    state.cat = g.dataset.cat || "Todos"; state.q = g.dataset.q || "";
    $("#q").value = state.q; renderPills(); render();
    closeChat(false);
    $("#guia").scrollIntoView({ behavior: "smooth" });
  }
});
$("#chatClose").addEventListener("click", () => closeChat());
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !chat.el.hidden) closeChat(); });
$("#chatForm").addEventListener("submit", (e) => { e.preventDefault(); ask(chat.input.value); chat.input.value = ""; });

/* ---------- Inicio ---------- */
// Botones de WhatsApp del equipo: cualquier <a data-wa="hola|b2b|pauta">
document.querySelectorAll("[data-wa]").forEach((a) => {
  a.href = waLink(CONFIG.WHATSAPP_PICA, CONFIG.MENSAJES[a.dataset.wa] || CONFIG.MENSAJES.hola);
});
// Redes del footer
$("#social").innerHTML = Object.entries(CONFIG.REDES).filter(([, u]) => u)
  .map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("");

renderPills();
loadData()
  .then((items) => { state.items = items; render(); setInterval(render, 60000); }) // refresca "abierto/cerrado" cada minuto
  .catch(() => { $("#cards").innerHTML = '<div class="empty">No pudimos cargar la guía. Actualizá la página o preguntale a PICA.</div>'; });
