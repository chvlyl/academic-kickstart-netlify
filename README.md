# Eric Zhang Chen's homepage

An Astro website published with GitHub Pages. The English homepage presents About, Books, Experience, Education, and Publications. The bookshelf links to the [Chinese](https://www.ericzchen.me/books/my-ai-journey/zh/) and [English](https://www.ericzchen.me/books/my-ai-journey/en/) editions of *Chasing Dreams* by EZ.

## Local development

Use Node.js 24 LTS (or a compatible version >=22.12.0). The reader needs a separate checkout of the private book repository. Use `writing` for live edits or `publish` to reproduce the released text. The site expects this layout by default.

```text
Projects/
├── MyBuild/my_website/academic-kickstart-netlify/    # this site
└── MyBook/MyAIJourney-writing/
    └── manuscript/
        ├── zh/    # book.json, cover.png and sections/
        └── en/    # book.json and sections/
```

For a different location, run `export CHASING_DREAMS_ZH="/absolute/path/to/manuscript/zh"` in your shell before starting Astro. It also reads the adjacent `en/` edition when its manifest exists. Use a directory outside this repository.

Install the site dependencies and start the homepage from its own checkout.

```sh
npm ci
npm run dev
```

Open the address printed by Astro, usually `http://127.0.0.1:4321/`. A local build includes saved edits in the selected checkout. These commands check, build and preview the static site.

```sh
npm run check
npm run build
npm run preview
```

No environment file, database, external font service, or server adapter is required.

## Editing content

| File | Content |
| --- | --- |
| `src/data/profile.json` | Biography, links, education, and experience |
| `src/data/publications.json` | Publication records, ordered newest first |
| `src/data/scholar.json` | Google Scholar source, verification date, and citation snapshot |
| `src/pages/index.astro` | Homepage structure |
| `src/lib/journey-source.mjs` | Resolves the external manuscript for local previews and builds |
| `scripts/check-release.mjs` | Checks the published files and validates the generated pages and indexes |
| `src/lib/books.ts` | Edition registry and navigation |
| `src/components/Publication.astro` | Publication formatting |
| `src/styles/global.css` | Typography, spacing, colors, and responsive layout |

All publications are displayed in one continuous list, ordered newest first. Links to older publication URLs redirect to the corresponding entry using native anchor navigation; no expansion step or client script is required.

Education was migrated from the previous website. The standalone Interests list was removed at the site owner’s request. The current position and five visible experience entries were updated on October 2, 2026 from the LinkedIn screenshot supplied by the site owner; dates preserve the months shown. Truncated responsibilities and experience entries outside the screenshot were not inferred. The biography uses the three-paragraph summary approved by the site owner, covering AI research, product development, mentorship, technical interests, and education. The introduction displays the name, biography, and social icons without a separate role/company line or portrait. The footer contains only a back-to-top link.

On December 24, 2026, we added three 2026 publications from the public [Google Scholar profile](https://scholar.google.com/citations?user=7mrZzpYAAAAJ&hl=en). The 71 Scholar records yield 70 homepage entries. One pair with identical titles and authors shares an entry that retains both sources. Other preprint and conference versions remain separate. Each entry retains its Scholar source and verification date. The original 21 publication slugs and existing code links are preserved.

Dates retain the source's precision (year, month, or day). Official ISMRM abstract pages supplied the missing dates and venues for NAA (2025, Abstract 3984) and real-time MRI in gastroesophageal reflux disease (2023, Abstract 0505). The data retains the original Scholar fields and the additional ISMRM sources.

The December 24, 2026 snapshot records 6,381 citations, an h-index of 24, and an i10-index of 38. These manually verified metrics are stored in `src/data/scholar.json`. When updating publications, refresh the verification date and citation snapshot together.

The original `content/`, `config/`, `static/`, and `themes/` directories are retained as migration references. Astro does not build them, and the Hugo theme submodule is not needed for development or deployment.

## Writing and publishing Chasing Dreams

Edit the book in the private `MyAIJourney` repository on the `writing` branch. Push there to save the Chinese manuscript, English translation and translation records. These pushes leave the live site unchanged. Maintain the bookshelf, reader, search and deployment in this repository.

```text
MyAIJourney (private)
├── writing    Write, translate and save drafts
└── publish    Publish the approved bilingual snapshot
      |
      v
academic-kickstart-netlify (astro-pages)
      |
      v
GitHub Pages deploys the personal homepage
```

### Preview, publish and recover

Run `npm run dev` from the book’s `writing` checkout to preview saved work. Its launcher passes the local manuscript to the reader. With a custom reader location, run `npm run dev -- --site /absolute/path/to/homepage` from the book directory.

After committing the intended text, run `git push origin writing` for a private backup. Review `npm run publish:web -- --dry-run` in the book checkout. Run `npm run publish:web` to publish both editions. A change to `publish` triggers the homepage workflow on `astro-pages`. A push to `astro-pages` also builds the current approved release. Both paths use the same validation steps.

If Astro reports a missing input, check the location of `zh/book.json`, `zh/cover.png` and the two section directories, then restart with the correct path. For a failed deployment, inspect the book notification and the homepage Actions run. After restoring access, retry the latest failed run. A manual `verify` run on `astro-pages` checks the release without uploading it. To restore book content, follow `PUBLISHING.md` in the private writing checkout and publish a previously reviewed writing commit. Keep manuscript files, translation records and private notes out of this repository.

### Section files and URLs

In the writing checkout, keep section filenames stable because they determine public URLs. The front matter holds the full title, an optional short title for navigation and optional opening verse. To add a section, create its Markdown file and put its filename without the extension in the appropriate chapter in `book.json`.

Maintain the same chapter grouping, section order and identifiers in both manifests. Check `/books/my-ai-journey/zh/` and `/books/my-ai-journey/en/` locally. Each language has its own search index and reading progress. Language links open the corresponding section.

## GitHub Pages

1. In this repository's **Settings > Pages**, choose **GitHub Actions** as the source.
2. Push the reviewed changes to `astro-pages`. This dedicated deployment branch leaves the legacy `master` branch unchanged during the Netlify migration.
3. The workflow checks out the private `publish` branch with read-only access, isolates approved inputs, runs the type check, builds the site, verifies both editions and uploads only the checked static output.

The workflow reads the site's origin and base path from GitHub Pages. It supports both a project URL such as `https://chvlyl.github.io/academic-kickstart-netlify/` and a custom domain without hardcoding the repository name in page assets or redirects.

Use these commands to validate a project-path build locally.

```sh
PAGES_SITE=https://chvlyl.github.io PAGES_BASE=/academic-kickstart-netlify npm run build
PAGES_SITE=https://chvlyl.github.io PAGES_BASE=/academic-kickstart-netlify npm run preview
```

For local builds without these variables, canonical URLs use `https://www.ericzchen.me` and assets use the root path. These variables are build-time settings supplied by the workflow or shell.

## Moving the custom domain

First verify the GitHub Pages deployment. Then configure the custom domain in the repository's Pages settings, update the corresponding DNS records, and rebuild so the workflow uses the new domain. If the domain is already assigned to another GitHub Pages repository, move that assignment to this repository.

The old README stated that DNS was managed by Netlify. Website hosting and DNS are separate: changing the hosting does not move the DNS service. If moving DNS away from Netlify as well, preserve all existing DNS records, including any mail records, before changing nameservers. This code change does not modify DNS, GitHub settings, or the live Netlify site.

Official references:

- [Astro on GitHub Pages](https://docs.astro.build/en/guides/deploy/github/)
- [Custom domains for GitHub Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site)
