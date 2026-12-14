# Samuel Muli · GitHub profile audit

14 December 2026 · [Profile](https://github.com/Samuel-Muli) · [Profile repository](https://github.com/Samuel-Muli/Samuel-Muli)

**The projects now come first.** The old profile put the work below a biography, a skills table, statistics and trophies. In the revised version, visitors can open a project or its source code immediately after the introduction.

## Using the files

Copy the **contents** of `profile/` into the root of `Samuel-Muli/Samuel-Muli` on `main`. Keep the two SVGs together in `assets/`. The smaller banner fits narrow screens. The gears turn once through a short arc when motion is enabled. The existing contribution workflow and `output` branch can stay as they are.

The separate one-file edition uses a text heading. It needs no banner assets. Both editions use the two existing contribution images. Keep `review/` outside the profile repository.

## Findings and changes

| Finding in the supplied file | Change |
| --- | --- |
| The commit card displayed an error. Neither the trophy nor the activity graph rendered during the live check. | Removed those widgets and linked directly to GitHub repositories. |
| The fixed badge said 21 repositories. The public profile showed 26 during review. | Removed the hard-coded total. |
| The original had 41 image elements. Four lacked alternative text, including the name banner. | The standalone version has one image and the banner version has two. Both have a main heading, text links and image descriptions. |
| Project links used arrows in a four-column table. | Project names now link directly to their repositories. The three featured entries also link to source files. |
| The public WhatsApp URL embedded a phone number. | The contact link leads to the portfolio’s contact section. The portfolio itself still lists contact details. |
| The profile included a commented copy of an already active workflow. | Removed the duplicate setup text. The three latest runs of [Generate Snake](https://github.com/Samuel-Muli/Samuel-Muli/actions/workflows/snake.yml) succeeded at review time. The animation is available on demand. |

## Project checks

All seven featured or expandable repositories were public when checked.

| Project | What the source shows |
| --- | --- |
| [MS Gaming](https://github.com/Samuel-Muli/ms-gaming/blob/main/client/src/pages/Compare.jsx) | Added as the lead project. It compares information from published reviews and includes a player community, guides and events. |
| [MP3 Library Tools](https://github.com/Samuel-Muli/MP3-duplicate-sorter/blob/main/mp3_duplicate_finder.py) | Audio fingerprints identify duplicates. A [second script](https://github.com/Samuel-Muli/MP3-duplicate-sorter/blob/main/fix_double_songs.py) checks for a repeated song within one file. |
| [Lekisa Trading Limited](https://github.com/Samuel-Muli/lekisa-react/blob/main/src/pages/Gallery.jsx) | Corrected the company name and highlighted gallery filters. |
| [Task Manager](https://github.com/Samuel-Muli/Task-Manager/blob/main/main.py) | A Python system monitor that displays CPU, memory, disk and network statistics. |
| [Portfolio](https://github.com/Samuel-Muli/My-Website-V3/blob/main/google-sheet-backend.js) | Apps Script accepts form submissions and writes visitor details to Google Sheets. |
| [Birthday Surprise](https://github.com/Samuel-Muli/Birthday/blob/main/birth.py) | A Tkinter countdown, photo slideshow and celebration with music and confetti. |
| [Newton Marawini](https://github.com/Samuel-Muli/Website-Newton-Marawini/blob/main/index.html) | A single-page researcher portfolio with work, services and contact sections. |

Both editions parsed with Pandoc and Marked. Each had the same 17 HTTPS destinations, two expandable sections and all seven repository links. Local light and dark layout previews at 320 and 832 pixels showed no horizontal text overflow. The portfolio opened from GitHub, and its source contains the contact anchor. Social URLs match the supplied profile. Sign-in, message delivery and the final rendering on GitHub were outside the checks.

## Separate finding · portfolio converter

The [live converter](https://muli-samuel.onrender.com/unit%20converter.html) produced both incorrect results below. The proposed fix is separate from the profile and has not been deployed.

| Input | Live result | Patched locally |
| --- | ---: | ---: |
| 1 metre | 0.001 mm | 1,000 mm |
| 0.5 inch | 0.019685 mm | 12.7 mm |

The [reviewed JavaScript](https://github.com/Samuel-Muli/My-Website-V3/blob/023b8080c90e03ada7b867c1190847f78b3c3df7/unit%20converter.html) multiplies by the source factor and divides by the destination factor. Length, weight, area and volume stored the factors backwards. The patch expresses them in base units and uses significant digits so small results remain visible. It preserves the existing time and temperature logic, US liquid measures, US short tons, and fixed estimates for months and years. Reference values were checked against [NIST SP 811, Appendix B.8](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8).

**Local results** — 37 of 209 calculation and formatting checks passed before the fix. All 209 passed after it. These tests run the JavaScript functions with simulated inputs. They do not test the entire website.

To use the optional fix, copy `unit-converter.patch` and `check-converter.cjs` beside `unit converter.html` in a working copy of **My-Website-V3**. Run these commands there, one at a time. If the first command fails, the page may have changed since review.

```sh
git apply --check unit-converter.patch
git apply unit-converter.patch
node check-converter.cjs
git diff -- "unit converter.html"
```

The check script targets the reviewed and patched file versions. The commands leave the changes local. After deployment, check both conversions again on the live site.
