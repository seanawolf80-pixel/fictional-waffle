# SEO principles

Every website this app builds or updates follows these principles, without anyone asking. Last checked against the official sources at the bottom on 31 December 2026. When Google's advice changes, edit this one file.

## 1. Real facts only
- Use facts from PRODUCT.md, CURRENT-SITE.md, BRAND.md, the brief or the site itself. Never invent services, prices, addresses, reviews, ratings, qualifications, local projects, search volumes or rankings. If something important is missing, leave it out and list it for the owner.
- Never promise a ranking, a rich result or a mention in an AI answer.

## 2. One page, one search need
- Work out what real customers would type: the service, the service plus the place, urgent or ready-to-buy searches, and the questions they ask. Look at 5 or so competitors that show up in search (WebSearch, WebFetch) for topics customers expect and gaps to fill. Learn from them; never copy their words, photos or code. If search isn't available, say the plan is unverified.
- Give each page one main search need and record it in SEO-PLAN.md: page, main phrase, related phrases, title, meta description, sources and date. Two pages must never chase the same search.
- Only make pages customers need. A main service that people search for on its own deserves its own page.
- Short, readable addresses (/house-cleaning, /contact). Every page is reachable through normal links from the menu, footer or a related page.

## 3. On each page
- A unique, accurate title: what the page is about, the place if it's local, then the business name. Google has no length limit, but about 60 characters usually shows in full.
- A unique meta description that sums up the page and gives a reason to click, about 110 to 160 characters.
- One H1 saying what the page offers, then H2s and H3s in order. The first paragraph says what the business does, for whom and where.
- Answer the customer's real questions plainly: what's included, how it works, what it costs if known, which areas, what happens next.
- Write naturally, in the customer's own country's spelling, currency and terms (Australian English for Australian businesses). No keyword stuffing, no lists of suburbs or phrases for search engines, no hidden text, no padding to reach a word count.
- Descriptive link text, alt text that says what's in the photo, descriptive image file names.
- One clear next step, with tap-to-call on phones.

## 4. Local businesses
- Use the same business name, phone and service areas everywhere: pages, footer, forms and structured data.
- List the areas actually served on one service areas page or section.
- Make a suburb page only when that suburb is really served and there's something real and different to say about it: the services offered there, a genuine local job or review, access or property details, local questions, nearby areas. If you only have the suburb's name, don't make the page; tell the owner exactly what's needed.
- Never make a batch of near-identical pages with the suburb swapped. Google treats that as doorway abuse.
- Each suburb page has its own title, description, H1, introduction, FAQs, breadcrumb, links to nearby areas and a canonical link to itself. Its quote button passes the suburb to the form (for example /quote?suburb=Ballajura) and the form fills it in.
- No pretend offices. If customers don't visit the business or it hasn't chosen to publish its street address, never show the address or put it in structured data.

## 5. Technical basics
- Important text is in the HTML itself, not added by JavaScript. Navigation is made of real links.
- Every public page has: lang, viewport, a full https canonical link to itself, Open Graph and Twitter tags with a share image, and a favicon.
- sitemap.xml lists every public page at its canonical address, and nothing else: no thank-you, 404, login or admin pages. Leave out priority and changefreq, and only use lastmod if it's true. robots.txt points to the sitemap and doesn't block pages, CSS or scripts.
- Thank-you, login and admin pages are noindex. No other page is.
- A real 404 page. If a page must move, add a permanent redirect straight to its new address, with no chains.

## 6. Structured data (JSON-LD)
- Use the most specific Schema.org type that's true (Electrician, Plumber, Dentist, Restaurant, Store and so on; HomeAndConstructionBusiness for home services like cleaning; otherwise LocalBusiness or Organization). ProfessionalService is deprecated; don't use it.
- Give the business one @id and refer to it from every page. Add WebSite, Service, BreadcrumbList, Product with Offer, or Article where the page is really about that.
- Everything in it must be true and visible on the page. For a business without a public address, use areaServed, and at most the town, state and country.
- Never add review or aggregateRating for the business's own reviews: Google doesn't allow stars for reviews a business shows about itself. Never guess map coordinates.
- Google stopped showing FAQ rich results in May 2026. Write good visible FAQs for customers; FAQPage markup is optional and earns no extra display.

## 7. Speed
- Aim for LCP 2.5s or less, INP 200ms or less, CLS 0.1 or less, and Lighthouse 90+ performance, 95+ SEO, accessibility and best practices. These are targets: report only real measurements, and say they're lab tests.
- Hero image in the HTML with fetchpriority="high", never lazy. Images further down are lazy. Every image has width and height, is WebP or AVIF and is sized for where it's shown (srcset for large ones).
- Load only the fonts, weights and scripts the page uses. Defer scripts. Never remove a working feature to gain a score.

## 8. Phones and accessibility
- Works from 320px to 1920px with no sideways scrolling and with zoom allowed. WCAG 2.2 AA.
- Calling, messaging and asking for a quote are easy with a thumb.

## 9. AI search (Google AI Overviews, ChatGPT, Bing, Perplexity)
- The same good pages do the job: clear facts, direct answers, consistent business details, text in the HTML. No special files, AI keywords or rewriting are needed.

## 10. Existing websites: SEO never means a redesign
- When the job is SEO, keep the design exactly as it is: fonts, colours, layout, animations, photos, phone styling, menus, forms, integrations and page addresses. Improve the wording, tags, links, structured data and files behind it.
- New content and pages reuse the site's own sections, buttons and styles, so they look like they were always there. No new card styles, gradients or decoration.
- Take a screenshot before and after, compare them, and undo anything that changed by accident.
- Redesign only when the step or the owner asks for one, and carry these principles through it.

## 11. Before finishing
- No missing or repeated titles and descriptions, broken links, missing images, wrong canonicals, accidental noindex, invalid structured data, near-identical pages, leftover placeholder text or private information.
- Forms, phone, SMS and email links still work. Test forms with a pretend reply only: never send a real enquiry or payment.
- List what couldn't be fixed or checked, and what the owner needs to do.

## Sources
- https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- https://developers.google.com/search/docs/essentials and /essentials/spam-policies
- https://developers.google.com/search/docs/appearance/structured-data/sd-policies, /local-business and /review-snippet
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap and /consolidate-duplicate-urls
- https://developers.google.com/search/docs/appearance/core-web-vitals and /ai-features
- https://support.google.com/business/answer/7091
- https://schema.org, https://web.dev, https://www.w3.org/WAI/WCAG22/quickref/
