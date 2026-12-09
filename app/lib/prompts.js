// The prompts from "The $10K Website Kit", filled in from the brief.
// Each stage is one run of Claude Code inside the business's own folder.

const line = (label, value) => `${label}: ${value && String(value).trim() ? String(value).trim() : '[not provided]'}`;

function briefBlock(b) {
  return [
    line('Business', b.business),
    line('Business name', b.name),
    line('Who it is for', b.audience),
    line('What they should do on the site', b.action),
    line('Brands whose look I like', b.likes),
    line('Vibe I want to avoid', b.avoid),
    b.extra && b.extra.trim() ? line('Anything else to know', b.extra) : null,
  ].filter(Boolean).join('\n');
}

function details(b) {
  return [
    line('Business name', b.name),
    line('Address', b.address),
    line('Phone', b.phone),
    line('Email', b.email),
    line('Opening hours', b.hours),
    line('Website address (if known)', b.domain),
  ].join('\n');
}

const dials = b => `variance ${b.variance || 8}, motion ${b.motion || 4}, density ${b.density || 3}`;

const PREVIEW_NOTE = url => `The app I'm using already serves the site folder as a live preview at ${url} . Use that address with Playwright. Do not start another preview server.`;

const COMMIT = 'Commit to git after this step with a clear message (skip silently if git is not available).';

const stages = {
  directions: {
    title: 'Design directions',
    prompt: (b) => `Use the design-taste-frontend skill. Before writing any code, read this brief and give me 3 distinct design directions for the site. For each: a name, the mood in one sentence, font pairing, color palette with hex codes, layout style, and motion level. Then recommend one and say why.

${briefBlock(b)}

Taste dials I'd like as a starting point: ${dials(b)}.

Also write the 3 directions to a file called directions.json in this folder, as a JSON array. Each item: {"name": string, "mood": string, "fonts": string, "palette": [{"name": string, "hex": "#rrggbb"}], "layout": string, "motion": string, "recommended": boolean, "why": string}. Only one item has "recommended": true, and its "why" says why you recommend it.

Don't build anything yet. I will pick a direction next.`,
  },
  pick: {
    title: 'Save the chosen direction',
    prompt: (b, extra) => `I pick: ${extra}

Save it (fonts, colors, layout, motion, and the Taste dials: ${dials(b)}) to a file called DIRECTION.md so we can use it in later sessions. Also check PRODUCT.md in this folder and update it if anything in my choice changes who the site is for or how it should feel. ${COMMIT}`,
  },
  build: {
    title: 'Build the full website',
    prompt: (b, extra, ctx) => `Read DIRECTION.md and PRODUCT.md, then build the full website in that direction. Use the design-taste-frontend and impeccable skills for every decision, and emil-design-eng for all motion.

Put all website files in a subfolder called site.
Pages: ${b.pages && b.pages.trim() ? b.pages.trim() : 'Home, About, Services, Contact'}.
Home sections: hero with one clear promise and one main button, social proof, the problem we solve, how it works in 3 steps, services, testimonials, FAQ, final call to action.
Tech: plain HTML, CSS and JavaScript, no build step, so the site folder can be uploaded as-is. Fully responsive, from 375px phone to 1440px desktop.
Contact form: make it work on Netlify Forms (add the data-netlify="true" attribute and a hidden form-name field) and add a thank-you page.
Copy: write real, specific copy for my business, no lorem ipsum, no buzzwords.
Images: use clearly labeled placeholder boxes with the exact size I should replace them with.
Motion: subtle and fast. Ease-out on anything entering, nothing over 300ms, respect reduced-motion settings.

Business details to use in the copy and footer:
${details(b)}

Never invent testimonials, reviews, awards or numbers and present them as real. Where you need them, write clearly marked sample text like "[Sample testimonial: replace with a real one]".

${PREVIEW_NOTE(ctx.previewUrl)} When done, open the home page with Playwright to check it loads. ${COMMIT}`,
  },
  review: {
    title: 'Designer review (Impeccable)',
    prompt: (b, extra, ctx) => `Run the agency review round on the site in the site folder, one command at a time, in this order. Use the impeccable skill for each and fix what it finds before moving to the next:

/impeccable critique home
/impeccable audit
/impeccable layout home
/impeccable typeset
/impeccable polish

${PREVIEW_NOTE(ctx.previewUrl)} At the end, give me a short plain-English summary of what each pass changed. ${COMMIT}`,
  },
  motion: {
    title: 'Motion pass (Emil\'s skills)',
    prompt: (b, extra, ctx) => `Use the improve-animations skill to audit every animation on the site and give me a prioritized list of fixes. Then apply them. After that, use review-animations to check the result strictly against Emil's rules and fix anything that fails.

${PREVIEW_NOTE(ctx.previewUrl)} ${COMMIT}`,
  },
  test: {
    title: 'Playwright test loop',
    prompt: (b, extra, ctx) => `${PREVIEW_NOTE(ctx.previewUrl)}

Use Playwright to test the whole site like a picky first-time visitor. Repeat this loop until everything passes:
1. Open every page at 1440px wide, then at 375px wide (phone).
2. Take a screenshot of each page at both sizes and look at it carefully.
3. Click every link and button. Fill in the contact form with test data and check it reaches the thank-you page. (The form only really sends on Netlify, so locally just check the form is wired up correctly and the thank-you page works.)
4. Check the browser console for hidden error messages.
5. List every problem you find: broken links, overlapping or cut-off text, sideways scrolling on phone, buttons too small to tap, missing hover states, errors, slow or janky animation.
6. Fix all of them, then run the full check again.

Also use the break-ui skill to fill the pages with worst-case content (very long names, empty lists, huge numbers) and fix anything that breaks. Put the real content back afterwards.

Stop only when a full pass finds zero problems. Then give me a short report of what you found and fixed. Save the final screenshots in a folder called screenshots. ${COMMIT}`,
  },
  seo: {
    title: 'Get found on Google',
    prompt: (b) => `Add SEO basics to the site: a unique title and meta description for every page, a share image for when the link is posted on social media, sitemap.xml, robots.txt, LocalBusiness schema with my business name, address, phone and opening hours, and descriptive alt text on every image.

${details(b)}

Leave out any detail marked [not provided] rather than making one up, and tell me which ones are missing. If the website address is not provided, use https://example.com in sitemap.xml and robots.txt and tell me to update it once the site is live. ${COMMIT}`,
  },
  photos: {
    title: 'Swap in your real photos',
    prompt: () => `My photos are in the photos folder. Replace each placeholder with the best match, crop it to the labeled size, convert it to WebP under 200KB, and write alt text for each one. Put the finished images inside the site folder. Tell me which placeholders still have no photo. ${COMMIT}`,
  },
  genphotos: {
    title: 'Generate photos for empty spots',
    prompt: (b, extra, ctx) => `Some image placeholders on the site have no real photo yet. Fill them with generated photos that are right for this business, look like one professional shoot, and fit the chosen design direction.

First read the photo guide at "${ctx.photoGuide}" and follow it exactly. Then:

1. Read DIRECTION.md, PRODUCT.md and the site's copy. Work out what this business physically does day to day: ${b.business ? `"${b.business}"` : 'see PRODUCT.md'}${b.audience ? `, for "${b.audience}"` : ''}${b.address ? `, located at "${b.address}"` : ''}.
2. Write the photo style guide (guide Pass 1) and the shot list (guide Pass 2) to photos/generated/STYLE.md.
3. Find every image placeholder in the site folder and its labeled size. Skip any that already use a real photo, and skip logos, icons and diagrams.
4. Do NOT generate photos that pretend to show specific real people from the business (team headshots, the owner, named staff, customer testimonial portraits) or real results (before/after shots). Leave those placeholders as they are and list them for me.
5. For each remaining placeholder, write the prompt in the guide's Pass 3 structure, then make it (pick the aspect ratio closest to the placeholder, then crop):
   node "${ctx.makePhoto}" --aspect 16:9 --out photos/generated/NAME.png --prompt "THE FULL STRUCTURED PROMPT"
   Allowed aspect ratios: 1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, 21:9. Run them one at a time. If the command reports an error about the API key or billing, stop and tell me exactly what it said.
6. Open each photo and run the guide's five checks (right business, right customer, right look, clean, honest). If it fails, improve the prompt and try again, at most twice. Then look at all the photos side by side and redo any that doesn't match the set.
7. Crop each to the labeled size, convert it to WebP under 200KB (for example with npx --yes sharp-cli, or any tool you have), put it in the site folder, and write specific alt text that describes what's in the photo.
8. Save every final prompt in photos/generated/PROMPTS.md, next to the file it made.

Then tell me how many photos you made, any you gave up on, and which placeholders still need a real photo. ${COMMIT}`,
  },
  feedback: {
    title: 'Fix what you don\'t like',
    prompt: (b, extra, ctx) => `Here is what I don't like, in plain words:
${extra}

Fix each one. Use Playwright to show me a before and after screenshot of each fix (save them in a folder called screenshots), and don't change anything I didn't mention. ${PREVIEW_NOTE(ctx.previewUrl)} ${COMMIT}`,
  },
  final: {
    title: 'Final polish',
    prompt: (b, extra, ctx) => `Reread every sentence of copy on the site and fix anything vague, generic or wrong for my business. Then run /impeccable polish one last time. ${PREVIEW_NOTE(ctx.previewUrl)} ${COMMIT}`,
  },
  custom: {
    title: 'Your own instruction',
    prompt: (b, extra, ctx) => `${extra}

(The website files are in the site folder. ${PREVIEW_NOTE(ctx.previewUrl)})`,
  },
};

// The order of the guide's step-by-step process, after a direction is picked.
const PIPELINE = ['build', 'review', 'motion', 'test', 'seo'];

// The steps for one site: real photos and generated photos go in right after the build,
// so the designer review and tests see the finished pictures.
function pipelineFor(brief, hasPhotos) {
  const extra = [];
  if (hasPhotos) extra.push('photos');
  if (brief.genPhotos !== false && brief.genPhotos !== 'false') extra.push('genphotos');
  return ['build', ...extra, 'review', 'motion', 'test', 'seo'];
}

function productMd(b) {
  return `# PRODUCT.md

Who this site is for and what it must do. Every design command reads this file.

## The business
${b.business || '[not provided]'}

Name: ${b.name || '[not provided]'}

## Who it is for
${b.audience || '[not provided]'}

## What visitors should do
${b.action || '[not provided]'}

## Look and feel
- Brands whose look we like: ${b.likes || '[not provided]'}
- Vibe to avoid: ${b.avoid || '[not provided]'}
- Taste dials: ${dials(b)}
- Generate photos if none are supplied: ${b.genPhotos === false || b.genPhotos === 'false' ? 'no' : 'yes'}

## Contact details
${details(b)}

## Anything else
${b.extra || '-'}
`;
}

module.exports = { stages, PIPELINE, pipelineFor, productMd };
