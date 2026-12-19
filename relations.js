/* यजमानको पारिवारिक विवरण पढ्ने तथा मिलाउने सहायक (ब्राउजर र Node दुवैमा चल्छ) */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PatroRelations = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  // "यथानाम" श्राद्ध/संकल्पमा नाम थाहा नभएको व्यक्तिका लागि प्रयोग हुने वैध नाम हो, त्यसैले यसलाई हटाइँदैन।
  const YATHANAM_RE = /^(?:यथानाम|यथानम|यथा\s*नाम)$/u;
  const PLACEHOLDER_RE = /^(?:थानाम|अज्ञात)$/u;
  const GOTRA_PLACEHOLDERS = new Set(["मातामह", "मावली", "मामा", "गोत्र", "गोत्रा", "अज्ञात"]);
  const SPOUSE_RE = /(^|\s)(?:सपत्नी|सप्तनी)(?=\s|$)/u;

  function cleanText(raw) {
    return String(raw == null ? "" : raw)
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isPlaceholder(text) {
    const s = cleanText(text);
    return !s || PLACEHOLDER_RE.test(s) || s === "-" || s === "—";
  }

  function normalizeName(raw) {
    let s = cleanText(raw)
      .replace(/^[\-–—•·]+/u, "")
      .replace(/[\-–—,;:।]+$/u, "")
      .replace(/\s+/g, " ")
      .trim();
    if (isPlaceholder(s)) return "";
    // नामसँगै लेखिएको अन्य मात्र-स्थानधारक (जस्तै "अज्ञात") हटाउने; "यथानाम" यथावत् राख्ने
    const tokens = s.split(" ").filter(Boolean);
    const kept = tokens
      .filter(t => !PLACEHOLDER_RE.test(t))
      .map(t => (YATHANAM_RE.test(t) ? "यथानाम" : t));
    if (kept.length) s = kept.join(" ");
    return s;
  }

  // गोत्रलाई एकरूप बनाउने: "कौडिन्य" => "कौडिन्य गोत्र", "कास्यप गोत्रा" => "कास्यप गोत्र"
  function formatGotra(raw) {
    let base = cleanText(raw)
      .replace(/(^|\s)गोत्रा?(?=\s|$)/gu, " ")
      .replace(/[,;:।]+$/u, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!base || isPlaceholder(base) || GOTRA_PLACEHOLDERS.has(base)) return "";
    return base + " गोत्र";
  }

  function stripRolePrefix(text) {
    let s = cleanText(text);
    // "संजय को जायापिता लोक बहादुर" जस्ता अतिरिक्त वाक्यांश हटाउने
    s = s.replace(/^.*?जायापिता\s+/u, "");
    s = s.replace(/^(?:बृद्घ|बृद्ध|बृहत्)\s+/u, "");
    s = s.replace(/^(?:ज्येष्ठ|मध्यम|कनिष्ठ)\s*मातुल\s*/u, "");
    s = s.replace(/^(?:पितृश्वसा|पित्रिश्वसा|मातृश्वसा|मातुल|जायापिता|गायत्री\s*गुरु)\s*/u, "");
    return s.trim();
  }

  // पाठलाई "१ ... २ ..." वा "क, ख" नम्बर अनुसार टुक्र्याउने
  function splitMarked(raw) {
    const s = cleanText(raw);
    const re = /(^|\s)([१-९])[.)]?\s*/gu;
    const matches = [];
    let m;
    while ((m = re.exec(s)) !== null) {
      matches.push({ start: m.index, end: re.lastIndex, marker: m[2] });
    }
    if (!matches.length) return { prefix: s, items: [] };
    const prefix = s.slice(0, matches[0].start).trim();
    const items = [];
    for (let i = 0; i < matches.length; i++) {
      const segmentStart = matches[i].end;
      const segmentEnd = i + 1 < matches.length ? matches[i + 1].start : s.length;
      const text = s.slice(segmentStart, segmentEnd).trim();
      const priorText = i === 0 ? prefix : s.slice(matches[i - 1].end, matches[i].start);
      if (text) {
        items.push({
          marker: matches[i].marker,
          text,
          precededBySpouse: /(?:सपत्नी|सपतनी)\s*$/u.test(priorText)
        });
      }
    }
    return { prefix, items };
  }

  // सामान्य नाम-सूची (माता/प्रमाता, सपत्नी आदि): "१ राम कुमारी २ रोहिणी" => "राम कुमारी, रोहिणी"
  function parseNameSequence(raw, opts) {
    opts = opts || {};
    const s = cleanText(raw);
    if (!s) return "";
    const hasMarkers = /(^|\s)[१-९][.)]?/u.test(s);
    let parts = [];
    if (hasMarkers) {
      let prevEnd = 0;
      let m;
      const re = /(^|\s)([१-९])[.)]?\s*/gu;
      let prefix = "";
      let first = true;
      while ((m = re.exec(s)) !== null) {
        if (first) {
          prefix = s.slice(0, m.index).trim();
          if (prefix) parts.push(prefix);
          first = false;
        } else {
          const between = s.slice(prevEnd, m.index).trim();
          if (between) parts.push(between);
        }
        prevEnd = re.lastIndex;
      }
      const tail = s.slice(prevEnd).trim();
      if (tail) parts.push(tail);
    } else {
      parts = [s];
    }
    const names = [];
    for (const part of parts) {
      for (const piece of String(part).split(/[,\u060C]/)) {
        const nm = normalizeName(piece);
        if (nm) names.push(nm);
      }
    }
    const sep = opts.sep || ", ";
    return names.join(sep);
  }

  function parseAncestorNames(raw) {
    return parseNameSequence(raw, { sep: ", " });
  }

  function extractGotra(s) {
    const m = s.match(/(^|\s)(गोत्रा?)(?=\s|$)/u);
    if (!m) return { found: false, gotra: "", rest: s };
    const tokenStart = m.index + m[1].length;
    const tokenEnd = tokenStart + m[2].length;
    const before = s.slice(0, tokenStart).trim();
    const rest = s.slice(tokenEnd).trim();
    return { found: true, gotra: formatGotra(before), rest };
  }

  function parsePersonSegment(text, opts) {
    opts = opts || {};
    let s = cleanText(text);
    if (!s) return null;
    s = stripRolePrefix(s);
    if (!s) return null;

    let gotra = opts.defaultGotra || "";
    const g = extractGotra(s);
    if (g.found) {
      gotra = g.gotra;
      s = g.rest;
    }
    if (!s) return { name: "", gotra, spouse: "" };

    let namePart = s;
    let spousePart = "";
    const sp = s.match(SPOUSE_RE);
    if (sp) {
      const kwStart = sp.index + sp[1].length;
      const kwEnd = kwStart + (sp[0].length - sp[1].length);
      const before = s.slice(0, kwStart).trim();
      const after = s.slice(kwEnd).trim();
      if (after) {
        namePart = before;
        spousePart = after;
      } else {
        // "गंगाधर शर्मा यथानाम सपत्नी" जस्तो अन्त्यमा सपत्नी लेखिएको अवस्था
        const toks = before.split(/\s+/u).filter(Boolean);
        if (toks.length >= 2) {
          spousePart = toks.pop();
          namePart = toks.join(" ");
        } else {
          namePart = before;
        }
      }
    }

    const name = normalizeName(namePart);
    const spouse = parseNameSequence(spousePart, { sep: ", " });
    return { name, gotra, spouse };
  }

  function finalizeRows(rows, rawHadText) {
    const meaningful = rows.filter(r => r && (r.name || r.spouse));
    if (meaningful.length) return meaningful;
    if (rawHadText || rows.length) return [{ name: "", gotra: rows[0] ? rows[0].gotra || "" : "", spouse: "" }];
    return [];
  }

  // एउटा फिल्डको पाठबाट सम्बन्धित व्यक्तिहरूको सूची निकाल्ने
  function parseRelativeList(raw, opts) {
    opts = opts || {};
    const s = cleanText(raw);
    if (!s) return [];

    const hasMarkers = /(^|\s)[१-९][.)]?/u.test(s);

    if (!hasMarkers) {
      const chunks = s.split(/[,\u060C]/).map(x => x.trim()).filter(Boolean);
      const rows = [];
      let carriedGotra = "";
      for (const chunk of chunks) {
        const chunkGotra = extractGotra(stripRolePrefix(chunk));
        if (chunkGotra.found && !chunkGotra.rest) {
          // गोत्र मात्र लेखिएको खण्ड: पछि आउने नामहरूमा त्यही गोत्र लागू गर्ने
          carriedGotra = chunkGotra.gotra || "";
          continue;
        }
        const row = parsePersonSegment(chunk, { defaultGotra: carriedGotra });
        if (!row) continue;
        if (row.gotra) carriedGotra = row.gotra;
        rows.push(row);
      }
      return finalizeRows(rows, true);
    }

    // marker सहितको पाठ: पहिलो marker सपत्नी पछि आएमा त्यो एउटै व्यक्तिका धेरै सपत्नी हुन्
    const firstMarker = s.match(/(^|\s)([१-९])[.)]?\s*/u);
    const prefixBeforeFirst = firstMarker ? s.slice(0, firstMarker.index).trim() : "";
    if (firstMarker && prefixBeforeFirst && /(?:सपत्नी|सप्तनी)\s*$/u.test(prefixBeforeFirst)) {
      const row = parsePersonSegment(s, { defaultGotra: opts.defaultGotra || "" });
      return finalizeRows(row ? [row] : [], true);
    }

    const { prefix, items } = splitMarked(s);
    let commonGotra = opts.defaultGotra || "";
    const rows = [];
    let prefixAsPerson = "";

    if (prefix) {
      const g = extractGotra(prefix);
      if (g.found && !g.rest && !/(?:सपत्नी|सप्तनी)/u.test(prefix)) {
        commonGotra = g.gotra;
      } else {
        prefixAsPerson = prefix;
      }
    }

    if (prefixAsPerson) {
      const row = parsePersonSegment(prefixAsPerson, { defaultGotra: commonGotra });
      if (row) rows.push(row);
    }
    for (const item of items) {
      const row = parsePersonSegment(item.text, { defaultGotra: commonGotra });
      if (row) rows.push(row);
    }
    return finalizeRows(rows, true);
  }

  function parseFields(values, opts) {
    const rows = [];
    for (const raw of values) {
      const s = cleanText(raw);
      if (!s) continue;
      const parsed = parseRelativeList(s, opts);
      for (const row of parsed) rows.push(row);
    }
    return rows;
  }

  function deriveAddress(entry) {
    const e = entry || {};
    const explicit = cleanText(e["ठेगाना"] || e["ठेगाना "] || e["address"] || "");
    if (explicit) return explicit;
    return "";
  }

  // सम्पादन फारम तथा श्राद्धमा लिने नामको सूचीको लागि नाताको केन्द्रीय सूची
  // (यही क्रम नै फारम र श्राद्ध-नाम सूचीको इन्ट्रि क्रम हो)
  const RELATION_GROUPS = [
    {
      id: "pitriLine",
      title: "पिता–पितामह वंश",
      fields: [
        { key: "पिता", label: "पिता", kind: "simple", relation: "पिता" },
        { key: "माता", label: "माता", kind: "simple", relation: "माता" },
        { key: "प्रपिता", label: "प्रपिता", kind: "simple", relation: "प्रपिता" },
        { key: "प्रमाता", label: "प्रमाता", kind: "simple", relation: "प्रमाता" },
        { key: "बृ प्रपिता", label: "बृद्ध प्रपिता", kind: "simple", relation: "बृद्ध प्रपिता" },
        { key: "बृ प्रमाता", label: "बृद्ध प्रमाता", kind: "simple", relation: "बृद्ध प्रमाता" }
      ]
    },
    {
      id: "matriLine",
      title: "मातामह वंश",
      fields: [
        { key: "मातामह", label: "मातामह", kind: "simple", relation: "मातामह" },
        { key: "मातामही", label: "मातामही", kind: "simple", relation: "मातामही" },
        { key: "प्र मातामह", label: "प्रमातामह", kind: "simple", relation: "प्रमातामह" },
        { key: "प्र मातामही", label: "प्रमातामही", kind: "simple", relation: "प्रमातामही" },
        { key: "बृप्रमातामह", label: "बृद्ध मातामह", kind: "simple", relation: "बृद्ध मातामह" },
        { key: "बृप्रमातामही", label: "बृद्ध मातामही", kind: "simple", relation: "बृद्ध मातामही" }
      ]
    },
    {
      id: "fatherSiblings",
      title: "पितृव्य तथा भ्रातृ-भगिनी",
      fields: [
        { key: "ज्येष्ठ पिता", label: "ज्येष्ठ पितृव्य", kind: "relative", relation: "ज्येष्ठ पितृव्य", spouseRelation: "ज्येष्ठ पितृव्यपत्नी" },
        { key: "मध्यम पिता", label: "मध्यम पितृव्य", kind: "relative", relation: "मध्यम पितृव्य", spouseRelation: "मध्यम पितृव्यपत्नी" },
        { key: "कनिष्ठ पिता", label: "कनिष्ठ पितृव्य", kind: "relative", relation: "कनिष्ठ पितृव्य", spouseRelation: "कनिष्ठ पितृव्यपत्नी" },
        { key: "भ्रात १", label: "भ्राता १", kind: "relative", relation: "भ्राता १", spouseRelation: "भ्रातृपत्नी १" },
        { key: "भ्रात २", label: "भ्राता २", kind: "relative", relation: "भ्राता २", spouseRelation: "भ्रातृपत्नी २" },
        { key: "भगिनी", label: "भगिनी १", kind: "relative", relation: "भगिनी १", spouseRelation: "भगिनीपति १" },
        { key: "भगीनी", label: "भगिनी २", kind: "relative", relation: "भगिनी २", spouseRelation: "भगिनीपति २" }
      ]
    },
    {
      id: "maternalAndAunts",
      title: "मातुल, पितृश्वसा तथा मातृश्वसा",
      fields: [
        { key: "मातुल", label: "मातुल", kind: "relative", relation: "मातुल", spouseRelation: "मातुलानी" },
        { key: "पितृश्वसा", label: "पितृश्वसा", kind: "relative", relation: "पितृश्वसा", spouseRelation: "पितृश्वसापति" },
        { key: "मातृश्वसा", label: "मातृश्वसा", kind: "relative", relation: "मातृश्वसा", spouseRelation: "मातृश्वसापति" }
      ]
    },
    {
      id: "inLawsAndGuru",
      title: "श्वशुर–श्वश्रू तथा गुरु",
      fields: [
        { key: "जायापिता", label: "श्वशुर–श्वश्रू", kind: "relative", relation: "श्वशुर", spouseRelation: "श्वश्रू" },
        { key: "गायत्री गुरु", label: "गुरु", kind: "relative", relation: "गुरु", spouseRelation: "गुरुपत्नी" }
      ]
    }
  ];

  const RELATION_FIELDS = RELATION_GROUPS.reduce((all, group) => {
    group.fields.forEach(field => all.push(Object.assign({ group: group.id }, field)));
    return all;
  }, []);

  // महिलाले गर्ने श्राद्धमा प्रयोग हुने श्वसुर-वंशका नाता (सपत्नी सहित)
  const SWASUR_RELATION_OPTIONS = ["स्वसुर", "प्रश्वसुर", "बृद्ध प्रश्वसुर"];
  const SWASUR_ALIASES = {
    "स्वसुर": "स्वसुर",
    "ससुर": "स्वसुर",
    "श्वसुर": "स्वसुर",
    "प्रश्वसुर": "प्रश्वसुर",
    "प्र स्वसुर": "प्रश्वसुर",
    "प्रस्वसुर": "प्रश्वसुर",
    "प्र ससुर": "प्रश्वसुर",
    "प्रससुर": "प्रश्वसुर",
    "बृद्ध प्रश्वसुर": "बृद्ध प्रश्वसुर",
    "बृद्ध स्वसुर": "बृद्ध प्रश्वसुर",
    "बृद्ध ससुर": "बृद्ध प्रश्वसुर",
    "बृ प्रस्वसुर": "बृद्ध प्रश्वसुर",
    "बृप्रस्वसुर": "बृद्ध प्रश्वसुर",
    "बृ प्रससुर": "बृद्ध प्रश्वसुर",
    "बृप्रससुर": "बृद्ध प्रश्वसुर"
  };
  const HUSBAND_RELATION = "पति";

  function swasurCanonicalRelation(raw) {
    return SWASUR_ALIASES[cleanText(raw)] || "";
  }

  function relationNeedsSpouse(raw) {
    return !!swasurCanonicalRelation(raw);
  }

  function isHusbandRelation(raw) {
    return cleanText(raw) === HUSBAND_RELATION;
  }

  // अन्य समूहबाट छानिएका पति/श्वसुर-वंशका पङ्क्तिहरू भ्यु र श्राद्ध-सूचीमा पिताभन्दा माथि देखाउन क्रम
  function specialOtherRelationRank(raw) {
    if (isHusbandRelation(raw)) return 0;
    const canon = swasurCanonicalRelation(raw);
    if (!canon) return -1;
    const idx = SWASUR_RELATION_OPTIONS.indexOf(canon);
    return idx >= 0 ? idx + 1 : -1;
  }

  // सम्पादन फारमको नाता ड्रपडाउन — सबै नाता संस्कृत रूपमा, इन्ट्रि क्रमै
  const RELATION_OPTIONS = [
    "पिता", "माता", "प्रपिता", "प्रमाता", "बृद्ध प्रपिता", "बृद्ध प्रमाता",
    "मातामह", "मातामही", "प्रमातामह", "प्रमातामही", "बृद्ध मातामह", "बृद्ध मातामही",
    "ज्येष्ठ पितृव्य", "ज्येष्ठ पितृव्यपत्नी",
    "मध्यम पितृव्य", "मध्यम पितृव्यपत्नी",
    "कनिष्ठ पितृव्य", "कनिष्ठ पितृव्यपत्नी",
    "भ्राता १", "भ्रातृपत्नी १", "भ्राता २", "भ्रातृपत्नी २",
    "भगिनी १", "भगिनीपति १", "भगिनी २", "भगिनीपति २",
    "मातुल", "मातुलानी",
    "पितृश्वसा", "पितृश्वसापति",
    "मातृश्वसा", "मातृश्वसापति",
    "श्वशुर", "श्वश्रू", "स्वसुर", "प्रश्वसुर", "बृद्ध प्रश्वसुर", "गुरु", "गुरुपत्नी",
    "ज्येष्ठ भ्राता", "ज्येष्ठ भ्रातृपत्नी", "ज्येष्ठ भगिनी", "ज्येष्ठ भगिनीपति",
    "पुत्र", "पुत्री", "पत्नी", "पति", "भ्राता", "भगिनी",
    "भागिनेय", "भागिनेयी", "जामाता", "पुत्रवधू", "पौत्र", "पौत्री",
    "अन्य"
  ];

  const SPECIAL_RELATION_OPTIONS = RELATION_OPTIONS.slice();

  // ================== नयाँ समूहबद्ध पारिवारिक फारम / भ्यु ==================
  // प्रत्येक समूहमा एउटा गोत्र र तोकिएका जोडी-पङ्क्तिहरू हुन्छन्।
  // rows[].left / right भनेको पङ्क्तिको बायाँ/दायाँ लेबल हो; right नभएको पङ्क्तिमा सपत्नी हुँदैन।
  const FAMILY_GROUP_DEFS = [
    {
      id: "pitri",
      title: "पितृ वंश",
      defaultGotraKey: "गोत्र१",
      rows: [
        { left: "पिता", right: "माता" },
        { left: "प्रपिता", right: "प्रमाता" },
        { left: "बृद्ध प्रपिता", right: "बृद्ध प्रमाता" }
      ]
    },
    {
      id: "matri",
      title: "मातृ वंश",
      defaultGotraKey: "गोत्र२",
      rows: [
        { left: "मातामह", right: "मातामही" },
        { left: "प्रमातामह", right: "प्रमातामही" },
        { left: "बृद्ध मातामह", right: "बृद्ध मातामही" }
      ]
    },
    {
      id: "fatherBrothers",
      title: "पितृव्य",
      defaultGotraKey: "गोत्र१",
      rows: [
        { left: "ज्येष्ठ पितृव्य", right: "सपत्नी", repeatable: true },
        { left: "मध्यम पितृव्य", right: "सपत्नी", repeatable: true, plus: true },
        { left: "कनिष्ठ पितृव्य", right: "सपत्नी", repeatable: true }
      ]
    },
    {
      id: "maternalUncles",
      title: "मातुल",
      defaultGotraKey: "गोत्र२",
      rows: [
        { left: "मातुल", right: "सपत्नी", repeatable: true, plus: true }
      ]
    },
    {
      id: "paternalAunts",
      title: "पितृश्वसा",
      defaultGotraKey: "गोत्र१",
      rows: [
        { left: "पितृश्वसा", right: null, repeatable: true, plus: true }
      ]
    },
    {
      id: "maternalAunts",
      title: "मातृश्वसा",
      defaultGotraKey: "गोत्र२",
      rows: [
        { left: "मातृश्वसा", right: null, repeatable: true, plus: true }
      ]
    },
    {
      id: "brothers",
      title: "भ्राता",
      defaultGotraKey: "गोत्र१",
      rows: [
        { left: "भ्राता", right: "सपत्नी", repeatable: true, plus: true }
      ]
    },
    {
      id: "sisters",
      title: "भगिनी",
      defaultGotraKey: "गोत्र१",
      rows: [
        { left: "भगिनी", right: null, repeatable: true, plus: true }
      ]
    },
    {
      id: "inLaws",
      title: "श्वशुर-श्वश्रू",
      defaultGotraKey: "",
      rows: [
        { left: "श्वशुर", right: "सपत्नी", repeatable: true }
      ]
    },
    {
      id: "guru",
      title: "गुरु",
      defaultGotraKey: "",
      rows: [
        { left: "गुरु", right: "सपत्नी", repeatable: true }
      ]
    },
    {
      id: "other",
      title: "अन्य",
      defaultGotraKey: "",
      rows: [
        { left: "अन्य", right: null, repeatable: true, plus: true }
      ]
    }
  ];

  const FAMILY_PRIMARY_OPTIONS = [
    "पिता", "माता", "प्रपिता", "प्रमाता", "बृद्ध प्रपिता", "बृद्ध प्रमाता",
    "मातामह", "मातामही", "प्रमातामह", "प्रमातामही", "बृद्ध मातामह", "बृद्ध मातामही",
    "ज्येष्ठ पितृव्य", "मध्यम पितृव्य", "कनिष्ठ पितृव्य",
    "मातुल", "पितृश्वसा", "मातृश्वसा", "भ्राता", "भगिनी", "श्वशुर", "गुरु"
  ];
  const FAMILY_RELATION_OPTIONS = FAMILY_PRIMARY_OPTIONS
    .concat(RELATION_OPTIONS)
    .filter((v, i, arr) => v && arr.indexOf(v) === i);
  const SPOUSE_RELATION_OPTIONS = ["सपत्नी", "पति", "पत्नी"];

  function familyDefById(id) {
    return FAMILY_GROUP_DEFS.find(d => d.id === id) || null;
  }

  function defaultGroupGotra(def, entry) {
    const key = def && def.defaultGotraKey;
    if (!key) return "";
    return formatGotra((entry || {})[key] || "");
  }

  function normalizeNameList(raw) {
    return parseNameSequence(raw, { sep: ", " });
  }

  function makeDefaultFamilyRow(defRow, slot) {
    return {
      slot,
      added: false,
      left: { relation: defRow.left, name: "" },
      right: defRow.right ? { relation: defRow.right, name: "" } : null
    };
  }

  function normalizeStoredFamilyRow(raw, def, idx) {
    const src = raw && typeof raw === "object" ? raw : {};
    let slot = Number.isInteger(src.slot) && def.rows[src.slot] ? src.slot : -1;
    if (slot < 0) slot = idx >= 0 && idx < def.rows.length ? idx : 0;
    const defRow = def.rows[slot] || def.rows[0];
    const leftSrc = src.left && typeof src.left === "object" ? src.left : {};
    const rightSrc = src.right && typeof src.right === "object" ? src.right : null;
    const rawLeftRel = cleanText(leftSrc.relation || "") || defRow.left || "";
    // पुराना/नेपाली नाता नाम र "अन्य" समूहका स्वसुर alias लाई canonical संस्कृत नातामा ल्याउने
    const leftRel = def.id === "other"
      ? (swasurCanonicalRelation(rawLeftRel) || canonicalRelationLabel(rawLeftRel))
      : canonicalRelationLabel(rawLeftRel);
    const leftName = normalizeNameList(leftSrc.name || "");
    // नियमित समूहमा दायाँ साथी पहिले नै निर्धारित हुन्छ; "अन्य" समूहमा स्वसुर-वंश छान्दा
    // (वा पहिले नै सुरक्षित भएको खण्ड भए) सपत्नीको खण्ड पनि सुरक्षित राख्ने
    const hasStoredRight = !!rightSrc && (!!cleanText(rightSrc.relation || "") || !!cleanText(rightSrc.name || ""));
    const needsRight = !!defRow.right || hasStoredRight || (def.id === "other" && relationNeedsSpouse(leftRel));
    let right = null;
    if (needsRight) {
      const fallbackRel = defRow.right || "सपत्नी";
      const rightRel = canonicalRelationLabel(cleanText((rightSrc && rightSrc.relation) || "") || fallbackRel);
      const rightName = normalizeNameList((rightSrc && rightSrc.name) || "");
      right = { relation: rightRel, name: rightName };
    }
    return {
      slot,
      added: !!src.added,
      left: { relation: leftRel, name: leftName },
      right
    };
  }

  function loadStoredFamilyGroups(entry) {
    const e = entry || {};
    const stored = Array.isArray(e["पारिवारिक समूह"]) ? e["पारिवारिक समूह"] : [];
    const byId = new Map();
    for (const g of stored) {
      if (g && typeof g === "object" && g.id) byId.set(g.id, g);
    }
    return FAMILY_GROUP_DEFS.map(def => {
      const sg = byId.get(def.id);
      const defaults = def.rows.map((r, i) => makeDefaultFamilyRow(r, i));
      const group = {
        id: def.id,
        title: def.title,
        gotra: sg && sg.gotra != null ? cleanText(sg.gotra) : defaultGroupGotra(def, e),
        rows: defaults
      };
      if (sg && Array.isArray(sg.rows) && sg.rows.length) {
        const rows = sg.rows.map((sr, idx) => normalizeStoredFamilyRow(sr, def, idx));
        // पुरानो/अपूर्ण डेटामा पनि तोकिएका आधारभूत पङ्क्तिहरू सधैं उपलब्ध हुनुपर्छ
        def.rows.forEach((_, slot) => {
          if (!rows.some(r => r.slot === slot)) {
            let insertAt = rows.findIndex(r => typeof r.slot === "number" && r.slot > slot);
            if (insertAt < 0) {
              for (let k = rows.length - 1; k >= 0; k--) {
                if (typeof rows[k].slot === "number" && rows[k].slot < slot) { insertAt = k + 1; break; }
              }
            }
            if (insertAt < 0) insertAt = rows.length;
            rows.splice(insertAt, 0, defaults[slot]);
          }
        });
        group.rows = rows;
      }
      return group;
    });
  }

  function familyRowHasData(row) {
    return !!(row && ((row.left && row.left.name) || (row.right && row.right.name)));
  }

  function familyAppendName(existing, extra) {
    const a = normalizeNameList(existing);
    const b = normalizeNameList(extra);
    if (!b) return a;
    if (!a) return b;
    return a + ", " + b;
  }

  function insertFamilyRowAfterSlot(group, slot, newRow) {
    let insertAt = -1;
    for (let i = group.rows.length - 1; i >= 0; i--) {
      if (group.rows[i].slot === slot) { insertAt = i + 1; break; }
    }
    if (insertAt < 0) insertAt = group.rows.length;
    group.rows.splice(insertAt, 0, newRow);
    return newRow;
  }

  function makeExtraFamilyRow(group, slot, opts) {
    const def = familyDefById(group.id);
    const defRow = def && def.rows[slot] ? def.rows[slot] : { left: opts && opts.leftRel || "अन्य", right: null };
    const row = makeDefaultFamilyRow(defRow, slot);
    row.added = true;
    if (opts) {
      if (opts.leftRel) row.left.relation = opts.leftRel;
      if (opts.leftName) row.left.name = normalizeNameList(opts.leftName);
      if (row.right) {
        if (opts.rightRel) row.right.relation = opts.rightRel;
        if (opts.rightName) row.right.name = normalizeNameList(opts.rightName);
      }
    }
    return row;
  }

  // पुरानो/सामान्य नाता-पङ्क्तिलाई नयाँ समूह संरचनामा मिलाउने नक्सा
  const FAMILY_RELATION_MAP = new Map();
  const FAMILY_SPOUSE_CANONICAL = {
    "ज्येष्ठ पितृव्य": "ज्येष्ठ पितृव्यपत्नी",
    "मध्यम पितृव्य": "मध्यम पितृव्यपत्नी",
    "कनिष्ठ पितृव्य": "कनिष्ठ पितृव्यपत्नी",
    "मातुल": "मातुलानी",
    "भ्राता": "भ्रातृपत्नी",
    "भ्राता १": "भ्रातृपत्नी १",
    "भ्राता २": "भ्रातृपत्नी २",
    "श्वशुर": "श्वश्रू",
    "गुरु": "गुरुपत्नी"
  };

  function famRegSlot(rel, groupId, slot, side) {
    FAMILY_RELATION_MAP.set(cleanText(rel), { type: "slot", groupId, slot, side });
  }
  function famRegLeft(rel, groupId, slot, primary) {
    FAMILY_RELATION_MAP.set(cleanText(rel), { type: "left", groupId, slot, primary });
  }
  function famRegSpouse(rel, groupId, slot, primary) {
    FAMILY_RELATION_MAP.set(cleanText(rel), { type: "spouse", groupId, slot, primary });
  }

  // पितृ वंश
  famRegSlot("पिता", "pitri", 0, "left");
  famRegSlot("माता", "pitri", 0, "right");
  famRegSlot("प्रपिता", "pitri", 1, "left");
  famRegSlot("प्रमाता", "pitri", 1, "right");
  famRegSlot("बृद्ध प्रपिता", "pitri", 2, "left");
  famRegSlot("बृद्ध प्रमाता", "pitri", 2, "right");
  // मातृ वंश
  famRegSlot("मातामह", "matri", 0, "left");
  famRegSlot("मातामही", "matri", 0, "right");
  famRegSlot("प्रमातामह", "matri", 1, "left");
  famRegSlot("प्रमातामही", "matri", 1, "right");
  famRegSlot("बृद्ध मातामह", "matri", 2, "left");
  famRegSlot("बृद्ध मातामही", "matri", 2, "right");
  // पितृव्य (पिताका भ्राता)
  for (const [left, spouse, slot] of [
    ["ज्येष्ठ पितृव्य", "ज्येष्ठ पितृव्यपत्नी", 0],
    ["मध्यम पितृव्य", "मध्यम पितृव्यपत्नी", 1],
    ["कनिष्ठ पितृव्य", "कनिष्ठ पितृव्यपत्नी", 2]
  ]) {
    famRegLeft(left, "fatherBrothers", slot, left);
    famRegSpouse(spouse, "fatherBrothers", slot, left);
  }
  // मातुल
  famRegLeft("मातुल", "maternalUncles", 0, "मातुल");
  famRegSpouse("मातुलानी", "maternalUncles", 0, "मातुल");
  // पितृश्वसा (सपत्नी हुँदैन)
  famRegLeft("पितृश्वसा", "paternalAunts", 0, "पितृश्वसा");
  // मातृश्वसा (सपत्नी हुँदैन)
  famRegLeft("मातृश्वसा", "maternalAunts", 0, "मातृश्वसा");
  // भ्राता
  ["भ्राता", "भ्राता १", "भ्राता २"].forEach(r => famRegLeft(r, "brothers", 0, "भ्राता"));
  ["भ्रातृपत्नी", "भ्रातृपत्नी १", "भ्रातृपत्नी २"].forEach(r => famRegSpouse(r, "brothers", 0, "भ्राता"));
  // भगिनी (सपत्नी हुँदैन)
  ["भगिनी", "भगिनी १", "भगिनी २"].forEach(r => famRegLeft(r, "sisters", 0, "भगिनी"));
  // श्वशुर–श्वश्रू
  famRegLeft("श्वशुर", "inLaws", 0, "श्वशुर");
  famRegSpouse("श्वश्रू", "inLaws", 0, "श्वशुर");
  // गुरु
  famRegLeft("गुरु", "guru", 0, "गुरु");
  famRegSpouse("गुरुपत्नी", "guru", 0, "गुरु");

  function applyRelationRowsToFamilyGroups(groups, relRows) {
    const groupOf = id => groups.find(g => g.id === id) || null;
    const lastByPrimary = new Map();

    for (const rr of (relRows || [])) {
      if (!rr) continue;
      const rel = canonicalRelationLabel(rr.relation || "");
      const name = normalizeNameList(rr.name || "");
      if (!name) continue;
      const info = FAMILY_RELATION_MAP.get(rel);

      if (!info) {
        // अन्य / विशेष नाता
        const g = groupOf("other");
        if (!g) continue;
        if (rr.gotra && !g.gotra) g.gotra = formatGotra(rr.gotra);
        const base = g.rows[0];
        if (base && !familyRowHasData(base)) {
          base.left.relation = rel || base.left.relation;
          base.left.name = name;
        } else {
          insertFamilyRowAfterSlot(g, 0, makeExtraFamilyRow(g, 0, { leftRel: rel || "अन्य", leftName: name }));
        }
        continue;
      }

      const g = groupOf(info.groupId);
      if (!g) continue;
      if (rr.gotra && !g.gotra) g.gotra = formatGotra(rr.gotra);
      const defaultRow = g.rows.find(r => r.slot === info.slot) || g.rows[0];

      if (info.type === "slot") {
        const baseRow = g.rows.find(r => r.slot === info.slot) || defaultRow;
        const side = info.side;
        if (side === "left") {
          baseRow.left.name = familyAppendName(baseRow.left.name, name);
        } else if (baseRow.right) {
          baseRow.right.name = familyAppendName(baseRow.right.name, name);
        }
        continue;
      }

      if (info.type === "left") {
        const primary = info.primary;
        let target = null;
        if (defaultRow && !defaultRow.left.name && !(defaultRow.right && defaultRow.right.name)) {
          target = defaultRow;
        }
        if (!target) {
          target = makeExtraFamilyRow(g, info.slot, { leftRel: primary, leftName: name });
          insertFamilyRowAfterSlot(g, info.slot, target);
        } else {
          target.left.relation = primary;
          target.left.name = name;
        }
        lastByPrimary.set(info.groupId + "|" + primary, target);
        continue;
      }

      if (info.type === "spouse") {
        const primary = info.primary;
        const key = info.groupId + "|" + primary;
        let target = lastByPrimary.get(key) || null;
        if (!target) {
          const candidates = g.rows.filter(r => cleanText(r.left.relation) === primary);
          if (candidates.length) target = candidates[candidates.length - 1];
        }
        if (!target) {
          if (defaultRow && !defaultRow.left.name && !(defaultRow.right && defaultRow.right.name)) {
            target = defaultRow;
            target.left.relation = primary;
          } else {
            target = makeExtraFamilyRow(g, info.slot, { leftRel: primary });
            insertFamilyRowAfterSlot(g, info.slot, target);
          }
        }
        if (!target.right) target.right = { relation: "सपत्नी", name: "" };
        target.right.relation = "सपत्नी";
        target.right.name = familyAppendName(target.right.name, name);
        lastByPrimary.set(key, target);
      }
    }
    return groups;
  }

  function buildFamilyFormGroups(entry) {
    const e = entry || {};
    if (Array.isArray(e["पारिवारिक समूह"])) return loadStoredFamilyGroups(e);

    const groups = FAMILY_GROUP_DEFS.map(def => ({
      id: def.id,
      title: def.title,
      gotra: def.id === "pitri" || def.id === "matri" ? defaultGroupGotra(def, e) : "",
      rows: def.rows.map((r, i) => makeDefaultFamilyRow(r, i))
    }));
    applyRelationRowsToFamilyGroups(groups, getBaseRelationRows(e));

    // नाम भएका तर गोत्र खाली भएका समूहमा मूल/मावली गोत्रबाट डिफल्ट भर्ने
    for (const g of groups) {
      if (g.gotra) continue;
      const def = familyDefById(g.id);
      if (def && def.defaultGotraKey && g.rows.some(familyRowHasData)) {
        const dg = defaultGroupGotra(def, e);
        if (dg) g.gotra = dg;
      }
    }
    return groups;
  }

  function relationRowsFromFamilyGroups(groups) {
    const out = [];
    const promoted = [];
    if (!Array.isArray(groups)) return out;
    const byId = new Map();
    for (const g of groups) {
      if (g && typeof g === "object" && g.id) byId.set(g.id, g);
    }
    for (const def of FAMILY_GROUP_DEFS) {
      const g = byId.get(def.id);
      if (!g) continue;
      const gotra = formatGotra(g.gotra || "");
      const rows = Array.isArray(g.rows)
        ? g.rows.map((sr, idx) => normalizeStoredFamilyRow(sr, def, idx))
        : [];
      for (const r of rows) {
        const leftName = normalizeNameList(r.left && r.left.name);
        const rawLeftRel = cleanText(r.left && r.left.relation) || def.rows[r.slot] && def.rows[r.slot].left || "";
        const swasurCanon = def.id === "other" ? swasurCanonicalRelation(rawLeftRel) : "";
        const leftRel = swasurCanon || canonicalRelationLabel(rawLeftRel);
        const block = [];
        if (leftName) {
          block.push({ relation: leftRel, name: leftName, gotra, field: def.id, kind: "group" });
        }
        if (r.right) {
          const rightName = normalizeNameList(r.right.name);
          if (rightName) {
            const rightRel = canonicalRelationLabel(cleanText(r.right.relation) || "सपत्नी");
            const spouseRel = rightRel === "सपत्नी"
              ? (FAMILY_SPOUSE_CANONICAL[leftRel] || "सपत्नी")
              : rightRel;
            const rightGotra = (def.id === "pitri" || def.id === "matri") ? gotra : "";
            block.push({ relation: spouseRel, name: rightName, gotra: rightGotra, field: def.id, kind: "group-spouse" });
          }
        }
        if (!block.length) continue;
        const rank = def.id === "other" ? specialOtherRelationRank(rawLeftRel) : -1;
        if (rank >= 0) promoted.push({ rank, order: promoted.length, items: block });
        else out.push(...block);
      }
    }
    promoted.sort((a, b) => a.rank - b.rank || a.order - b.order);
    return promoted.reduce((acc, p) => acc.concat(p.items), []).concat(out);
  }

  function splitDisplayNames(raw) {
    const s = normalizeNameList(raw);
    if (!s) return [];
    return s.split(/,\s*/u).map(normalizeName).filter(Boolean);
  }

  function buildFamilyGroupsForView(formGroups) {
    const converted = [];
    for (const g of (formGroups || [])) {
      const rows = [];
      for (const r of (g.rows || [])) {
        const leftNames = splitDisplayNames(r.left && r.left.name);
        const rightNames = splitDisplayNames(r.right && r.right.name);
        if (!leftNames.length && !rightNames.length) continue;
        const rawLeftRel = cleanText(r.left && r.left.relation) || "";
        const canon = g.id === "other" ? swasurCanonicalRelation(rawLeftRel) : "";
        const leftRel = canon || canonicalRelationLabel(rawLeftRel);
        const row = {
          left: leftNames.length ? {
            relation: leftRel,
            names: leftNames,
            name: leftNames.join(", ")
          } : null,
          right: rightNames.length ? {
            relation: canonicalRelationLabel(cleanText(r.right.relation) || "सपत्नी"),
            names: rightNames,
            name: rightNames.join(", ")
          } : null
        };
        if (g.id === "other") {
          // सपत्नीको मात्र नाम भए पनि मूल नाता (पति/स्वसुर…) अनुसार नै वर्गीकरण गर्नुपर्छ
          row.__otherKind = isHusbandRelation(rawLeftRel) ? "husband" : (canon ? "swasur" : "");
          row.__swasurRank = canon ? SWASUR_RELATION_OPTIONS.indexOf(canon) : -1;
        }
        rows.push(row);
      }
      if (!rows.length) continue;
      converted.push({ id: g.id, title: g.title || "", gotra: formatGotra(g.gotra || ""), rows });
    }

    // "अन्य" समूहमा छानिएका पति र श्वसुर-वंशका पङ्क्ति भ्युमा पिताभन्दा माथि (पहिले पति, त्यसपछि श्वसुर वंश) देखाउने
    const out = [];
    const otherGroup = converted.find(g => g.id === "other");
    if (otherGroup) {
      const rest = [];
      const husbandRows = [];
      const swasurRows = [];
      let swasurOrder = 0;
      for (const row of otherGroup.rows) {
        const kind = row.__otherKind;
        const rank = row.__swasurRank;
        delete row.__otherKind;
        delete row.__swasurRank;
        if (kind === "husband") {
          husbandRows.push(row);
        } else if (kind === "swasur") {
          swasurRows.push({ row, rank, order: swasurOrder++ });
        } else {
          rest.push(row);
        }
      }
      swasurRows.sort((a, b) => a.rank - b.rank || a.order - b.order);
      otherGroup.rows = rest;
      const otherGotra = otherGroup.gotra || "";
      if (husbandRows.length) {
        out.push({ id: "husband", title: "पति", gotra: otherGotra, rows: husbandRows });
      }
      if (swasurRows.length) {
        out.push({
          id: "swasur",
          title: "श्वसुर वंश",
          gotra: otherGotra,
          rows: swasurRows.map(x => x.row)
        });
      }
    }
    for (const g of converted) {
      if (!g.rows.length) continue;
      out.push(g);
    }
    return out;
  }

  // रिड-वन्लि पेजमा सधैं देखिने पितृ / मातृ पक्षका १२ निर्धारित नाता
  const PITRI_FIXED_RELATIONS = [
    { label: "पिता", relation: "पिता" },
    { label: "माता", relation: "माता" },
    { label: "प्रपिता", relation: "प्रपिता" },
    { label: "प्रमाता", relation: "प्रमाता" },
    { label: "बृद्ध प्रपिता", relation: "बृद्ध प्रपिता" },
    { label: "बृद्ध प्रमाता", relation: "बृद्ध प्रमाता" }
  ];

  const MATRI_FIXED_RELATIONS = [
    { label: "मातामह", relation: "मातामह" },
    { label: "मातामही", relation: "मातामही" },
    { label: "प्रमातामह", relation: "प्रमातामह" },
    { label: "प्रमातामही", relation: "प्रमातामही" },
    { label: "बृद्ध मातामह", relation: "बृद्ध मातामह" },
    { label: "बृद्ध मातामही", relation: "बृद्ध मातामही" }
  ];

  const FIXED_RELATION_SET = new Set(
    PITRI_FIXED_RELATIONS.concat(MATRI_FIXED_RELATIONS).map(x => x.relation)
  );

  // तिथि कसको हो भन्ने छनोटका सबै विकल्प (सम्बन्ध अनुसार समूहमा)
  const TITHI_RELATION_GROUPS = [
    {
      label: "पितृ पक्ष",
      options: [
        "पिता तिथि", "माता तिथि", "प्रपिता तिथि", "प्रमाता तिथि",
        "बृद्ध प्रपिता तिथि", "बृद्ध प्रमाता तिथि", "पितामह तिथि", "पितामही तिथि",
        "ज्येष्ठ पितृव्य तिथि", "मध्यम पितृव्य तिथि", "कनिष्ठ पितृव्य तिथि"
      ]
    },
    {
      label: "मातृ पक्ष",
      options: [
        "मातामह तिथि", "मातामही तिथि", "प्रमातामह तिथि", "प्रमातामही तिथि",
        "बृद्ध मातामह तिथि", "बृद्ध मातामही तिथि", "मातुल तिथि",
        "मातुलानी तिथि", "मातृश्वसा तिथि"
      ]
    },
    {
      label: "दाम्पत्य, सन्तान तथा भ्रातृ-भगिनी",
      options: [
        "पति तिथि", "पत्नी तिथि", "ज्येष्ठ भ्राता तिथि", "ज्येष्ठ भगिनी तिथि",
        "भ्राता तिथि", "भगिनी तिथि", "पुत्र तिथि", "पुत्री तिथि",
        "पुत्रवधू तिथि", "जामाता तिथि", "भागिनेय तिथि", "भागिनेयी तिथि",
        "पौत्र तिथि", "पौत्री तिथि"
      ]
    },
    {
      label: "अन्य नाता",
      options: [
        "पितृश्वसा तिथि", "श्वशुर तिथि", "श्वश्रू तिथि",
        "स्वसुर तिथि", "प्रश्वसुर तिथि", "बृद्ध प्रश्वसुर तिथि",
        "गुरु तिथि", "गुरुपत्नी तिथि", "अन्य"
      ]
    }
  ];

  const TITHI_RELATIONS = TITHI_RELATION_GROUPS.reduce((all, group) => all.concat(group.options), []);

  // पुरानो/नेपाली तिथि-नाता लेबललाई संस्कृत विकल्पमा ल्याउने
  function canonicalTithiRelationLabel(raw) {
    const s = cleanText(raw);
    if (!s) return "";
    if (TITHI_RELATIONS.includes(s)) return s;
    const withoutTithi = s.replace(/\s*तिथि$/u, "").trim();
    const directRel = canonicalRelationLabel(withoutTithi);
    const candidate = `${directRel} तिथि`;
    if (TITHI_RELATIONS.includes(candidate)) return candidate;
    const plain = canonicalRelationLabel(s);
    if (TITHI_RELATIONS.includes(plain)) return plain;
    if (plain !== s) {
      const plainWithTithi = `${plain} तिथि`;
      if (TITHI_RELATIONS.includes(plainWithTithi)) return plainWithTithi;
      return plain;
    }
    return s;
  }

  // एक फिल्डमा लेखिएका सबै नामलाई क्रमैले छुट्ट्याउने
  function splitSequenceNames(seq) {
    return String(seq || "")
      .split(/,\s*/u)
      .map(x => normalizeName(x))
      .filter(Boolean);
  }

  // पुरानो/नेपाली नाता नामबाट संस्कृत canonical नाममा मिलाउने नक्सा
  const RELATION_LABEL_ALIASES = {
    // पितृव्य (पिताका भाइ)
    "ज्येष्ठ पिता": "ज्येष्ठ पितृव्य",
    "मध्यम पिता": "मध्यम पितृव्य",
    "कनिष्ठ पिता": "कनिष्ठ पितृव्य",
    "ज्येष्ठ पिताकी पत्नी": "ज्येष्ठ पितृव्यपत्नी",
    "मध्यम पिताकी पत्नी": "मध्यम पितृव्यपत्नी",
    "कनिष्ठ पिताकी पत्नी": "कनिष्ठ पितृव्यपत्नी",
    "ज्येष्ठ पिताकी सपत्नी": "ज्येष्ठ पितृव्यपत्नी",
    "मध्यम पिताकी सपत्नी": "मध्यम पितृव्यपत्नी",
    "कनिष्ठ पिताकी सपत्नी": "कनिष्ठ पितृव्यपत्नी",
    "ज्येष्ठ पिताको सपत्नी": "ज्येष्ठ पितृव्यपत्नी",
    "मध्यम पिताको सपत्नी": "मध्यम पितृव्यपत्नी",
    "कनिष्ठ पिताको सपत्नी": "कनिष्ठ पितृव्यपत्नी",
    // भ्राता
    "भ्रात": "भ्राता",
    "भाइ १": "भ्राता १",
    "भाइ २": "भ्राता २",
    "भ्रात १": "भ्राता १",
    "भ्रात २": "भ्राता २",
    "भाइ १ की पत्नी": "भ्रातृपत्नी १",
    "भाइ २ की पत्नी": "भ्रातृपत्नी २",
    "भाइकी पत्नी": "भ्रातृपत्नी",
    "भ्रातकी पत्नी": "भ्रातृपत्नी",
    "भ्रातकी सपत्नी": "भ्रातृपत्नी",
    "भाइ": "भ्राता",
    "भाई": "भ्राता",
    // भगिनी
    "बहिनी १": "भगिनी १",
    "बहिनी २": "भगिनी २",
    "भगीनी": "भगिनी",
    "बहिनी १ का पति": "भगिनीपति १",
    "बहिनी २ का पति": "भगिनीपति २",
    "बहिनी": "भगिनी",
    // मातुल / मातुलानी
    "मामा/मातुल": "मातुल",
    "मामा": "मातुल",
    "मामी/मातुलानी": "मातुलानी",
    "मामी": "मातुलानी",
    // पितृश्वसा / मातृश्वसा
    "पिताकी बहिनी": "पितृश्वसा",
    "पिताकी बहिनीका पति": "पितृश्वसापति",
    "पिताकी बहिनी पति": "पितृश्वसापति",
    "आमाकी बहिनी": "मातृश्वसा",
    "आमाकी बहिनीका पति": "मातृश्वसापति",
    "आमाकी बहिनी पति": "मातृश्वसापति",
    // श्वशुर / श्वश्रू (पुरानो "ससुर/सासु" समेत)
    "ससुर": "श्वशुर",
    "सासु": "श्वश्रू",
    "जायापिता": "श्वशुर",
    // ज्येष्ठ भ्राता / भगिनी
    "दाजु": "ज्येष्ठ भ्राता",
    "दाइ": "ज्येष्ठ भ्राता",
    "दाजुकी पत्नी": "ज्येष्ठ भ्रातृपत्नी",
    "भाउजु": "ज्येष्ठ भ्रातृपत्नी",
    "दिदी": "ज्येष्ठ भगिनी",
    "दिदीका पति": "ज्येष्ठ भगिनीपति",
    "भिनाजु": "ज्येष्ठ भगिनीपति",
    // काका / फुपू / सानीमा / मामा / ससुर-सासु
    "काका": "कनिष्ठ पितृव्य",
    "काकी": "कनिष्ठ पितृव्यपत्नी",
    "ठूलो बुबा": "ज्येष्ठ पितृव्य",
    "ठूलोबा": "ज्येष्ठ पितृव्य",
    "ठूली आमा": "ज्येष्ठ पितृव्यपत्नी",
    "फुपू": "पितृश्वसा",
    "फुपाजु": "पितृश्वसापति",
    "फुपाजू": "पितृश्वसापति",
    "सानीआमा": "मातृश्वसा",
    "सानीमा": "मातृश्वसा",
    "सानोबा": "मातृश्वसापति",
    "ससुरा": "श्वशुर",
    "सासू": "श्वश्रू",
    // सन्तान / अन्य नाता
    "छोरा": "पुत्र",
    "छोरो": "पुत्र",
    "छोराहरू": "पुत्र",
    "छोरी": "पुत्री",
    "छोरीहरू": "पुत्री",
    "बुहारी": "पुत्रवधू",
    "छोरा बुहारी": "पुत्रवधू",
    "ज्वाइँ": "जामाता",
    "ज्वाईं": "जामाता",
    "भान्जा": "भागिनेय",
    "भान्जी": "भागिनेयी",
    "नाति": "पौत्र",
    "नाती": "पौत्र",
    "नातिनी": "पौत्री",
    "नातिनि": "पौत्री",
    "हजुरबुवा": "पितामह",
    "हजुरआमा": "पितामही",
    "श्रीमान्": "पति",
    "श्रीमान": "पति",
    "श्रीमती": "पत्नी",
    "श्रीमति": "पत्नी",
    // पुरानो संक्षिप्त मातामह रूप
    "बृ प्रपिता": "बृद्ध प्रपिता",
    "बृ प्रमाता": "बृद्ध प्रमाता",
    "प्र मातामह": "प्रमातामह",
    "प्र मातामही": "प्रमातामही",
    "बृप्रमातामह": "बृद्ध मातामह",
    "बृप्रमातामही": "बृद्ध मातामही",
    "बृद्ध प्रमातामह": "बृद्ध मातामह",
    "बृद्ध प्रमातामही": "बृद्ध मातामही"
  };

  function canonicalRelationLabel(raw) {
    const s = cleanText(raw);
    return RELATION_LABEL_ALIASES[s] || SWASUR_ALIASES[s] || s || "अन्य";
  }

  // नयाँ क्रमबद्ध नाता सूची वा पुरानो फिल्ड-आधारित डेटा दुवैबाट एकै ढाँचाको सूची बनाउने
  function normalizeStoredRelationRows(list) {
    const out = [];
    for (const item of list) {
      if (!item) continue;
      let relation = "";
      let rawName = "";
      let gotra = "";
      let field = "";
      let kind = "list";
      if (typeof item === "string") {
        rawName = item;
      } else {
        relation = cleanText(item.relation || item.label || "");
        rawName = cleanText(item.name || "");
        gotra = formatGotra(item.gotra || "");
        field = item.field || "";
        kind = item.kind || "list";
      }
      const name = normalizeName(rawName);
      if (!relation && !name) continue;
      out.push({
        relation: relation ? canonicalRelationLabel(relation) : "अन्य",
        name,
        gotra,
        field,
        kind
      });
    }
    return out;
  }

  function legacyRelationRows(entry) {
    const e = entry || {};
    const rows = [];
    for (const f of RELATION_FIELDS) {
      const raw = cleanText(e[f.key]);
      if (!raw) continue;
      if (f.kind === "simple") {
        const seq = parseNameSequence(raw, { sep: ", " });
        splitSequenceNames(seq).forEach(nm => rows.push({
          relation: f.relation || f.label,
          name: nm,
          gotra: "",
          field: f.key,
          kind: "simple"
        }));
      } else {
        const parsed = parseRelativeList(raw, {});
        for (const row of parsed) {
          if (row.name) {
            rows.push({
              relation: f.relation || f.label,
              name: row.name,
              gotra: formatGotra(row.gotra || ""),
              field: f.key,
              kind: "relative"
            });
          }
          splitSequenceNames(row.spouse).forEach(sp => rows.push({
            relation: f.spouseRelation || "पत्नी/पति",
            name: sp,
            gotra: "",
            field: f.key,
            kind: "relative-spouse"
          }));
        }
      }
    }
    const specials = Array.isArray(e["विशेष नाता"]) ? e["विशेष नाता"] : [];
    for (const item of specials) {
      if (!item) continue;
      let rel = "अन्य";
      let rawName = "";
      if (typeof item === "string") {
        rawName = item;
      } else {
        rel = cleanText(item.relation || item.label || "अन्य") || "अन्य";
        rawName = cleanText(item.name || "");
      }
      if (!rawName) continue;
      const seq = parseNameSequence(rawName, { sep: ", " });
      const canonRel = canonicalRelationLabel(rel);
      splitSequenceNames(seq).forEach(nm => rows.push({
        relation: canonRel,
        name: nm,
        gotra: "",
        field: "विशेष नाता",
        kind: "special"
      }));
    }
    return rows;
  }

  function getBaseRelationRows(entry) {
    const e = entry || {};
    if (Array.isArray(e["नाता सूची"])) return normalizeStoredRelationRows(e["नाता सूची"]);
    return legacyRelationRows(e);
  }

  // "अन्य" समूहबाट सुरक्षित भएका पति र श्वसुर-वंशका पङ्क्ति पहिले (पति → स्वसुर → प्रश्वसुर → बृद्ध प्रश्वसुर) ल्याउने
  function promoteSpecialRelationRows(rows) {
    const list = Array.isArray(rows) ? rows : [];
    const promoted = [];
    const rest = [];
    for (const row of list) {
      const fromOtherGroup = !!row && row.field === "other";
      const rank = fromOtherGroup ? specialOtherRelationRank(row.relation) : -1;
      if (rank >= 0) promoted.push({ rank, order: promoted.length, row });
      else rest.push(row);
    }
    if (!promoted.length) return list;
    promoted.sort((a, b) => a.rank - b.rank || a.order - b.order);
    return promoted.map(p => p.row).concat(rest);
  }

  function getRelationRows(entry) {
    const e = entry || {};
    if (Array.isArray(e["पारिवारिक समूह"])) return relationRowsFromFamilyGroups(e["पारिवारिक समूह"]);
    return promoteSpecialRelationRows(getBaseRelationRows(e));
  }

  function getRelationNames(entry, relation) {
    const target = canonicalRelationLabel(relation);
    return getRelationRows(entry)
      .filter(r => r.relation === target && r.name)
      .map(r => r.name);
  }

  // श्राद्ध/संकल्पमा लिने सबै मृत नाताका नाम — फारमको इन्ट्रि क्रममै
  function buildShraddhaNames(entry) {
    const out = [];
    for (const row of getRelationRows(entry)) {
      if (!row.name) continue;
      const relation = canonicalRelationLabel(row.relation);
      const seq = parseNameSequence(row.name, { sep: ", " });
      splitSequenceNames(seq).forEach(nm => out.push({
        relation,
        name: nm,
        gotra: formatGotra(row.gotra || ""),
        field: row.field || "",
        kind: row.kind || "list"
      }));
    }
    return out;
  }

  function buildFamilyView(entry) {
    const e = entry || {};
    const name = cleanText(e["नाम"]) || "नाम नभएको";
    const gotra = formatGotra(e["गोत्र१"]);
    const pitriGotra = formatGotra(e["गोत्र१"]);
    const matriGotra = formatGotra(e["गोत्र२"]);
    const relationRows = getRelationRows(e);
    const shraddhaNames = buildShraddhaNames(e);

    const namesForRelation = rel => relationRows
      .filter(r => r.relation === rel && r.name)
      .map(r => parseNameSequence(r.name, { sep: ", " }))
      .filter(Boolean)
      .join(", ");
    const rowGotraForRelation = rel => {
      const found = relationRows.find(r => r.relation === rel && r.name && r.gotra);
      return found ? found.gotra : "";
    };

    const pitriGen = [
      { maleLabel: "पिता", femaleLabel: "माता", male: namesForRelation("पिता"), female: namesForRelation("माता") },
      { maleLabel: "प्रपिता", femaleLabel: "प्रमाता", male: namesForRelation("प्रपिता"), female: namesForRelation("प्रमाता") },
      { maleLabel: "बृद्ध प्रपिता", femaleLabel: "बृद्ध प्रमाता", male: namesForRelation("बृद्ध प्रपिता"), female: namesForRelation("बृद्ध प्रमाता") }
    ];

    const matriGen = [
      { maleLabel: "मातामह", femaleLabel: "मातामही", male: namesForRelation("मातामह"), female: namesForRelation("मातामही") },
      { maleLabel: "प्रमातामह", femaleLabel: "प्रमातामही", male: namesForRelation("प्रमातामह"), female: namesForRelation("प्रमातामही") },
      { maleLabel: "बृद्ध मातामह", femaleLabel: "बृद्ध मातामही", male: namesForRelation("बृद्ध मातामह"), female: namesForRelation("बृद्ध मातामही") }
    ];

    const pitriRows = PITRI_FIXED_RELATIONS.map(def => ({
      label: def.label,
      relation: def.relation,
      name: namesForRelation(def.relation),
      gotra: rowGotraForRelation(def.relation) || pitriGotra
    }));
    const matriRows = MATRI_FIXED_RELATIONS.map(def => ({
      label: def.label,
      relation: def.relation,
      name: namesForRelation(def.relation),
      gotra: rowGotraForRelation(def.relation) || matriGotra
    }));

    const extraRows = relationRows
      .filter(r => r.name && !FIXED_RELATION_SET.has(r.relation))
      .map(r => ({
        relation: r.relation,
        name: r.name,
        gotra: formatGotra(r.gotra || "")
      }));

    const groupDefs = [
      {
        id: "fatherBrothers",
        title: "पितृव्य",
        hint: "ज्येष्ठदेखि कनिष्ठसम्म",
        fields: ["ज्येष्ठ पिता", "मध्यम पिता", "कनिष्ठ पिता"],
        showGotra: false,
        leftLabel: "नाम",
        rightLabel: "पत्नी"
      },
      {
        id: "brothers",
        title: "भ्राता",
        fields: ["भ्रात १", "भ्रात २"],
        showGotra: false,
        leftLabel: "नाम",
        rightLabel: "पत्नी"
      },
      {
        id: "sisters",
        title: "भगिनी",
        fields: ["भगिनी", "भगीनी"],
        showGotra: true,
        leftLabel: "गोत्र सहित नाम",
        rightLabel: "पति"
      },
      {
        id: "maternalUncles",
        title: "मातुल",
        fields: ["मातुल"],
        showGotra: false,
        leftLabel: "नाम",
        rightLabel: "पत्नी"
      },
      {
        id: "paternalAunts",
        title: "पितृश्वसा",
        fields: ["पितृश्वसा"],
        showGotra: true,
        leftLabel: "गोत्र सहित नाम",
        rightLabel: "पति"
      },
      {
        id: "maternalAunts",
        title: "मातृश्वसा",
        fields: ["मातृश्वसा"],
        showGotra: true,
        leftLabel: "गोत्र सहित नाम",
        rightLabel: "पति"
      },
      {
        id: "inLaws",
        title: "श्वशुर–श्वश्रू",
        hint: "श्वशुर र श्वश्रू",
        fields: ["जायापिता"],
        showGotra: true,
        leftLabel: "श्वशुर",
        rightLabel: "श्वश्रू"
      },
      {
        id: "guru",
        title: "गायत्री गुरु",
        fields: ["गायत्री गुरु"],
        showGotra: true,
        leftLabel: "गुरु",
        rightLabel: "गुरुपत्नी"
      }
    ];

    const groups = groupDefs
      .map(def => ({
        id: def.id,
        title: def.title,
        hint: def.hint || "",
        showGotra: !!def.showGotra,
        leftLabel: def.leftLabel,
        rightLabel: def.rightLabel,
        rows: parseFields(def.fields.map(k => e[k]), {})
      }))
      .filter(g => g.rows.length > 0);

    const specialRows = shraddhaNames
      .filter(n => n.kind === "special")
      .map(n => ({ relation: n.relation, name: n.name, gotra: "", spouse: "" }));
    if (specialRows.length) {
      groups.push({
        id: "specialRelations",
        title: "अन्य / विशेष नाता",
        hint: "इन्ट्रि क्रमले",
        showGotra: false,
        leftLabel: "नाता",
        rightLabel: "नाम",
        rows: specialRows
      });
    }

    const familyGroups = buildFamilyGroupsForView(buildFamilyFormGroups(e));

    return {
      name,
      gotra,
      phone: cleanText(e["मोबाईल नम्बर"] || ""),
      address: deriveAddress(e),
      pitriGotra,
      matriGotra,
      pitriGen,
      matriGen,
      pitriRows,
      matriRows,
      extraRows,
      relationRows,
      groups,
      familyGroups,
      shraddhaNames,
      notes: cleanText(e["अन्य"] || "")
    };
  }

  return {
    cleanText,
    normalizeName,
    formatGotra,
    parseAncestorNames,
    parseNameSequence,
    parseRelativeList,
    parseFields,
    deriveAddress,
    getRelationRows,
    getRelationNames,
    buildShraddhaNames,
    buildFamilyView,
    FAMILY_GROUP_DEFS,
    FAMILY_RELATION_OPTIONS,
    FAMILY_PRIMARY_OPTIONS,
    SPOUSE_RELATION_OPTIONS,
    SWASUR_RELATION_OPTIONS,
    swasurCanonicalRelation,
    relationNeedsSpouse,
    isHusbandRelation,
    specialOtherRelationRank,
    buildFamilyFormGroups,
    buildFamilyGroupsForView,
    relationRowsFromFamilyGroups,
    RELATION_GROUPS,
    RELATION_FIELDS,
    RELATION_OPTIONS,
    SPECIAL_RELATION_OPTIONS,
    PITRI_FIXED_RELATIONS,
    MATRI_FIXED_RELATIONS,
    TITHI_RELATION_GROUPS,
    TITHI_RELATIONS,
    canonicalRelationLabel,
    canonicalTithiRelationLabel
  };
});
