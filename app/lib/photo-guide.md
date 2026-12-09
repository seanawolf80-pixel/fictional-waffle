# How Claude writes photo prompts for Nano Banana

Claude follows this guide for every generated photo. It works in three passes:
a style guide, a shot list, then one structured prompt per photo.

## Pass 1: Photo style guide (saved to photos/generated/STYLE.md)

Written once per site from DIRECTION.md and PRODUCT.md, so every photo looks like one shoot.

- **The business in real life:** what the work physically looks like, where it happens, the real tools, uniforms, materials and products. Be specific to the trade and the location (for example an Australian suburb, not "a city").
- **Who appears:** the customers and staff that fit the brief (age, mix, how they dress), always natural, never models posing.
- **Light:** one consistent choice (for example soft window light, late-afternoon warmth, overcast daylight).
- **Colour grading:** how the photo's colours sit with the site palette. Name the palette hex codes and say where they can appear naturally (walls, clothing, props, plants). Photos should echo the palette, not be tinted with it.
- **Camera feel:** for example 35mm documentary, shallow depth of field, eye level, gentle film grain. Pick one and keep it.
- **Mood words:** the direction's mood in three words.
- **Never:** the vibe to avoid from the brief, plus the global avoid list below.

## Pass 2: Shot list (added to STYLE.md)

One line per empty placeholder: section, what that section is saying, the scene that proves it, shot type (wide, medium, close-up detail), aspect ratio, and where to leave calm space for headline text. Mix wide, medium and detail shots so the page doesn't repeat itself.

## Pass 3: One prompt per photo, always in this structure

```
Photo for: [section and the message it supports]
Subject: [exactly what is happening: the real service moment, the action, the product, with trade-accurate detail]
Setting: [the specific place, with local and period details]
People: [who, what they wear, what they are doing, natural expressions, not looking at the camera; or "no people"]
Composition: [shot type, camera angle, lens feel, focal point, where the calm space for text sits]
Light: [from the style guide]
Colour: [how the palette shows up in the scene, from the style guide]
Mood: [three words from the direction]
Style: realistic editorial photograph, [camera feel from the style guide], natural skin texture, true-to-life materials
Avoid: [scene-specific things to avoid, plus the brief's vibe to avoid]
[then the ultra-realism block below]
```

## Ultra-realism block (add to the end of every prompt)

Image models (Nano Banana and ChatGPT) don't have a separate "negative prompt" box, so the negatives go in the prompt itself, as a "Realism" line and a long "Avoid" line. Add both to every prompt, after the scene-specific avoid items:

```
Realism: shot on a full-frame camera with a 35mm or 50mm prime lens at f/2, available light only, true-to-life colour, natural skin with visible pores, fine lines and small imperfections, real fabric texture and creases, slight natural asymmetry, everyday wear on surfaces, believable clutter kept minimal, subtle film grain, looks like an unretouched frame from a professional editorial shoot.
Avoid: CGI, 3D render, illustration, painting, cartoon, anime, digital art, AI-generated look, airbrushed or waxy skin, plastic skin, doll-like faces, uncanny eyes, overly perfect teeth, extra or missing fingers, fused or distorted hands, warped or melted objects, impossible reflections, duplicated objects, garbled text, letters, signage, logos, watermarks, HDR, oversaturated colours, oversharpening, heavy vignette, lens-flare overkill, glossy studio lighting, seamless studio backdrop, stock-photo poses or smiles, perfect symmetry, everything spotless and new.
```

## Checks before a photo is used

1. **Right business:** would someone in this trade say "yes, that's what we do"? Correct tools, equipment, uniforms, safety gear and setting. Wrong-industry details mean a redo.
2. **Right customer:** the people match the audience in the brief.
3. **Right look:** it sits with the palette and mood next to the other photos.
4. **Clean:** no garbled text, odd hands, warped objects or uncanny faces.
5. **Honest:** it doesn't pretend to be a real staff member, a real customer, a real result (before/after), an award or a real location the business doesn't have.

A photo that fails gets a better prompt and one or two retries. If it still fails, the placeholder stays and Claude says so.

## Worked example

Business: family dental clinic in Austin, Texas, for parents aged 30-45 who are nervous about dentists.
Direction: "Warm Neighborhood" (cream #F7EFE3, terracotta #C4562F, ink #2A221C; friendly rounded serif; gentle motion).

**Style guide (short):** a bright, modern neighbourhood clinic with timber and plants, not a sterile hospital. Real families from Austin, casual clothes. Soft morning window light. Cream walls, terracotta in cushions, a mug or a plant pot, ink-dark timber; no clinical blue. 35mm documentary feel, shallow depth of field, eye level. Mood: calm, warm, reassuring. Never cold blue-and-white clinical stock photos.

**Hero prompt:**

```
Photo for: home page hero, "A dentist your kids will actually like visiting"
Subject: a dentist in soft sage scrubs, sitting on a low stool and showing a small hand mirror to a relaxed 7-year-old in a modern dental chair, the child smiling and curious; the parent sits close by holding the child's jacket
Setting: a bright neighbourhood dental clinic in Austin, Texas: warm cream walls, light timber cabinetry, a potted fiddle-leaf fig, a large window with soft morning light; the dental chair and overhead light are accurate modern equipment
People: a dentist in her 40s, a 7-year-old child and a parent in their mid-30s in casual clothes, candid moment, nobody looking at the camera
Composition: wide 16:9, eye level, 35mm lens feel, shallow depth of field, focus on the child's face and the mirror, calm empty cream wall on the left third for the headline
Light: soft natural window light from the right, gentle shadows
Colour: cream walls, a terracotta cushion on the parent's chair, dark timber details; no clinical blue
Mood: calm, warm, reassuring
Style: realistic editorial photograph, 35mm documentary, natural skin texture, true-to-life materials, subtle film grain
Avoid: text, letters, signage, logos, brand names, watermarks, stock-photo smiles, posed groups, scary instruments in view, needles, blood, cold blue lighting, plastic skin, extra fingers, warped tools
```

**Detail shot for "How it works, step 1: book online":** close-up 4:3 of a parent's hand holding a phone at a kitchen bench, a child's drawing and a terracotta mug softly out of focus, morning light; the phone screen is turned away so no text shows.
