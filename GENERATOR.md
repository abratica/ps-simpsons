# PS Simpsons: weekly episode generator

Instructions for the run that researches and publishes each week's episode page. The app presents each one as a general Simpsons episode companion for anyone, not a podcast study guide.
All paths are relative to the root of the `abratica/ps-simpsons` repo (live at https://abratica.github.io/ps-simpsons/).
The app (`index.html`, `js/`, `css/`, `sw.js`) only displays the JSON files. Do not change the app during a weekly run. Watch links live in Supabase and are added from the app; a weekly run never touches them.

The podcast records on **Wednesday**. The guide should be live by **Sunday morning** of that week.

## What to produce

1. `episodes/sXXeYY.json` for the episode named in `index.json` → `upNext` (zero-padded, e.g. `s01e02`).
2. Update `index.json`:
   - `current` → `{ "id": "<that episode>", "recording": "<the coming Wednesday, YYYY-MM-DD, America/New_York>" }`
   - `upNext` → the following episode's id (add the next season's block to `seasons` when crossing into it, with every episode's id, number and title, `ready: false`).
   - Set `ready: true` on the episode you just wrote.
3. Validate both files (`python3 -m json.tool <file>`), commit `Episode sXXeYY: <title>` and push to `main`.

`episodes/s01e01.json` is the reference example for every field.

## Episode file shape

Top level: `id`, `season`, `episode`, `prodCode`, `title`, `airDate` (YYYY-MM-DD), `writer`, `director`, `runtime`, `still` (always `null`; Andrew adds his own screenshot later), `tmdbStill`, `sections`, `sources`.

`tmdbStill` is the episode's still from the TMDB API (its `still_path`, e.g. `"/abc123.jpg"`); the app shows it until Andrew adds his own `still`. Write it as `null`. A GitHub Action (`.github/workflows/tmdb-stills.yml`) fills it in automatically after you push, using the repo secret `TMDB_API_KEY`, and updates `index.json` too, so a weekly run doesn't need a key. Never write a still path by hand and never put a key in the repo.

`sources` is a map of short keys to `{ "title", "url" }`. Every item cites one or more keys in `src`.

Sections, in this order, with these exact ids and titles:

| id | title | style | what goes in it |
|---|---|---|---|
| `walkthrough` | Episode Walkthrough | `walkthrough` | Always the first section. The running order, one short line per scene (as many as the episode needs, usually 12–18), each `{ "scene", "text", "src" }` where `text` is 2–3 sentences giving the story context (what happens, why, what's at stake, how it sets up what comes next; leave gag details and dialogue to Best Jokes and Quotes) and `scene` is a 2–4 word name for the scene (e.g. "The tattoo parlor", "Payday"), with `{ "act": "Act One" }` headers at the start of each act, placed where the SNPP capsule marks act breaks. Don't repeat jokes, quotes or Easter eggs here: instead give each item in those sections a `beat` number (1-based, counting scenes only, not act markers) for the scene it happens in, and the app lists it under that beat. Every other section (and Sources) appears inside a "Deep Dive" drop-down below the walkthrough. Leave `beat` off anything not tied to one scene (title puns, story parallels, running counts, goofs with no known timing); those show only in Deep Dive. |
| `opening` | Opening | `opening` | The episode's intro, from Episode 2 (s01e02) on. Items in this order: `{ "tag": "Chalkboard", "text": "<Bart's line, exact wording, no quotation marks>" }`, `{ "tag": "Couch gag", "text": "<1–3 sentences on what happens, plus what it references if it's a parody>" }`, then anything else notable about that week's intro (`"tag": "Sax solo"` if Lisa's solo is different, or `"tag": "Intro"` for a shortened, missing or special opening), each with `src` and `confirmed`. Leave out an item the episode doesn't have; if the episode has no chalkboard and no couch gag, one `"Intro"` item saying so (e.g. "Shortened opening: no chalkboard or couch gag this week."). Leave this section out entirely for s01e01, which has neither. The app shows it at the top of the Episode Walkthrough, before Act One, and as the first section in Deep Dive, so don't repeat these in Best Jokes or Easter Eggs. Sources: the SNPP capsule and Wikisimpsons (`/List of chalkboard gags`, `/List of couch gags`) for exact chalkboard wording. |
| `themes` | Themes | `themes` | Our read on what the episode is about underneath: 2–4 items, each `{ "tag", "text", "src", "confirmed", "also" }`. `tag` is a short theme name (e.g. "Money troubles", "Homer and Bart"); reuse the exact tag an earlier episode used for the same theme so the arc lines up. `text` is 1–2 sentences on how this episode handles it, grounded in what happens on screen and cited. `also` lists other published episodes with the same theme, `[{ "id": "s01e01", "note": "<a few words on how that one handles it>" }]`, and when you add a link, add the matching link back in that episode's Themes. Never claim how the show handles a theme in later episodes unless a source says so. Section `note`: "Our read on what the episode is about underneath, with links to other episodes that share it." The app shows it first in Deep Dive, after Opening. |
| `plot` | Plot | `prose` | 3–4 short paragraphs telling what happens, in story order, like a well-written episode summary. Plain and readable, not a teaser and not a bullet list. Each paragraph cites its sources. |
| `quotes` | Quotes | `quotes` | The episode's genuinely strong, memorable lines: include every one that's good, skip filler. Each item is one short moment (1–4 lines) with `context` (a few words on the scene), `lines` (`[{ "who", "text" }]`, exact wording), `src` and `confirmed`. Trim long speeches with "..." rather than quoting them whole. Never song lyrics or sung lines. |
| `jokes` | Best Jokes | `jokes` | The episode's big on-screen comedy bits, in story order: the scenes people quote and the set pieces worth talking about. Each item has a short `title` and a `text` of 2–5 sentences that lays out the whole bit with every concrete detail the sources give (setup, punchline, names, prices, signs, full lists, e.g. every paycheck deduction), plus `src` and `confirmed`. Include every strong one. |
| `eggs` | Easter Eggs | `items` | The hidden layer: background signs and text, freeze-frame jokes, references and parodies, callbacks, foreshadowing, notable animation goofs. Big front-and-center jokes go in Best Jokes, not here. In episode order where known. Each has a short `title` (2–6 words that say what it is, e.g. "Parking in section ZZ"), `tag` (Sight gag, Reference, In-joke, Running gag, Setup, Callback, Goof; the app groups the section into one drop-down per tag), `time` (`"~MM:SS"` only if a source gives it, else `null`) and `confirmed`. Each `text` is 2–3 sentences: what it is and where to spot it (the scene, the sign, the shot), what it references or why it's funny, and any later payoff. A reference must say what's being referenced (what happens in that movie scene, what the other episode's story is), not just that there's a nod. Goofs can stay to one sentence. If the sources give only a bare fact with nothing to explain, leave the item out rather than pad it. This is the most important section: aim for 15+ items. |
| `moment` | At the Time | `items` | What was happening when it aired: TV landscape, ratings, news, pop culture the jokes are aimed at. When the episode's story touches money, work, school, health or another real-world issue, add a `"tag": "The economy"` (or a fitting tag) item with the real numbers for that month: e.g. the unemployment rate from FRED/BLS (fred.stlouisfed.org/series/UNRATE) and whether the country was in a recession per NBER. Only include it when it ties to the story and a source gives the figure; never estimate. A `"Worth discussing"` item may connect dots, but must start "Our own connection, not a sourced claim:". |
| `writers` | Writers' Room | `items` | Who wrote and directed it and their background, how the story came about, rewrites, cut ideas, censors, production stories. |
| `commentary` | Commentary Notes | `items` | Who is on the DVD commentary (Wikisimpsons "DVD features" page) and stories from it as reported by other sources. Keep the section `note` saying the commentary isn't online. |
| `firsts` | Firsts & Guest Voices | `items` | Character debuts, firsts, guest stars and who they voiced, early-version differences, later payoffs/callbacks to this episode. |
| `reception` | Reception & Legacy | `items` | Ratings if not already in At the Time, awards, critics, rankings, later influence. |

Copy `note` text for `eggs` and `commentary` from the reference file. `quotes` has no note.

In `moment`, `writers`, `commentary`, `firsts` and `reception`, give each item a short `tag` (a few words, e.g. "The writer", "Censors"), and put items that share a tag next to each other. A tag used by two or more items in a row becomes a small subheading; a one-off tag shows as a bold lead-in at the start of its item.

## Sources, in the order to check them

Use WebSearch to find each page (search results' URLs fetch cleanly), then WebFetch it with a prompt asking for every specific detail copied faithfully.

1. **The Simpsons Archive (SNPP) capsule**: `https://simpsonsarchive.com/episodes/<PRODCODE>.txt`. Best source for freeze-frame gags, "didja notice" items, references and goofs.
2. **Wikipedia** episode article. Production, plot, reception, ratings, awards. Footnotes often cite the DVD commentary.
3. **Wikisimpsons** (`simpsonswiki.com/wiki/<PRODCODE>`) plus its subpages: `/References`, `/Appearances`, `/DVD_features`, `/Music`.
4. **Fandom Simpsons Wiki** (`simpsons.fandom.com`) episode page, for trivia the other wiki lacks.
   For **Quotes**, use the Wikisimpsons and Fandom `/Quotes` subpages (e.g. `simpsonswiki.com/wiki/<Title>/Quotes`) plus the SNPP capsule, and compare exact wording across them.
5. **Retrospectives, oral histories, interviews**: search `"<title>" Simpsons` plus words like *oral history*, *behind the scenes*, *writer interview*, *anniversary*. Good outlets: The A.V. Club, The Ringer, Vanity Fair, Vulture, Cracked, Mental Floss, /Film, Den of Geek, IGN.
6. **TV Tropes** recap page (`tvtropes.org/pmwiki/pmwiki.php/Recap/TheSimpsonsS<S>E<E>...`): secondary source for references and setups.
7. **MovieMistakes** (`moviemistakes.com/tv3501/season<N>`): goofs, often with timestamps.
8. **News and history from the air date**: what was in the news that month, and the TV landscape (Wikipedia's season page, EBSCO Research Starters, ADST, newspaper retrospectives).
9. **Reddit r/TheSimpsons, IMDb trivia, Frinkiac**: use if they can be reached. As of the first run, IMDb and Frinkiac refuse automated fetches and Reddit threads didn't surface in search, so skip them without retrying if blocked.

If a site is blocked or a page is missing, move to the next source. Never route around a block with another tool or a mirror.

## Accuracy rules

- **Only state what a source you actually read says.** Every item has at least one `src`.
- `confirmed: true` only when two independent sources agree, or one authoritative source does (Wikipedia citing the DVD commentary or an interview, or a named person's own account in a published interview). An item backed only by one fan source (SNPP, a wiki, TV Tropes, MovieMistakes, Reddit) gets `confirmed: false`. This is for our own records; the app doesn't show it.
- Claims that are one person's account (e.g. a writer describing how they were treated) say so in the text.
- When sources disagree on a number or date, use the better-sourced one and don't present the other as fact.
- No guesses: no timestamps, sign text or character names unless a source gives them.
- Quotes: `confirmed` is `true` when two sources have the line with matching wording. If sources word a line differently, use the version two of them share.

## Writing rules

- Write for a reader, not a researcher: never name sources or describe the research in the text (no "Wikipedia says," "one fan guide notes," "per the SNPP capsule," "treat this as her account"). The source numbers carry the proof. Attribute only when the person is part of the story ("Pond says," "Al Jean says," a named critic).
- Everything in your own words. No passages copied from sources; a short quoted phrase at most, and rarely. The one exception is the Quotes section, which uses the show's exact dialogue, kept to short moments.
- Never reproduce song lyrics, even a line. Refer to the song by title.
- Plain, conversational, specific. Written for three friends prepping a podcast, not for a wiki.
- No images in the text. `still` stays `null`; `tmdbStill` comes only from the script.
