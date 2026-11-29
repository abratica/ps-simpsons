# PS Simpsons

Every Simpsons episode, explained: plot, Easter eggs, behind the scenes and reception. A new episode is added each week.

Live at https://abratica.github.io/ps-simpsons/

- `index.json`: this week's episode, what's next, and the episode list
- `episodes/sXXeYY.json`: one researched guide per episode, every item sourced
- `GENERATOR.md`: instructions for the weekly research run

To add your own screenshot for an episode, put the image in `episodes/img/` and set that episode's `"still"` to its path (e.g. `"episodes/img/s01e01.jpg"`).

Episode stills come from TMDB by default. To fill them in, get a key at https://www.themoviedb.org/settings/api and run
`TMDB_API_KEY=yourkey python3 scripts/tmdb_stills.py s01e01` (or `--all`). It writes the still path into the episode's `"tmdbStill"` and its entry in `index.json`. `--index` fills stills for every episode in `index.json`, so the home grid shows pictures even before a page exists. Your own `"still"` screenshot always takes priority. Don't commit the key.

## Watch links

`watch.json` holds video links per episode (`{ "s01e01": [ { "url", "label", "added" } ] }`). Episodes with a link show a Watch button under the credits: YouTube, Vimeo and .mp4/.mp3 links play in the page, anything else opens in a new tab.

To add links from the app: open `#/admin` (https://abratica.github.io/ps-simpsons/#/admin) and paste a GitHub fine-grained token with access to only this repo and **Contents: Read and write**. It's stored on that device only. Every episode then shows **+ Add a video**, and each save is a commit to `watch.json`. Never commit the token.
