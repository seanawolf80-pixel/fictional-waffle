# Website Builder

Fill in a short brief about a business, pick one of three design looks, and
Claude builds, reviews, tests and polishes a complete website, following
"The $10K Website Kit" step by step. The full guide is in
[docs/website-kit-transcript.md](docs/website-kit-transcript.md).

## What you need on your computer (one time)

1. **Node.js** (the LTS version) from nodejs.org.
2. **Git for Windows** from git-scm.com/downloads/win. Claude Code on Windows needs it.
3. **Google Chrome**, so Claude can open and test your sites.
4. **Claude Code**, signed in with a paid Claude plan (Pro or higher). In PowerShell:
   `irm https://claude.ai/install.ps1 | iex`, then run `claude` once to sign in.

## Start the app

- **Windows:** double-click **Start Website Builder.cmd**. A black window opens
  (leave it open) and the app opens in your browser at http://localhost:4100.
- **Mac/Linux:** run `./start.sh`.

The home page has a **Setup check** that shows a green tick for everything that's ready.

## How a website gets made

1. **Brief.** Business, customer, what visitors should do, sites you like, the vibe to
   avoid, contact details and opening hours. The app tells you what's missing.
   Claude never makes up missing details.
   Paste links under **Reference websites I like** and Claude opens them in a real
   browser before it designs anything (see below).
2. **Pick a look.** Claude proposes 3 directions with fonts and colours. Pick one, or
   describe a mix. It's saved to `DIRECTION.md`.
3. **Build it.** Run each step yourself, or press **Autopilot**:
   build the site → Impeccable designer review → Emil's motion pass →
   Playwright test loop (desktop and phone, until zero problems) → Google basics.
   If **Generate photos if none are supplied** is ticked in the brief, a photo step runs
   right after the build (see below).
4. **Make it yours.** Say what you don't like in plain words, drop in your real
   photos, or type any other instruction.
5. **Launch.** Open the site folder and drag it onto app.netlify.com/drop.

## Preview and SEO

- **Preview website** / **Phone view** on each site's page (and **Preview** on the home page)
  shows the site at desktop or phone size inside the app.
- **SEO principles** (`app/kit/SEO-PRINCIPLES.md`): copied into every site's folder and followed in every step that
  builds or changes a site, so nobody has to ask for SEO. Edit that one file when Google's advice changes. SEO work never
  changes the design of an existing site.
- **SEO** card: **Check score** runs `app/tools/seo-check.js` (instant, free) and lists what to fix, including broken links,
  wrong canonicals, invalid structured data and near-identical suburb pages. **Optimise SEO** has Claude go over the
  whole site, re-check until 95+, compare before and after screenshots, and write SEO-REPORT.md.

## Online shop (optional)

Tick **Needs a shop** in the brief, list the products (one per line: name, price, description, sizes or colours) and add shipping and returns notes. Claude then adds an "Add the shop" step right after the build. It makes a shop page, a page for each product, checkout buttons, a thanks page, a shipping and returns page, and SHOP-SETUP.md, which tells the owner where to paste their payment links.

The shop is designed from scratch in the site's own look, using common shop layouts. It doesn't copy Shopify or other store themes, because those belong to their makers.

How customers pay:
- **Stripe "Buy now" buttons** (recommended for up to about 12 products): no monthly fee, about 1.7% + 30c a sale in Australia (2.9% + 30c in the US). There's no cart, so each checkout is one product.
- **Snipcart shopping cart**: lets people buy several things at once. It costs 2% a sale (or US$20 a month when sales are under US$1,000) plus the card fee. The site has to be live on its real domain before checkout works.
- **Shopify Buy Buttons**: for businesses that use Shopify or want its stock and order tools. The Starter plan is US$5 a month plus 5% a sale.

Product photos are never generated, because they must show the real products. They're listed as "needs a real photo".

## Smoo Studio design engine

Every site follows the **Smoo Studio standard** (`app/kit/STUDIO-STANDARD.md`). You can edit or replace it in **Settings > Studio standard**, which saves your copy in your user folder. The engine is built from these parts, all inside the app:

- **Design engine** (`app/lib/design-engine.js`, `app/kit/industries.json`): reads the brief, works out the industry (cleaning, trades, health, professional, luxury, hospitality, beauty, SaaS, retail), and picks an animation level from 1 (refined) to 4 (immersive) using the industry and the motion dial. It writes `DESIGN-PLAN.md` into the site's folder before every step. You can override the industry and level in the brief.
- **Technology registry** (`app/kit/registry.json`): approved libraries with pinned versions, docs and licences: GSAP with all its plugins, Lenis, Motion, Three.js, Lottie, Embla and Lucide. `app/tools/add-library.js` installs one from npm only when a site needs it. It copies just the browser files into `site/vendor/`, records the licence in `site/THIRD-PARTY.md`, and removes unused libraries with `--remove-unused`.
- **Font library** (`app/kit/fonts.json`, `app/tools/fonts.js`): 108 typefaces and 65 ready-made pairs, matched to each industry. All are free for commercial websites (SIL Open Font License). Every site gets its own shortlist, and fonts already used for headlines on your other sites go to the back of the queue. The chosen fonts are copied into `site/assets/type/` with their licences, so nothing loads from Google. Overused AI fonts (Inter, Poppins, Playfair Display, Space Grotesk and so on) are refused unless they're in the business's own brand guide or you ask for one by name. The quality check reports any that slip in.
- **Component library** (`app/kit/components/`): 13 working, accessible components that need no other code, plus design tokens and a motion system. They are before/after, multi-step quote form, accordion, mobile enquiry bar, carousel, testimonials, gallery with lightbox, image reveal, split headline, sticky story, service selector and stat counter, plus a scroll reveal. `app/tools/add-component.js` copies the ones a site needs. `demo.html` shows them all.
- **Automated QA** (`app/tools/qa.js`): Playwright drives the installed Chrome. It checks every page at desktop, tablet and phone size, with reduced motion and by keyboard. It also runs axe-core accessibility checks (WCAG 2.2 AA) and Lighthouse. The test step runs it and fixes problems until it finds none, and the **Quality check** card runs it on demand. It also saves a picture of every page at computer and phone size in `screenshots/final`, shown in that card.

Research comes first: the directions step looks at real competitors and premium references, and writes `RESEARCH.md`.

## Improving a site that's already live

On the home page, choose **Improve a site I already made** and paste the site's link. If the site is on your Netlify account (with a token saved in Settings), the app downloads its exact files, and **Update live site** publishes back to that same site. Otherwise it copies the pages, styles and images from the live address. This works for plain HTML sites, but not for Wix, Squarespace or WordPress. You can also bring a site in from a folder on this PC.

Press **Improve this website** and everything runs on its own. The original is saved as a restore point straight away, and **Go back to the original** puts it back at any time. The steps are:
1. **Get to know the site:** takes "before" screenshots and writes down the existing look, so changes stay on brand. It also writes an audit with a top 10 list of improvements.
2. **Lift it to the $20,000 standard:** a real redesign of every page to the Smoo Studio standard. It keeps the content, logo, brand identity and page addresses. Then come the designer review, motion pass, test loop and SEO. These are the same steps as a new site, but Claude improves the site rather than replacing it, and never renames or removes pages.
3. **Before and after:** takes matching "after" screenshots, checks every old page still works at the same address, and writes CHANGES.md.

## Publishing in one click (Netlify)

One-time setup: in Settings, paste a free Netlify access token (Netlify > Applications > New access token). After that, step 5 has a **Publish to Netlify** button. It creates the Netlify site, switches on the contact form, uploads the site folder and shows the live link. After changes, the same button reads **Update live site**. **Connect a domain** adds the customer's domain to the Netlify site and shows the two DNS records to add where the domain was bought. The drag-and-drop steps are still there under "Do it by hand".

## Handing a site to the customer

In step 5, pick where the site will be hosted (Netlify, the customer's cPanel/FTP host,
WordPress hosting, or just the files) and press **Get it ready for the customer**. Claude
checks the folder works on its own, switches the contact form to Formspree if it won't be
on Netlify, sets the real domain, and writes `HOW-TO-HOST.md` for the customer inside the
site folder. **Download site (.zip)** then gives you one file to send them. The files sit at the top of the zip (index.html is not inside a folder), so it can be dragged straight into Cloudflare Pages ("Upload assets") or Netlify Drop.

## Reference websites I like

Paste 2 to 5 links in the brief, one per line, with a few words on what you like about each
(for example `https://www.aesop.com - calm, lots of space`). When you press **Show me 3 directions**,
the app first opens each one in Chrome, takes pictures at computer and phone size, and measures its
fonts, colours and spacing (`app/tools/capture-references.js`). Claude studies the pictures and writes
`REFERENCES.md`: what works about the layout, lettering and style, and what suits your business.

- The designs take ideas only. They never copy a site's words, pictures, code, logo or exact colours.
- If a site won't open in the browser, Firecrawl is tried instead (uses a few credits). If that fails too, the app says so and carries on.
- The pictures and notes stay in the business's folder on your PC. They never go into the finished website.
- Changed the links? The app looks again the next time you ask for directions, or press **Look at them now**.

## ChatGPT photo prompts

In the brief, choose **Give me ChatGPT prompts to paste** under "Generate photos". Claude
writes one ready-to-paste prompt per empty photo spot (with the file name, size and an
ultra-realism block of negatives), shown in the app with **Copy prompt** buttons.

## Brand guide and current website (optional)

- **Brand guide:** upload the business's brand guide (PDF, Word or images) in the brief.
  Claude reads it into `BRAND.md` (logo, exact colours, fonts, tone of voice, photo style,
  do's and don'ts) and copies the logos to `brand/assets/`. From then on every step treats
  it as fixed rules: the 3 directions only vary layout, imagery and motion within the brand.
- **Current website:** add its address in the brief. Claude reads it with Firecrawl
  (`app/tools/fetch-site.js`, up to 15 pages plus images) into `CURRENT-SITE.md`: real
  services, prices, contact details, hours, testimonials (word for word), team, FAQs, logo,
  colours and reusable photos. The new site uses these real facts instead of inventing any.
- Both fill in empty brief fields automatically, marked "please check".
- Firecrawl's free plan gives 1,000 credits a month; one website uses about 15 to 20.
  Add a key on the Settings page (stored on your PC only); it also works keyless with limits.

## Generated photos (optional)

When a business hasn't supplied photos, the app can make matching ones with Google's
Nano Banana image model. Claude first writes a photo style guide from the chosen
direction (palette, mood, lighting) so all photos look like one shoot, writes a
prompt for each empty placeholder, makes it with `app/tools/make-photo.js`, checks
it, then crops, converts to WebP under 200KB and adds alt text. It never generates
fake team headshots, customer portraits or before/after results; those stay as
placeholders for real photos.

Setup: get a key at aistudio.google.com/apikey (billing must be on), then paste it on
the app's **Settings** page. It's saved in `%USERPROFILE%\.website-builder\settings.json`
on your PC only. Cost is paid to Google per photo: roughly 4 to 7 US cents with the
recommended model, so well under 1 US dollar for a typical site.

Every business gets its own folder inside `sites/` (kept off GitHub), with its own
copy of the skills, its own Claude conversation and git undo history.

## What's inside

| Tool | Job | Where |
| --- | --- | --- |
| Taste Skill (`design-taste-frontend`) | Art director: picks the design direction | `.claude/skills/design-taste-frontend` |
| Impeccable (`/impeccable ...`, 24 commands) | Senior designer: critique, audit, layout, typeset, polish | `.claude/skills/impeccable`, `.claude/agents/impeccable-*` |
| Emil Kowalski's skills (`emil-design-eng`, `animate`, `review-animations`, `improve-animations`, `break-ui`) | Motion specialist and stress tester | `.claude/skills/...` |
| Playwright MCP | QA tester: drives a real browser | installed once by the app at a fixed version (`app/lib/browser.js`) and used in every step; also in `.mcp.json` |
| Figma MCP (optional) | Reads and writes Figma files; sign in once with `/mcp` | `.mcp.json` |

Sources: github.com/Leonxlnx/taste-skill and github.com/emilkowalski/skills (pinned in
`skills-lock.json`), github.com/pbakaus/impeccable (plugin version 4.13.1).

The app itself is `app/server.js` (a small local web server, no packages needed) and
`app/public/` (the pages you click). `app/lib/prompts.js` holds the guide's prompts.

### How it runs Claude

Each step runs `claude -p` inside that business's folder, continuing the same
conversation, with file edits allowed and these tools pre-approved: Bash, file
reading and editing, skills, helpers, web lookups and Playwright. Claude is told
to stay inside the business folder. The step that looks at reference websites is stricter:
it gets its own conversation and can only read files, look at pages and write notes. Press **Stop** at any time.
