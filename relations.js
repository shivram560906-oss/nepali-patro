/* यजमानको पारिवारिक विवरण पढ्ने तथा मिलाउने सहायक (ब्राउजर र Node दुवैमा चल्छ) */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PatroRelations = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const PLACEHOLDER_RE = /^(?:यथानाम|यथानम|यथा\s*नाम|थानाम|अज्ञात)$/u;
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
    // नामसँगै लेखिएको मात्र-स्थानधारक (जस्तै "यथानाम विष्णुमाया") हटाउने
    const tokens = s.split(" ").filter(Boolean);
    const kept = tokens.filter(t => !PLACEHOLDER_RE.test(t));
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

  function buildFamilyView(entry) {
    const e = entry || {};
    const name = cleanText(e["नाम"]) || "नाम नभएको";
    const gotra = formatGotra(e["गोत्र१"]);

    const pitriGen = [
      { maleLabel: "पिता", femaleLabel: "माता", male: parseAncestorNames(e["पिता"]), female: parseAncestorNames(e["माता"]) },
      { maleLabel: "प्रपिता", femaleLabel: "प्रमाता", male: parseAncestorNames(e["प्रपिता"]), female: parseAncestorNames(e["प्रमाता"]) },
      { maleLabel: "बृ प्रपिता", femaleLabel: "बृ प्रमाता", male: parseAncestorNames(e["बृ प्रपिता"]), female: parseAncestorNames(e["बृ प्रमाता"]) }
    ];

    const matriGen = [
      { maleLabel: "मातामह", femaleLabel: "मातामही", male: parseAncestorNames(e["मातामह"]), female: parseAncestorNames(e["मातामही"]) },
      { maleLabel: "प्र मातामह", femaleLabel: "प्र मातामही", male: parseAncestorNames(e["प्र मातामह"]), female: parseAncestorNames(e["प्र मातामही"]) },
      { maleLabel: "बृ प्रमातामह", femaleLabel: "बृ प्रमातामही", male: parseAncestorNames(e["बृप्रमातामह"]), female: parseAncestorNames(e["बृप्रमातामही"]) }
    ];

    const groupDefs = [
      {
        id: "fatherBrothers",
        title: "पिताका दाजुभाइ",
        hint: "ज्येष्ठदेखि कनिष्ठसम्म",
        fields: ["ज्येष्ठ पिता", "मध्यम पिता", "कनिष्ठ पिता"],
        showGotra: false,
        leftLabel: "नाम",
        rightLabel: "पत्नी"
      },
      {
        id: "brothers",
        title: "भाइहरू",
        fields: ["भ्रात १", "भ्रात २"],
        showGotra: false,
        leftLabel: "नाम",
        rightLabel: "पत्नी"
      },
      {
        id: "sisters",
        title: "बहिनीहरू",
        fields: ["भगिनी", "भगीनी"],
        showGotra: true,
        leftLabel: "गोत्र सहित नाम",
        rightLabel: "पति"
      },
      {
        id: "maternalUncles",
        title: "मामाहरू",
        fields: ["मातुल"],
        showGotra: false,
        leftLabel: "नाम",
        rightLabel: "पत्नी"
      },
      {
        id: "paternalAunts",
        title: "पिताकी बहिनी",
        fields: ["पितृश्वसा"],
        showGotra: true,
        leftLabel: "गोत्र सहित नाम",
        rightLabel: "पति"
      },
      {
        id: "maternalAunts",
        title: "आमाकी बहिनी",
        fields: ["मातृश्वसा"],
        showGotra: true,
        leftLabel: "गोत्र सहित नाम",
        rightLabel: "पति"
      },
      {
        id: "inLaws",
        title: "पत्नीका आमाबुबा",
        hint: "जायापिता (ससुर) र सासु",
        fields: ["जायापिता"],
        showGotra: true,
        leftLabel: "जायापिता (ससुर)",
        rightLabel: "सासु"
      },
      {
        id: "guru",
        title: "गायत्री गुरु",
        fields: ["गायत्री गुरु"],
        showGotra: true,
        leftLabel: "गुरु",
        rightLabel: "पत्नी"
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

    return {
      name,
      gotra,
      phone: cleanText(e["मोबाईल नम्बर"] || ""),
      address: deriveAddress(e),
      pitriGotra: formatGotra(e["गोत्र१"]),
      matriGotra: formatGotra(e["गोत्र२"]),
      pitriGen,
      matriGen,
      groups,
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
    buildFamilyView
  };
});
