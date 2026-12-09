# Smoo kit: components

Working, dependency-free components for plain HTML sites. Copy them into a site with:

    node <app>/app/tools/add-component.js --site site before-after accordion enquiry-bar

That copies `tokens.css`, `kit.js` and each component's files into `site/assets/kit/`. Then link them on the pages that use them:

    <link rel="stylesheet" href="/assets/kit/tokens.css">
    <link rel="stylesheet" href="/assets/kit/accordion.css">
    <script src="/assets/kit/kit.js" defer></script>
    <script src="/assets/kit/accordion.js" defer></script>

Rules:
- Make each component the site's own. Set the `--kit-*` tokens to the brand's colours, fonts and radius, and restyle freely in the site's CSS. Never ship the defaults as they are.
- Everything works without JavaScript and with reduced motion. Keep it that way.
- If the site loads GSAP, image-reveal and split-headline use it automatically. Otherwise they use the Web Animations API.

| Component | HTML | What for |
|---|---|---|
| reveal (in kit.js) | `<div data-kit="reveal" data-stagger>` | A short, purposeful entrance. Use sparingly: not on every section. |
| before-after | `<figure data-kit="before-after" data-before="Before" data-after="After"><img before><img after></figure>` | Cleaning, renovation and landscaping results (real photos only). |
| accordion | `<div data-kit="accordion" data-single="true"><details><summary>Q</summary><div>A</div></details></div>` | FAQs, treatment details, progressive disclosure. |
| enquiry-bar | `<nav data-kit="enquiry-bar" aria-label="Quick contact"><a href="tel:...">Call</a><a href="/contact.html#quote">Get a quote</a></nav>` | A sticky call and quote bar on phones that hides over forms and the footer. |
| quote-form | `<form data-kit="quote-form" ...><fieldset data-step><legend>..</legend>..</fieldset>...<button type="submit">Send</button></form>` | Multi-step quote or booking request. Keep it to 2 or 3 short steps. Use `.kit-qf-choice` for chip choices. |
| stat-counter | `<span data-kit="stat-counter" data-count="250" data-suffix="+">250+</span>` | Verified numbers only (years, jobs completed). Never invented. |
| carousel | `<section data-kit="carousel" aria-label=".."><div class="kit-track">slides</div></section>` | Swipe rows: projects, products. |
| testimonials | carousel + `class="kit-testimonials"` with `<blockquote><p>..</p><cite>Name</cite></blockquote>` | Real reviews, word for word. |
| image-reveal | `<figure data-kit="image-reveal" data-from="bottom"><img></figure>` | Masked editorial image reveals. |
| split-headline | `<h1 data-kit="split-headline">..</h1>` | One hero headline per page, at most. |
| sticky-story | `<section data-kit="sticky-story"><div class="kit-ss-media"><img data-for="1">..</div><div class="kit-ss-steps"><article data-step="1">..</article>..</div></section>` | Editorial "how it works" or process storytelling. |
| service-selector | tabs with `role="tablist"`, `role="tab" aria-controls`, `role="tabpanel"` | Services, pricing or "who it's for" selector. |
| gallery | `<div data-kit="gallery"><a href="big.webp"><img src="thumb.webp" alt></a>..</div>` | Project galleries with a lightbox. |

Pricing sections, bento layouts, premium navigation and cinematic heroes are layouts rather than scripts. Build them in the site's own CSS with the tokens, and add GSAP from the registry when a sequence needs choreography.
