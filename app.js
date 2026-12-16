(function(){
"use strict";
const P = window.Patro;
const FAM = window.PatroRelations;
const dig = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
const p2 = n => String(n).padStart(2, "0");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
const fmtGP = gp => gp.g === 60 && gp.p === 0 ? "६०।००" : dig(p2(gp.g) + "।" + p2(gp.p));
const hmDay = (j, y, m, d) => {
  const t = P.nptParts(j);
  let hh = t.hh;
  if (t.d !== d || t.m !== m) hh += 24;
  return dig(p2(hh) + "।" + p2(t.mm));
};
const hmDayColon = (j, y, m, d) => {
  const t = P.nptParts(j);
  let hh = t.hh;
  if (t.d !== d || t.m !== m) hh += 24;
  return dig(p2(hh) + ":" + p2(t.mm));
};
const fmtDMS = deg => {
  const f = P.fmtDMS(deg);
  return dig(`${f.s}।${p2(f.d)}।${p2(f.m)}।${p2(f.sec)}`);
};

// DOM References
const tabBtns = document.querySelectorAll(".tab-btn");
const tabPanels = {
  patro: document.getElementById("panel-patro"),
  yajman: document.getElementById("panel-yajman"),
  gotrawali: document.getElementById("panel-gotrawali"),
  karmakand: document.getElementById("panel-karmakand")
};
const todayPill = document.getElementById("todayPill");
const hubSubPatro = document.getElementById("hubSubPatro");
const hubSubYajman = document.getElementById("hubSubYajman");
const hubSubGotra = document.getElementById("hubSubGotra");
const yajmanAlertBadge = document.getElementById("yajmanAlertBadge");

const viewEl = document.getElementById("view");
const yEl = document.getElementById("year");
const mEl = document.getElementById("month");
const periodLabel = document.getElementById("periodLabel");
const out = document.getElementById("out");
const prevBtn = document.getElementById("prev");
const nextBtn = document.getElementById("next");
const todayBtn = document.getElementById("todayBtn");
const printBtn = document.getElementById("print");

const yajmanRoot = document.getElementById("yajmanRoot");
const gotrawaliRoot = document.getElementById("gotrawaliRoot");
const karmakandRoot = document.getElementById("karmakandRoot");

const modalEl = document.getElementById("yajmanModal");
const modalTitle = document.getElementById("modalTitle");
const yajmanForm = document.getElementById("yajmanForm");
const editIndexEl = document.getElementById("editIndex");
const fName = document.getElementById("fName");
const fGotra1 = document.getElementById("fGotra1");
const fMobile = document.getElementById("fMobile");
const fGotra2 = document.getElementById("fGotra2");
const fAddress = document.getElementById("fAddress");
const fAnya = document.getElementById("fAnya");
const relationRowsContainer = document.getElementById("relationRowsContainer");
const addRelationRowBtn = document.getElementById("addRelationRowBtn");
const gotraOptionsDatalist = document.getElementById("gotraOptions");
const tithiRowsContainer = document.getElementById("tithiRowsContainer");
const addTithiRowBtn = document.getElementById("addTithiRowBtn");
const closeModalBtn = document.getElementById("closeModalBtn");
const cancelModalBtn = document.getElementById("cancelModalBtn");
const deleteModalBtn = document.getElementById("deleteModalBtn");
const detailModalEl = document.getElementById("yajmanDetailModal");
const detailModalTitle = document.getElementById("detailModalTitle");
const detailModalBody = document.getElementById("detailModalBody");
const closeDetailBtn = document.getElementById("closeDetailBtn");
const detailCloseBtn = document.getElementById("detailCloseBtn");
const detailEditBtn = document.getElementById("detailEditBtn");
const jsonImportInput = document.getElementById("jsonImportInput");
const gotraImportInput = document.getElementById("gotraImportInput");
const notifBanner = document.getElementById("notifBanner");
const allowNotifBtn = document.getElementById("allowNotifBtn");
const dismissNotifBtn = document.getElementById("dismissNotifBtn");

// मोबाइलमा एड्रेसबार/किबोर्डले देखिने क्षेत्र साँघुरो हुँदा पनि मोडलको हेडर/फुटर नकटियोस्
function syncAppViewport() {
  const vv = window.visualViewport;
  const h = vv && vv.height ? vv.height : window.innerHeight;
  const top = vv && typeof vv.offsetTop === "number" ? vv.offsetTop : 0;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--app-vvh", Math.round(h) + "px");
  rootStyle.setProperty("--app-vvtop", Math.round(top) + "px");
}
syncAppViewport();
window.addEventListener("resize", syncAppViewport);
window.addEventListener("orientationchange", () => setTimeout(syncAppViewport, 150));
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", syncAppViewport);
  window.visualViewport.addEventListener("scroll", syncAppViewport);
}

// ================== १. पात्रो खण्ड ==================
for (let y = 2000; y <= 2200; y++) {
  const o = document.createElement("option");
  o.value = y;
  o.textContent = dig(y);
  yEl.appendChild(o);
}

const yearCache = new Map();
function getYearData(Y) {
  if (!yearCache.has(Y)) {
    yearCache.set(Y, {
      months: P.bsYear(Y),
      pakshas: P.bsLunarPakshas(Y)
    });
  }
  return yearCache.get(Y);
}

let highlightJD = null;

function findTodayTarget() {
  const today = new Date();
  const todayJD = P.jd(today.getFullYear(), today.getMonth() + 1, today.getDate(), 0);
  for (let guessY = today.getFullYear() + 56; guessY <= today.getFullYear() + 58; guessY++) {
    if (guessY < 2000 || guessY > 2200) continue;
    const { months, pakshas } = getYearData(guessY);
    for (let k = 0; k < 12; k++) {
      const start = months[k].start;
      const startJD = P.jd(start.y, start.m, start.d, 0);
      const ns = k < 11 ? months[k + 1].start : getYearData(guessY + 1).months[0].start;
      const nextJD = P.jd(ns.y, ns.m, ns.d, 0);
      if (todayJD >= startJD && todayJD < nextJD) {
        let pIdx = 0;
        let todayRow = null;
        for (let i = 0; i < pakshas.length; i++) {
          const found = pakshas[i].rows.find(r => r.j === todayJD);
          if (found) { pIdx = i; todayRow = found; break; }
        }
        return { year: guessY, monthIdx: k, pakshaIdx: pIdx, todayRow };
      }
    }
  }
  return { year: 2083, monthIdx: 0, pakshaIdx: 1, todayRow: null };
}

function populatePeriodSelect(preferredIdx) {
  const Y = +yEl.value;
  const view = viewEl.value;
  const { months, pakshas } = getYearData(Y);
  mEl.innerHTML = "";

  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = view === "himal" ? "सबै पक्ष (पूर्ण वर्ष)" : "सबै महिना";
  mEl.appendChild(allOpt);

  if (view === "himal") {
    periodLabel.textContent = "पक्ष";
    pakshas.forEach((pk, i) => {
      const r0 = pk.rows[0], rN = pk.rows[pk.rows.length - 1];
      const gTxt = r0.bs && rN.bs ? ` (${r0.bs.monthName} ${dig(r0.bs.gate)}–${rN.bs.monthName !== r0.bs.monthName ? rN.bs.monthName + " " : ""}${dig(rN.bs.gate)})` : "";
      const o = document.createElement("option");
      o.value = i;
      o.textContent = pk.pakshaTitle + gTxt;
      mEl.appendChild(o);
    });
    if (preferredIdx !== undefined && preferredIdx !== "all" && +preferredIdx < pakshas.length) {
      mEl.value = String(preferredIdx);
    } else if (mEl.options.length > 1) {
      mEl.value = "0";
    }
  } else {
    periodLabel.textContent = "महिना";
    months.forEach((m, i) => {
      const o = document.createElement("option");
      o.value = i;
      o.textContent = m.name;
      mEl.appendChild(o);
    });
    if (preferredIdx !== undefined && preferredIdx !== "all" && +preferredIdx < 12) {
      mEl.value = String(preferredIdx);
    } else {
      mEl.value = "0";
    }
  }
}

function renderKundaliSVG(pos) {
  const lagnaSign = Math.floor(pos.sun / 30);
  const byHouse = Array.from({ length: 12 }, () => []);
  const GRAHA_LABELS = [
    ["sun", "सु."], ["moon", "चं."], ["mars", "मं."], ["mercury", "बु."],
    ["jupiter", "गु."], ["venus", "शु."], ["saturn", "श."], ["rahu", "रा."], ["ketu", "के."]
  ];
  for (const [key, lbl] of GRAHA_LABELS) {
    const sign = Math.floor(pos[key] / 30);
    const house = (sign - lagnaSign + 12) % 12;
    byHouse[house].push(lbl);
  }
  const houseCoords = [
    [100, 38], [52, 20], [22, 42], [52, 80], [22, 118], [52, 142],
    [100, 122], [148, 142], [178, 118], [148, 80], [178, 42], [148, 20]
  ];
  let texts = "";
  for (let h = 0; h < 12; h++) {
    const [x, y] = houseCoords[h];
    const rashiNum = dig(((lagnaSign + h) % 12) + 1);
    const gTxt = byHouse[h].join(" ");
    texts += `<text x="${x}" y="${y - (gTxt ? 4 : -3)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#7c1919">${rashiNum}</text>`;
    if (gTxt) texts += `<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#000">${gTxt}</text>`;
  }
  return `<svg class="kundali-svg" viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg" aria-label="लग्न चक्र">
    <rect x="2" y="2" width="196" height="156" fill="#fff" stroke="#000" stroke-width="1.5"/>
    <line x1="2" y1="2" x2="198" y2="158" stroke="#000" stroke-width="1"/>
    <line x1="198" y1="2" x2="2" y2="158" stroke="#000" stroke-width="1"/>
    <polygon points="100,2 198,80 100,158 2,80" fill="none" stroke="#000" stroke-width="1.2"/>
    ${texts}
  </svg>`;
}

function renderGrahaTable(title, pos) {
  const rows = [
    ["सू.", pos.sun], ["चं.", pos.moon], ["मं.", pos.mars], ["बु.", pos.mercury],
    ["गु.", pos.jupiter], ["शु.", pos.venus], ["श.", pos.saturn], ["रा.", pos.rahu]
  ];
  return `<table class="graha-tbl">
    <thead><tr><th colspan="2">${title}</th></tr></thead>
    <tbody>${rows.map(([n, v]) => `<tr><td>${n}</td><td>${fmtDMS(v)}</td></tr>`).join("")}</tbody>
  </table>`;
}

function stackCell(items, renderFn) {
  if (items.length === 1) return renderFn(items[0]);
  return `<div class="dual-cell">${items.map(x => `<span>${renderFn(x)}</span>`).join("")}</div>`;
}

function renderHimalPaksha(pk, pageNo, today) {
  const pNaks = [];
  for (const k of ["sun", "mars", "saturn", "rahu", "ketu"]) {
    pNaks.push(P.NAK_SHORT[Math.floor(pk.posStart[k] / (40 / 3))]);
    pNaks.push(P.NAK_SHORT[Math.floor(pk.posEnd[k] / (40 / 3))]);
  }
  const papaStr = [...new Set(pNaks)].join(".");
  const firstRow = pk.rows[0], lastRow = pk.rows[pk.rows.length - 1];
  const overflowItems = [];
  const SIGNALS = ["➊","➋","➌","➍","➎","➏","➐","➑","➒","➓","◉","◧","◆","★"];
  const MONTH_FLAG = ["वै.","जे.","अ.","श्रा.","भा.","आ.","का.","मं.","पौ.","मा.","फा.","चै."];

  const rowsHtml = pk.rows.map((r, idx) => {
    const isSank = !!(r.bs && r.bs.isSank);
    const isToday = highlightJD !== null
      ? r.j === highlightJD
      : (r.y === today.getFullYear() && r.m === today.getMonth() + 1 && r.d === today.getDate());
    const cls = [];
    if (isSank) cls.push("sank");
    if (isToday) cls.push("today");
    const trAttr = cls.length ? ` class="${cls.join(" ")}"` : "";

    const srMin = Math.round(r.ss.rise), ssMin = Math.round(r.ss.set);
    const srStr = dig(`${Math.floor(srMin / 60)}।${p2(srMin % 60)}`);
    const ssStr = dig(`${Math.floor(ssMin / 60)}।${p2(ssMin % 60)}`);
    const dinStr = fmtGP(r.dinman);

    const kMain = P.midTithiKarana(r.sr, r.nsr);
    const kGP = kMain.end >= r.nsr ? { g: 60, p: 0 } : P.toGP(kMain.end - r.sr);

    const tiNum = stackCell(r.tithis, t => dig(t.dispNo));
    const tiGP = stackCell(r.tithis, t => fmtGP(t.gp));
    const tiHM = stackCell(r.tithis, t => t.samasta ? "समस्त" : hmDay(t.end, r.y, r.m, r.d));

    const nkName = stackCell(r.naks, n => n.short);
    const nkGP = stackCell(r.naks, n => fmtGP(n.gp));
    const nkHM = stackCell(r.naks, n => n.samasta ? "समस्त" : hmDay(n.end, r.y, r.m, r.d));

    const yoName = stackCell(r.yogas, y => y.short);
    const yoGP = stackCell(r.yogas, y => fmtGP(y.gp));

    const crName = stackCell(r.crashis, c => c.name);
    const crTime = stackCell(r.crashis, c => c.samasta ? "अहोरात्र" : `${fmtGP(c.gp)}=${hmDay(c.end, r.y, r.m, r.d)}`);

    let mFlag = "";
    if (isSank && r.bs) mFlag = `<span class="m-flag">${MONTH_FLAG[r.bs.k]}</span>`;
    else if (r.notes.some(n => n.includes("प्रदोषव्रतम्"))) mFlag = `<span class="m-flag">प्र.</span>`;

    const inlineNotes = [], restNotes = [];
    let charLen = 0;
    for (const note of r.notes) {
      const nDig = dig(note);
      if (inlineNotes.length === 0 || (inlineNotes.length < 2 && charLen + nDig.length <= 44)) {
        inlineNotes.push(nDig);
        charLen += nDig.length + 2;
      } else {
        restNotes.push(nDig);
      }
    }
    let sigHtml = "";
    if (restNotes.length > 0) {
      const sym = SIGNALS[overflowItems.length % SIGNALS.length];
      const dayLabel = r.bs ? `${r.bs.monthName} ${dig(r.bs.gate)}` : dig(r.d);
      const restText = restNotes.join(", ");
      overflowItems.push({ sym, dayLabel, text: restText });
      sigHtml = ` <span class="ov-sig" title="${esc(dayLabel)}: ${esc(restText)}">${sym}</span>`;
    }

    const sancharCell = idx === 0
      ? `<td class="sanchar" rowspan="${pk.rows.length}">
           <div><strong>पक्ष ग्रह-सञ्चार</strong></div>
           ${pk.transits.length ? pk.transits.map(x => `<div>• ${dig(x)}</div>`).join("") : "<div>राशि परिवर्तन छैन।</div>"}
         </td>`
      : "";

    return `<tr${trAttr}>
      <td class="num">${mFlag}${r.bs ? dig(r.bs.gate) : ""}</td>
      <td>${P.WEEK_SHORT[r.wd]}</td>
      <td class="num">${tiNum}</td>
      <td class="num">${tiGP}</td>
      <td class="num">${tiHM}</td>
      <td>${nkName}</td>
      <td class="num">${nkGP}</td>
      <td class="num">${nkHM}</td>
      <td>${yoName}</td>
      <td class="num">${yoGP}</td>
      <td>${P.karanaShort(kMain.no)}</td>
      <td class="num">${fmtGP(kGP)}</td>
      <td>${r.anand}</td>
      <td>${crName}</td>
      <td class="num">${crTime}</td>
      <td class="num">${dinStr}</td>
      <td class="num">${srStr}</td>
      <td class="num">${ssStr}</td>
      <td class="num">${dig(r.d)}</td>
      <td class="vrata">${inlineNotes.join(", ")}${sigHtml}</td>
      ${sancharCell}
    </tr>`;
  }).join("");

  const overflowBoxHtml = overflowItems.length
    ? `<div class="ov-box">
         <div class="himal-box-title">शेष पर्व विवरणम् (चिन्ह अनुसार पढ्नुहोस्)</div>
         <div class="ov-list">${overflowItems.map(o => `<span><strong class="ov-sig">${o.sym}</strong> <em>(${o.dayLabel})</em> ${esc(o.text)}</span>`).join(" · ")}</div>
       </div>`
    : "";

  const startLabel = firstRow.bs ? `${firstRow.bs.monthName} ${dig(firstRow.bs.gate)}` : "";
  const endLabel = lastRow.bs ? `${lastRow.bs.monthName} ${dig(lastRow.bs.gate)}` : "";
  const lagnaRashi = P.RASHI[Math.floor(pk.posStart.sun / 30)];

  return `<section class="himal-sheet">
    <div class="himal-banner">
      श्री संवत् ${dig(pk.year)} श्री शाके ${dig(pk.shakaYear)} ${dig(pk.nepalSamvat)}
      <span class="paksha-hl">${pk.pakshaTitle}</span>
      (${dig(pk.enRange)}) ${pk.ayana} ${pk.ritu} ${pk.samvatsara}नामकः संवत्सरः (पापनक्षत्रः– ${papaStr})
    </div>
    <div class="mobile-scroll-hint">← दायाँ–बायाँ स्क्रोल गरेर सबै स्तम्भ हेर्नुहोस् →</div>
    <div class="himal-wrap">
      <table class="himal-table">
        <thead>
          <tr>
            <th>ग.</th><th>बा.</th><th>ति.</th><th>घ.प.</th><th>बजेसम्म</th>
            <th>न.</th><th>घ.प.</th><th>बजेसम्म</th>
            <th>यो.</th><th>घ.प.</th><th>क.</th><th>घ.प.</th>
            <th>योगाः</th><th>च.रा.</th><th>घ.प.=बजेसम्म</th>
            <th>दिनमान</th><th>सूर्योदय</th><th>सूर्यास्त</th><th>ता.</th>
            <th>व्रतपर्व तथा भद्रादि विवरणम् (बजेमा)</th>
            <th>गतेक्रम ग्रह-सञ्चार</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    <div class="himal-bottom">
      <div class="himal-box">
        <div class="himal-box-title">पाक्षिक पञ्चाङ्ग सार</div>
        <div>• <strong>अवधि:</strong> ${startLabel} देखि ${endLabel} (${dig(pk.rows.length)} दिन)</div>
        <div>• <strong>सूर्योदय लग्न:</strong> ${lagnaRashi} (पक्षारम्भ)</div>
        <div>• <strong>समय संकेत:</strong> दिन १ बजेलाई १३, राति ११ बजेलाई २३, मध्यरात्रि १२ बजेलाई २४ र भोलिपल्ट सूर्योदयअघि २५–३० बजे सम्झनुहोला।</div>
        <div>• <strong>चिन्ह संकेत:</strong> एकै दिन धेरै पर्व पर्दा ➊, ➋, ➌ चिन्हले तलको "शेष पर्व विवरणम्" सँग जोडिएको छ।</div>
      </div>
      <div>${renderGrahaTable(`पक्षारम्भ (${startLabel}) स्पष्टग्रह`, pk.posStart)}</div>
      <div class="kundali-wrap">
        <div style="font-weight:800;font-size:.76rem;margin-bottom:2px">सूर्योदय लग्न चक्र</div>
        ${renderKundaliSVG(pk.posStart)}
      </div>
      <div>${renderGrahaTable(`पक्षान्त (${endLabel}) स्पष्टग्रह`, pk.posEnd)}</div>
    </div>
    ${overflowBoxHtml}
    <div class="himal-page-foot">शिवराम <span class="pg-badge">${dig(pageNo)}</span> पञ्चाङ्ग</div>
  </section>`;
}

function renderSimpleMonth(info, today) {
  const start = P.jd(info.start.y, info.start.m, info.start.d, 0);
  const toSR = (y, m, d, riseMin) => P.jd(y, m, d, 0) + (riseMin / 60 - 5.75) / 24;
  let html = `<h2 class="simple-title">${info.name} — ${dig(info.days)} दिन</h2><div class="mobile-scroll-hint">← दायाँ–बायाँ स्क्रोल गरेर सबै स्तम्भ हेर्नुहोस् →</div><div class="wrap"><table class="simple-table"><thead><tr>` +
    `<th>गते</th><th>अंग्रेजी तारिख</th><th>बार</th><th>सूर्योदय</th><th>तिथि</th><th>तिथि अन्त्य</th>` +
    `<th>नक्षत्र</th><th>नक्षत्र अन्त्य</th><th>योग</th><th>योग अन्त्य</th><th>करण</th><th>करण अन्त्य</th><th>विशेष</th></tr></thead><tbody>`;
  let curT = P.fromJD(start + 0.5);
  let curSS = P.sunriseSunset(curT.y, curT.m, curT.d);
  let curSR = toSR(curT.y, curT.m, curT.d, curSS.rise);
  let curPA = P.panchangaAt(curSR);
  for (let i = 0; i < info.days; i++) {
    const y = curT.y, m = curT.m, d = curT.d, sr = curSR, pa = curPA, s = Math.round(curSS.rise);
    const nxt = P.fromJD(start + i + 1.5);
    const nxtSS = P.sunriseSunset(nxt.y, nxt.m, nxt.d);
    const nsr = toSR(nxt.y, nxt.m, nxt.d, nxtSS.rise);
    const pa2 = P.panchangaAt(nsr);
    const kmain = P.midTithiKarana(sr, nsr);
    let flag = "";
    const dt = (pa2.tithi.no - pa.tithi.no + 30) % 30;
    if (dt === 0) flag = "वृद्धि तिथि"; else if (dt === 2) flag = "क्षय तिथि";
    const isSank = i === 0;
    const isToday = highlightJD !== null
      ? Math.round(start + i) === highlightJD
      : (y === today.getFullYear() && m === today.getMonth() + 1 && d === today.getDate());
    const classes = [];
    if (isSank) classes.push("sank");
    if (isToday) classes.push("today");
    const trAttr = classes.length ? ` class="${classes.join(" ")}"` : "";
    const special = isSank ? ("संक्रान्ति " + hmDayColon(info.sankranti, y, m, d) + (flag ? " · " + flag : "")) : flag;
    html += `<tr${trAttr}><td>${dig(i + 1)}</td>` +
      `<td>${dig(y + "-" + p2(m) + "-" + p2(d))}</td><td>${P.WEEK[P.weekday(y, m, d)]}</td>` +
      `<td>${dig(p2(Math.floor(s / 60)) + ":" + p2(s % 60))}</td>` +
      `<td>${pa.tithi.name}</td><td class="end">${hmDayColon(pa.tithi.end, y, m, d)}</td>` +
      `<td>${pa.nakshatra.name}</td><td class="end">${hmDayColon(pa.nakshatra.end, y, m, d)}</td>` +
      `<td>${pa.yoga.name}</td><td class="end">${hmDayColon(pa.yoga.end, y, m, d)}</td>` +
      `<td>${kmain.name}</td><td class="end">${hmDayColon(kmain.end, y, m, d)}</td>` +
      `<td class="flag">${special}</td></tr>`;
    curT = nxt; curSS = nxtSS; curSR = nsr; curPA = pa2;
  }
  return html + "</tbody></table></div>";
}

function scrollToToday() {
  const todayRow = document.querySelector("tr.today");
  if (todayRow) todayRow.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
}

function renderPatro() {
  const Y = +yEl.value, sel = mEl.value, view = viewEl.value;
  const { months, pakshas } = getYearData(Y);
  const today = new Date();
  if (view === "himal") {
    const list = sel === "all" ? pakshas.map((p, i) => ({ p, n: i + 26 })) : [{ p: pakshas[+sel], n: +sel + 26 }];
    out.innerHTML = list.map(x => renderHimalPaksha(x.p, x.n, today)).join("");
  } else {
    const list = sel === "all" ? months : [months[+sel]];
    out.innerHTML = list.map(m => renderSimpleMonth(m, today)).join("");
  }
  scrollToToday();
}

function stepPeriod(delta) {
  highlightJD = null;
  const Y = +yEl.value;
  if (mEl.value === "all") { mEl.value = "0"; renderPatro(); return; }
  const cur = +mEl.value;
  const max = mEl.options.length - 2;
  const nxt = cur + delta;
  if (nxt >= 0 && nxt <= max) {
    mEl.value = String(nxt);
    renderPatro();
  } else if (nxt < 0 && Y > 2000) {
    yEl.value = String(Y - 1);
    const prevLen = (viewEl.value === "himal" ? getYearData(Y - 1).pakshas.length : 12) - 1;
    populatePeriodSelect(prevLen);
    renderPatro();
  } else if (nxt > max && Y < 2200) {
    yEl.value = String(Y + 1);
    populatePeriodSelect(0);
    renderPatro();
  }
}

function goToday() {
  highlightJD = null;
  const t = findTodayTarget();
  yEl.value = String(t.year);
  populatePeriodSelect(viewEl.value === "himal" ? t.pakshaIdx : t.monthIdx);
  renderPatro();
  if (t.todayRow && t.todayRow.bs) {
    const label = `${dig(t.year)} ${t.todayRow.bs.monthName} ${dig(t.todayRow.bs.gate)} · ${P.WEEK[t.todayRow.wd]}`;
    todayPill.textContent = `आज: ${label} (${t.todayRow.tithis[0].name})`;
    hubSubPatro.textContent = `${t.todayRow.bs.monthName} ${dig(t.todayRow.bs.gate)} · ${t.todayRow.tithis[0].name}`;
  }
}

function jumpToPatroDate(targetYear, targetJD) {
  highlightJD = targetJD;
  switchTab("patro");
  yEl.value = String(targetYear);
  const { months, pakshas } = getYearData(targetYear);
  if (viewEl.value === "himal") {
    const pIdx = pakshas.findIndex(pk => pk.rows.some(r => r.j === targetJD));
    populatePeriodSelect(pIdx >= 0 ? pIdx : 0);
  } else {
    let mIdx = 0;
    for (let k = 0; k < 12; k++) {
      const s = months[k].start;
      const sJD = P.jd(s.y, s.m, s.d, 0);
      if (targetJD >= sJD && targetJD < sJD + months[k].days) { mIdx = k; break; }
    }
    populatePeriodSelect(mIdx);
  }
  renderPatro();
}

// ================== २. यजमान सूची र आगामी तिथि सूचना ==================
const STORAGE_KEY = "patro_yajman_v1";
let yajmanList = [];
let yajmanState = { subtab: "notifications", search: "", gotra: "all", range: "all" };

function loadYajmans() {
  try {
    if (typeof localStorage !== "undefined") {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch (_) {}
  return Array.isArray(window.INITIAL_YAJMAN_ENTRIES)
    ? JSON.parse(JSON.stringify(window.INITIAL_YAJMAN_ENTRIES))
    : [];
}

function saveYajmans() {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(yajmanList));
    }
  } catch (_) {}
}

function extractEntryTithis(entry) {
  const list = [];
  const relNames = rel => {
    if (FAM && FAM.getRelationNames) return FAM.getRelationNames(entry, rel).join(", ");
    return entry[rel] || "";
  };
  if (entry["पिता तिथि"] && String(entry["पिता तिथि"]).trim()) {
    const raw = String(entry["पिता तिथि"]).trim();
    const isHusband = /पति/.test(raw);
    const pitaName = relNames("पिता");
    const forWho = isHusband
      ? "पति तिथि"
      : (pitaName && pitaName !== "यथानाम" ? `पिता (${pitaName})` : "पिता तिथि");
    list.push({ rel: forWho, raw });
  }
  if (entry["माता तिथि"] && String(entry["माता तिथि"]).trim()) {
    const raw = String(entry["माता तिथि"]).trim();
    const mataName = relNames("माता");
    const forWho = mataName && mataName !== "यथानाम" ? `माता (${mataName})` : "माता तिथि";
    list.push({ rel: forWho, raw });
  }
  if (Array.isArray(entry["अतिरिक्त तिथिहरू"])) {
    for (const extra of entry["अतिरिक्त तिथिहरू"]) {
      if (extra && extra.tithi && String(extra.tithi).trim()) {
        list.push({ rel: (extra.label || "अन्य तिथि").trim(), raw: String(extra.tithi).trim() });
      }
    }
  }
  if (entry["अन्य"] && /सोह्र\s*स[र|रा]द/.test(entry["अन्य"])) {
    list.push({ rel: "सोह्र श्राद्ध", raw: String(entry["अन्य"]).trim() });
  }
  return list;
}

function computeNotifications(refDate) {
  const events = [];
  const incomplete = [];
  yajmanList.forEach((entry, idx) => {
    const items = extractEntryTithis(entry);
    for (const it of items) {
      const parsed = P.parseTithiText(it.raw);
      if (!parsed.ok) {
        incomplete.push({
          entryIndex: idx,
          name: entry["नाम"] || "नाम नभएको",
          gotra: entry["गोत्र१"] || "",
          mobile: entry["मोबाईल नम्बर"] || "",
          rel: it.rel,
          raw: it.raw,
          reason: parsed.reason
        });
        continue;
      }
      const up = P.nextUpcomingShraddha(parsed, refDate);
      if (up) {
        events.push({
          entryIndex: idx,
          name: entry["नाम"] || "नाम नभएको",
          gotra: entry["गोत्र१"] || "",
          mobile: entry["मोबाईल नम्बर"] || "",
          rel: it.rel,
          raw: it.raw,
          tithiLabel: parsed.label,
          daysLeft: up.daysLeft,
          year: up.year,
          day: up.day,
          gpText: up.gpText,
          ruleNote: up.ruleNote,
          pakshaTitle: up.pakshaTitle
        });
      }
    }
  });
  events.sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name));
  return { events, incomplete };
}

function daysBadgeHtml(days) {
  if (days === 0) return `<span class="days-pill urgent">आज !</span>`;
  if (days === 1) return `<span class="days-pill urgent">भोलि (१ दिन)</span>`;
  if (days <= 3) return `<span class="days-pill soon">${dig(days)} दिन बाँकी</span>`;
  if (days <= 15) return `<span class="days-pill near">${dig(days)} दिन बाँकी</span>`;
  return `<span class="days-pill later">${dig(days)} दिन बाँकी</span>`;
}

function updateHubBadges() {
  const { events } = computeNotifications(new Date());
  const soonCount = events.filter(e => e.daysLeft <= 15).length;
  if (soonCount > 0) {
    yajmanAlertBadge.hidden = false;
    yajmanAlertBadge.textContent = dig(soonCount);
  } else {
    yajmanAlertBadge.hidden = true;
  }
  hubSubYajman.textContent = `${dig(yajmanList.length)} यजमान · ${dig(events.filter(e => e.daysLeft <= 30).length)} मासिक`;
  hubSubGotra.textContent = `${dig(gotraList.length)} गोत्र सूची`;
}

function renderYajmanTab() {
  const today = new Date();
  const { events, incomplete } = computeNotifications(today);
  updateHubBadges();

  const gotras = [...new Set(yajmanList.map(e => (e["गोत्र१"] || "").trim()).filter(Boolean))].sort();
  const q = yajmanState.search.trim().toLowerCase();
  const gFilter = yajmanState.gotra;

  const matchesFilter = (itemName, itemGotra, extraText) => {
    if (gFilter !== "all" && !itemGotra.toLowerCase().includes(gFilter.toLowerCase())) return false;
    if (!q) return true;
    return [itemName, itemGotra, extraText || ""].join(" ").toLowerCase().includes(q);
  };

  let filteredEvents = events.filter(ev => matchesFilter(ev.name, ev.gotra, ev.rel + " " + ev.tithiLabel + " " + ev.mobile));
  if (yajmanState.range === "30") filteredEvents = filteredEvents.filter(ev => ev.daysLeft <= 30);
  else if (yajmanState.range === "7") filteredEvents = filteredEvents.filter(ev => ev.daysLeft <= 7);

  const filteredIncomplete = incomplete.filter(inc => matchesFilter(inc.name, inc.gotra, inc.rel + " " + inc.raw));
  const filteredEntries = yajmanList
    .map((e, idx) => ({ e, idx }))
    .filter(({ e }) => matchesFilter(
      e["नाम"] || "",
      e["गोत्र१"] || "",
      [
        e["पिता तिथि"], e["माता तिथि"], e["मोबाईल नम्बर"], e["अन्य"],
        FAM && FAM.buildShraddhaNames ? FAM.buildShraddhaNames(e).map(n => n.relation + " " + n.name).join(" ") : ""
      ].join(" ")
    ));

  const within7 = events.filter(e => e.daysLeft <= 7).length;
  const within30 = events.filter(e => e.daysLeft <= 30).length;

  let bodyHtml = "";
  if (yajmanState.subtab === "notifications") {
    const showIncompleteOnly = yajmanState.range === "incomplete";
    if (showIncompleteOnly) {
      bodyHtml = filteredIncomplete.length
        ? `<div class="notif-table-wrap"><table class="yj-table">
             <thead><tr><th>स्थिति</th><th>यजमान नाम</th><th>गोत्र</th><th>कसको लागि</th><th>लेखिएको तिथि</th><th>कारण</th><th>कार्य</th></tr></thead>
             <tbody>${filteredIncomplete.map(inc => `<tr>
               <td data-label="स्थिति"><span class="days-pill warn">अपूर्ण</span></td>
               <td data-label="यजमान नाम"><strong>${esc(inc.name)}</strong></td>
               <td data-label="गोत्र">${esc(inc.gotra || "—")}</td>
               <td data-label="कसको लागि"><span class="rel-tag">${esc(inc.rel)}</span></td>
               <td data-label="लेखिएको तिथि">${esc(inc.raw)}</td>
               <td data-label="कारण">${esc(inc.reason)}</td>
               <td data-label="कार्य"><button type="button" class="btn-mini js-edit-yj" data-idx="${inc.entryIndex}">सच्याउनुहोस्</button></td>
             </tr>`).join("")}</tbody></table></div>`
        : `<div class="placeholder-box">अपूर्ण तिथि भएका यजमान छैनन्।</div>`;
    } else {
      bodyHtml = filteredEvents.length
        ? `<div class="notif-list">
             ${filteredEvents.map(ev => {
               const bs = ev.day.bs;
               const bsDateStr = bs
                 ? `${dig(ev.year)} ${bs.monthName} ${dig(bs.gate)}, ${P.WEEK[ev.day.wd]}`
                 : "";
               return `<article class="notif-card js-yj-row" data-yidx="${ev.entryIndex}" data-rel="${esc(ev.rel)}" data-raw="${esc(ev.raw)}" role="button" tabindex="0" aria-label="${esc(ev.name)} — ${esc(ev.rel)} — ${esc(ev.tithiLabel)}">
                 <div class="notif-line notif-line-1">
                   <div class="notif-line1-main">
                     <strong class="notif-tithi">${esc(ev.tithiLabel)}</strong>
                     <span class="notif-date">${esc(bsDateStr)}</span>
                   </div>
                   <span class="notif-days">${daysBadgeHtml(ev.daysLeft)}</span>
                 </div>
                 <div class="notif-line notif-line-2">
                   <span class="notif-name">${esc(ev.name)}</span>
                 </div>
                 <div class="notif-line notif-line-3">
                   <span class="notif-rel-prefix">कसको तिथि:</span>
                   <span class="rel-tag">${esc(ev.rel)}</span>
                 </div>
               </article>`;
             }).join("")}
           </div>`
        : `<div class="placeholder-box">छानिएको फिल्टर भित्र आगामी श्राद्ध तिथि भेटिएन।</div>`;
    }
  } else {
    bodyHtml = filteredEntries.length
      ? `<div class="yj-cards">
           ${filteredEntries.map(({ e, idx }) => {
             const tithis = extractEntryTithis(e);
             const tHtml = tithis.length
               ? tithis.map(it => {
                   const pt = P.parseTithiText(it.raw);
                   const up = pt.ok ? P.nextUpcomingShraddha(pt, today) : null;
                   const rightBadge = up
                     ? `${daysBadgeHtml(up.daysLeft)} <span class="rule-note">${dig(up.year)} ${up.day.bs.monthName} ${dig(up.day.bs.gate)}</span>`
                     : `<span class="days-pill warn">अपूर्ण (${esc(pt.reason || "?")})</span>`;
                   return `<div class="yj-tithi-item">
                     <div><span class="rel-tag">${esc(it.rel)}</span> <strong>${esc(pt.ok ? pt.label : it.raw)}</strong></div>
                     <div style="text-align:right">${rightBadge}</div>
                   </div>`;
                 }).join("")
               : `<div class="rule-note">तिथि प्रविष्ट गरिएको छैन।</div>`;

             const relNamesOf = rel => (FAM && FAM.getRelationNames) ? FAM.getRelationNames(e, rel).join(", ") : (e[rel] || "");
             const anc = [
               relNamesOf("पिता") ? `पिता: ${relNamesOf("पिता")}` : "",
               relNamesOf("माता") ? `माता: ${relNamesOf("माता")}` : "",
               relNamesOf("प्रपिता") ? `प्रपिता: ${relNamesOf("प्रपिता")}` : ""
             ].filter(Boolean).join(" | ");

             return `<article class="yj-card" data-yidx="${idx}">
               <div class="yj-card-head">
                 <div>
                   <div class="yj-card-name">${esc(e["नाम"] || "—")}</div>
                   <div class="yj-card-meta">${esc(e["गोत्र१"] || "गोत्र नखुलेको")}${e["गोत्र२"] ? " · मावली: " + esc(e["गोत्र२"]) : ""}${e["मोबाईल नम्बर"] ? " · 📞 " + esc(dig(e["मोबाईल नम्बर"])) : ""}</div>
                 </div>
               </div>
               ${tHtml}
               ${anc ? `<div class="rule-note">${esc(anc)}</div>` : ""}
               ${e["अन्य"] ? `<div class="rule-note">नोट: ${esc(e["अन्य"])}</div>` : ""}
               <div class="yj-card-foot">
                 <span class="rule-note">कुल तिथि: ${dig(tithis.length)}</span>
                 <div>
                   <button type="button" class="btn-mini js-edit-yj" data-idx="${idx}">सम्पादन</button>
                   <button type="button" class="btn-mini btn-danger js-del-yj" data-idx="${idx}">मेटाउनुहोस्</button>
                 </div>
               </div>
             </article>`;
           }).join("")}
         </div>`
      : `<div class="placeholder-box">खोज अनुसार यजमान भेटिएनन्।</div>`;
  }

  yajmanRoot.innerHTML = `<div class="yj-wrap">
    <div class="yj-toolbar">
      <div class="yj-toolbar-left">
        <input type="search" id="yjSearch" value="${esc(yajmanState.search)}" placeholder="नाम, गोत्र, मोबाईल वा पितृ खोज्नुहोस्...">
        <select id="yjGotraFilter">
          <option value="all">सबै गोत्र</option>
          ${gotras.map(g => `<option value="${esc(g)}"${g === gFilter ? " selected" : ""}>${esc(g)}</option>`).join("")}
        </select>
        ${yajmanState.subtab === "notifications" ? `
          <select id="yjRangeFilter">
            <option value="all"${yajmanState.range === "all" ? " selected" : ""}>सबै आगामी तिथि (${dig(events.length)})</option>
            <option value="30"${yajmanState.range === "30" ? " selected" : ""}>आगामी ३० दिन (${dig(within30)})</option>
            <option value="7"${yajmanState.range === "7" ? " selected" : ""}>आगामी ७ दिन (${dig(within7)})</option>
            <option value="incomplete"${yajmanState.range === "incomplete" ? " selected" : ""}>अपूर्ण तिथि (${dig(incomplete.length)})</option>
          </select>` : ""}
      </div>
      <div class="yj-toolbar-right">
        <button type="button" id="addYajmanBtn" class="btn-primary">+ नयाँ यजमान थप्नुहोस्</button>
        <button type="button" id="importJsonBtn" class="btn-secondary">JSON आयात</button>
        <button type="button" id="exportJsonBtn" class="btn-ghost">JSON निर्यात</button>
        <button type="button" id="resetYajmanBtn" class="btn-ghost" title="saved_entries.json बाट पुनः लोड">डिफल्ट लोड</button>
      </div>
    </div>

    <div class="yj-subtabs">
      <button type="button" class="subtab-btn${yajmanState.subtab === "notifications" ? " active" : ""}" data-subtab="notifications">🔔 आगामी तिथि सूचना क्रम (${dig(filteredEvents.length)})</button>
      <button type="button" class="subtab-btn${yajmanState.subtab === "all" ? " active" : ""}" data-subtab="all">📋 सबै यजमान विवरण (${dig(filteredEntries.length)})</button>
    </div>

    ${bodyHtml}
  </div>`;

  document.getElementById("yjSearch").addEventListener("input", e => {
    const pos = e.target.selectionStart;
    yajmanState.search = e.target.value;
    renderYajmanTab();
    const el = document.getElementById("yjSearch");
    if (el) { el.focus(); el.setSelectionRange(pos, pos); }
  });
  document.getElementById("yjGotraFilter").addEventListener("change", e => {
    yajmanState.gotra = e.target.value;
    renderYajmanTab();
  });
  const rangeEl = document.getElementById("yjRangeFilter");
  if (rangeEl) {
    rangeEl.addEventListener("change", e => {
      yajmanState.range = e.target.value;
      renderYajmanTab();
    });
  }
  yajmanRoot.querySelectorAll(".subtab-btn").forEach(b => {
    b.addEventListener("click", () => { yajmanState.subtab = b.dataset.subtab; renderYajmanTab(); });
  });
  document.getElementById("addYajmanBtn").addEventListener("click", () => openYajmanModal(-1));
  document.getElementById("importJsonBtn").addEventListener("click", () => jsonImportInput.click());
  document.getElementById("exportJsonBtn").addEventListener("click", exportYajmanJson);
  document.getElementById("resetYajmanBtn").addEventListener("click", () => {
    if (Array.isArray(window.INITIAL_YAJMAN_ENTRIES)) {
      yajmanList = JSON.parse(JSON.stringify(window.INITIAL_YAJMAN_ENTRIES));
      saveYajmans();
      renderYajmanTab();
    }
  });
  yajmanRoot.querySelectorAll(".js-jump-patro").forEach(b => {
    b.addEventListener("click", () => jumpToPatroDate(+b.dataset.year, +b.dataset.jd));
  });
  yajmanRoot.querySelectorAll(".js-edit-yj").forEach(b => {
    b.addEventListener("click", () => openYajmanModal(+b.dataset.idx));
  });
  yajmanRoot.querySelectorAll(".js-del-yj").forEach(b => {
    b.addEventListener("click", () => {
      const idx = +b.dataset.idx;
      yajmanList.splice(idx, 1);
      saveYajmans();
      renderYajmanTab();
    });
  });
  yajmanRoot.querySelectorAll(".yj-card, .js-yj-row").forEach(el => {
    const openFromEl = () => {
      const isNotif = el.classList.contains("js-yj-row");
      openYajmanDetailModal(
        +el.dataset.yidx,
        isNotif ? { source: "notification", rel: el.dataset.rel, raw: el.dataset.raw } : { source: "all" }
      );
    };
    el.addEventListener("click", e => {
      if (e.target.closest("button")) return;
      openFromEl();
    });
    if (el.classList.contains("notif-card")) {
      el.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openFromEl();
        }
      });
    }
  });
  if (yajmanState.subtab === "notifications") fitNotifCardLines();
}

// सूचना कार्डको पहिलो लाइन (तिथि + मिति/बार + बाँकी दिन) सधैं एउटै लाइनमा अटाउने
function fitNotifCardLines() {
  if (!yajmanRoot) return;
  yajmanRoot.querySelectorAll(".notif-card").forEach(card => {
    const main = card.querySelector(".notif-line1-main");
    const tithi = card.querySelector(".notif-tithi");
    const date = card.querySelector(".notif-date");
    if (!main || !tithi || !date) return;
    tithi.style.fontSize = "";
    date.style.fontSize = "";
    const avail = main.clientWidth;
    const needed = main.scrollWidth;
    if (avail > 0 && needed > avail + 0.5) {
      const scale = Math.max(0.62, (avail / needed) * 0.985);
      const tSize = parseFloat(getComputedStyle(tithi).fontSize);
      const dSize = parseFloat(getComputedStyle(date).fontSize);
      tithi.style.fontSize = (tSize * scale).toFixed(2) + "px";
      date.style.fontSize = (dSize * scale).toFixed(2) + "px";
    }
  });
}

let notifFitTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(notifFitTimer);
  notifFitTimer = setTimeout(fitNotifCardLines, 120);
});
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => fitNotifCardLines());
}

let activeDetailIdx = -1;

function detailLineageCellHtml(row) {
  const r = row || {};
  const name = r.name ? esc(r.name) : "-";
  const gotra = r.gotra ? esc(r.gotra) : "-";
  return `<div class="lineage-cell">
    <span class="lineage-rel">${esc(r.label || r.relation || "")}</span>
    <span class="lineage-name">${name}</span>
    <span class="lineage-gotra">${gotra}</span>
  </div>`;
}

function detailLineageRowsHtml(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const pairs = [];
  for (let i = 0; i < list.length; i += 2) pairs.push([list[i], list[i + 1] || null]);
  return `<div class="lineage-rows">${pairs.map(([left, right]) => `<div class="lineage-row">
    ${detailLineageCellHtml(left)}
    ${right ? detailLineageCellHtml(right) : ""}
  </div>`).join("")}</div>`;
}

function detailDefaultGotraForRelation(relation, view) {
  const rel = String(relation || "").trim();
  const pitri = new Set([
    "पिता", "माता", "प्रपिता", "प्रमाता", "बृद्ध प्रपिता", "बृद्ध प्रमाता",
    "ज्येष्ठ पिता", "मध्यम पिता", "कनिष्ठ पिता", "भाइ १", "भाइ २",
    "बहिनी १", "बहिनी २", "पिताकी बहिनी", "दाजु", "दिदी", "भाइ", "बहिनी"
  ]);
  const matri = new Set([
    "मातामह", "मातामही", "प्रमातामह", "प्रमातामही", "बृद्ध मातामह", "बृद्ध मातामही",
    "मामा/मातुल", "आमाकी बहिनी"
  ]);
  if (pitri.has(rel)) return view.pitriGotra || "";
  if (matri.has(rel)) return view.matriGotra || "";
  return "";
}

function detailExtraRowsHtml(rows, view) {
  const list = Array.isArray(rows) ? rows.filter(r => r && r.name) : [];
  if (!list.length) return "";
  return `<section class="detail-extra-section" id="detailExtraRelationsSection">
    <div class="detail-extra-list">${list.map(r => {
      const gotra = r.gotra || detailDefaultGotraForRelation(r.relation, view) || "-";
      return `<div class="detail-extra-row">
        <span class="detail-extra-rel">${esc(r.relation)}</span>
        <span class="detail-extra-person">
          <strong class="detail-extra-name">${esc(r.name)}</strong>
          <span class="detail-extra-gotra">${esc(gotra)}</span>
        </span>
      </div>`;
    }).join("")}</div>
  </section>`;
}

function detailTithiValueHtml(info) {
  if (!info) return `<span class="detail-tithi-empty">-</span>`;
  const pt = info.pt;
  const tithiLabel = pt && pt.ok ? pt.label : (info.raw || "");
  let whenHtml = "";
  if (info.up && info.up.day && info.up.day.bs) {
    const up = info.up;
    const bs = up.day.bs;
    const dateStr = `${dig(up.year)} ${bs.monthName} ${dig(bs.gate)}, ${P.WEEK[up.day.wd]}`;
    whenHtml = `<span class="detail-tithi-date">${esc(dateStr)}${up.daysLeft === 0 ? " (आज)" : ` (${dig(up.daysLeft)} दिन बाँकी)`}</span>`;
  } else if (pt && !pt.ok) {
    whenHtml = `<span class="detail-tithi-warn">अपूर्ण (${esc(pt.reason || "?")})</span>`;
  }
  return `<span class="detail-tithi-main"><strong>${esc(tithiLabel)}</strong></span>${whenHtml}`;
}

function detailTithiSectionHtml(tithiInfos) {
  const list = Array.isArray(tithiInfos) ? tithiInfos : [];
  const isPita = info => /^पिता(?:\s*\(| तिथि|$)/u.test(info.rel || "");
  const isMata = info => /^माता(?:\s*\(| तिथि|$)/u.test(info.rel || "");
  const pita = list.find(isPita) || null;
  const mata = list.find(isMata) || null;
  const others = list.filter(info => !isPita(info) && !isMata(info));
  const othersHtml = others.length
    ? others.map(info => `<div class="detail-other-tithi">
        <span class="detail-other-tithi-rel">${esc(info.rel || "अन्य तिथि")}</span>
        <span class="detail-other-tithi-val">${detailTithiValueHtml(info)}</span>
      </div>`).join("")
    : `<span class="detail-tithi-empty">-</span>`;
  return `<section class="detail-tithi-section detail-tithi-simple" id="detailTithiSection">
    <div class="simple-tithi-row">
      <span class="simple-tithi-label">पिता तिथि</span>
      <div class="simple-tithi-val">${detailTithiValueHtml(pita)}</div>
    </div>
    <div class="simple-tithi-row">
      <span class="simple-tithi-label">माता तिथि</span>
      <div class="simple-tithi-val">${detailTithiValueHtml(mata)}</div>
    </div>
    <div class="simple-tithi-row">
      <span class="simple-tithi-label">अन्य तिथि</span>
      <div class="simple-tithi-val">${othersHtml}</div>
    </div>
  </section>`;
}

function detailTithiShortName(no) {
  if (!no) return "";
  if (no === 30) return "औंसी";
  if (no === 15) return "पूर्णिमा";
  return P.TITHI[no - 1] || "";
}

function shortTithiRelLabel(rel) {
  let s = String(rel || "").trim();
  const paren = s.indexOf("(");
  if (paren > 0) s = s.slice(0, paren).trim();
  s = s.replace(/\s*तिथि$/u, "").trim();
  return s || "तिथि";
}

function detailPanchangForUp(up, parsedTithi) {
  if (!up || !up.day) return null;
  const day = up.day;
  const pos = P.planetaryPositions(day.sr);
  const sunRashi = P.RASHI[Math.floor(pos.sun / 30)] || "";
  const moonRashi = P.RASHI[Math.floor(pos.moon / 30)] || "";
  const guruRashi = P.RASHI[Math.floor(pos.jupiter / 30)] || "";
  // श्राद्ध गरिने तिथि नै देखाउने (क्षय तिथिमा सूर्योदयको भिन्न तिथि भए पनि संकल्पको तिथि यही हो)
  const t0 = day.tithis && day.tithis[0];
  const tithiNo = parsedTithi && parsedTithi.ok && parsedTithi.dispNo
    ? parsedTithi.dispNo
    : (t0 ? t0.dispNo : null);
  const tithiName = detailTithiShortName(tithiNo);
  const prefix = up.isAdhika ? "अधिक" : (up.isShukla && up.prefix === "शुद्ध" ? "शुद्ध" : "");
  const masa = `${prefix ? prefix + " " : ""}${P.LUNAR_MONTH[up.lunarIdx] || ""}`;
  const paksha = up.isShukla ? "शुक्लपक्ष" : "कृष्णपक्ष";
  const bara = P.WEEK[day.wd] || "";
  const fields = [
    ["सम्वत्सर", up.samvatsara || ""],
    ["अयन", up.ayana || ""],
    ["ऋतु", up.ritu || ""],
    ["मास", masa],
    ["पक्ष", paksha],
    ["तिथि", tithiName],
    ["बार", bara],
    ["सूर्य राशि", sunRashi],
    ["चन्द्रमा राशि", moonRashi],
    ["गुरु राशि", guruRashi]
  ];
  return { fields };
}

function detailPanchangCardHtml(info, o) {
  o = o || {};
  const tagsInfo = (o.todayInfos && o.todayInfos.length) ? o.todayInfos : [info];
  const tagHtml = tagsInfo.map(x => `<span class="rel-tag">${esc(x.tabLabel || shortTithiRelLabel(x.rel))}</span>`).join(" ");
  const label = info && info.pt && info.pt.ok ? info.pt.label : (info ? info.raw : "");
  if (!info || !info.panchang) {
    const reason = info && info.pt && !info.pt.ok && info.pt.reason ? ` (${esc(info.pt.reason)})` : "";
    return `<div class="detail-panchang-card is-empty">
      <div class="detail-panchang-meta">${tagHtml} <strong class="detail-panchang-tithi">${esc(label)}</strong></div>
      <div class="detail-panchang-hint">यो तिथिको श्राद्ध मिति तथा पञ्चाङ्ग गणना गर्न सकिएन${reason}।</div>
    </div>`;
  }
  const up = info.up;
  const day = up.day;
  const bs = day.bs;
  const dateStr = bs
    ? `${dig(up.year)} ${bs.monthName} ${dig(bs.gate)}, ${P.WEEK[day.wd]}`
    : `${dig(day.y)}-${dig(day.m)}-${dig(day.d)}`;
  const fieldsHtml = info.panchang.fields
    .map(([k, v]) => `<span class="pchang-field"><span class="pchang-k">${esc(k)}:</span> ${esc(v)}</span>`)
    .join('<span class="pchang-sep">, </span>');
  return `<div class="detail-panchang-card">
    <div class="detail-panchang-meta">
      ${tagHtml}
      <strong class="detail-panchang-tithi">${esc(label)}</strong>
      ${o.today ? `<span class="days-pill urgent">आज</span>` : ""}
      <span class="detail-panchang-date">श्राद्ध दिन: ${esc(dateStr)}</span>
    </div>
    <div class="detail-panchang-line">${fieldsHtml}</div>
  </div>`;
}

function detailPanchangTopHtml(tithiInfos, opts) {
  if (!tithiInfos.length) return "";
  const source = opts && opts.source;
  if (source === "notification") {
    let info = null;
    if (opts && (opts.rel != null || opts.raw != null)) {
      info = tithiInfos.find(x => x.rel === opts.rel && x.raw === opts.raw) || null;
    }
    if (!info) info = tithiInfos[0];
    return `<section class="detail-panchang" id="detailPanchangSection" aria-label="श्राद्ध पञ्चाङ्ग">
      <h3 class="detail-block-title">श्राद्ध दिनको पञ्चाङ्ग</h3>
      ${detailPanchangCardHtml(info, { today: !!(info.up && info.up.daysLeft === 0) })}
    </section>`;
  }
  const todays = tithiInfos.filter(x => x.up && x.up.daysLeft === 0 && x.panchang);
  if (todays.length) {
    return `<section class="detail-panchang" id="detailPanchangSection" aria-label="आजको श्राद्ध पञ्चाङ्ग">
      <h3 class="detail-block-title">आजको श्राद्ध पञ्चाङ्ग</h3>
      ${detailPanchangCardHtml(todays[0], { today: true, todayInfos: todays })}
    </section>`;
  }
  return `<section class="detail-panchang" id="detailPanchangSection" aria-label="श्राद्ध पञ्चाङ्ग">
    <h3 class="detail-block-title">श्राद्ध दिनको पञ्चाङ्ग</h3>
    <div class="detail-panchang-tabs" role="tablist" aria-label="तिथि छान्नुहोस्">
      ${tithiInfos.map((info, i) => `<button type="button" class="detail-pchang-tab" role="tab" aria-selected="false" data-pchang-idx="${i}">${esc(info.tabLabel || shortTithiRelLabel(info.rel))}</button>`).join("")}
    </div>
    <div class="detail-pchang-panel" id="detailPanchangPanel" role="tabpanel">
      <div class="detail-panchang-hint">माथिको बटनबाट तिथि छान्दा त्यसको श्राद्ध दिनको पञ्चाङ्ग देखिनेछ।</div>
    </div>
  </section>`;
}

function openYajmanDetailModal(idx, opts) {
  const entry = yajmanList[idx];
  if (!entry || !detailModalEl) return;
  opts = opts || {};
  activeDetailIdx = idx;
  syncAppViewport();
  const view = FAM ? FAM.buildFamilyView(entry) : {
    name: entry["नाम"] || "नाम नभएको",
    gotra: entry["गोत्र१"] || "",
    phone: entry["मोबाईल नम्बर"] || "",
    address: entry["ठेगाना"] || "",
    pitriGotra: entry["गोत्र१"] || "",
    matriGotra: entry["गोत्र२"] || "",
    pitriRows: [],
    matriRows: [],
    extraRows: [],
    notes: entry["अन्य"] || ""
  };
  if (detailModalTitle) {
    detailModalTitle.textContent = view.gotra ? `${view.name} — ${view.gotra}` : view.name;
  }

  const today = new Date();
  const tithis = extractEntryTithis(entry);
  const tithiInfos = tithis.map(it => {
    const pt = P.parseTithiText(it.raw);
    const up = pt.ok ? P.nextUpcomingShraddha(pt, today) : null;
    const panchang = up ? detailPanchangForUp(up, pt) : null;
    return { ...it, pt, up, panchang };
  });
  const relCounts = {};
  tithiInfos.forEach(info => {
    info.shortRel = shortTithiRelLabel(info.rel);
    relCounts[info.shortRel] = (relCounts[info.shortRel] || 0) + 1;
  });
  tithiInfos.forEach(info => {
    info.tabLabel = info.shortRel;
    if (relCounts[info.shortRel] > 1 && info.pt && info.pt.ok) {
      info.tabLabel = `${info.shortRel} (${detailTithiShortName(info.pt.dispNo)})`;
    }
  });
  const panchangTopHtml = detailPanchangTopHtml(tithiInfos, opts);

  detailModalBody.innerHTML = `
    ${panchangTopHtml}

    <header class="detail-hero">
      <div class="detail-hero-line detail-hero-id">
        <h2 class="detail-name">${esc(view.name)}</h2>
        <span class="detail-gotra">${esc(view.gotra || "-")}</span>
      </div>
      <div class="detail-hero-line detail-hero-contact">
        <span class="detail-contact-item"><span class="detail-contact-label">फोन</span><strong>${view.phone ? esc(dig(view.phone)) : "-"}</strong></span>
        <span class="detail-contact-item"><span class="detail-contact-label">ठेगाना</span><strong>${view.address ? esc(dig(view.address)) : "-"}</strong></span>
      </div>
    </header>

    <div class="detail-body-inner">
      ${detailTithiSectionHtml(tithiInfos)}

      <section class="lineage-section lineage-pitri" id="detailPitriSection">
        <h3 class="lineage-title">पितृ</h3>
        ${detailLineageRowsHtml(view.pitriRows)}
      </section>

      <section class="lineage-section lineage-matri" id="detailMatriSection">
        <h3 class="lineage-title">मातृ</h3>
        ${detailLineageRowsHtml(view.matriRows)}
      </section>

      ${detailExtraRowsHtml(view.extraRows, view)}
      ${view.notes ? `<div class="detail-note">${esc(dig(view.notes))}</div>` : ""}
    </div>
  `;
  detailModalEl.hidden = false;
  document.body.classList.add("modal-open");

  // सबै यजमान बाट खोल्दा (आज कुनै तिथि नपरेको अवस्थामा) तिथि-बटन क्लिक गरेपछि त्यसको पञ्चाङ्ग देखाउने
  detailModalBody.querySelectorAll(".detail-pchang-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      const idxTab = +btn.dataset.pchangIdx;
      const chosen = tithiInfos[idxTab];
      if (!chosen) return;
      detailModalBody.querySelectorAll(".detail-pchang-tab").forEach(b => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      const panel = detailModalBody.querySelector("#detailPanchangPanel");
      if (panel) {
        panel.innerHTML = detailPanchangCardHtml(chosen, {
          today: !!(chosen.up && chosen.up.daysLeft === 0)
        });
      }
    });
  });

  detailModalEl.scrollTop = 0;
  const sheet = detailModalEl.querySelector(".detail-sheet");
  if (sheet) sheet.scrollTop = 0;
}

function closeDetailModal() {
  if (detailModalEl) detailModalEl.hidden = true;
  document.body.classList.remove("modal-open");
}

function relationOptionList() {
  if (FAM && Array.isArray(FAM.RELATION_OPTIONS) && FAM.RELATION_OPTIONS.length) return FAM.RELATION_OPTIONS;
  return ["पिता", "माता", "प्रपिता", "प्रमाता", "बृद्ध प्रपिता", "बृद्ध प्रमाता", "मातामह", "मातामही", "अन्य"];
}

function relationSelectOptionsHtml(selectedVal) {
  const opts = relationOptionList();
  const val = String(selectedVal || "");
  const known = opts.includes(val);
  const effective = val ? (known ? val : "अन्य") : "";
  const out = [`<option value="">नाता छान्नुहोस्</option>`];
  for (const o of opts) {
    out.push(`<option value="${esc(o)}"${o === effective ? " selected" : ""}>${esc(o)}</option>`);
  }
  return out.join("");
}

function refreshGotraDatalist() {
  if (!gotraOptionsDatalist) return;
  const set = new Set();
  const add = v => { const s = String(v || "").trim(); if (s) set.add(s); };
  if (Array.isArray(yajmanList)) {
    yajmanList.forEach(e => { add(e["गोत्र१"]); add(e["गोत्र२"]); });
    if (FAM && FAM.getRelationRows) {
      yajmanList.forEach(e => FAM.getRelationRows(e).forEach(r => add(r.gotra)));
    }
  }
  if (Array.isArray(gotraList)) {
    gotraList.forEach(g => {
      const name = String((g && g["गोत्र"]) || "").trim();
      if (!name) return;
      add(name);
      add(`${name} गोत्र`);
    });
  }
  gotraOptionsDatalist.innerHTML = [...set]
    .sort((a, b) => a.localeCompare(b, "hi"))
    .map(v => `<option value="${esc(v)}"></option>`)
    .join("");
}

function addRelationRow(data, afterRow) {
  if (!relationRowsContainer) return null;
  data = data || {};
  const rawRel = String(data.relation || "").trim();
  const opts = relationOptionList();
  const known = opts.includes(rawRel);
  const selected = rawRel ? (known ? rawRel : "अन्य") : "";
  const customVal = rawRel && !known ? rawRel : "";
  const nameVal = String(data.name || "");
  const gotraVal = String(data.gotra || "");
  const row = document.createElement("div");
  row.className = "relation-edit-row";
  row.innerHTML = `
    <div class="re-fields">
      <div class="re-rel-wrap">
        <select class="re-rel" aria-label="नाता">${relationSelectOptionsHtml(selected)}</select>
        <input type="text" class="re-rel-custom" value="${esc(customVal)}" placeholder="नाता लेख्नुहोस्" aria-label="अन्य नाता" autocomplete="off"${selected === "अन्य" ? "" : " hidden"}>
      </div>
      <input type="text" class="re-name" value="${esc(nameVal)}" placeholder="नाम" aria-label="नाम" autocomplete="off">
      <input type="text" class="re-gotra" value="${esc(gotraVal)}" list="gotraOptions" placeholder="गोत्र" aria-label="गोत्र" autocomplete="off">
    </div>
    <div class="re-actions">
      <button type="button" class="btn-mini re-up" title="माथि सार्नुहोस्" aria-label="माथि सार्नुहोस्">↑</button>
      <button type="button" class="btn-mini re-down" title="तल सार्नुहोस्" aria-label="तल सार्नुहोस्">↓</button>
      <button type="button" class="btn-mini btn-danger re-rm" title="यो बक्स हटाउनुहोस्" aria-label="यो बक्स हटाउनुहोस्">✕</button>
    </div>
    <button type="button" class="re-insert" title="यसैको तल नयाँ बक्स थप्नुहोस्" aria-label="यसैको तल नयाँ बक्स थप्नुहोस्">+</button>
  `;
  const relSel = row.querySelector(".re-rel");
  const customIn = row.querySelector(".re-rel-custom");
  relSel.addEventListener("change", () => {
    const isOther = relSel.value === "अन्य";
    customIn.hidden = !isOther;
    if (isOther) customIn.focus();
  });
  row.querySelector(".re-rm").addEventListener("click", () => row.remove());
  row.querySelector(".re-insert").addEventListener("click", () => {
    let rel = relSel.value;
    if (rel === "अन्य") rel = customIn.value.trim() || "अन्य";
    const nr = addRelationRow(rel ? { relation: rel, name: "", gotra: "" } : null, row);
    if (nr) {
      const target = rel ? nr.querySelector(".re-name") : nr.querySelector(".re-rel");
      if (target) target.focus();
    }
  });
  row.querySelector(".re-up").addEventListener("click", () => {
    const prev = row.previousElementSibling;
    if (prev) relationRowsContainer.insertBefore(row, prev);
  });
  row.querySelector(".re-down").addEventListener("click", () => {
    const next = row.nextElementSibling;
    if (next) relationRowsContainer.insertBefore(next, row);
  });
  if (afterRow && afterRow.parentNode === relationRowsContainer) {
    relationRowsContainer.insertBefore(row, afterRow.nextElementSibling);
  } else {
    relationRowsContainer.appendChild(row);
  }
  return row;
}

function fillRelationRows(entry) {
  if (!relationRowsContainer) return;
  relationRowsContainer.innerHTML = "";
  if (!entry) return;
  const rows = (FAM && FAM.getRelationRows) ? FAM.getRelationRows(entry) : [];
  for (const r of rows) addRelationRow(r);
}

function collectRelationRows() {
  const rows = [];
  if (!relationRowsContainer) return rows;
  relationRowsContainer.querySelectorAll(".relation-edit-row").forEach(row => {
    const relSel = row.querySelector(".re-rel");
    const customIn = row.querySelector(".re-rel-custom");
    const nameIn = row.querySelector(".re-name");
    const gotraIn = row.querySelector(".re-gotra");
    let relation = relSel ? relSel.value : "";
    if (relation === "अन्य" && customIn) relation = customIn.value.trim() || "अन्य";
    relation = relation.trim();
    const name = nameIn ? nameIn.value.trim() : "";
    const gotra = gotraIn ? gotraIn.value.trim() : "";
    if (!relation) return;
    if (relation === "अन्य" && !name && !gotra) return;
    rows.push({ relation, name, gotra });
  });
  return rows;
}

function tithiRelationGroups() {
  if (FAM && Array.isArray(FAM.TITHI_RELATION_GROUPS)) return FAM.TITHI_RELATION_GROUPS;
  return [{ label: "तिथि", options: ["पिता तिथि", "माता तिथि", "पति तिथि", "पत्नी तिथि", "हजुरबुवा", "हजुरआमा", "अन्य"] }];
}

function allTithiRelations() {
  return tithiRelationGroups().reduce((all, group) => all.concat(group.options), []);
}

function tithiRelOptionsHtml(relVal) {
  const groups = tithiRelationGroups();
  const all = allTithiRelations();
  const effective = relVal || "पिता तिथि";
  const selected = all.includes(effective) ? effective : "अन्य";
  return groups.map(group => `<optgroup label="${esc(group.label)}">${group.options.map(r => `<option value="${esc(r)}"${r === selected ? " selected" : ""}>${esc(r)}</option>`).join("")}</optgroup>`).join("");
}

function addTithiEditorRow(relVal, rawVal) {
  const row = document.createElement("div");
  row.className = "tithi-edit-row";
  const parsed = P.parseTithiText(rawVal || "");
  const mOptions = `<option value="">महिना</option>` + P.LUNAR_MONTH.map((m, i) => `<option value="${i}"${parsed.ok && parsed.lunarIdx === i ? " selected" : ""}>${m}</option>`).join("");
  const pOptions = `<option value="">पक्ष</option><option value="S"${parsed.ok && parsed.isShukla ? " selected" : ""}>शुक्ल</option><option value="K"${parsed.ok && parsed.isShukla === false ? " selected" : ""}>कृष्ण</option>`;
  const tList = P.TITHI.slice(0, 14).map((t, i) => [i + 1, t]).concat([[15, "पूर्णिमा"], [30, "औंसी"]]);
  const tOptions = `<option value="">तिथि</option>` + tList.map(([no, nm]) => `<option value="${no}"${parsed.ok && parsed.dispNo === no ? " selected" : ""}>${nm}</option>`).join("");

  const relDefault = relVal || "पिता तिथि";
  const knownRel = allTithiRelations().includes(relDefault);
  const relCustom = knownRel ? "" : relDefault;

  row.innerHTML = `
    <select class="tr-rel" aria-label="कसको तिथि">${tithiRelOptionsHtml(relDefault)}</select>
    <select class="tr-m" aria-label="महिना">${mOptions}</select>
    <select class="tr-p" aria-label="पक्ष">${pOptions}</select>
    <select class="tr-t" aria-label="तिथि">${tOptions}</select>
    <input type="text" class="tr-raw" value="${esc(rawVal || "")}" placeholder="वा सिधै लेख्नुहोस् (माघ कृष्ण पञ्चमी)">
    <button type="button" class="btn-mini btn-danger tr-rm" title="हटाउनुहोस्" aria-label="यो तिथि हटाउनुहोस्">✕</button>
    <input type="text" class="tr-rel-custom" value="${esc(relCustom)}" placeholder="सम्बन्धको नाम लेख्नुहोस् (जस्तै: भान्जा तिथि)" aria-label="अन्य सम्बन्ध"${relCustom ? "" : " hidden"}>
  `;
  const relSel = row.querySelector(".tr-rel");
  const relCustomIn = row.querySelector(".tr-rel-custom");
  const mSel = row.querySelector(".tr-m");
  const pSel = row.querySelector(".tr-p");
  const tSel = row.querySelector(".tr-t");
  const rawIn = row.querySelector(".tr-raw");

  relSel.addEventListener("change", () => {
    const isOther = relSel.value === "अन्य";
    relCustomIn.hidden = !isOther;
    if (isOther) relCustomIn.focus();
  });

  const syncFromDropdowns = () => {
    if (mSel.value !== "" && pSel.value !== "" && tSel.value !== "") {
      const mName = P.LUNAR_MONTH[+mSel.value];
      const pName = pSel.value === "S" ? "शुक्ल" : "कृष्ण";
      const tNo = +tSel.value;
      const tName = tNo === 30 ? "औंसी" : (tNo === 15 ? "पूर्णिमा" : P.TITHI[tNo - 1]);
      rawIn.value = `${mName} ${pName} ${tName}`;
    }
  };
  mSel.addEventListener("change", syncFromDropdowns);
  pSel.addEventListener("change", syncFromDropdowns);
  tSel.addEventListener("change", syncFromDropdowns);
  row.querySelector(".tr-rm").addEventListener("click", () => row.remove());
  tithiRowsContainer.appendChild(row);
}

function openYajmanModal(idx) {
  editIndexEl.value = String(idx);
  tithiRowsContainer.innerHTML = "";
  refreshGotraDatalist();
  if (idx >= 0 && yajmanList[idx]) {
    const e = yajmanList[idx];
    modalTitle.textContent = "यजमान विवरण सम्पादन";
    fName.value = e["नाम"] || "";
    fGotra1.value = e["गोत्र१"] || "";
    fMobile.value = e["मोबाईल नम्बर"] || "";
    fAddress.value = e["ठेगाना"] || "";
    fGotra2.value = e["गोत्र२"] || "";
    fillRelationRows(e);
    fAnya.value = e["अन्य"] || "";

    if (e["पिता तिथि"]) addTithiEditorRow(/पति/.test(e["पिता तिथि"]) ? "पति तिथि" : "पिता तिथि", e["पिता तिथि"]);
    if (e["माता तिथि"]) addTithiEditorRow("माता तिथि", e["माता तिथि"]);
    if (Array.isArray(e["अतिरिक्त तिथिहरू"])) {
      for (const ex of e["अतिरिक्त तिथिहरू"]) addTithiEditorRow(ex.label || "अन्य", ex.tithi || "");
    }
    if (!tithiRowsContainer.children.length) addTithiEditorRow("पिता तिथि", "");
    if (deleteModalBtn) deleteModalBtn.hidden = false;
  } else {
    modalTitle.textContent = "नयाँ यजमान थप्नुहोस्";
    yajmanForm.reset();
    editIndexEl.value = "-1";
    if (fAddress) fAddress.value = "";
    fillRelationRows(null);
    addTithiEditorRow("पिता तिथि", "");
    if (deleteModalBtn) deleteModalBtn.hidden = true;
  }
  syncAppViewport();
  modalEl.hidden = false;
  document.body.classList.add("modal-open");
  const dialog = modalEl.querySelector(".modal-dialog");
  if (dialog) dialog.scrollTop = 0;
  const dialogBody = modalEl.querySelector(".modal-body");
  if (dialogBody) dialogBody.scrollTop = 0;
}

function closeYajmanModal() {
  modalEl.hidden = true;
  document.body.classList.remove("modal-open");
}

function exportYajmanJson() {
  if (typeof Blob === "undefined" || typeof URL === "undefined") return;
  const blob = new Blob([JSON.stringify(yajmanList, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "yajman_entries.json";
  a.click();
  URL.revokeObjectURL(a.href);
}

// ================== ३. गोत्रावली खण्ड (Gotrawali) ==================
const GOTRA_STORAGE_KEY = "patro_gotra_v1";
let gotraList = [];
let gotraState = {
  searchGotra: "",
  searchThar: "",
  selectedIdx: -1,
  editIdx: -1,
  inputGotra: "",
  inputThar: ""
};

function loadGotras() {
  try {
    if (typeof localStorage !== "undefined") {
      const saved = localStorage.getItem(GOTRA_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch (_) {}
  return Array.isArray(window.INITIAL_GOTRA_ENTRIES)
    ? JSON.parse(JSON.stringify(window.INITIAL_GOTRA_ENTRIES))
    : [];
}

function saveGotras() {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(GOTRA_STORAGE_KEY, JSON.stringify(gotraList));
    }
  } catch (_) {}
  updateHubBadges();
}

function highlightText(text, query) {
  const safe = esc(text);
  const q = query.trim();
  if (!q) return safe;
  const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return safe.replace(new RegExp(`(${escapedQ})`, "gi"), `<mark class="hl">$1</mark>`);
}

function countYajmansForGotra(gotraName) {
  const tokens = gotraName.split(/[,/]/).map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!tokens.length) return 0;
  let count = 0;
  for (const y of yajmanList) {
    const g1 = (y["गोत्र१"] || "").toLowerCase();
    if (tokens.some(t => g1.includes(t))) count++;
  }
  return count;
}

function renderGotrawaliTab() {
  updateHubBadges();
  const qG = gotraState.searchGotra.trim().toLowerCase();
  const qT = gotraState.searchThar.trim().toLowerCase();

  const filtered = gotraList
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      const g = (item["गोत्र"] || "").toLowerCase();
      const t = (item["थर"] || "").toLowerCase();
      return (!qG || g.includes(qG)) && (!qT || t.includes(qT));
    });

  const isEditing = gotraState.editIdx >= 0;

  gotrawaliRoot.innerHTML = `<div class="yj-wrap">
    <div class="yj-stats">
      <div class="yj-stat"><div class="num">${dig(gotraList.length)}</div><div class="lbl">कुल गोत्र</div></div>
      <div class="yj-stat"><div class="num">${dig(filtered.length)}</div><div class="lbl">देखिएको सूची</div></div>
      <div class="yj-stat"><div class="num">${dig(yajmanList.length)}</div><div class="lbl">जम्मा यजमान</div></div>
    </div>

    <form id="gotraForm" class="gotra-form-card">
      <div class="gotra-form-grid">
        <label>गोत्र:
          <input type="text" id="gInputGotra" required value="${esc(gotraState.inputGotra)}" placeholder="गोत्र (उदा: अंगिरस)">
        </label>
        <label>थर:
          <input type="text" id="gInputThar" value="${esc(gotraState.inputThar)}" placeholder="थर (उदा: जोशी, सेढाई, शौनक)">
        </label>
      </div>
      <div style="display:flex;gap:8px">
        <button type="submit" class="btn-save-green">${isEditing ? "अपडेट गर्नुहोस्" : "सेभ गर्नुहोस्"}</button>
        ${isEditing ? `<button type="button" id="gCancelEditBtn" class="btn-ghost">रद्द गर्नुहोस्</button>` : ""}
      </div>
    </form>

    <div class="gotra-search-row">
      <label>गोत्र खोज्नुहोस्:
        <input type="search" id="gSearchGotra" value="${esc(gotraState.searchGotra)}" placeholder="गोत्र खोज्नुहोस्">
      </label>
      <label>थर खोज्नुहोस्:
        <input type="search" id="gSearchThar" value="${esc(gotraState.searchThar)}" placeholder="थर खोज्नुहोस्">
      </label>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" id="gImportBtn" class="btn-secondary">JSON आयात</button>
        <button type="button" id="gExportBtn" class="btn-ghost">JSON निर्यात</button>
        <button type="button" id="gResetBtn" class="btn-ghost">डिफल्ट लोड</button>
      </div>
    </div>

    <div class="notif-table-wrap">
      <table class="yj-table">
        <thead>
          <tr>
            <th style="width:54px">क्र.सं.</th>
            <th style="width:230px">गोत्र</th>
            <th>थर</th>
            <th style="width:110px">यजमान</th>
            <th style="width:165px">कार्य</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length
            ? filtered.map(({ item, idx }, rowNo) => {
                const yCount = countYajmansForGotra(item["गोत्र"] || "");
                const firstToken = (item["गोत्र"] || "").split(/[,/]/)[0].trim();
                const isSel = idx === gotraState.selectedIdx;
                return `<tr data-gidx="${idx}" class="js-gotra-row${isSel ? " selected-row" : ""}">
                  <td data-label="क्र.सं.">${dig(rowNo + 1)}</td>
                  <td data-label="गोत्र"><strong>${highlightText(item["गोत्र"] || "", gotraState.searchGotra)}</strong></td>
                  <td data-label="थर">${highlightText(item["थर"] || "", gotraState.searchThar)}</td>
                  <td data-label="यजमान">${yCount > 0
                    ? `<button type="button" class="thar-chip-link js-gotra-yajman" data-gotra="${esc(firstToken)}">${dig(yCount)} यजमान</button>`
                    : `<span class="rule-note">०</span>`}
                  </td>
                  <td data-label="कार्य">
                    <button type="button" class="btn-mini js-g-edit" data-idx="${idx}">सम्पादन</button>
                    <button type="button" class="btn-mini btn-danger js-g-del" data-idx="${idx}">हटाउनुहोस्</button>
                  </td>
                </tr>`;
              }).join("")
            : `<tr><td colspan="5" style="text-align:center;padding:18px">खोज अनुसार गोत्र वा थर भेटिएन।</td></tr>`}
        </tbody>
      </table>
    </div>

    <div class="gotra-bottom-actions">
      <button type="button" id="gBottomEditBtn" class="btn-edit-amber"${gotraState.selectedIdx < 0 ? " disabled" : ""}>सम्पादन</button>
      <button type="button" id="gBottomDelBtn" class="btn-del-red"${gotraState.selectedIdx < 0 ? " disabled" : ""}>हटाउनुहोस्</button>
    </div>
  </div>`;

  const gInG = document.getElementById("gInputGotra");
  const gInT = document.getElementById("gInputThar");
  gInG.addEventListener("input", e => { gotraState.inputGotra = e.target.value; });
  gInT.addEventListener("input", e => { gotraState.inputThar = e.target.value; });

  document.getElementById("gotraForm").addEventListener("submit", e => {
    e.preventDefault();
    const gVal = gInG.value.trim();
    const tVal = gInT.value.trim();
    if (!gVal) return;
    if (gotraState.editIdx >= 0 && gotraList[gotraState.editIdx]) {
      gotraList[gotraState.editIdx] = { "गोत्र": gVal, "थर": tVal };
      gotraState.editIdx = -1;
    } else {
      gotraList.push({ "गोत्र": gVal, "थर": tVal });
    }
    gotraState.inputGotra = "";
    gotraState.inputThar = "";
    saveGotras();
    renderGotrawaliTab();
  });

  const cancelBtn = document.getElementById("gCancelEditBtn");
  if (cancelBtn) {
    cancelBtn.addEventListener("click", () => {
      gotraState.editIdx = -1;
      gotraState.inputGotra = "";
      gotraState.inputThar = "";
      renderGotrawaliTab();
    });
  }

  document.getElementById("gSearchGotra").addEventListener("input", e => {
    const pos = e.target.selectionStart;
    gotraState.searchGotra = e.target.value;
    renderGotrawaliTab();
    const el = document.getElementById("gSearchGotra");
    if (el) { el.focus(); el.setSelectionRange(pos, pos); }
  });
  document.getElementById("gSearchThar").addEventListener("input", e => {
    const pos = e.target.selectionStart;
    gotraState.searchThar = e.target.value;
    renderGotrawaliTab();
    const el = document.getElementById("gSearchThar");
    if (el) { el.focus(); el.setSelectionRange(pos, pos); }
  });

  document.getElementById("gImportBtn").addEventListener("click", () => gotraImportInput.click());
  document.getElementById("gExportBtn").addEventListener("click", () => {
    if (typeof Blob === "undefined" || typeof URL === "undefined") return;
    const blob = new Blob([JSON.stringify(gotraList, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gotra_data.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  document.getElementById("gResetBtn").addEventListener("click", () => {
    if (Array.isArray(window.INITIAL_GOTRA_ENTRIES)) {
      gotraList = JSON.parse(JSON.stringify(window.INITIAL_GOTRA_ENTRIES));
      gotraState.selectedIdx = -1;
      gotraState.editIdx = -1;
      saveGotras();
      renderGotrawaliTab();
    }
  });

  const startEditGotra = idx => {
    if (!gotraList[idx]) return;
    gotraState.editIdx = idx;
    gotraState.selectedIdx = idx;
    gotraState.inputGotra = gotraList[idx]["गोत्र"] || "";
    gotraState.inputThar = gotraList[idx]["थर"] || "";
    renderGotrawaliTab();
    const el = document.getElementById("gInputGotra");
    if (el) el.focus();
  };
  const deleteGotra = idx => {
    if (!gotraList[idx]) return;
    gotraList.splice(idx, 1);
    if (gotraState.selectedIdx === idx) gotraState.selectedIdx = -1;
    if (gotraState.editIdx === idx) { gotraState.editIdx = -1; gotraState.inputGotra = ""; gotraState.inputThar = ""; }
    saveGotras();
    renderGotrawaliTab();
  };

  gotrawaliRoot.querySelectorAll(".js-gotra-row").forEach(tr => {
    tr.addEventListener("click", e => {
      if (e.target.closest("button")) return;
      gotraState.selectedIdx = +tr.dataset.gidx;
      renderGotrawaliTab();
    });
  });
  gotrawaliRoot.querySelectorAll(".js-g-edit").forEach(b => b.addEventListener("click", () => startEditGotra(+b.dataset.idx)));
  gotrawaliRoot.querySelectorAll(".js-g-del").forEach(b => b.addEventListener("click", () => deleteGotra(+b.dataset.idx)));
  document.getElementById("gBottomEditBtn").addEventListener("click", () => startEditGotra(gotraState.selectedIdx));
  document.getElementById("gBottomDelBtn").addEventListener("click", () => deleteGotra(gotraState.selectedIdx));
  gotrawaliRoot.querySelectorAll(".js-gotra-yajman").forEach(b => {
    b.addEventListener("click", () => {
      yajmanState.subtab = "all";
      yajmanState.gotra = b.dataset.gotra;
      switchTab("yajman");
    });
  });
}

// ================== ४. कर्मकाण्ड खण्ड ==================
function renderKarmakandPlaceholder() {
  karmakandRoot.innerHTML = `<div class="placeholder-box">
    <h2>📜 कर्मकाण्ड (Karmakand)</h2>
    <p>यो खण्ड आगामी चरणमा पात्रो, यजमान र गोत्रावलीसँग सिधै जोडेर तयार गरिनेछ (सङ्कल्प वाक्य, श्राद्ध/तर्पण विधि, गोत्र-प्रवर उच्चारण र दिन-मुहूर्त)।</p>
  </div>`;
}

// ================== ५. ट्याब र इभेन्टहरू ==================
function switchTab(tabName) {
  tabBtns.forEach(b => {
    const active = b.dataset.tab === tabName;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", active ? "true" : "false");
  });
  Object.entries(tabPanels).forEach(([k, el]) => {
    el.hidden = k !== tabName;
    el.classList.toggle("active", k === tabName);
  });
  if (tabName === "yajman") renderYajmanTab();
  else if (tabName === "gotrawali") renderGotrawaliTab();
  else if (tabName === "karmakand") renderKarmakandPlaceholder();
}

tabBtns.forEach(b => b.addEventListener("click", () => switchTab(b.dataset.tab)));

viewEl.addEventListener("change", () => {
  highlightJD = null;
  const t = findTodayTarget();
  if (+yEl.value === t.year) populatePeriodSelect(viewEl.value === "himal" ? t.pakshaIdx : t.monthIdx);
  else populatePeriodSelect(0);
  renderPatro();
});
yEl.addEventListener("change", () => { highlightJD = null; populatePeriodSelect(0); renderPatro(); });
mEl.addEventListener("change", () => { highlightJD = null; renderPatro(); });
prevBtn.addEventListener("click", () => stepPeriod(-1));
nextBtn.addEventListener("click", () => stepPeriod(1));
todayBtn.addEventListener("click", goToday);
printBtn.addEventListener("click", () => window.print());

addTithiRowBtn.addEventListener("click", () => addTithiEditorRow("अन्य", ""));
if (addRelationRowBtn) {
  addRelationRowBtn.addEventListener("click", () => {
    const row = addRelationRow(null);
    if (row) {
      const sel = row.querySelector(".re-rel");
      if (sel) sel.focus();
    }
  });
}
closeModalBtn.addEventListener("click", closeYajmanModal);
cancelModalBtn.addEventListener("click", closeYajmanModal);
modalEl.addEventListener("click", e => { if (e.target === modalEl) closeYajmanModal(); });
if (deleteModalBtn) {
  deleteModalBtn.addEventListener("click", () => {
    const idx = +editIndexEl.value;
    if (idx >= 0 && idx < yajmanList.length) {
      yajmanList.splice(idx, 1);
      saveYajmans();
      closeYajmanModal();
      renderYajmanTab();
    }
  });
}
if (closeDetailBtn) closeDetailBtn.addEventListener("click", closeDetailModal);
if (detailCloseBtn) detailCloseBtn.addEventListener("click", closeDetailModal);
if (detailModalEl) detailModalEl.addEventListener("click", e => { if (e.target === detailModalEl) closeDetailModal(); });
if (detailEditBtn) {
  detailEditBtn.addEventListener("click", () => {
    const idx = activeDetailIdx;
    closeDetailModal();
    if (idx >= 0) openYajmanModal(idx);
  });
}
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (modalEl && !modalEl.hidden) closeYajmanModal();
    else if (detailModalEl && !detailModalEl.hidden) closeDetailModal();
  });
}

yajmanForm.addEventListener("submit", e => {
  e.preventDefault();
  const idx = +editIndexEl.value;
  const base = idx >= 0 && yajmanList[idx] ? { ...yajmanList[idx] } : {};
  base["नाम"] = fName.value.trim();
  base["गोत्र१"] = fGotra1.value.trim();
  base["मोबाईल नम्बर"] = fMobile.value.trim();
  base["ठेगाना"] = fAddress ? fAddress.value.trim() : "";
  base["गोत्र२"] = fGotra2.value.trim();
  const relationRows = collectRelationRows();
  if (FAM && Array.isArray(FAM.RELATION_FIELDS)) {
    for (const f of FAM.RELATION_FIELDS) delete base[f.key];
  }
  delete base["विशेष नाता"];
  base["नाता सूची"] = relationRows;
  base["अन्य"] = fAnya.value.trim();

  let pitaSet = false, mataSet = false;
  const extras = [];
  tithiRowsContainer.querySelectorAll(".tithi-edit-row").forEach(row => {
    let rel = row.querySelector(".tr-rel").value;
    const customRelIn = row.querySelector(".tr-rel-custom");
    if (rel === "अन्य" && customRelIn && customRelIn.value.trim()) {
      rel = customRelIn.value.trim();
    }
    const raw = row.querySelector(".tr-raw").value.trim();
    if (!raw) return;
    if (rel === "पिता तिथि" && !pitaSet) {
      base["पिता तिथि"] = raw;
      pitaSet = true;
    } else if (rel === "माता तिथि" && !mataSet) {
      base["माता तिथि"] = raw;
      mataSet = true;
    } else {
      // पति तिथि, पत्नी तिथि, हजुरबुवा/हजुरआमा, अन्य — लेबल सहित अतिरिक्त तिथिमा राख्ने
      // (पहिले "पति तिथि" पनि "पिता तिथि" मै पस्दा सम्बन्ध हराउने समस्या थियो)
      extras.push({ label: rel, tithi: raw });
    }
  });
  if (!pitaSet) base["पिता तिथि"] = "";
  if (!mataSet) base["माता तिथि"] = "";
  if (extras.length) base["अतिरिक्त तिथिहरू"] = extras;
  else delete base["अतिरिक्त तिथिहरू"];

  if (idx >= 0) yajmanList[idx] = base;
  else yajmanList.unshift(base);

  saveYajmans();
  closeYajmanModal();
  renderYajmanTab();
});

jsonImportInput.addEventListener("change", e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const arr = JSON.parse(String(reader.result));
      if (Array.isArray(arr)) { yajmanList = arr; saveYajmans(); renderYajmanTab(); }
    } catch (_) {}
  };
  reader.readAsText(file);
  jsonImportInput.value = "";
});

gotraImportInput.addEventListener("change", e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const arr = JSON.parse(String(reader.result));
      if (Array.isArray(arr)) { gotraList = arr; saveGotras(); renderGotrawaliTab(); }
    } catch (_) {}
  };
  reader.readAsText(file);
  gotraImportInput.value = "";
});

// ================== ५. ब्राउजर नोटिफिकेसन (३ दिन बाँकी दैनिक सूचना) ==================
const NOTIF_SENT_KEY = "patro_notif_sent_v1";

function loadNotifLog() {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(NOTIF_SENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    }
  } catch (_) {}
  return {};
}

function saveNotifLog(log) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(NOTIF_SENT_KEY, JSON.stringify(log));
    }
  } catch (_) {}
}

function dispatchDaily3DayNotifications() {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return 0;
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
  const { events } = computeNotifications(now);
  const dueEvents = events.filter(ev => ev.daysLeft >= 0 && ev.daysLeft <= 3);
  if (!dueEvents.length) return 0;

  const log = loadNotifLog();
  // पुराना मितिका लग सफा गर्ने (आजको मात्र राख्ने)
  const cleanLog = {};
  if (log[todayKey]) cleanLog[todayKey] = { ...log[todayKey] };
  else cleanLog[todayKey] = {};

  let sentCount = 0;
  for (const ev of dueEvents) {
    const evId = `${ev.name}::${ev.rel}::${ev.tithiLabel}`;
    if (cleanLog[todayKey][evId]) continue;

    const whenText = ev.daysLeft === 0
      ? "आज !"
      : (ev.daysLeft === 1 ? "भोलि (१ दिन बाँकी)" : `${dig(ev.daysLeft)} दिन बाँकी`);
    const bs = ev.day.bs;
    const bsStr = bs ? `${dig(ev.year)} ${bs.monthName} ${dig(bs.gate)} (${P.WEEK[ev.day.wd]})` : "";
    const title = `🙏 ${whenText} — ${ev.name}`;
    const body = `${ev.rel} · ${ev.tithiLabel}\nमिति: ${bsStr}`;

    try {
      const n = new Notification(title, {
        body,
        tag: `${todayKey}::${evId}`
      });
      n.onclick = () => {
        if (typeof window.focus === "function") window.focus();
        jumpToPatroDate(ev.year, ev.day.j);
      };
      cleanLog[todayKey][evId] = true;
      sentCount++;
    } catch (_) {}
  }

  saveNotifLog(cleanLog);
  return sentCount;
}

function syncNotifBanner() {
  if (!notifBanner) return;
  if (typeof Notification === "undefined" || Notification.permission !== "default") {
    notifBanner.hidden = true;
    return;
  }
  notifBanner.hidden = false;
}

function requestNotificationAccess() {
  if (typeof Notification === "undefined") return;
  try {
    const res = Notification.requestPermission();
    if (res && typeof res.then === "function") {
      res.then(perm => {
        syncNotifBanner();
        if (perm === "granted") dispatchDaily3DayNotifications();
      }).catch(() => syncNotifBanner());
    }
  } catch (_) {
    syncNotifBanner();
  }
}

function initNotifications() {
  if (typeof Notification === "undefined") return;
  if (Notification.permission === "granted") {
    syncNotifBanner();
    dispatchDaily3DayNotifications();
  } else if (Notification.permission === "default") {
    syncNotifBanner();
    requestNotificationAccess();
  } else {
    syncNotifBanner();
  }
}

if (allowNotifBtn) allowNotifBtn.addEventListener("click", requestNotificationAccess);
if (dismissNotifBtn) dismissNotifBtn.addEventListener("click", () => { if (notifBanner) notifBanner.hidden = true; });
if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) dispatchDaily3DayNotifications();
  });
}
if (typeof setInterval === "function") {
  setInterval(dispatchDaily3DayNotifications, 60 * 60 * 1000);
}

// सुरुवात (पात्रो पहिले खुला हुन्छ)
yajmanList = loadYajmans();
gotraList = loadGotras();
updateHubBadges();
goToday();
initNotifications();
})();
