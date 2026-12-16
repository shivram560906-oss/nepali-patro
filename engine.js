/* पञ्चाङ्ग इन्जिन — सूर्य सिद्धान्त गणित (कुनै बाहिरी मोडल/पुस्तकालय बिना)
   सबै गणना भगण, महायुगका दिन, मन्दोच्च र मन्दफलबाट। समय: नेपाल समय (UTC+5:45)। */
(function (root) {
  "use strict";
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const NPT = 5.75;                      // घण्टा
  const MAHAYUGA_DAYS = 1577917828;      // सूर्य सिद्धान्त
  const REV = { sun: 4320000, moon: 57753336, moonApogee: 488203 };
  const KALI_JD = 588465.5;              // कलियुग आरम्भ (उज्जैन मध्यरात्रि)
  const UJJAIN_LON = 75.7684;
  // सूर्य (ग्रन्थको मान): मन्दोच्च ७७°१७′; मन्दफल सम-पदमा १४°, ओज-पदमा १३°४०′ (बीचमा भुजज्याको अनुपातमा)
  const SUN_APOGEE = 77 + 17 / 60, SUN_EPI_EVEN = 14, SUN_EPI_ODD = 13 + 40 / 60;
  // चन्द्र: मन्दफल ३२° / ३१°४०′ (ग्रन्थ); चन्द्रोच्चको आरम्भ मान ८८°१७′ पात्रोको तिथि/नक्षत्रबाट मिलाइएको
  const MOON_APO_OFFSET = 88 + 17 / 60, MOON_EPI_EVEN = 32, MOON_EPI_ODD = 31 + 40 / 60;
  const epicycle = (even, odd, kendra) => (even - (even - odd) * Math.abs(Math.sin(kendra * D2R))) / 360;
  // काठमाडौं
  const LAT = 27.7172, LON = 85.1075, SUN_ALT = -0.5952, OBLIQUITY = 23.4655, AYAN_REF = 24.5132;   // सूर्योदय/सूर्यास्त: पात्रोको समयबाट मिलाइएका (अक्षांश काठमाडौं)

  const mod = (x, m) => ((x % m) + m) % m;
  const meanLong = (name, jd) => mod(REV[name] * (jd + UJJAIN_LON / 360 - KALI_JD) / MAHAYUGA_DAYS * 360, 360);

  function sunSidereal(jd) {
    const m = meanLong("sun", jd), kendra = m - SUN_APOGEE;
    return mod(m - R2D * Math.asin(epicycle(SUN_EPI_EVEN, SUN_EPI_ODD, kendra) * Math.sin(kendra * D2R)), 360);
  }
  function moonSidereal(jd) {
    const m = meanLong("moon", jd);
    const kendra = m - (meanLong("moonApogee", jd) + MOON_APO_OFFSET);
    return mod(m - R2D * Math.asin(epicycle(MOON_EPI_EVEN, MOON_EPI_ODD, kendra) * Math.sin(kendra * D2R)), 360);
  }
  const elongation = (jd) => mod(moonSidereal(jd) - sunSidereal(jd), 360);
  const yogaSum = (jd) => mod(moonSidereal(jd) + sunSidereal(jd), 360);

  // f(jd) लाई target अंशमा पुर्‍याउने क्षण (द्विभाजन)
  function solve(f, target, jd0, span) {
    let lo = jd0 - span, hi = jd0 + span;
    const g = (j) => mod(f(j) - target + 180, 360) - 180;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (g(mid) < 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // मिति ↔ जुलियन दिन
  function jd(y, m, d, hUT) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + (hUT || 0) / 24 + B - 1524.5;
  }
  function fromJD(j) {               // UT जुलियन दिन → {y,m,d,h}
    const z = Math.floor(j + 0.5), f = j + 0.5 - z;
    let a = z;
    if (z >= 2299161) { const al = Math.floor((z - 1867216.25) / 36524.25); a = z + 1 + al - Math.floor(al / 4); }
    const b = a + 1524, c = Math.floor((b - 122.1) / 365.25), d = Math.floor(365.25 * c), e = Math.floor((b - d) / 30.6001);
    const day = b - d - Math.floor(30.6001 * e), month = e < 14 ? e - 1 : e - 13, year = month > 2 ? c - 4716 : c - 4715;
    return { y: year, m: month, d: day, h: f * 24 };
  }
  const nptJD = (y, m, d, h, mi) => jd(y, m, d, 0) + ((h || 0) + (mi || 0) / 60 - NPT) / 24;
  function nptParts(j) {            // UT जुलियन दिन → नेपाल मिति/समय
    const t = fromJD(j + NPT / 24 + 30 / 86400);   // ३० सेकेण्ड थपेर निकटतम मिनेटमा (मध्यरात्रिमा मिति पनि सही)
    const mins = Math.floor(t.h * 60);
    return { y: t.y, m: t.m, d: t.d, hh: Math.floor(mins / 60), mm: mins % 60 };
  }
  const weekday = (y, m, d) => mod(Math.floor(jd(y, m, d, 0) + 1.5), 7);   // ० = आइतबार

  // सूर्योदय/सूर्यास्त (नेपाल समय, मिनेट) — सरल खगोलीय सूत्र; सूर्य = यही इन्जिनको सूर्य + अयनांश
  function ayanamsha(j) { return AYAN_REF + (j - jd(2026, 6, 1, 0)) / 365.25 * 50.29 / 3600; }   // सूर्योदय-गणनाका लागि मात्र
  function sunriseSunset(y, m, d) {
    const j0 = jd(y, m, d, 0) + (6 - NPT) / 24;
    const lam = (sunSidereal(j0) + ayanamsha(j0)) * D2R;
    const T = (j0 - 2451545) / 36525, eps = OBLIQUITY * D2R;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    const ra = mod(Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * R2D, 360);
    const L0 = mod(280.46646 + 36000.76983 * T, 360);
    const E = (mod(L0 - ra + 180, 360) - 180) * 4;   // समय समीकरण, मिनेट
    const lat = LAT * D2R;
    const c = (Math.sin(SUN_ALT * D2R) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
    const H = Math.acos(c) * R2D;
    const noon = 720 - 4 * LON - E + NPT * 60;
    return { rise: noon - 4 * H, set: noon + 4 * H };
  }
  const sunriseJD = (y, m, d) => jd(y, m, d, 0) + (sunriseSunset(y, m, d).rise / 60 - NPT) / 24;
  const sunsetJD = (y, m, d) => jd(y, m, d, 0) + (sunriseSunset(y, m, d).set / 60 - NPT) / 24;
  function toGP(days) {
    const palas = Math.round(days * 3600);
    return { g: Math.floor(palas / 60), p: palas % 60 };
  }
  function dayLengthGP(y, m, d) {
    const ss = sunriseSunset(y, m, d);
    return toGP((ss.set - ss.rise) / 1440);
  }
  function karanaShort(i) {
    if (i === 0) return KARAN_SHORT[0];
    if (i === 57) return KARAN_SHORT[8]; if (i === 58) return KARAN_SHORT[9]; if (i === 59) return KARAN_SHORT[10];
    return KARAN_SHORT[((i - 1) % 7) + 1];
  }
  function anandadiYoga(wd, nakIdx0) {
    const nak28 = nakIdx0 <= 20 ? nakIdx0 : nakIdx0 + 1;
    const start28 = [0, 4, 8, 12, 16, 20, 24][wd];
    return ANANDADI[(nak28 - start28 + 28) % 28];
  }

  const TITHI = ["प्रतिपदा","द्वितीया","तृतीया","चतुर्थी","पञ्चमी","षष्ठी","सप्तमी","अष्टमी","नवमी","दशमी","एकादशी","द्वादशी","त्रयोदशी","चतुर्दशी","पूर्णिमा"];
  const NAK = ["अश्विनी","भरणी","कृत्तिका","रोहिणी","मृगशिरा","आर्द्रा","पुनर्वसु","पुष्य","आश्लेषा","मघा","पूर्वाफाल्गुनी","उत्तराफाल्गुनी","हस्त","चित्रा","स्वाती","विशाखा","अनुराधा","ज्येष्ठा","मूल","पूर्वाषाढा","उत्तराषाढा","श्रवण","धनिष्ठा","शतभिषा","पूर्वभाद्रपदा","उत्तरभाद्रपदा","रेवती"];
  const YOGA = ["विष्कम्भ","प्रीति","आयुष्मान","सौभाग्य","शोभन","अतिगण्ड","सुकर्मा","धृति","शूल","गण्ड","वृद्धि","ध्रुव","व्याघात","हर्षण","वज्र","सिद्धि","व्यतीपात","वरीयान","परिघ","शिव","सिद्ध","साध्य","शुभ","शुक्ल","ब्रह्म","ऐन्द्र","वैधृति"];
  const KARAN7 = ["बव","बालव","कौलव","तैतिल","गर","वणिज","विष्टि"];
  const MONTH = ["बैशाख","जेठ","असार","श्रावण","भदौ","असोज","कार्तिक","मंसिर","पौष","माघ","फाल्गुन","चैत"];
  const LUNAR_MONTH = ["वैशाख","ज्येष्ठ","आषाढ","श्रावण","भाद्रपद","आश्विन","कार्तिक","मार्गशीर्ष","पौष","माघ","फाल्गुन","चैत्र"];
  const NEPAL_MONTH = ["कछला","थिंला","पोहेला","सिल्ला","चिल्ला","चौला","बछला","तछला","दिल्ला","गुँला","ञला","कौला"];
  const WEEK = ["आइतबार","सोमबार","मङ्गलबार","बुधबार","बिहीबार","शुक्रबार","शनिबार"];
  const WEEK_SHORT = ["आ.","सो.","म.","बु.","बृ.","शु.","श."];
  const NAK_SHORT = ["अ","भ","कृ","रो","मृ","आ","पु","ति","श्ले","म","पू","उ","ह","चि","स्वा","वि","अनु","ज्ये","मू","पू","उ","श्र","ध","श","पू","उ","रे"];
  const YOGA_SHORT = ["वि","प्री","आ","सौ","शो","अ","सु","धृ","शू","ग","वृ","ध्रु","व्या","ह","व","सि","व्य","व","प","शि","सि","सा","शु","शु","ब्र","ऐ","वै"];
  const KARAN_SHORT = ["किं","ब","बा","कौ","तै","ग","व","भ","श","च","ना"];
  const RASHI = ["मेष","वृष","मिथुन","कर्कट","सिंह","कन्या","तुला","वृश्चिक","धनु","मकर","कुम्भ","मीन"];
  const ANANDADI = ["आनन्द","काल","धूम्र","धाता","सौम्य","ध्वाङ्क्ष","ध्वज","श्रीवत्स","वज्र","मुद्गर","छत्र","मित्र","मानस","पद्म","लुम्ब","उत्पात","मृत्यु","काण","सिद्धि","शुभ","अमृत","मुसल","गद","मातङ्ग","रक्ष","चर","स्थिर","प्रवर्द्ध"];
  const SAMVATSARA = ["प्रभव","विभव","शुक्ल","प्रमोद","प्रजापति","अङ्गिरा","श्रीमुख","भाव","युवा","धाता","ईश्वर","बहुधान्य","प्रमाथी","विक्रम","वृष","चित्रभानु","सुभानु","तारण","पार्थिव","व्यय","सर्वजित्","सर्वधारी","विरोधी","विकृति","खर","नन्दन","विजय","जय","मन्मथ","दुर्मुख","हेमलम्बी","विलम्बी","विकारी","शार्वरी","प्लव","शुभकृत","शोभन","क्रोधी","विश्वावसु","पराभव","प्लवङ्ग","कीलक","सौम्य","साधारण","विरोधकृत","परिधावी","प्रमादी","आनन्द","राक्षस","नल","पिङ्गल","कालयुक्त","सिद्धार्थी","रौद्र","दुर्मति","दुन्दुभि","रुधिरोद्गारी","रक्ताक्ष","क्रोधन","क्षय"];
  const EN_MONTH = ["जन.","फेब्रु.","मार्च","अप्रिल","मे","जुन","जुलाई","अगस्ट","सेप्ट.","अक्टो.","नोभे.","डिस."];
  const RITU = ["वसन्तर्तुः","ग्रीष्मर्तुः","वर्षर्तुः","शरदृतुः","हेमन्तर्तुः","शिशिरर्तुः"];
  function tithiName(n) { // n = १..३०
    if (n === 30) return "औंसी";
    if (n === 15) return "पूर्णिमा";
    return (n < 15 ? "शुक्ल " : "कृष्ण ") + TITHI[(n - 1) % 15];
  }
  function karanaName(i) { // i = ०..५९
    if (i === 0) return "किंस्तुघ्न";
    if (i === 57) return "शकुनि"; if (i === 58) return "चतुष्पाद"; if (i === 59) return "नाग";
    return KARAN7[(i - 1) % 7];
  }

  // एउटै क्षणको पाँच अङ्ग र प्रत्येकको अन्त्य समय
  // पात्रोको करण स्तम्भमा सूर्योदयको क्षणकोकरण नभई तिथिको आधा (१२k+६°) मा सकिनेकरण देखाइन्छ।
  // त्यसैले panchangaAt ले सूर्योदयको क्षणकोकरण फर्काउँछ; तालिका देखाउँदाकार karanaSequence बाट midTithi करण प्रयोग गर्नुहोस्।
  function panchangaAt(j) {
    const el = elongation(j), mo = moonSidereal(j), ys = yogaSum(j);
    const t = Math.floor(el / 12), n = Math.floor(mo / (40 / 3)), y = Math.floor(ys / (40 / 3)), k = Math.floor(el / 6);
    const endOf = (f, unit, idx) => solve(f, mod((idx + 1) * unit, 360), j + (unit - mod(f(j), unit)) / 13, 0.6);
    return {
      tithi: { no: t + 1, name: tithiName(t + 1), end: endOf(elongation, 12, t) },
      nakshatra: { no: n + 1, name: NAK[n], end: endOf(moonSidereal, 40 / 3, n) },
      yoga: { no: y + 1, name: YOGA[y], end: endOf(yogaSum, 40 / 3, y) },
      karana: { no: k, name: karanaName(k), end: endOf(elongation, 6, k) },
    };
  }

  // तिथिको मध्यमा सकिनेकरण फेला पार्ने (पात्रोको 'क.' स्तम्भको लागि)
  function midTithiKarana(sunrise, nextSunrise) {
    const ks = karanaSequence(sunrise, nextSunrise);
    return ks.find(k => k.midTithi && k.end < nextSunrise) || ks[0];
  }

  // सूर्योदयदेखि अर्को सूर्योदयसम्म चल्ने सबै करण (नाम, अन्त्य समय)। पात्रोले यीमध्ये
  // तिथिको आधा (१२k+६°) मा सकिने करण 'क.' स्तम्भमा छाप्छ; अर्को करण तिथिको अन्त्यसँगै सकिन्छ।
  function karanaSequence(sunrise, nextSunrise) {
    const out = []; let j = sunrise;
    for (let guard = 0; guard < 4; guard++) {
      const k = Math.floor(elongation(j) / 6);
      const end = solve(elongation, mod((k + 1) * 6, 360), j + (6 - mod(elongation(j), 6)) / 13, 0.6);
      out.push({ no: k, name: karanaName(k), end, midTithi: k % 2 === 0 });   // सम सङ्ख्याको करण तिथिको आधा (१२k+६°) मा सकिन्छ
      if (end >= nextSunrise) break;
      j = end + 1e-4;
    }
    return out;
  }

  // सूर्योदयदेखि अर्को सूर्योदयसम्म कुनै अङ्ग (तिथि/नक्षत्र/योग/चन्द्रराशि) को अनुक्रम
  function limbSequence(f, unit, sunrise, nextSunrise, maxSteps) {
    const out = []; let j = sunrise;
    for (let g = 0; g < (maxSteps || 4); g++) {
      const idx = Math.floor(f(j) / unit);
      const end = solve(f, mod((idx + 1) * unit, 360), j + (unit - mod(f(j), unit)) / 13, 0.7);
      const samasta = end >= nextSunrise;
      out.push({ idx, end, gp: samasta ? { g: 60, p: 0 } : toGP(end - sunrise), samasta });
      if (samasta) break;
      j = end + 1e-4;
    }
    return out;
  }
  const tithiSequence = (sr, nsr) => limbSequence(elongation, 12, sr, nsr, 3).map(x => ({ ...x, no: x.idx + 1, dispNo: x.idx < 15 ? x.idx + 1 : (x.idx === 29 ? 30 : x.idx - 14), name: tithiName(x.idx + 1) }));
  const nakshatraSequence = (sr, nsr) => limbSequence(moonSidereal, 40 / 3, sr, nsr, 3).map(x => ({ ...x, no: x.idx + 1, name: NAK[x.idx], short: NAK_SHORT[x.idx] }));
  const yogaSequence = (sr, nsr) => limbSequence(yogaSum, 40 / 3, sr, nsr, 3).map(x => ({ ...x, no: x.idx + 1, name: YOGA[x.idx], short: YOGA_SHORT[x.idx] }));
  const chandraRashiSequence = (sr, nsr) => limbSequence(moonSidereal, 30, sr, nsr, 2).map(x => ({ ...x, no: x.idx + 1, name: RASHI[x.idx] }));

  // भद्रा (विष्टि करण), घनिष्ठा पञ्चक (चन्द्र ३००°..३६०°), र त्रिपुष्कर/द्विपुष्कर योग
  function bhadraEvents(sr, nsr) {
    const ks = karanaSequence(sr, nsr), out = [];
    for (let i = 0; i < ks.length; i++) {
      const k = ks[i];
      if (k.no >= 1 && k.no <= 56 && (k.no - 1) % 7 === 6) {
        const start = i === 0 ? null : ks[i - 1].end;
        const end = k.end < nsr ? k.end : null;
        out.push({ start, end });
      }
    }
    return out;
  }
  function panchakaEvents(sr, nsr) {
    const m1 = moonSidereal(sr), m2 = moonSidereal(nsr), out = [];
    if (m1 < 300 && m2 >= 300) {
      out.push({ type: "start", jd: solve(moonSidereal, 300, (sr + nsr) / 2, 0.7) });
    }
    if (m1 > 300 && m2 < 60) {
      out.push({ type: "end", jd: solve(moonSidereal, 0, (sr + nsr) / 2, 0.7) });
    }
    return out;
  }
  function pushkaraYogas(sr, nsr, wd, ts, ns) {
    if (wd !== 0 && wd !== 2 && wd !== 6) return [];
    const TRIPADA = new Set([2, 6, 11, 15, 20, 24]);
    const DWIPADA = new Set([4, 13, 22]);
    const out = [];
    for (let ti = 0; ti < ts.length; ti++) {
      const t = ts[ti], tMod = t.idx % 15;
      if (tMod !== 1 && tMod !== 6 && tMod !== 11) continue;
      const tS = ti === 0 ? sr : ts[ti - 1].end, tE = Math.min(t.end, nsr);
      for (let ni = 0; ni < ns.length; ni++) {
        const n = ns[ni];
        const kind = TRIPADA.has(n.idx) ? "त्रिपु." : (DWIPADA.has(n.idx) ? "द्विपु." : null);
        if (!kind) continue;
        const nS = ni === 0 ? sr : ns[ni - 1].end, nE = Math.min(n.end, nsr);
        const ovS = Math.max(tS, nS), ovE = Math.min(tE, nE);
        if (ovE - ovS > 1e-4) {
          out.push({ kind, start: ovS > sr + 1e-4 ? ovS : null, end: ovE < nsr - 1e-4 ? ovE : null });
        }
      }
    }
    return out;
  }

  // सप्तग्रह र राहु-केतु स्थिति (सूर्य सिद्धान्त सूर्य-चन्द्र + केप्लरियन् दृक् ग्रह - नेपाल अयनांश)
  const PLANET_ELEM = {
    earth:   [[1.000001018,0], [0.01670863,-0.00004204], [0,0], [100.466457, 35999.372857], [102.937348, 0.322565], [0,0]],
    mercury: [[0.38709831,0],  [0.20563175, 0.00002041], [7.004986,-0.005951], [252.250906, 149472.674636], [77.456119, 0.158864], [48.330893, -0.125423]],
    venus:   [[0.72332982,0],  [0.00677188,-0.00004777], [3.394662,-0.000857], [181.979801, 58517.815676],  [131.563707, 0.004865], [76.679920, -0.278008]],
    mars:    [[1.52367934,0],  [0.09340062, 0.00009048], [1.849726,-0.008148], [355.433275, 19140.299342],  [336.060234, 0.443890], [49.558093, -0.294985]],
    jupiter: [[5.20260319,0],  [0.04849485, 0.00016324], [1.303270,-0.001988], [34.351484,  3034.905675],   [14.331309, 0.215553],  [100.464441, 0.176683]],
    saturn:  [[9.55490960,0],  [0.05550862,-0.00034682], [2.488879, 0.002551], [50.077471,  1222.113794],   [93.056787, 0.566542],  [113.665524,-0.256665]],
  };
  function helioXYZ(el, T) {
    const a = el[0][0], e = el[1][0] + el[1][1] * T, inc = (el[2][0] + el[2][1] * T) * D2R;
    const L = mod(el[3][0] + el[3][1] * T, 360), wb = mod(el[4][0] + el[4][1] * T, 360);
    const om = (el[5][0] + el[5][1] * T) * D2R;
    const M = mod(L - wb, 360) * D2R;
    let E = M;
    for (let i = 0; i < 6; i++) E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const xv = a * (Math.cos(E) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const v = Math.atan2(yv, xv), r = Math.hypot(xv, yv), u = v + (wb * D2R - om);
    return [
      r * (Math.cos(om) * Math.cos(u) - Math.sin(om) * Math.sin(u) * Math.cos(inc)),
      r * (Math.sin(om) * Math.cos(u) + Math.cos(om) * Math.sin(u) * Math.cos(inc)),
      r * (Math.sin(u) * Math.sin(inc))
    ];
  }
  function planetaryPositions(j) {
    const T = (j - 2451545.0) / 36525.0;
    const ayan = 23.90 + (j - jd(2026, 4, 21, 0)) / 365.25 * 50.29 / 3600;
    const [xe, ye] = helioXYZ(PLANET_ELEM.earth, T);
    const geo = name => {
      const [xp, yp] = helioXYZ(PLANET_ELEM[name], T);
      return mod(Math.atan2(yp - ye, xp - xe) * R2D - ayan, 360);
    };
    const rahu = mod(125.04452 - 1934.136261 * T - ayan, 360);
    return {
      sun: sunSidereal(j),
      moon: moonSidereal(j),
      mars: geo("mars"),
      mercury: geo("mercury"),
      jupiter: geo("jupiter"),
      venus: geo("venus"),
      saturn: geo("saturn"),
      rahu,
      ketu: mod(rahu + 180, 360)
    };
  }
  function fmtDMS(deg) {
    const d0 = mod(deg, 360), s = Math.floor(d0 / 30), rem = d0 - s * 30;
    const d = Math.floor(rem), m = Math.floor((rem - d) * 60), sec = Math.floor(((rem - d) * 60 - m) * 60);
    return { s, d, m, sec };
  }

  // २४/२६ एकादशी नाम, मन्वादि-युगादि, प्रमुख चान्द्र, सौर र अंग्रेजी पर्वहरू
  const EKADASHI_NAME = {
    "0-S": "मोहिनी एकादशी व्रतम्", "0-K": "वरुथिनी एकादशी व्रतम्",
    "1-S": "निर्जला एकादशी व्रतम्", "1-K": "अपरा एकादशी व्रतम्",
    "2-S": "हरिशयनी एकादशी व्रतम्", "2-K": "योगिनी एकादशी व्रतम्",
    "3-S": "पुत्रदा एकादशी व्रतम्", "3-K": "कामिका एकादशी व्रतम्",
    "4-S": "हरिपरिवर्तिनी एकादशी व्रतम्", "4-K": "अजा एकादशी व्रतम्",
    "5-S": "पापाङ्कुशा एकादशी व्रतम्", "5-K": "इन्दिरा एकादशी व्रतम्",
    "6-S": "हरिबोधिनी एकादशी व्रतम्", "6-K": "रमा एकादशी व्रतम्",
    "7-S": "मोक्षदा एकादशी व्रतम्", "7-K": "उत्पत्तिका एकादशी व्रतम्",
    "8-S": "पुत्रदा एकादशी व्रतम्", "8-K": "सफला एकादशी व्रतम्",
    "9-S": "भीमा एकादशी व्रतम्", "9-K": "षट्तिला एकादशी व्रतम्",
    "10-S": "आमलकी एकादशी व्रतम्", "10-K": "विजया एकादशी व्रतम्",
    "11-S": "कामदा एकादशी व्रतम्", "11-K": "पापमोचनी एकादशी व्रतम्"
  };
  const MANVADI_YUGADI = {
    "0-S-3": "त्रेतायुगादिः",
    "1-K-15": "मन्वादिः",
    "2-S-10": "मन्वादिः",
    "2-S-15": "मन्वादिः",
    "3-K-8": "द्वापरयुगादिः",
    "4-S-3": "मन्वादिः",
    "5-S-9": "मन्वादिः",
    "6-S-12": "मन्वादिः",
    "6-K-15": "कलियुगादिः",
    "7-S-11": "मन्वादिः",
    "8-S-11": "मन्वादिः",
    "9-S-7": "मन्वादिः",
    "10-S-15": "मन्वादिः",
    "11-S-3": "मन्वादिः"
  };
  const LUNAR_PARVA = {
    "0-S-3": ["अक्षय तृतीया", "परशुरामजयन्ती", "धर्मघटादिदानम्"],
    "0-S-7": ["श्रीगङ्गासप्तमी"],
    "0-S-9": ["श्रीसीताजयन्ती"],
    "0-S-14": ["श्रीनृसिंहजयन्ती"],
    "0-S-15": ["गौतमबुद्धजयन्ती", "चण्डीपूर्णिमा", "वैशाखस्नानसमाप्ति (स्वांयाः पुन्हि)", "कूर्मजयन्ती"],
    "0-K-15": ["मातातीर्थ औंसी (आमाको मुख हेर्ने)"],
    "1-S-10": ["गङ्गादशहरा", "गोसाईंकुण्डस्नानसमाप्ति"],
    "1-S-15": ["मष्टोपूर्णिमा (ज्याःपुन्हि)", "पनौतीस्नान", "गैडूपूजा"],
    "2-S-2": ["श्रीजगन्नाथरथयात्रा"],
    "2-S-11": ["तुलसीरोपण", "चतुर्मास व्रत प्रारम्भ"],
    "2-S-15": ["गुरुपूर्णिमा", "श्रीपशुपतेर्गुरुदक्षिणा", "दक्षिणामूर्तिपूजा"],
    "3-K-14": ["घण्टाकर्ण चतुर्दशी (गठामङ्गल)"],
    "3-S-5": ["नागपञ्चमी", "कल्किजयन्ती"],
    "3-S-15": ["ऋषितर्पणी", "रक्षाबन्धन", "जनैपूर्णिमा", "गोसाईंकुण्डमेला"],
    "4-K-1": ["गाईजात्रा (सापारु)"],
    "4-K-8": ["श्रीकृष्णाष्टमी", "मोहरात्रि", "गोरखकालीपूजा"],
    "4-K-15": ["कुशे औंसी (बाबुको मुख हेर्ने)", "गोकर्णस्नान", "मोतीरामजयन्ती"],
    "4-S-3": ["हरितालिका (तीज व्रत)"],
    "4-S-4": ["गणेशचतुर्थी (चथाः)", "सूर्यषष्ठी"],
    "4-S-5": ["ऋषिपञ्चमी", "सप्तर्षिपूजा"],
    "4-S-12": ["वामनद्वादशी", "इन्द्रध्वजोत्थानम्"],
    "4-S-14": ["अनन्तचतुर्दशी", "इन्द्रजात्रा", "कुमारीरथयात्रा"],
    "4-S-15": ["यँयाःपुन्हि", "महालक्ष्मीव्रतारम्भ"],
    "5-S-1": ["घटस्थापना", "नवरात्रारम्भ", "जमरा राख्ने"],
    "5-S-7": ["फूलपाती", "नवपत्रिकाप्रवेश"],
    "5-S-8": ["महाष्टमी", "कालरात्रि"],
    "5-S-9": ["महानवमी", "स्याक्वत्याक्व"],
    "5-S-10": ["विजयादशमी (दशैंटीका)", "देवीविसर्जनम्"],
    "5-S-15": ["कोजाग्रत पूर्णिमा", "अखिलबलिपूर्तिः", "कात्तिकस्नान तथा आकाशदीपदान प्रारम्भ"],
    "6-K-13": ["काग तिहार", "धन्वन्तरीजयन्ती", "धनत्रयोदशी"],
    "6-K-14": ["कुकुर तिहार", "नरकचतुर्दशी"],
    "6-S-1": ["गोवर्द्धनपूजा", "बलिपूजा", "म्हपूजा", "नेपालसंवत् नववर्षारम्भ"],
    "6-S-2": ["यमद्वितीया", "भाइटीका (किजापूजा)"],
    "6-S-6": ["डालाछठपूजा (छठपर्व)"],
    "6-S-9": ["कुष्माण्डनवमी", "सत्ययुगादिः"],
    "6-S-11": ["तुलसीविवाह", "भीष्मपञ्चकारम्भ"],
    "6-S-15": ["कात्तिकस्नानसमाप्ति", "सकिमनापुन्हि", "गुरुनानकजयन्ती"],
    "7-K-14": ["बालाचतुर्दशी (शतबीजरोपण)"],
    "7-S-5": ["विवाहपञ्चमी", "जनकपुरमा श्रीसीतारामविवाहमेलो"],
    "7-S-11": ["श्रीगीताजयन्ती"],
    "7-S-15": ["धान्यपूर्णिमा", "उधौलीपर्व", "यःमरीपुन्हि", "दत्तात्रेयजयन्ती"],
    "8-S-15": ["पौषपूर्णिमा", "श्रीस्वस्थानीव्रतारम्भ", "माघस्नानारम्भ"],
    "9-S-5": ["श्रीपञ्चमी", "वसन्तश्रवण", "सरस्वतीपूजा"],
    "9-S-7": ["रथसप्तमी", "अचला सप्तमी"],
    "9-S-8": ["भीष्माष्टमी"],
    "9-S-15": ["माघपूर्णिमा", "श्रीस्वस्थानीव्रतसमाप्ति", "माघस्नानसमाप्ति"],
    "10-S-15": ["फागुपूर्णिमा (होलीपुन्हि)", "तराईमा होली (भोलिपल्ट)"],
    "11-K-15": ["घोडेजात्रा", "पाहांचःह्रे"],
    "11-S-1": ["सौरादि संवत्सरप्रवेश"],
    "11-S-8": ["चैते दशैं (अशोकअष्टमी)", "भवानीयात्रा"],
    "11-S-9": ["श्रीरामनवमी"],
    "11-S-15": ["चैत्रपूर्णिमा", "बालाजु बाइसधारा मेला", "ल.पु. मत्स्येन्द्रनाथ स्नान"]
  };
  const SOLAR_PARVA = {
    "0-1": ["नववर्षारम्भ", "खायुसन्हु", "विश्वकर्मा/भक्तपुर बिस्केट समाप्ति"],
    "0-11": ["लोकतन्त्र दिवस"],
    "1-15": ["गणतन्त्र दिवस"],
    "2-15": ["धान दिवस", "दहीच्यूरा खाने दिन"],
    "2-29": ["भानुजयन्ती"],
    "3-1": ["दक्षिणायन प्रारम्भ", "कण्डारकपूजा (लुतो फाल्ने)"],
    "5-3": ["संविधान दिवस"],
    "8-15": ["तमु ल्होसार"],
    "8-27": ["पृथ्वीजयन्ती तथा राष्ट्रिय एकता दिवस"],
    "9-1": ["उत्तरायण प्रारम्भ", "माघी पर्व", "घ्यु-चाकु सल्हु", "देवघाट/वराहक्षेत्र मकरमेला"],
    "9-16": ["शहीद दिवस"],
    "10-7": ["राष्ट्रिय प्रजातन्त्र दिवस"]
  };
  const ENG_PARVA = {
    "1-1": ["ग्रेगोरियन नववर्ष"],
    "3-8": ["अन्तर्राष्ट्रिय नारी दिवस"],
    "5-1": ["विश्व श्रमिक दिवस"],
    "5-29": ["सगरमाथा दिवस"],
    "6-5": ["विश्व वातावरण दिवस"],
    "6-21": ["विश्व संगीत दिवस", "विश्व योग दिवस"],
    "7-11": ["विश्व जनसंख्या दिवस"],
    "10-16": ["विश्व खाद्य दिवस"],
    "10-24": ["संयुक्त राष्ट्रसंघ दिवस"],
    "12-10": ["विश्व मानव अधिकार दिवस"]
  };

  // बिक्रम संवत् Y का सबै चान्द्र पक्षहरू (कृष्ण/शुक्ल, अधिकमास सहित)
  function bsLunarPakshas(Y) {
    const solarMonths = bsYear(Y);
    const yStart = jd(solarMonths[0].start.y, solarMonths[0].start.m, solarMonths[0].start.d, 0);
    const nextSolar = bsYear(Y + 1);
    const yEnd = jd(nextSolar[0].start.y, nextSolar[0].start.m, nextSolar[0].start.d, 0);

    // प्रत्येक सौर दिन -> कुन गते र कुन महिना
    const dayToBS = new Map();
    for (const sm of solarMonths) {
      const s0 = jd(sm.start.y, sm.start.m, sm.start.d, 0);
      for (let i = 0; i < sm.days; i++) {
        const t = fromJD(s0 + i + 0.5);
        dayToBS.set(`${t.y}-${t.m}-${t.d}`, { k: sm.k, monthName: sm.name, gate: i + 1, isSank: i === 0, sankranti: sm.sankranti });
      }
    }

    // वर्षभरि फैलिएका अमावस्या र पूर्णिमा खोज्ने
    const syzygies = [];
    for (let j = yStart - 35; j <= yEnd + 35; j += 1) {
      const e1 = elongation(j), e2 = elongation(j + 1);
      if (e1 > 330 && e2 < 30) {
        syzygies.push({ type: "NM", jd: solve(elongation, 0, j + 0.5, 1.5) });
      } else if (e1 <= 180 && e2 > 180) {
        syzygies.push({ type: "FM", jd: solve(elongation, 180, j + 0.5, 1.5) });
      }
    }
    syzygies.sort((a, b) => a.jd - b.jd);

    // नयाँ चन्द्रमा (NM) बीचको रशि बाट अधिकमास पहिचान
    const nms = syzygies.filter(s => s.type === "NM");
    const pakshas = [];
    for (let d = yStart; d < yEnd; d += 1) {
      const t = fromJD(d + 0.5);
      const sr = sunriseJD(t.y, t.m, t.d);
      const tNo = Math.floor(elongation(sr) / 12) + 1;
      const isShukla = tNo <= 15;
      // कुन syzygy interval मा पर्छ
      let prevNM = nms[0], nextNM = nms[nms.length - 1];
      for (let i = 0; i < nms.length - 1; i++) {
        if (sr >= nms[i].jd && sr < nms[i + 1].jd) { prevNM = nms[i]; nextNM = nms[i + 1]; break; }
      }
      // यदि सूर्योदय अमावस्या पछि छ वा अर्को दिन अमावस्या सँगै शुक्ल १ सुरु हुन्छ
      const r1 = Math.floor(sunSidereal(prevNM.jd) / 30);
      const r2 = Math.floor(sunSidereal(nextNM.jd) / 30);
      const isAdhika = (r1 === r2);
      const lunarIdx = isShukla ? r1 : (isAdhika ? r1 : (r1 + 1) % 12);
      const key = `${prevNM.jd.toFixed(2)}-${isShukla ? "S" : "K"}`;
      let pk = pakshas.find(p => p.key === key);
      if (!pk) {
        pk = { key, isShukla, isAdhika, lunarIdx, r1, prevNM: prevNM.jd, days: [] };
        pakshas.push(pk);
      }
      pk.days.push({ j: d, y: t.y, m: t.m, d: t.d, sr, tNo, bs: dayToBS.get(`${t.y}-${t.m}-${t.d}`) });
    }

    return pakshas.map((pk, idx) => {
      const first = pk.days[0], last = pk.days[pk.days.length - 1];
      const baseMonth = LUNAR_MONTH[pk.lunarIdx];
      const prefix = pk.isAdhika ? "अधिक" : (pk.isShukla && idx > 0 && pakshas.some(x => x.isAdhika && x.lunarIdx === pk.lunarIdx) ? "शुद्ध" : "");
      const pakshaTitle = `${prefix}${baseMonth}${pk.isShukla ? "शुक्लपक्षः" : "कृष्णपक्षः"}`;

      // शक संवत्, नेपाल संवत्, संवत्सर, अयन, ऋतु
      // कार्तिक शुक्ल पक्ष देखि नेपाल संवत् र चैत्र शुक्ल पक्ष देखि शाके बदलिन्छ (चैतको अन्त्यमा पर्ने वैशाखकृष्ण पक्ष समेत नयाँ वर्षमै पर्छ)
      const pastKartik = (pk.lunarIdx >= 6 && (pk.lunarIdx > 6 || pk.isShukla)) || (pk.lunarIdx < 6 && first.j > yStart + 150);
      const pastChaitraS = (pk.lunarIdx === 11 && pk.isShukla) || (pk.lunarIdx < 6 && first.j > yStart + 150);
      const nsYear = pastKartik ? Y - 936 : Y - 937;
      const shakaYear = pastChaitraS ? Y - 134 : Y - 135;
      const nsMonthName = pk.isAdhika ? "अनलला" : NEPAL_MONTH[pk.isShukla ? (pk.lunarIdx + 6) % 12 : (pk.lunarIdx + 5) % 12];
      const nepalSamvat = `ने. सं. ${nsYear} ${nsMonthName}${pk.isShukla ? "थ्व" : "गा"}`;
      const samvatsara = SAMVATSARA[(Y + 10) % 60];
      const sunMid = sunSidereal(pk.days[Math.floor(pk.days.length / 2)].sr);
      const ayana = (sunMid >= 270 || sunMid < 90) ? "उत्तरायणम्" : "दक्षिणायनम्";
      const ritu = RITU[Math.floor(((pk.lunarIdx + 1) % 12) / 2)];

      const enStart = `${EN_MONTH[first.m - 1]} ${first.d}`;
      const enEnd = `${first.m === last.m ? "" : EN_MONTH[last.m - 1] + " "}${last.d}`;
      const enRange = `${enStart} – ${enEnd} सन् ${last.y}`;

      // आश्विन कृष्णपक्ष (पितृपक्ष / सोह्र श्राद्ध) मा अपरान्ह-व्यापिनी मघा श्राद्ध दिन पत्ता लगाउने
      let maghaDayJ = null;
      if (!pk.isAdhika && pk.lunarIdx === 5 && !pk.isShukla) {
        let bestScore = -1;
        for (const day of pk.days) {
          const nxt = fromJD(day.j + 1.5), nsr = sunriseJD(nxt.y, nxt.m, nxt.d);
          const ss = sunriseSunset(day.y, day.m, day.d);
          const dayLen = (ss.set - ss.rise) / 1440;
          const apStart = day.sr + dayLen * 0.60, apEnd = day.sr + dayLen * 0.80, apMid = day.sr + dayLen * 0.70;
          const nks = nakshatraSequence(day.sr, nsr);
          let overlap = 0;
          for (let i = 0; i < nks.length; i++) {
            if (nks[i].idx === 9) {
              const nS = i === 0 ? day.sr : nks[i - 1].end;
              const nE = Math.min(nks[i].end, nsr);
              overlap += Math.max(0, Math.min(nE, apEnd) - Math.max(nS, apStart));
            }
          }
          if (overlap > 0) {
            const tAp = Math.floor(elongation(apMid) / 12) + 1;
            if (tAp === 30) continue; // अमावस्यामा मघा श्राद्ध हुँदैन
            const score = overlap + (tAp === 28 ? 0.005 : 0); // बराबर भए त्रयोदशी (१३) लाई प्राथमिकता
            if (score > bestScore) { bestScore = score; maghaDayJ = day.j; }
          }
        }
      }

      const rows = pk.days.map(day => {
        const nxt = fromJD(day.j + 1.5);
        const nsr = sunriseJD(nxt.y, nxt.m, nxt.d);
        const ss = sunriseSunset(day.y, day.m, day.d);
        const wd = weekday(day.y, day.m, day.d);
        const tithis = tithiSequence(day.sr, nsr);
        const naks = nakshatraSequence(day.sr, nsr);
        const yogas = yogaSequence(day.sr, nsr);
        const karans = karanaSequence(day.sr, nsr);
        const crashis = chandraRashiSequence(day.sr, nsr);
        const bhadras = bhadraEvents(day.sr, nsr);
        const panchs = panchakaEvents(day.sr, nsr);
        const pushkaras = pushkaraYogas(day.sr, nsr, wd, tithis, naks);
        const anand = anandadiYoga(wd, naks[0].idx);
        const dinman = toGP((ss.set - ss.rise) / 1440);

        // पर्व / विवरण निर्माण (खगोलीय समय + व्रत + पर्व)
        const notes = [];
        const fmtHM = (pt, d0) => `${String(pt.hh + (pt.d !== d0.d || pt.m !== d0.m ? 24 : 0)).padStart(2, "0")}:${String(pt.mm).padStart(2, "0")}`;
        for (const bh of bhadras) {
          const sTxt = bh.start ? nptParts(bh.start) : null;
          const eTxt = bh.end ? nptParts(bh.end) : null;
          if (sTxt && eTxt) notes.push(`भ. ${fmtHM(sTxt, day)} उ. ${fmtHM(eTxt, day)} या.`);
          else if (sTxt) notes.push(`भ. ${fmtHM(sTxt, day)} उ.`);
          else if (eTxt) notes.push(`भ. ${fmtHM(eTxt, day)} या.`);
        }
        for (const pu of pushkaras) {
          const sTxt = pu.start ? `${fmtHM(nptParts(pu.start), day)} उ.` : "";
          const eTxt = pu.end ? `${fmtHM(nptParts(pu.end), day)} या.` : "";
          notes.push(`${pu.kind} ${[sTxt, eTxt].filter(Boolean).join(" ")}`);
        }
        for (const pc of panchs) {
          notes.push(`${pc.type === "start" ? "घ.प.प्रवृत्तिः" : "घ.प.निवृत्तिः"} ${fmtHM(nptParts(pc.jd), day)}`);
        }
        if (day.bs && day.bs.isSank) {
          const sp = nptParts(day.bs.sankranti);
          const sh = sp.hh + (sp.d !== day.d || sp.m !== day.m ? 24 : 0);
          notes.push(`${day.bs.monthName}संक्रान्तिः (${String(sh).padStart(2, "0")}:${String(sp.mm).padStart(2, "0")})`);
        }
        // उदयतिथि (वा क्षय तिथि मात्र; भोलि सूर्योदयसम्म जाने अर्को तिथि आज गनिँदैन)
        const nextT0Idx = Math.floor(elongation(nsr) / 12);
        const prevT0Idx = Math.floor(elongation(sunriseJD(fromJD(day.j - 0.5).y, fromJD(day.j - 0.5).m, fromJD(day.j - 0.5).d)) / 12);
        const primaryTithis = tithis.filter((ti, i) => i === 0 || !ti.samasta);
        for (const ti of primaryTithis) {
          const tiDisp = ti.idx < 15 ? ti.idx + 1 : (ti.idx === 29 ? 15 : ti.idx - 14);
          const pkCode = ti.idx < 15 ? "S" : "K";
          const isVriddhi = (ti === tithis[0] && ti.samasta && nextT0Idx === ti.idx);
          const prevSameVriddhi = (ti === tithis[0] && prevT0Idx === ti.idx);

          if (ti.idx === 10 || ti.idx === 25) {
            const ekName = pk.isAdhika ? (pk.isShukla ? "पद्मिनी एकादशी व्रतम्" : "परमा एकादशी व्रतम्") : (EKADASHI_NAME[`${pk.lunarIdx}-${pkCode}`] || "एकादशी व्रतम्");
            if (isVriddhi) notes.push("स्मार्तानां " + ekName);
            else if (prevSameVriddhi) notes.push("वैष्णवानां एकादशी व्रतम्");
            else notes.push(ekName);
            if (!pk.isAdhika && !prevSameVriddhi && LUNAR_PARVA[`${pk.lunarIdx}-${pkCode}-${tiDisp}`]) {
              for (const it of LUNAR_PARVA[`${pk.lunarIdx}-${pkCode}-${tiDisp}`]) notes.push(it);
            }
            continue;
          }
          if (isVriddhi) continue;

          if (ti.idx === 1) notes.push("चन्द्रोदयः");
          if (ti.idx === 7) notes.push("अष्टमीव्रतम्", "गोरखकालीपूजा");
          if (ti.idx === 28) notes.push("निशि बार्ने");
          if (ti.idx === 14) notes.push("पूर्णिमाव्रतम्");
          if (ti.idx === 29) notes.push("दर्शश्राद्ध", "हलो बार्ने");

          if (!pk.isAdhika) {
            if (pk.lunarIdx === 5 && !pk.isShukla) {
              if (ti.idx === 15) notes.push("सोह्रश्राद्धारम्भः", "प्रतिपच्छ्राद्धम्");
              else if (ti.idx === 29) notes.push("सर्वपितृ सोह्रश्राद्ध समाप्ति", "पितृविसर्जनम्");
              else if (ti.idx === 28) notes.push("चतुर्दशीश्राद्ध (शस्त्रादिनिधन एकोद्दिष्ट)");
              else notes.push(`सोह्रश्राद्ध (${tiDisp} श्राद्ध)`);
            }
            const mv = MANVADI_YUGADI[`${pk.lunarIdx}-${pkCode}-${tiDisp}`];
            if (mv) notes.push(mv);
            const pList = LUNAR_PARVA[`${pk.lunarIdx}-${pkCode}-${tiDisp}`];
            if (pList) for (const it of pList) notes.push(it);
          }
        }
        if (maghaDayJ === day.j) notes.push("मघाश्राद्धम्");
        // प्रदोषव्यापिनी पर्व (प्रदोष व्रतम्, लक्ष्मीपूजा) र निशीथव्यापिनी (महाशिवरात्रि)
        const tPradosh = Math.floor(elongation(sunsetJD(day.y, day.m, day.d) + 0.03) / 12);
        const tNishitha = Math.floor(elongation(jd(day.y, day.m, day.d, 0) + (24 - NPT) / 24) / 12);
        const W_PREFIX = ["रवि", "सोम", "भौम", "बुध", "गुरु", "शुक्र", "शनि"];
        if (tPradosh === 12 || tPradosh === 27) {
          const pfx = (wd === 1 || wd === 2 || wd === 6) ? W_PREFIX[wd] : "";
          notes.push(`${pfx}प्रदोषव्रतम्`);
        }
        if (!pk.isAdhika && pk.lunarIdx === 6 && !pk.isShukla && tPradosh === 29) notes.push("लक्ष्मीपूजा", "सुखरात्रि");
        if (!pk.isAdhika && pk.lunarIdx === 10 && !pk.isShukla && tNishitha === 28) notes.push("महाशिवरात्रि");

        if (day.bs) {
          const sList = SOLAR_PARVA[`${day.bs.k}-${day.bs.gate}`];
          if (sList) for (const it of sList) notes.push(it);
        }
        const eList = ENG_PARVA[`${day.m}-${day.d}`];
        if (eList) for (const it of eList) notes.push(it);

        return {
          ...day, wd, ss, nsr, tithis, naks, yogas, karans, crashis, anand, dinman,
          notes: [...new Set(notes)]
        };
      });

      // पक्षको सुरु, मध्य र अन्त्यको स्पष्टग्रह तथा लग्न
      const posStart = planetaryPositions(first.sr);
      const posMid = planetaryPositions(pk.days[Math.min(7, pk.days.length - 1)].sr);
      const posEnd = planetaryPositions(last.sr);
      const transits = [];
      for (let i = 0; i < pk.days.length - 1; i++) {
        const p1 = planetaryPositions(pk.days[i].sr), p2 = planetaryPositions(pk.days[i + 1].sr);
        const g1 = pk.days[i].bs ? pk.days[i].bs.gate : "";
        for (const [k, nm] of [["sun","सूर्य"],["mars","मंगल"],["mercury","बुध"],["jupiter","गुरु"],["venus","शुक्र"],["saturn","शनि"]]) {
          const rA = Math.floor(p1[k] / 30), rB = Math.floor(p2[k] / 30);
          if (rA !== rB) transits.push(`${g1} गते ${RASHI[rB]} ${nm}`);
        }
      }

      return {
        year: Y, shakaYear, nepalSamvat, samvatsara, ayana, ritu, enRange,
        pakshaTitle, prefix, isShukla: pk.isShukla, isAdhika: pk.isAdhika, lunarIdx: pk.lunarIdx,
        rows, posStart, posMid, posEnd, transits
      };
    });
  }

  // यजमानको तिथि पाठ (जस्तै "माघ कृष्ण पन्चमी", "कुशे औशी", "कोजाग्रत पुर्णीमा") पार्स गर्ने
  function parseTithiText(rawText) {
    const clean = String(rawText || "").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\s+/g, " ").trim();
    if (!clean) return { ok: false, reason: "खाली", raw: clean };

    // विशेष प्रसिद्ध पर्व नामहरू
    if (/कोजाग्रत/.test(clean)) return { ok: true, lunarIdx: 5, isShukla: true, dispNo: 15, label: "आश्विन शुक्ल पूर्णिमा", raw: clean };
    if (/कुशे/.test(clean)) return { ok: true, lunarIdx: 4, isShukla: false, dispNo: 30, label: "भाद्रपद कृष्ण औंसी", raw: clean };
    if (/भलभल/.test(clean)) return { ok: true, lunarIdx: 2, isShukla: false, dispNo: 8, label: "आषाढ कृष्ण अष्टमी", raw: clean };

    const MONTH_PAT = [
      [0, /बैशाख|वैशाख|बैशाष|बैसाख|बैषाख/],
      [1, /ज्येष्ठ|जेष्ठ|जेठ/],
      [2, /आषाढ|अषाढ|असार/],
      [3, /श्रावण|स्रावण|साउन/],
      [4, /भाद्रपद|भाद्र|भदौ/],
      [5, /आश्विन|आस्मिन|असोज|सोह्र\s*स[र|रा]द|सोह्र\s*श्राद्ध|पितृपक्ष/],
      [6, /कार्तिक|कात्तिक/],
      [7, /मार्गशीर्ष|मार्गशिर्ष|मंसिर/],
      [8, /पौष|पुष/],
      [9, /माघ/],
      [10, /फाल्गुन|फाल्गुण|फागुन/],
      [11, /चैत्र|चैत/]
    ];
    let lunarIdx = null;
    for (const [idx, re] of MONTH_PAT) {
      if (re.test(clean)) { lunarIdx = idx; break; }
    }

    let isShukla = null;
    if (/शुक्ल|सुक्ल/.test(clean)) isShukla = true;
    else if (/कृष्ण/.test(clean)) isShukla = false;
    else if (/सोह्र\s*स[र|रा]द|सोह्र\s*श्राद्ध|पितृपक्ष/.test(clean)) isShukla = false;

    const TITHI_PAT = [
      [30, /औंसी|औशी|अमावस्या|अमावश्या|३०|30/],
      [15, /पूर्णिमा|पुर्णिमा|पुर्णीमा|१५|15/],
      [14, /चतुर्दशी|१४|14/],
      [13, /त्रयोदशी|१३|13/],
      [12, /द्वादशी|१२|12/],
      [11, /एकादशी|११|11/],
      [10, /दशमी|दसमी|१०|10/],
      [9, /नवमी|९|9/],
      [8, /अष्टमी|८|8/],
      [7, /सप्तमी|७|7/],
      [6, /षष्ठी|षष्टी|६|6/],
      [5, /पञ्चमी|पन्चमी|पंचमी|५|5/],
      [4, /चतुर्थी|चौथी|चौथि|४|4/],
      [3, /तृतीया|तृतिया|३|3/],
      [2, /द्वितीया|द्वितिया|२|2/],
      [1, /प्रतिपदा|परेवा|१|1/]
    ];
    let dispNo = null;
    for (const [no, re] of TITHI_PAT) {
      if (re.test(clean)) { dispNo = no; break; }
    }
    if (dispNo === 15 && isShukla === false) dispNo = 30;
    if (dispNo === 30 && isShukla === null) isShukla = false;
    if (dispNo === 15 && isShukla === null) isShukla = true;

    if (lunarIdx === null || isShukla === null || dispNo === null) {
      return { ok: false, lunarIdx, isShukla, dispNo, reason: "महिना, पक्ष वा तिथि अपूर्ण", raw: clean };
    }
    const tName = dispNo === 30 ? "औंसी" : (dispNo === 15 ? "पूर्णिमा" : TITHI[dispNo - 1]);
    return {
      ok: true, lunarIdx, isShukla, dispNo,
      label: `${LUNAR_MONTH[lunarIdx]} ${isShukla ? "शुक्ल" : "कृष्ण"} ${tName}`,
      raw: clean
    };
  }

  // १२ घडी नियम अनुसार पक्ष/पात्रोबाट एक मात्र श्राद्ध मिति छान्ने
  // नियम १: १२ घडी (१२|००) भन्दा कम समयमा श्राद्ध गर्न नहुने हुँदा दोस्रो दिन < १२ घडी भए अघिल्लो दिन छान्ने
  // नियम २: दुवै दिन १२ घडी वा सोभन्दा बढी भएमा सूर्योदय भएको दोस्रो दिन छान्ने
  function pickShraddhaDay(allDays, targetIdx, startIdx, endIdx) {
    const fmtGP = gp => `${String(gp.g).padStart(2, "0")}|${String(gp.p).padStart(2, "0")}`;
    // सूर्योदयमा targetIdx भएको दिनहरू (र क्षय भएको दिन) खोज्ने
    const srIndices = [];
    for (let i = startIdx; i <= endIdx; i++) {
      if (allDays[i].tithis[0].idx === targetIdx) srIndices.push(i);
    }
    if (srIndices.length > 0) {
      // लगातार दिनहरूको अन्त्य (dLast)
      const dLastIdx = srIndices[srIndices.length - 1];
      const dLast = allDays[dLastIdx];
      const lastT = dLast.tithis[0];
      const lastG = lastT.samasta ? 60 : lastT.gp.g;
      const lastGP = fmtGP(lastT.gp);

      if (lastG < 12 && dLastIdx > 0) {
        const dPrev = allDays[dLastIdx - 1];
        const prevT = dPrev.tithis.find(t => t.idx === targetIdx);
        const prevGP = prevT ? (prevT.samasta ? "६०|००" : fmtGP(prevT.gp)) : "पूर्वदिन";
        const ruleNote = srIndices.length > 1
          ? `२ दिन (${prevGP} र ${lastGP}): दोस्रो दिन < १२ घडी भएकाले अघिल्लो दिन छानियो`
          : `अन्त्य दिन ${lastGP} (< १२ घडी) भएकाले अघिल्लो दिन छानियो`;
        return { day: dPrev, gpText: prevGP, ruleNote };
      }

      if (srIndices.length > 1) {
        const dFirst = allDays[srIndices[0]];
        const firstGP = fmtGP(dFirst.tithis[0].gp);
        return {
          day: dLast,
          gpText: lastGP,
          ruleNote: `२ दिन (${firstGP} र ${lastGP}): दुवै ≥ १२ घडी भएकाले सूर्योदय भएको दोस्रो दिन छानियो`
        };
      }
      return { day: dLast, gpText: lastGP, ruleNote: `सूर्योदय तिथि (${lastGP})` };
    }

    // यदि क्षय तिथि भए (सूर्योदयमा नपरी बीचैमा सुरु भई अर्को सूर्योदयअघि नै सकिएको)
    for (let i = startIdx; i <= endIdx; i++) {
      const r = allDays[i];
      const kt = r.tithis.find(t => t.idx === targetIdx);
      if (kt) {
        return { day: r, gpText: fmtGP(kt.gp), ruleNote: `क्षय तिथि (${fmtGP(kt.gp)})` };
      }
    }
    return null;
  }

  const _shraddhaWinCache = new Map();
  function getShraddhaWindow(refBS) {
    if (_shraddhaWinCache.has(refBS)) return _shraddhaWinCache.get(refBS);
    const years = [refBS - 1, refBS, refBS + 1, refBS + 2].filter(y => y >= 2000 && y <= 2200);
    const allDays = [], pakshaRanges = [];
    for (const Y of years) {
      for (const pk of bsLunarPakshas(Y)) {
        const sIdx = allDays.length;
        for (const r of pk.rows) allDays.push({ ...r, year: Y, pakshaTitle: pk.pakshaTitle });
        pakshaRanges.push({ pk, sIdx, eIdx: allDays.length - 1 });
      }
    }
    const win = { allDays, pakshaRanges };
    _shraddhaWinCache.set(refBS, win);
    return win;
  }

  function nextUpcomingShraddha(parsedTithi, refDate) {
    if (!parsedTithi || !parsedTithi.ok) return null;
    const d0 = refDate instanceof Date ? refDate : new Date();
    const todayJD = jd(d0.getFullYear(), d0.getMonth() + 1, d0.getDate(), 0);
    const refBS = d0.getFullYear() + 57;
    const targetIdx = parsedTithi.isShukla ? (parsedTithi.dispNo - 1) : (parsedTithi.dispNo === 30 ? 29 : 15 + parsedTithi.dispNo - 1);

    const { allDays, pakshaRanges } = getShraddhaWindow(refBS);
    for (const pr of pakshaRanges) {
      const { pk, sIdx, eIdx } = pr;
      if (pk.isAdhika || pk.lunarIdx !== parsedTithi.lunarIdx || pk.isShukla !== parsedTithi.isShukla) continue;
      const picked = pickShraddhaDay(allDays, targetIdx, sIdx, eIdx);
      if (picked && picked.day.j >= todayJD) {
        const daysLeft = Math.round(picked.day.j - todayJD);
        return {
          day: picked.day,
          daysLeft,
          gpText: picked.gpText,
          ruleNote: picked.ruleNote,
          pakshaTitle: picked.day.pakshaTitle,
          year: picked.day.year,
          samvatsara: pk.samvatsara,
          ayana: pk.ayana,
          ritu: pk.ritu,
          lunarIdx: pk.lunarIdx,
          isShukla: pk.isShukla,
          isAdhika: pk.isAdhika,
          prefix: pk.prefix
        };
      }
    }
    return null;
  }

  // संक्रान्ति: सूर्य k×३०° पुग्ने क्षण
  const sankranti = (k, jdGuess) => solve(sunSidereal, 30 * k, jdGuess, 20);

  // बिक्रम संवत् Y: बैशाखदेखि चैतसम्मका महिना सुरु हुने मिति
  // नियम (हिमाल पञ्चाङ्ग २०८२/२०८३ अनुसार): सामान्यतया संक्रान्ति परेको नेपाल समयको मिति (मध्यरात्रि-देखि-मध्यरात्रि) नै गते १;
  // तर मकर संक्रान्ति (माघ, k=9) सूर्यास्तपछि राति परेमा "परेद्युः पुण्यकालः" भई भोलिपल्ट माघ १ हुन्छ।
  function bsYear(Y) {
    const g = Y - 57, out = [];
    for (let k = 0; k < 12; k++) {
      const sj = sankranti(k, jd(g, 4, 14, 0) + 30.44 * k);
      const p = nptParts(sj);
      let day = { y: p.y, m: p.m, d: p.d };
      if (k === 9) {
        const sunset = jd(p.y, p.m, p.d, 0) + (sunriseSunset(p.y, p.m, p.d).set / 60 - NPT) / 24;
        if (sj > sunset) {
          const next = fromJD(jd(p.y, p.m, p.d, 0) + 1.5);
          day = { y: next.y, m: next.m, d: next.d };
        }
      }
      out.push({ k, name: MONTH[k], sankranti: sj, start: day });
    }
    for (let k = 0; k < 12; k++) {
      const a = jd(out[k].start.y, out[k].start.m, out[k].start.d, 0);
      const bj = k < 11 ? out[k + 1].start : (() => { const sj = sankranti(0, jd(g + 1, 4, 14, 0)); const p = nptParts(sj); return { y: p.y, m: p.m, d: p.d }; })();
      out[k].days = Math.round(jd(bj.y, bj.m, bj.d, 0) - a);
    }
    return out;
  }

  // कुनै पनि बिक्रम संवत् वर्षको लागि महिना-सूची (Y=2082,2083,…)
// आन्तरिक रूपमा g = Y - 57 (ग्रेगोरियन वर्ष) प्रयोग गर्छ।
function bsYearRange(Y) { return bsYear(Y); }

// दुई पञ्चाङ्गबीचको तुलना: कुन दिउँसोको तिथि/नक्षत्र फरक छ भनेर फेला पार्ने
// panchangaA, panchangaB फंक्शन हुन् जसले (jd) -> {tithi:{no,name},nakshatra:{no,name},yoga:{no,name},karana:{no,name}} फर्काउँछन्।
function comparePanchangas(panchangaA, panchangaB, jdStart, jdEnd) {
  const diffs = [];
  for (let j = jdStart; j <= jdEnd; j += 1) {
    const a = panchangaA(j);
    const b = panchangaB(j);
    if (a.tithi.no !== b.tithi.no || a.nakshatra.no !== b.nakshatra.no ||
        a.yoga.no !== b.yoga.no || a.karana.no !== b.karana.no) {
      const p = nptParts(j);
      diffs.push({
        y: p.y, m: p.m, d: p.d,
        tithi: [a.tithi.no, b.tithi.no],
        nakshatra: [a.nakshatra.no, b.nakshatra.no],
        yoga: [a.yoga.no, b.yoga.no],
        karana: [a.karana.no, b.karana.no]
      });
    }
  }
  return diffs;
}

const api = { jd, fromJD, nptJD, nptParts, weekday, sunSidereal, moonSidereal, elongation, panchangaAt, sankranti, bsYear, bsYearRange,
    sunriseSunset, sunriseJD, sunsetJD, solve, tithiName, karanaSequence, midTithiKarana, MONTH, WEEK, NAK, YOGA, TITHI, comparePanchangas,
    LUNAR_MONTH, NEPAL_MONTH, WEEK_SHORT, NAK_SHORT, YOGA_SHORT, KARAN_SHORT, RASHI, ANANDADI, SAMVATSARA,
    toGP, dayLengthGP, karanaShort, anandadiYoga, tithiSequence, nakshatraSequence, yogaSequence, chandraRashiSequence, bhadraEvents,
    planetaryPositions, fmtDMS, bsLunarPakshas,
    parseTithiText, pickShraddhaDay, nextUpcomingShraddha };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Patro = api;
})(typeof window !== "undefined" ? window : globalThis);
