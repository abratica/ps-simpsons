(function () {
  "use strict";

  var app = document.getElementById("app");
  var back = document.getElementById("back");
  var indexCache = null;
  var epCache = {};
  var HIDE_THEMES = true; // Themes section is paused; flip to false to show it again.

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function fmtDate(iso, opts) {
    var p = iso.split("-").map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    return d.toLocaleDateString("en-US", opts || { month: "long", day: "numeric", year: "numeric" });
  }
  var SHORT = { month: "short", day: "numeric", year: "numeric" };

  function getJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }
  function loadIndex() {
    if (indexCache) return Promise.resolve(indexCache);
    return getJSON("index.json").then(function (j) { indexCache = j; return j; });
  }
  function loadEpisode(id) {
    if (epCache[id]) return Promise.resolve(epCache[id]);
    return getJSON("episodes/" + id + ".json").then(function (j) { epCache[id] = j; return j; });
  }

  function epCode(season, episode) { return "Season " + season + " · Episode " + episode; }

  // TMDB still sizes: w92, w185, w300, original. tmdbStill holds the API's still_path, e.g. "/abc123.jpg".
  var TMDB_IMG = "https://image.tmdb.org/t/p/";
  function stillImg(o, sizes, eager) {
    var alt = ' alt="Still from ' + esc(o.title) + '"';
    var load = eager ? "" : ' loading="lazy"';
    // Andrew's own screenshot wins; TMDB's still is the fallback.
    if (o.still) return '<img src="' + esc(o.still) + '"' + alt + load + ' decoding="async">';
    if (o.tmdbStill && /^\/[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(o.tmdbStill)) {
      var p = esc(o.tmdbStill);
      return '<img src="' + TMDB_IMG + 'w300' + p + '" srcset="' + TMDB_IMG + 'w300' + p + ' 300w, ' +
        TMDB_IMG + 'original' + p + ' 1920w" sizes="' + sizes + '"' + alt + load + ' decoding="async">';
    }
    return "";
  }
  // A still, or Andrew's cloud picture when there isn't one yet.
  function stillBox(o, cls, sizes, eager) {
    var img = stillImg(o, sizes, eager);
    return '<div class="' + cls + (img ? "" : " nostill") + '">' + img + '</div>';
  }

  var ARROW_L = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ARROW_R = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV_DOWN = '<svg class="toggle" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  var EGG_ORDER = ["Reference", "Sight gag", "In-joke", "Running gag", "Setup", "Callback", "Goof"];
  var EGG_PLURAL = { "Sight gag": "Sight gags", "Reference": "References", "In-joke": "In-jokes", "Running gag": "Running gags",
    "Setup": "Setups", "Callback": "Callbacks", "Goof": "Goofs" };

  var JOKE_COLOR = "#C27C0E", QUOTE_COLOR = "#2E9E5B";
  // The episode's opening: chalkboard line, couch gag, anything else notable about the intro.
  var OPEN_COLORS = { "Chalkboard": "#2F7D5B", "Couch gag": "#B5532A", "Sax solo": "#7B4FD6" };

  var TAG_COLORS = { "Sight gag": "#E58A00", "Reference": "#0A84D6", "In-joke": "#7B4FD6", "Running gag": "#D6338A",
    "Setup": "#2E9E5B", "Callback": "#0F9AA0", "Goof": "#E0453A", "Worth discussing": "#5B6B85" };

  function setChrome(isEpisode) {
    document.body.classList.toggle("is-episode", isEpisode);
    back.hidden = !isEpisode;
  }

  /* ---------- Episode guide (shared by the home page and episode pages) ---------- */
  // Credits, then each section as a tap-open card, then sources and the TMDB link.
  function guideHTML(ep) {
    // Number the sources in order of first use.
    var order = [], num = {};
    ep.sections.forEach(function (sec) {
      sec.items.forEach(function (it) {
        (it.src || []).forEach(function (k) {
          if (!(k in num) && ep.sources[k]) { order.push(k); num[k] = order.length; }
        });
      });
    });
    function cites(src) {
      if (!src || !src.length) return "";
      return '<span class="cites">' + src.filter(function (k) { return k in num; }).map(function (k) {
        return '<a href="' + esc(ep.sources[k].url) + '" target="_blank" rel="noopener" aria-label="Source ' + num[k] + ': ' + esc(ep.sources[k].title) + '">' + num[k] + '</a>';
      }).join("") + '</span>';
    }
    // lead_: show a one-off label as a bold lead-in instead of its own subheading.
    function itemsHTML(items, showTag, lead_) {
      return '<ul class="items">' + items.map(function (it) {
        var meta = "";
        var tag = showTag && it.tag;
        if (tag || it.time) {
          meta = '<div class="itag">' +
            (tag ? '<span class="tag" style="--t:' + (TAG_COLORS[it.tag] || "#5B6B85") + '">' + esc(it.tag) + '</span>' : '') +
            (it.time ? '<span class="time">' + esc(it.time) + '</span>' : '') + '</div>';
        }
        var lead = lead_ && it.tag ? '<b class="ilead">' + esc(it.tag) + '.</b> ' : '';
        return '<li>' + meta + (it.title ? '<p class="ititle">' + esc(it.title) + '</p>' : '') + '<p>' + lead + esc(it.text) + cites(it.src) + '</p></li>';
      }).join("") + '</ul>';
    }
    // Quote layout: the line(s) first, then who said it and the moment underneath.
    // One speaker reads as a pull quote; a back-and-forth reads like a script.
    function quoteHTML(it) {
      var lines = it.lines || [];
      var speakers = lines.map(function (l) { return l.who; }).filter(function (w, i, a) { return a.indexOf(w) === i; });
      var solo = speakers.length === 1;
      var quote = solo
        ? '<blockquote class="solo">' + lines.map(function (l) { return '<p>' + esc(l.text) + '</p>'; }).join("") + '</blockquote>'
        : '<blockquote class="script">' + lines.map(function (l) {
            return '<div class="sl"><b class="who">' + esc(l.who) + '</b><p>' + esc(l.text) + '</p></div>';
          }).join("") + '</blockquote>';
      // Caption reads as one line: "Bart · When Marge collects the kids' letters". Drop a repeated name ("Mr. Burns, over the PA").
      var ctx = it.context || "";
      if (solo && (ctx.indexOf(speakers[0] + ", ") === 0 || ctx.indexOf(speakers[0] + " ") === 0)) {
        ctx = ctx.slice(speakers[0].length).replace(/^,?\s+/, "");
      }
      return '<figure class="qcard">' + quote + '<figcaption>' +
        (solo ? '<b class="who">' + esc(speakers[0]) + '</b>' + (ctx ? '<span class="dot" aria-hidden="true"> · </span>' : '') : '') +
        (ctx ? '<span class="qctx">' + esc(ctx) + '</span>' : '') + cites(it.src) +
        '</figcaption></figure>';
    }
    function openingHTML(items) {
      return '<div class="opening">' + items.map(function (it) {
        // The chalkboard line is the show's exact text, so it goes in quotation marks.
        var line = it.tag === "Chalkboard" ? '<p class="chalkp"><span class="chalk">' + esc(it.text) + '</span>' + cites(it.src) + '</p>' : '<p>' + esc(it.text) + cites(it.src) + '</p>';
        return '<div class="orow">' + (it.tag ? '<span class="tag" style="--t:' + (OPEN_COLORS[it.tag] || "#5B6B85") + '">' + esc(it.tag) + '</span>' : '') + line + '</div>';
      }).join("") + '</div>';
    }
    var openingSec = ep.sections.filter(function (s) { return s.style === "opening" && s.items && s.items.length; })[0];
    function card(title, count, body, extra, secId) {
      return '<details class="card' + (extra || "") + '"' + (secId ? ' data-sec="' + esc(secId) + '"' : '') + '><summary><h3>' + esc(title) + '</h3>' +
        (count == null ? '' : '<span class="n">' + count + '</span>') +
        '<span class="chev" aria-hidden="true">›</span></summary><div class="cbody">' + body + '</div></details>';
    }

    var jokeNum = {};
    ep.sections.forEach(function (sec) {
      if (sec.style === "jokes") sec.items.forEach(function (it, i) { jokeNum[it.title] = i + 1; });
    });

    // Episode Walkthrough: every joke, quote and Easter egg tagged with a beat shows up under that beat.
    var byBeat = {}, kinds = {}, loose = [];
    function wrow(label, color, summary, body, repeats) {
      // repeats: the summary text is shown again in full when opened, so hide it then.
      return '<details class="wrow' + (repeats ? ' rep' : '') + '"><summary><span class="tag" style="--t:' + color + '">' + esc(label) + '</span>' +
        '<span class="wsum">' + summary + '</span><span class="chev" aria-hidden="true">›</span></summary>' +
        '<div class="wbody">' + body + '</div></details>';
    }
    var rowsFor = {
      jokes: function (it) {
        return wrow("Joke", JOKE_COLOR, esc(it.title),
          '<p>' + esc(it.text) + cites(it.src) + '</p>');
      },
      quotes: function (it) {
        var first = (it.lines || [])[0] || { who: "", text: "" };
        return wrow("Quote", QUOTE_COLOR, '<b>' + esc(first.who) + '</b> ' + esc(first.text), quoteHTML(it), true);
      },
      eggs: function (it) {
        return wrow(it.tag || "Easter egg", TAG_COLORS[it.tag] || "#5B6B85", esc(it.title || it.text),
          (it.time ? '<p><span class="time">' + esc(it.time) + '</span></p>' : '') +
          '<p>' + esc(it.text) + cites(it.src) + '</p>', !it.title);
      }
    };
    ["jokes", "quotes", "eggs"].forEach(function (id) {
      ep.sections.forEach(function (sec) {
        if (sec.id !== id) return;
        var items = sec.items.slice();
        if (id === "eggs") items.sort(function (a, b) { return EGG_ORDER.indexOf(a.tag) - EGG_ORDER.indexOf(b.tag); });
        items.forEach(function (it) {
          if (id === "eggs" && it.tag === "Goof") return;
          var row = rowsFor[id](it);
          if (it.beat) {
            (byBeat[it.beat] = byBeat[it.beat] || []).push(row);
            // Tally what's under each scene for its drop-down label, e.g. "Joke, 2 quotes, reference".
            var kind = id === "jokes" ? "joke" : id === "quotes" ? "quote" : (it.tag || "easter egg").toLowerCase();
            var k = (kinds[it.beat] = kinds[it.beat] || []);
            var hit = k.filter(function (x) { return x.kind === kind; })[0];
            if (hit) hit.n += 1; else k.push({ kind: kind, n: 1 });
          } else loose.push(row);
        });
      });
    });
    function kindLabel(list) {
      var plural = { "sight gag": "sight gags", "reference": "references", "in-joke": "in-jokes", "running gag": "running gags",
        "joke": "jokes", "quote": "quotes", "callback": "callbacks", "setup": "setups" };
      var parts = (list || []).map(function (x) { return x.n > 1 ? x.n + " " + (plural[x.kind] || x.kind + "s") : x.kind; });
      var txt = parts.join(", ");
      return txt.charAt(0).toUpperCase() + txt.slice(1);
    }
    function walkthroughHTML(sec) {
      var n = 0;
      var html = '<div class="wtools"><button type="button" class="openall" aria-pressed="false">Open all</button></div>' +
        '<ol class="beatlist">' +
        // The opening comes before Act One.
        (openingSec ? '<li class="act">' + esc(openingSec.title || "Opening") + '</li><li class="beat obeat">' + openingHTML(openingSec.items) + '</li>' : '') +
        sec.items.map(function (b) {
        if (b.act) return '<li class="act">' + esc(b.act) + '</li>';
        n += 1;
        var rows = byBeat[n] || [];
        return '<li class="beat">' + (b.scene ? '<h4 class="scene">' + esc(b.scene) + '</h4>' : '') +
          '<p>' + esc(b.text) + cites(b.src) + '</p>' +
          (rows.length ? '<details class="beatmore"><summary><span class="chev" aria-hidden="true">›</span><span class="bmlabel">' +
            esc(kindLabel(kinds[n])) + '</span></summary><div class="wrows">' + rows.join("") + '</div></details>' : '') + '</li>';
      }).join("") + '</ol>';
      // Items without a scene (episode-wide notes) stay in Deep Dive only, so the walkthrough is purely scene by scene.
      return html;
    }

    // Credits on one compact line (the air date sits under the title).
    var credits = [];
    if (ep.writer) credits.push('<span><b>Written by</b> ' + esc(ep.writer) + '</span>');
    if (ep.director) credits.push('<span><b>Directed by</b> ' + esc(ep.director) + '</span>');
    var html = credits.length ? '<p class="credits">' + credits.join('') + '</p>' : '';
    // Watch links are filled in after render (they live in Supabase, not the episode file).
    html += '<div class="watch" data-ep="' + esc(ep.id) + '"></div>';
    var indexHTML = "", indexCount = 0;

    ep.sections.forEach(function (sec) {
      var body = sec.note ? '<p class="note">' + esc(sec.note) + '</p>' : "";
      if (sec.style === "jokes") {
        body += '<ol class="jokes">' + sec.items.map(function (it) {
          return '<li data-joke="' + jokeNum[it.title] + '"><h4>' + esc(it.title) + '</h4>' +
            '<p>' + esc(it.text) + cites(it.src) + '</p></li>';
        }).join("") + '</ol>';
      } else if (sec.style === "quotes") {
        body += '<ul class="quotes">' + sec.items.map(function (it) { return '<li>' + quoteHTML(it) + '</li>'; }).join("") + '</ul>';
      } else if (sec.style === "walkthrough") {
        body += walkthroughHTML(sec);
      } else if (sec.style === "opening") {
        return; // Shown at the top of the walkthrough only, not repeated in Deep Dive.
      } else if (sec.style === "themes") {
        if (HIDE_THEMES) return; // Paused for now; the data stays in the episode files.
        // What the episode is about underneath, each with links back to earlier episodes on the same theme.
        body += '<div class="themes">' + sec.items.map(function (it) {
          var also = (it.also || []).map(function (a) {
            var m = /^s(\d{2})e(\d{2})$/.exec(a.id || "");
            return m ? '<a href="#/ep/' + esc(a.id) + '">E' + (+m[2]) + (a.note ? ', ' + esc(a.note) : '') + '</a>' : '';
          }).filter(Boolean);
          return '<div class="theme"><h4>' + esc(it.tag) + '</h4><p>' + esc(it.text) + cites(it.src) + '</p>' +
            (also.length ? '<p class="also">Also in ' + also.join(" · ") + '</p>' : '') + '</div>';
        }).join("") + '</div>';
      } else if (sec.style === "prose") {
        body += '<div class="prose">' + sec.items.map(function (it) { return '<p>' + esc(it.text) + cites(it.src) + '</p>'; }).join("") + '</div>';
      } else if (sec.style === "steps") {
        body += '<ol class="steps">' + sec.items.map(function (it) { return '<li>' + esc(it.text) + cites(it.src) + '</li>'; }).join("") + '</ol>';
      } else if (sec.id === "eggs") {
        // One drop-down per label, in a fixed order; items keep episode order inside each.
        var groups = {};
        sec.items.forEach(function (it) { var k = it.tag || "Other"; (groups[k] = groups[k] || []).push(it); });
        var tagOrder = EGG_ORDER.filter(function (k) { return groups[k]; })
          .concat(Object.keys(groups).filter(function (k) { return EGG_ORDER.indexOf(k) < 0; }));
        body += tagOrder.map(function (k) {
          return '<details class="sub" style="--t:' + (TAG_COLORS[k] || "#5B6B85") + '"><summary><span class="dot" aria-hidden="true"></span><h4>' +
            esc(EGG_PLURAL[k] || k) + '</h4><span class="n">' + groups[k].length + '</span><span class="chev" aria-hidden="true">›</span></summary>' +
            itemsHTML(groups[k], false) + '</details>';
        }).join("");
      } else {
        // Runs of items with the same label get the label once, as a subheading.
        var runs = [];
        sec.items.forEach(function (it) {
          var last = runs[runs.length - 1];
          if (last && last.tag === (it.tag || "")) last.items.push(it); else runs.push({ tag: it.tag || "", items: [it] });
        });
        // A label that covers two or more items becomes a subheading; a one-off label leads into its item.
        // Consecutive one-offs share one list so they read as a single run.
        var out = [], singles = [];
        function flush() { if (singles.length) { out.push(itemsHTML(singles, false, true)); singles = []; } }
        runs.forEach(function (r) {
          if (r.tag && r.items.length > 1) { flush(); out.push('<h4 class="ghead">' + esc(r.tag) + '</h4>' + itemsHTML(r.items, false)); }
          else singles = singles.concat(r.items);
        });
        flush();
        body += out.join("");
      }
      var count = sec.style === "prose" ? null
        : sec.style === "walkthrough" ? sec.items.filter(function (b) { return b.text; }).length
        : sec.items.length;
      // The walkthrough stands on its own; every other section goes inside the Deep Dive drop-down.
      if (sec.style === "walkthrough") html += card(sec.title, count, body, " walk", sec.id);
      else { indexHTML += card(sec.title, count, body, "", sec.id); indexCount += 1; }
      // Everything after the walkthrough is the index: the same notes, sorted by type.

    });

    // Sources sit at the bottom of Deep Dive.
    if (order.length) {
      indexHTML += card("Sources", order.length, '<ol class="srclist">' + order.map(function (k) {
        return '<li><a href="' + esc(ep.sources[k].url) + '" target="_blank" rel="noopener">' + esc(ep.sources[k].title) + '</a></li>';
      }).join("") + '</ol>', " small", "sources");
      indexCount += 1;
    }
    if (indexCount) html += card("Deep Dive", null, indexHTML, " index", "index");
    return html;
  }

  /* ---------- Home ---------- */
  function renderHome() {
    setChrome(false);
    return loadIndex().then(function (idx) {
      var all = [];
      (idx.seasons || []).forEach(function (s) { s.episodes.forEach(function (e) { all.push({ s: s, e: e }); }); });
      var ready = all.filter(function (x) { return x.e.ready; });
      // The top of home is a swipeable row of published episodes in order, opening on the newest (far right);
      // earlier episodes are to the left. Small arrows on the picture move one episode at a time.
      var slidesIds = ready.map(function (x) { return x.e.id; });
      return Promise.all(slidesIds.map(loadEpisode)).then(function (eps) {
        var html = "";
        if (eps.length) {
          html += '<p class="kicker" id="featk">Latest episodes</p><div class="feat' + (eps.length > 1 ? ' multi' : '') + '">' +
            '<div class="carousel" aria-label="Episodes. Swipe right for earlier ones.">' + eps.map(function (ep, i) {
              var nav = (i > 0 ? '<button type="button" class="cnav prev" aria-label="Earlier episode">' + ARROW_L + '</button>' : '') +
                (i < eps.length - 1 ? '<button type="button" class="cnav next" aria-label="Later episode">' + ARROW_R + '</button>' : '');
              return '<div class="slide hero" data-ep="' + esc(ep.id) + '"><div class="slidepic"><div class="gtap">' + stillBox(ep, "still", "(max-width: 640px) 100vw, 608px", i === eps.length - 1) + '</div>' + nav + '</div>' +
                '<div class="hb"><div class="gtap"><p class="code">' + esc(epCode(ep.season, ep.episode)) + '</p>' +
                '<h2 class="eptitle">' + esc(ep.title) + '</h2>' +
                '<p class="date">Aired ' + esc(fmtDate(ep.airDate, SHORT)) + '</p></div>' +
                // Watch episode (when there's a video) sits next to the guide button.
                '<div class="watchtop" data-ep="' + esc(ep.id) + '"><div class="hbtns"><span class="wtbtns"></span>' +
                '<button type="button" class="btn gtoggle" aria-expanded="false"><span class="t-closed"><span class="t-long">See episode guide</span><span class="t-short">Episode guide</span></span><span class="t-open"><span class="t-long">Hide episode guide</span><span class="t-short">Hide guide</span></span>' + CHEV_DOWN + '</button>' +
                '</div></div></div></div>';
            }).join("") + '</div>' +
            (eps.length > 1 ? '<div class="dots" aria-hidden="true">' + eps.map(function (ep, i) { return '<span class="dot' + (i === eps.length - 1 ? ' on' : '') + '"></span>'; }).join("") + '</div>' : '') +
            // The open episode's guide shows here, under the row.
            '<div class="guide gpanel" hidden></div></div>';
        }
        (idx.seasons || []).forEach(function (s) {
          // Each season is a drop-down (same pattern as PS Sports); new seasons in index.json show up automatically.
          html += '<details class="season"><summary><span class="shead"><h2>Season ' + s.season + '</h2><span>' +
            esc(s.years) + ' · ' + s.episodes.length + ' episodes</span></span>' + CHEV_DOWN + '</summary><div class="grid">';
          s.episodes.forEach(function (e) {
            // Episodes that aren't out yet get the opening's sky instead of their picture.
            var inner = (e.ready ? stillBox(e, "tstill", "(max-width: 640px) 50vw, 300px")
              : '<div class="tstill soonsky" aria-hidden="true"><span class="cloud c1"></span><span class="cloud c2"></span><span class="soonword">Coming<br>soon!</span></div>') +
              '<p class="tn">E' + e.episode + '</p><p class="tt">' + esc(e.title) + '</p>';
            html += e.ready
              ? '<a class="tile" href="#/ep/' + esc(e.id) + '">' + inner + '</a>'
              : '<div class="tile off" aria-disabled="true">' + inner + '</div>';
          });
          html += '</div></details>';
        });
        app.innerHTML = html;
        document.title = "PS Simpsons";
        // Open on the newest episode, at the right end of the row.
        var c = app.querySelector(".carousel"); if (c) { c.scrollLeft = c.scrollWidth; syncCarousel(c); }
        fillWatch();
        restoreHome();
      });
    });
  }

  // Which slide is showing; keeps the dots and the label in step, and closes a guide that belongs to another slide.
  function carouselIndex(c) {
    var sl = c.querySelector(".slide"); if (!sl) return 0;
    return Math.round(c.scrollLeft / (sl.getBoundingClientRect().width + 12));
  }
  function syncCarousel(c) {
    var i = carouselIndex(c), feat = c.closest(".feat");
    feat.querySelectorAll(".dot").forEach(function (d, k) { d.classList.toggle("on", k === i); });
    var open = feat.querySelector(".slide.open"), slides = feat.querySelectorAll(".slide");
    // The row is as tall as the card showing, so a longer title on another card doesn't leave a gap.
    if (slides[i]) c.style.height = slides[i].offsetHeight + "px";
    if (open && open !== slides[i]) closeGuide(feat);
  }
  document.addEventListener("scroll", function (e) {
    var c = e.target; if (!c.classList || !c.classList.contains("carousel")) return;
    clearTimeout(c._t); c._t = setTimeout(function () { syncCarousel(c); }, 80);
  }, true);
  function closeGuide(feat) {
    feat.querySelectorAll(".slide.open").forEach(function (sl) { sl.classList.remove("open"); sl.querySelector(".gtoggle").setAttribute("aria-expanded", "false"); });
    var g = feat.querySelector(".gpanel"); g.hidden = true; g.innerHTML = "";
  }

  // Coming back to home: put the page, the episode row and the seasons back where they were.
  var homeState = null;
  function saveHome() {
    var c = app.querySelector(".carousel"); if (!c) return;
    homeState = { y: window.scrollY, x: c.scrollLeft, seasons: [].map.call(app.querySelectorAll("details.season"), function (d) { return d.open; }) };
  }
  function restoreHome() {
    var st = homeState; homeState = null; if (!st) return;
    var c = app.querySelector(".carousel"); if (c) { c.scrollLeft = st.x; syncCarousel(c); }
    app.querySelectorAll("details.season").forEach(function (d, i) { if (st.seasons[i]) d.open = true; });
    window.scrollTo(0, st.y);
  }

  /* ---------- Episode page ---------- */
  function renderEpisode(id) {
    setChrome(true);
    return loadEpisode(id).then(function (ep) {
      app.innerHTML = '<div class="ehero">' + stillBox(ep, "still", "(max-width: 640px) 100vw, 640px", true) +
        '<div class="eh"><p class="code">' + esc(epCode(ep.season, ep.episode)) + '</p><h2 class="eptitle">' + esc(ep.title) + '</h2>' +
        '<p class="date">Aired ' + esc(fmtDate(ep.airDate, SHORT)) + '</p></div></div>' +
        '<div class="epbody"><div class="watchtop" data-ep="' + esc(ep.id) + '"><div class="hbtns"><span class="wtbtns"></span></div></div>' +
        guideHTML(ep) + '</div>';
      document.title = ep.title + " · PS Simpsons";
      window.scrollTo(0, 0);
      fillWatch();
    });
  }

  // The little arrows on an episode's picture move the row one episode left or right.
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".cnav");
    if (!b) return;
    e.stopPropagation();
    var c = b.closest(".carousel"), sl = c.querySelector(".slide");
    var step = sl.getBoundingClientRect().width + 12, i = carouselIndex(c) + (b.classList.contains("next") ? 1 : -1);
    c.scrollTo({ left: i * step, behavior: calm ? "auto" : "smooth" });
  }, true);

  // Episode cards on home: the button (or tapping the picture or title) opens that episode's guide under the row.
  document.addEventListener("click", function (e) {
    var sl = e.target.closest && e.target.closest(".feat .slide");
    if (!sl || !(e.target.closest(".gtoggle") || e.target.closest(".gtap"))) return;
    var feat = sl.closest(".feat"), wasOpen = sl.classList.contains("open");
    closeGuide(feat);
    if (wasOpen) return;
    var ep = epCache[sl.getAttribute("data-ep")]; if (!ep) return;
    var g = feat.querySelector(".gpanel");
    g.innerHTML = guideHTML(ep); g.hidden = false;
    sl.classList.add("open"); sl.querySelector(".gtoggle").setAttribute("aria-expanded", "true");
    fillWatch();
  });

  /* ---------- Stills that can't load (e.g. no signal) fall back to the cloud picture ---------- */
  document.addEventListener("error", function (e) {
    var img = e.target;
    if (!img || img.tagName !== "IMG" || !img.parentNode || img.classList.contains("wordmark")) return;
    var box = img.parentNode;
    if (!/\b(still|tstill)\b/.test(box.className)) return;
    box.classList.add("nostill");
    box.removeChild(img);
  }, true);

  /* ---------- Light/dark toggle (same pattern as PS Sports) ----------
     Follows the phone's setting until tapped; the choice is then remembered on this device. */
  var THEME_KEY = "ps-simpsons-theme";
  var THEME_LABEL = { light: "Light mode", dark: "Dark mode" };
  var darkMQ = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function themePref() {
    try { var v = localStorage.getItem(THEME_KEY); if (v === "light" || v === "dark") return v; } catch (e) {}
    return darkMQ && darkMQ.matches ? "dark" : "light";
  }
  function applyTheme() {
    var pref = themePref();
    document.documentElement.dataset.theme = pref;
    var btn = document.querySelector(".theme-btn");
    if (btn) btn.setAttribute("aria-label", THEME_LABEL[pref] + ". Tap for " + (pref === "dark" ? "light" : "dark") + " mode.");
  }
  var toastTimer = null;
  function toast(text) {
    var el = document.querySelector(".theme-toast");
    if (!el) { el = document.createElement("div"); el.className = "theme-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 1400);
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".theme-btn")) return;
    var next = themePref() === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch (err) {}
    applyTheme();
    toast(THEME_LABEL[next]);
  });
  if (darkMQ && darkMQ.addEventListener) darkMQ.addEventListener("change", applyTheme);
  applyTheme();

  // "Open all" in the Episode Walkthrough expands or collapses every row at once.
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".openall");
    if (!btn) return;
    var walk = btn.closest(".cbody");
    var open = btn.getAttribute("aria-pressed") !== "true";
    walk.querySelectorAll(".beatmore, .wrow").forEach(function (d) { d.open = open; });
    walk.querySelectorAll(".sub").forEach(function (d) { d.open = open; });
    btn.setAttribute("aria-pressed", open ? "true" : "false");
    btn.textContent = open ? "Close all" : "Open all";
  });

  // Drop-downs (Deep Dive, its sections, seasons, walkthrough rows) glide open and shut instead of snapping.
  var DROPS = "details.card, details.sub, details.season, details.beatmore, details.wrow";
  document.addEventListener("click", function (e) {
    var sum = e.target.closest("summary");
    var d = sum && sum.parentElement;
    if (!d || !d.matches(DROPS) || calm || !d.animate) return;
    e.preventDefault();
    if (d._anim) return;
    var closing = d.open, from = d.offsetHeight, to;
    if (closing) to = sum.offsetHeight + (d.offsetHeight - d.clientHeight);
    else { d.open = true; to = d.offsetHeight; }
    var dur = Math.min(460, 240 + Math.abs(to - from) / 12), ease = "cubic-bezier(.2,.7,.2,1)";
    var body = sum.nextElementSibling;
    d.style.overflow = "hidden";
    d._anim = d.animate([{ height: from + "px" }, { height: to + "px" }], { duration: dur, easing: ease });
    if (body) body.animate(closing ? [{ opacity: 1 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }],
      { duration: dur, easing: "ease" });
    d._anim.onfinish = d._anim.oncancel = function () {
      if (closing) d.open = false;
      d.style.overflow = "";
      d._anim = null;
    };
  });

  /* ---------- Watch links ----------
     Links live in Supabase (project ps-simpsons, table watch_links). Everyone can read them and everyone sees
     "+ Add a video", but saving or removing goes through database functions that check a PIN on the server,
     so the PIN never appears in this code. The PIN is remembered on a device after it works once. */
  var SB_URL = "https://xkmxsuvcsmeqzxtpimog.supabase.co";
  var SB_KEY = "sb_publishable_Myz1rmN85YDnenTYOMkGXw_NsHkVIm8"; // publishable key: safe to be public
  var PIN_KEY = "ps-simpsons-pin";
  // Google API key (project "PS Simpsons" in Google Cloud). It only works for the Drive API and only from
  // abratica.github.io, so it's safe to be public.
  var DRIVE_KEY = "AIzaSyBEkdnrTzIUJiObM93-4D41uO5gCoIr1gY";
  var watchCache = null;
  function savedPin() { try { return localStorage.getItem(PIN_KEY) || ""; } catch (e) { return ""; } }
  function sb(path, body) {
    return fetch(SB_URL + "/rest/v1/" + path, {
      method: body ? "POST" : "GET", cache: "no-store",
      headers: { "apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) { if (!r.ok) throw new Error("Couldn't reach the server (" + r.status + ")."); return r.json(); });
  }
  function loadWatch(force) {
    if (watchCache && !force) return Promise.resolve(watchCache);
    return sb("watch_links?select=id,episode_id,url,label&order=created_at.asc").then(function (rows) {
      var w = {};
      rows.forEach(function (r) { (w[r.episode_id] = w[r.episode_id] || []).push(r); });
      watchCache = w; return w;
    }).catch(function () { return watchCache || {}; });
  }
  var PIN_ERR = { wrong: "That PIN isn't right.", locked: "Too many wrong PINs. Try again in an hour.", url: "That doesn't look like a web link.", episode: "Something's off with this episode." };
  function rpc(fn, args) {
    return sb("rpc/" + fn, args).then(function (res) {
      if (!res || !res.ok) {
        if (res && res.error === "wrong") { try { localStorage.removeItem(PIN_KEY); } catch (e) {} }
        var err = new Error(PIN_ERR[res && res.error] || "That didn't save. Try again.");
        err.code = res && res.error; throw err;
      }
      return res;
    });
  }
  function safeURL(u) {
    try { var x = new URL(String(u).trim()); return /^https?:$/.test(x.protocol) ? x : null; } catch (e) { return null; }
  }
  // How a link plays: YouTube and Vimeo play in the card, video and audio files play in the card, anything else opens in a new tab.
  function playerFor(u) {
    var x = safeURL(u); if (!x) return null;
    var h = x.hostname.replace(/^www\.|^m\./, ""), path = x.pathname, id;
    if (h === "youtu.be") id = path.slice(1, 12);
    else if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) {
      id = x.searchParams.get("v") || (path.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/) || [])[1];
    }
    if (id && /^[\w-]{11}$/.test(id)) {
      // Keep a start time from the link (t=90, t=1m30s).
      var t = (x.searchParams.get("t") || x.searchParams.get("start") || "").match(/^(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?$/), start = 0;
      if (t) start = (+(t[1] || 0)) * 3600 + (+(t[2] || 0)) * 60 + (+(t[3] || 0));
      return { kind: "iframe", src: "https://www.youtube-nocookie.com/embed/" + id + "?rel=0&playsinline=1" + (start ? "&start=" + start : "") };
    }
    // Google Drive files shared as "Anyone with the link" play through Drive's own preview player.
    if (h === "drive.google.com") {
      var did = (path.match(/^\/file\/d\/([\w-]{10,})/) || [])[1] || ((path === "/open" || path === "/uc") && x.searchParams.get("id"));
      // Drive files play in a normal video player, streamed through the Google Drive API (the file must be shared as
      // "Anyone with the link"). If that fails, they fall back to Drive's own player page.
      if (did && /^[\w-]{10,}$/.test(did)) return {
        kind: "video", src: "https://www.googleapis.com/drive/v3/files/" + did + "?alt=media&key=" + DRIVE_KEY,
        fallback: "https://drive.google.com/file/d/" + did + "/preview", fallbackDrive: true
      };
    }
    var vm = h === "vimeo.com" && path.match(/^\/(\d+)/);
    if (vm) return { kind: "iframe", src: "https://player.vimeo.com/video/" + vm[1] };
    if (/\.(mp4|webm|m4v|mov)$/i.test(path)) return { kind: "video", src: x.href };
    if (/\.(mp3|m4a|aac|wav|ogg)$/i.test(path)) return { kind: "audio", src: x.href };
    return null;
  }
  var PLAY_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>';
  // Top of the card: one "Watch episode" button per link (the site name shows only when there's more than one).
  function topHTML(links) {
    return links.map(function (l, i) {
      var x = safeURL(l.url); if (!x) return "";
      var inner = PLAY_ICON + '<span>Watch episode</span>' + (links.length > 1 ? '<small>' + esc(x.hostname.replace(/^www\./, "")) + '</small>' : '');
      return playerFor(l.url)
        ? '<button type="button" class="wbtn" data-i="' + i + '" aria-expanded="false">' + inner + '</button>'
        : '<a class="wbtn" href="' + esc(x.href) + '" target="_blank" rel="noopener">' + inner + '</a>';
    }).join("");
  }
  // Inside the guide: the saved links (Remove on a device that has the PIN) and + Add a video.
  function watchHTML(links, canRemove) {
    var html = canRemove ? links.map(function (l) {
      var x = safeURL(l.url); if (!x) return "";
      return '<div class="wlink"><span class="whost">Video: ' + esc(x.hostname.replace(/^www\./, "")) + '</span>' +
        '<button type="button" class="wdel" data-id="' + esc(l.id) + '" aria-label="Remove this link">Remove</button></div>';
    }).join("") : "";
    // Once an episode has a video, "+ Add a video" goes away (Remove still shows on a device with the PIN,
    // and removing the video brings the Add button back).
    if (links.length) return html;
    return html + '<button type="button" class="wadd">+ Add a video</button>' +
      '<form class="wform" hidden><input type="url" name="url" placeholder="Paste a link (YouTube, Google Drive, Vimeo, .mp4…)" required>' +
      (savedPin() ? '' : '<input type="password" name="pin" inputmode="numeric" autocomplete="off" placeholder="PIN" required>') +
      '<div class="wfrow"><button type="submit" class="wsave">Save</button><button type="button" class="wcancel">Cancel</button>' +
      '<span class="wmsg" role="status"></span></div></form>';
  }
  function fillWatch(force) {
    var canRemove = !!savedPin();
    return loadWatch(force).then(function (w) {
      document.querySelectorAll(".watchtop[data-ep]").forEach(function (top) {
        var links = w[top.getAttribute("data-ep")] || [];
        top.querySelector(".wtbtns").innerHTML = topHTML(links);
        top.classList.toggle("has", links.length > 0);
      });
      document.querySelectorAll(".watch[data-ep]").forEach(function (box) {
        box.innerHTML = watchHTML(w[box.getAttribute("data-ep")] || [], canRemove);
      });
    });
  }

  // Watch episode opens a floating player: big in the middle first, then it shrinks to a mini player in the
  // corner as soon as you scroll (or tap outside / the shrink button), and keeps playing while you read the guide,
  // even on other pages. The video element is never moved, only resized, so playback doesn't restart.
  var fp = null;
  var ICON_DOWN = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_UP = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_X = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  var ICON_PIP = '<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="12" y="11.5" width="7" height="5.5" rx="1" fill="currentColor"/></svg>';
  var CORNER_KEY = "ps-simpsons-player-corner";
  // Which corner the mini player lives in ("br", "bl", "tr", "tl"); remembered on this device.
  function savedCorner() { try { var c = localStorage.getItem(CORNER_KEY); return /^[bt][lr]$/.test(c || "") ? c : "br"; } catch (e) { return "br"; } }
  // Can this browser put a video in the phone's own floating window?
  function pipVideo() {
    var v = fp && fp.kind === "video" && fp.el.querySelector("video");
    if (!v) return null;
    if (document.pictureInPictureEnabled && v.requestPictureInPicture && !v.disablePictureInPicture) return v;
    if (v.webkitSupportsPresentationMode && v.webkitSupportsPresentationMode("picture-in-picture")) return v;
    return null;
  }
  // Space at the top for the masthead plus the mini player's button bar.
  function topClear() {
    var m = document.querySelector(".masthead");
    return (m ? m.getBoundingClientRect().bottom : 60) + 12;
  }
  function placeFloat() {
    if (!fp) return;
    var vw = document.documentElement.clientWidth, vh = window.innerHeight, mini = fp.mini;
    var ar = fp.kind === "audio" ? 0 : (fp.ar || 16 / 9), w, h;
    // Drive's player puts its own bar along the top; a strip of extra height gives that bar somewhere to sit
    // (Drive centers the picture, so the strip is split above and below it) instead of covering the video.
    var pad = fp.drive ? (mini ? 44 : 64) : 0;
    if (!ar) { w = mini ? Math.min(300, vw - 24) : Math.min(Math.round(vw * 0.94), 560); h = 54; }
    else if (mini) {
      // Landscape: about 60% of the screen wide. Portrait: capped by height instead.
      w = Math.min(260, Math.round(vw * 0.62)); h = Math.round(w / ar);
      if (h > 220) { h = 220; w = Math.round(h * ar); }
      h += pad;
    } else {
      // As big as fits, never taller than ~75% of the screen, so nothing is cut off and the buttons fit above.
      w = Math.min(Math.round(vw * 0.94), 820); h = Math.round(w / ar);
      var maxH = Math.round(vh * 0.75) - pad;
      if (h > maxH) { h = maxH; w = Math.round(h * ar); }
      h += pad;
    }
    var corner = fp.corner || "br", bottom = corner.charAt(0) === "b";
    var left = mini ? (corner.charAt(1) === "r" ? vw - w - 12 : 12) : Math.round((vw - w) / 2);
    var top = mini ? (bottom ? vh - h - 14 - safeBottom() : topClear()) : Math.max(60, Math.round((vh - h) / 2) + 20);
    var st = fp.el.style;
    st.width = w + "px"; st.height = h + "px"; st.left = left + "px"; st.top = top + "px";
    fp.el.classList.toggle("mini", mini);
    // Leave room at the bottom of the page so the mini player never hides the last bit of the guide.
    document.body.style.paddingBottom = mini && bottom && !fp.inPip ? (h + 28 + safeBottom()) + "px" : "";
    fp.back.classList.toggle("show", !mini);
    var b = fp.el.querySelector(".fpsize");
    b.innerHTML = mini ? ICON_UP : ICON_DOWN;
    b.setAttribute("aria-label", mini ? "Make the video bigger" : "Shrink the video to the corner");
    fp.el.querySelector(".fppip").hidden = !pipVideo();
  }
  // The phone's home-bar area at the bottom (an installed app draws under it), so the mini player sits above it.
  function safeBottom() {
    var pr = document.getElementById("sabprobe");
    if (!pr) { pr = document.createElement("div"); pr.id = "sabprobe"; pr.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom)"; document.body.appendChild(pr); }
    return parseFloat(getComputedStyle(pr).paddingBottom) || 0;
  }
  function setMini(on) { if (fp && fp.mini !== on) { fp.mini = on; placeFloat(); } }
  function closeFloat() {
    if (!fp) return;
    fp.el.remove(); fp.back.remove(); fp = null;
    document.body.style.paddingBottom = "";
    document.querySelectorAll(".watchtop button.wbtn").forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
  }
  function mediaHTML(p) {
    return p.kind === "iframe"
      ? '<iframe src="' + esc(p.src) + '" title="Episode video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'
      : p.kind === "video" ? '<video src="' + esc(p.src) + '" controls playsinline autoplay preload="metadata"></video>'
      : '<audio src="' + esc(p.src) + '" controls autoplay preload="metadata"></audio>';
  }
  function openFloat(p) {
    closeFloat();
    var back = document.createElement("div"); back.className = "fpback";
    var el = document.createElement("div"); el.className = "fp" + (p.drive ? " drive" : ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Episode video");
    // Shrink and close sit just above the video when it's big, and over its top corner when it's small.
    // When small, the whole player can be dragged (a see-through layer over the video catches the drag);
    // a quick tap on it makes it big again.
    el.innerHTML = '<div class="fpdrag" aria-hidden="true"></div><div class="fpctl">' +
      '<button type="button" class="fppip" aria-label="Pop out into a floating window" hidden>' + ICON_PIP + '</button>' +
      '<button type="button" class="fpsize"></button>' +
      '<button type="button" class="fpx" aria-label="Close the video">' + ICON_X + '</button></div>' +
      '<div class="fpmedia ' + p.kind + (p.drive ? ' drive' : '') + '">' + mediaHTML(p) + '</div>';
    document.body.appendChild(back); document.body.appendChild(el);
    fp = { el: el, back: back, mini: false, opened: Date.now(), kind: p.kind, drive: !!p.drive, corner: savedCorner() };
    var v = el.querySelector("video");
    if (v) {
      // Coming back from the phone's floating window: show the in-app mini player again.
      var backFromPip = function () { if (fp && fp.el === el) { fp.inPip = false; el.classList.remove("inpip"); fp.mini = true; placeFloat(); } };
      v.addEventListener("leavepictureinpicture", backFromPip);
      v.addEventListener("webkitpresentationmodechanged", function () { if (v.webkitPresentationMode === "inline") backFromPip(); });
      // Size the player to the video's real shape once it's known.
      v.addEventListener("loadedmetadata", function () { if (fp && v.videoWidth && v.videoHeight) { fp.ar = v.videoWidth / v.videoHeight; placeFloat(); } });
      // If the file can't be played directly (e.g. Drive won't hand it over), use the fallback player page.
      if (p.fallback) v.addEventListener("error", function () {
        if (!fp || fp.el !== el) return;
        fp.kind = "iframe"; fp.ar = 16 / 9;
        if (p.fallbackDrive) { fp.drive = true; el.classList.add("drive"); }
        var m = el.querySelector(".fpmedia"); m.className = "fpmedia iframe";
        if (p.fallbackDrive) m.className += " drive";
        m.innerHTML = mediaHTML({ kind: "iframe", src: p.fallback });
        placeFloat();
      });
    }
    placeFloat();
    requestAnimationFrame(function () { el.classList.add("in"); back.classList.add("in"); });
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    var play = t.closest && t.closest(".watchtop button.wbtn");
    if (play) {
      var top = play.closest(".watchtop"), epId = top.getAttribute("data-ep");
      var l = ((watchCache || {})[epId] || [])[+play.getAttribute("data-i")];
      var p = l && playerFor(l.url); if (!p) return;
      var ep = epCache[epId];
      openFloat(p);
      play.setAttribute("aria-expanded", "true");
      return;
    }
    if (!fp) return;
    if (t.closest(".fpx")) { closeFloat(); return; }
    if (t.closest(".fpsize")) { setMini(!fp.mini); return; }
    if (t.closest(".fppip")) {
      var pv = pipVideo(); if (!pv) return;
      var enter = function () { if (!fp) return; fp.inPip = true; fp.el.classList.add("inpip"); fp.mini = true; placeFloat(); fp.back.classList.remove("show"); };
      if (document.pictureInPictureEnabled && pv.requestPictureInPicture) pv.requestPictureInPicture().then(enter, function () {});
      else { pv.webkitSetPresentationMode("picture-in-picture"); enter(); }
      return;
    }
    if (t.closest(".fpback")) setMini(true);
  });
  // Scrolling the page while it's big tucks it into the corner.
  window.addEventListener("scroll", function () { if (fp && !fp.mini && Date.now() - fp.opened > 400) setMini(true); }, { passive: true });
  // A swipe or wheel over the dimmed page also tucks it away, even when the page is too short to scroll.
  ["touchmove", "wheel"].forEach(function (ev) {
    document.addEventListener(ev, function (e) { if (fp && !fp.mini && e.target.closest && e.target.closest(".fpback")) setMini(true); }, { passive: true });
  });
  window.addEventListener("resize", placeFloat);

  // Dragging the mini player: grab it anywhere, move it, and on release it snaps to the nearest corner.
  // A tap without moving makes it big again; dragging it off the left or right edge closes it.
  var drag = null;
  document.addEventListener("pointerdown", function (e) {
    var g = e.target.closest && e.target.closest(".fp.mini .fpdrag");
    if (!g || !fp) return;
    e.preventDefault();
    var r = fp.el.getBoundingClientRect();
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
    try { g.setPointerCapture(e.pointerId); } catch (err) {}
  });
  document.addEventListener("pointermove", function (e) {
    if (!drag || e.pointerId !== drag.id || !fp) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 8) return;
    if (!drag.moved) { drag.moved = true; fp.el.classList.add("dragging"); }
    fp.el.style.left = (e.clientX - drag.dx) + "px";
    fp.el.style.top = (e.clientY - drag.dy) + "px";
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    if (!fp) return;
    fp.el.classList.remove("dragging");
    if (!d.moved) { if (e.type === "pointerup") setMini(false); return; }
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var r = fp.el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // Dragged more than halfway off the side: close it.
    if (cx < 0 || cx > vw) {
      var el = fp.el;
      el.classList.add("flung"); el.style.left = (cx < vw / 2 ? -r.width - 40 : vw + 40) + "px";
      setTimeout(function () { if (fp && fp.el === el) closeFloat(); }, 250);
      return;
    }
    fp.corner = (cy < vh / 2 ? "t" : "b") + (cx < vw / 2 ? "l" : "r");
    try { localStorage.setItem(CORNER_KEY, fp.corner); } catch (err) {}
    placeFloat();
  }
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);
  document.addEventListener("keydown", function (e) { if (fp && e.key === "Escape") { if (fp.mini) closeFloat(); else setMini(true); } });

  document.addEventListener("click", function (e) {
    var t = e.target, box = t.closest && t.closest(".watch[data-ep]");
    if (!box) return;
    var epId = box.getAttribute("data-ep");
    if (t.closest(".wadd")) {
      var f = box.querySelector(".wform"); f.hidden = false; t.closest(".wadd").hidden = true; f.url.focus(); return;
    }
    if (t.closest(".wcancel")) { fillWatch(); return; }
    var del = t.closest(".wdel");
    if (del) {
      // Two taps to remove, so a stray tap doesn't delete a link.
      if (!del.classList.contains("sure")) {
        del.classList.add("sure"); del.textContent = "Tap again to remove";
        setTimeout(function () { if (del.isConnected && !del.disabled) { del.classList.remove("sure"); del.textContent = "Remove"; } }, 3000);
        return;
      }
      del.disabled = true; del.textContent = "Removing…";
      rpc("remove_watch_link", { p_pin: savedPin(), p_id: del.getAttribute("data-id") })
        .then(function () { return fillWatch(true); }, function (err) { fillWatch().then(function () { alertBox(box, err.message); }); });
    }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target; if (!f.classList || !f.classList.contains("wform")) return;
    e.preventDefault();
    var box = f.closest(".watch[data-ep]"), epId = box.getAttribute("data-ep");
    var x = safeURL(f.url.value), msg = f.querySelector(".wmsg");
    if (!x) { msg.textContent = PIN_ERR.url; return; }
    var pin = f.pin ? f.pin.value.trim() : savedPin();
    f.querySelector(".wsave").disabled = true; msg.textContent = "Saving…";
    rpc("add_watch_link", { p_pin: pin, p_episode: epId, p_url: x.href, p_label: null })
      .then(function () {
        try { localStorage.setItem(PIN_KEY, pin); } catch (err) {}
        return fillWatch(true);
      }, function (err) {
        f.querySelector(".wsave").disabled = false; msg.textContent = err.message;
        // A wrong saved PIN gets forgotten above; ask for it again.
        if (err.code === "wrong" && !f.pin) {
          var inp = document.createElement("input");
          inp.type = "password"; inp.name = "pin"; inp.setAttribute("inputmode", "numeric"); inp.placeholder = "PIN"; inp.required = true; inp.autocomplete = "off";
          f.insertBefore(inp, f.querySelector(".wfrow"));
        }
      });
  });
  function alertBox(box, text) {
    var m = box.querySelector(".werr") || box.appendChild(Object.assign(document.createElement("p"), { className: "werr" }));
    m.textContent = text;
  }

  // Moving between screens is a quick, soft cross-fade (View Transitions where the browser has them,
  // a short fade-in otherwise), and nothing animates for people who prefer reduced motion.
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var firstRoute = true;
  function route() {
    var m = location.hash.match(/^#\/ep\/(s\d{2}e\d{2})$/);
    if (m) saveHome();
    function render() {
      var p = m ? renderEpisode(m[1]) : renderHome();
      return p.catch(function (err) {
        app.innerHTML = '<p class="status">Couldn’t load that. Pull to refresh or try again in a minute.</p>';
        if (window.console) console.error(err);
      });
    }
    if (firstRoute || calm) { firstRoute = false; render(); return; }
    if (document.startViewTransition) { document.startViewTransition(render); return; }
    render().then(function () { app.classList.remove("fadein"); void app.offsetWidth; app.classList.add("fadein"); });
  }

  window.addEventListener("hashchange", route);
  route();

  /* ---------- Install bar (same pattern as PS Sports) ----------
     Android/Chrome: once Chrome allows it, the bar's Install button opens Chrome's real install prompt.
     Until then (and on iPhone, which has no prompt) the bar's How button opens a short guide.
     × hides it for this visit only; it comes back next time until the app is on the home screen. */
  var DISMISS_KEY = "ps-simpsons-install-dismissed";
  try { localStorage.removeItem(DISMISS_KEY); } catch (e) {}
  var deferredPrompt = null;
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);

  function isInstalled() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  }
  function dismissed() {
    try { return sessionStorage.getItem(DISMISS_KEY) === "1"; } catch (e) { return false; }
  }
  function removeBar() {
    var old = document.querySelector(".install-bar");
    if (old) old.remove();
  }
  function installBar(label, onGo) {
    if (isInstalled() || dismissed()) return;
    removeBar();
    var bar = document.createElement("div");
    bar.className = "install-bar";
    bar.innerHTML = '<img src="icons/icon-192.png?v=3" alt="" width="40" height="40">' +
      '<span class="install-text"><b>Get the PS Simpsons app</b><span>The weekly study guide on your home screen</span></span>' +
      '<button type="button" class="install-go">' + label + '</button>' +
      '<button type="button" class="install-x" aria-label="Not now">×</button>';
    bar.querySelector(".install-go").addEventListener("click", onGo);
    bar.querySelector(".install-x").addEventListener("click", function () {
      try { sessionStorage.setItem(DISMISS_KEY, "1"); } catch (e) {}
      bar.remove();
    });
    document.body.appendChild(bar);
  }

  var MORE = '<span class="install-chip" aria-label="menu">⋮</span>';
  var DOTS = '<span class="install-chip" aria-label="three dots">•••</span>';
  var SHARE = '<span class="install-chip"><svg width="13" height="15" viewBox="0 0 13 15" aria-hidden="true"><path d="M6.5 1v8.5M3.5 4l3-3 3 3M2.5 6.5H1.5v7.5h10V6.5h-1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';

  function guideSteps() {
    if (isAndroid) return ["Tap the " + MORE + " menu at the top right of Chrome",
      "Tap <b>Add to home screen</b> (or <b>Install app</b>)",
      "Tap <b>Install</b>. PS Simpsons shows up with your other apps"];
    if (/CriOS/.test(ua)) return ["Tap the <b>Share</b> button " + SHARE + " in the address bar at the top",
      "Tap <b>Add to Home Screen</b> (you may need to tap <b>More</b> first)",
      "Tap <b>Add</b>. PS Simpsons shows up with your other apps"];
    var safariVer = +((ua.match(/Version\/(\d+)/) || [])[1] || 0);
    // iOS 26 moved Safari's Share button behind the ••• menu next to the address bar.
    if (safariVer >= 26) return ["Tap the " + DOTS + " button next to the address bar",
      "Tap <b>Share</b> " + SHARE + ", then scroll down and tap <b>Add to Home Screen</b>",
      "Keep <b>Open as Web App</b> switched on and tap <b>Add</b>"];
    return ["Tap the <b>Share</b> button " + SHARE + " at the bottom of Safari",
      "Scroll down and tap <b>Add to Home Screen</b>",
      "Tap <b>Add</b>. PS Simpsons shows up with your other apps"];
  }
  function showGuide() {
    var sheet = document.createElement("div");
    sheet.className = "install-sheet";
    sheet.innerHTML = '<div class="install-card" role="dialog" aria-label="Add PS Simpsons to your Home Screen">' +
      '<h2>Add PS Simpsons to your Home Screen</h2><ol>' +
      guideSteps().map(function (x) { return "<li>" + x + "</li>"; }).join("") + '</ol>' +
      '<p class="install-note">It takes about 10 seconds, and then PS Simpsons opens full screen like any other app.</p>' +
      '<button type="button" class="install-done">Got it</button></div>';
    sheet.addEventListener("click", function (ev) {
      if (ev.target === sheet || ev.target.closest(".install-done")) sheet.remove();
    });
    document.body.appendChild(sheet);
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    installBar("Install", function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () { deferredPrompt = null; removeBar(); }, function () {});
    });
  });
  window.addEventListener("appinstalled", removeBar);
  if ((isIOS || isAndroid) && !isInstalled()) {
    setTimeout(function () { if (!deferredPrompt) installBar("How", showGuide); }, 1500);
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
