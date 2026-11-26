/* ==========================================================
   PERICO A LA CARTA · app.js
   ==========================================================
   ✅ LO ÚNICO QUE NECESITÁS EDITAR ESTÁ EN ESTE BLOQUE "CONFIG".
   ========================================================== */
const CONFIG = {
  // 1) WHATSAPP DE PICA: solo números, con código de país (Argentina = 549 + código de área sin 0 + número).
  //    Ejemplo: 5493885123456
  WHATSAPP_PICA: "5493880000000",

  // Mensajes predefinidos de los botones (data-wa="hola" | "b2b" | "pauta" en index.html)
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
  const consulta = i.whatsapp
    ? waLink(i.whatsapp, `Hola, te escribo desde Perico A La Carta. Quería consultar por ${i.nombre}.`)
    : waLink(CONFIG.WHATSAPP_PICA, `Hola PICA, quiero el contacto de ${i.nombre}.`);
  return `<article class="card${i.destacado ? " featured" : ""}">
    ${i.destacado ? '<span class="badge">⭐ Destacado</span>' : ""}
    <div class="meta"><span>${esc(i.categoria)}${i.rubro ? " · " + esc(i.rubro) : ""}</span>${i.verificado ? "<span>✔ Verificado</span>" : ""}</div>
    <h3>${esc(i.nombre)}</h3>
    <p>${esc(i.descripcion)}</p>
    <div class="addr">📍 ${esc(i.direccion)}</div>
    <div><span class="status ${st.cls}">${st.txt}</span></div>
    <div class="actions">
      <a class="act primary" href="${esc(mapsUrl(i))}" target="_blank" rel="noopener">Cómo llegar</a>
      <a class="act wa" href="${esc(consulta)}" target="_blank" rel="noopener">Consultar</a>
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
    : `<div class="empty">No encontramos resultados para tu búsqueda.<br>Probá con otra palabra o preguntale a <a href="${esc(waLink(CONFIG.WHATSAPP_PICA, CONFIG.MENSAJES.hola))}" target="_blank" rel="noopener"><b>PICA</b></a>.</div>`;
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

/* ---------- Inicio ---------- */
// Botones de WhatsApp de PICA: cualquier <a data-wa="hola|b2b|pauta">
document.querySelectorAll("[data-wa]").forEach((a) => {
  a.href = waLink(CONFIG.WHATSAPP_PICA, CONFIG.MENSAJES[a.dataset.wa] || CONFIG.MENSAJES.hola);
});
// Redes del footer
$("#social").innerHTML = Object.entries(CONFIG.REDES).filter(([, u]) => u)
  .map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("");

renderPills();
loadData()
  .then((items) => { state.items = items; render(); setInterval(render, 60000); }) // refresca "abierto/cerrado" cada minuto
  .catch(() => { $("#cards").innerHTML = '<div class="empty">No pudimos cargar la guía. Actualizá la página o escribile a PICA.</div>'; });
