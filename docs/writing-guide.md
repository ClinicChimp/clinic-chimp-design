# Writing guide

Every word on a Clinic Chimp document is written to this guide. Documents are made for every clinic on the platform, so nothing in the words belongs to one clinic: each clinic signs up, enters its own details, uploads its logo and picks a colour swatch, and every document fills from what is saved in its Clinic Chimp profile. The voice below is taken from well-written printed patient flyers. When in doubt, open `examples/clinic-chimp-shockwave-a4.json` and write the way it is written.

## Filled from the clinic's profile

- Never type a clinic's name, address, phone, email, website, ABN or tagline into a document. Use the profile fields (`clinic.name`, `clinic.phone` and so on), so each clinic's own details appear.
- Never type a person's name, role or qualifications. Use `user.name`, `user.role` and `user.qualifications`.
- Never name one health profession. Write `{profession}`, `{professions}` and `{discipline}`, which become the clinic's own (Podiatrist, Physiotherapist and so on).
- Logo and colour come from the clinic's upload and swatch, so the words never mention a colour or describe a logo.
- If a field might be empty, write so the sentence still reads well without it.

## Who reads it (Konrad, 2026-12-06)

Decide the audience before writing a word, and write it into the content file as `"audience": "patient"` or `"audience": "clinician"`. Handouts, flyers and DLs are for patients unless they say otherwise.

**Patients** (idea 03, Konrad, 2026-12-07) are never told how strong the research is, neither as a grade ("Level III-2, grade C") nor in plain words ("Good research supports this"). Instead each claim points to its source.

- Every claim is referenced: a small superscript number beside it, and a numbered reference list on the document in Harvard style (authors, year, title, journal, volume, pages). Patients never see a DOI or PubMed id. The references come from the claim's citations in the evidence repository.
- Write the marker `{ref:<source id>}` straight after the claim, using the source's id from the evidence repository (or from the content file's own `"sources"`). The renderer numbers sources in order of first use and prints the list at the foot of the last A4 page, or on a DL's back panel. A marker with no reference, or a reference no marker cites, fails the render. See the README, "Citations on patient documents".
- A referenced claim reads: "Arch contouring on its own was no better than a flat insole in one trial.{ref:pmid-35272050}", printed as "...in one trial.¹".
- One reference per claim, at most, and it is the strongest source that supports the claim (Konrad, 2026-12-07): the one with the highest NHMRC level of evidence. Where several sources support a claim, list them all in one marker, `{ref:<id>|<id>}`, and the renderer cites only the strongest (ties go to the newest, then the first listed). Two markers on one claim fail the render.
- Options are listed plainly, with no evidence words: "Things to try first: supportive shoes, all day; calf and arch stretches; strengthening, as shown; change the load, not stop."
- Outside the reference list, never print NHMRC, GRADE, a level (Level II) or a grade (grade B), a certainty (moderate certainty), a DOI or PubMed id, a journal or study name, "et al.", or study designs (RCT, meta-analysis, systematic review). The renderer fails patient material that does.
- No closing line about research. The references carry it; a line such as "This advice follows current research" says nothing the numbers do not.

**Clinicians** (protocols, quick references, evidence summaries) can have the science in full.

- Use the precise term. Each claim carries its NHMRC level, NHMRC grade, GRADE certainty and reference numbers, in the `evidence` block.
- End with a `references` block. Every reference has a DOI (or a PubMed id), which becomes a live link in the PDF.
- The same evidence repository records feed both versions, so a patient handout and its clinician reference never disagree.

## Reviewed text, edits and the clinic's own words (proposal 18, Konrad, 2026-12-07)

- Reviewed blocks are printed exactly as Clinic Chimp's Podiatrists approved them. Never tidy, shorten or reword a block marked `"origin": {"kind": "reviewed"}`: the render compares its words with the reviewed version and fails on any change.
- A clinician may edit a block for one patient. Mark it `"kind": "edited"`, keeping the id, version and hash of the block it came from, so the report shows what was changed and from where.
- The clinic's own advice is `"kind": "clinic"`. It is the clinician's responsibility and is never presented as reviewed.

## Promotions (proposal 40)

A document that advertises a service says so with `"purpose": "promotion"`. It never quotes patients, never promises a result, and references every claim of benefit. Say what the treatment aims to do and who it may help, not what it will do. See the README.

## The standard disclaimer (proposal 46)

Every patient document closes with the standard disclaimer, placed by the template. Don't write your own version or a second one in the text.

## The voice

A clinician explaining something to one patient across the desk: calm, specific, honest about limits, never selling.

What that looks like in good flyers:

| Habit | Example |
|---|---|
| Say what it is, then how it fits | "Shockwave restarts a healing process that has stalled. It builds over 8 to 12 weeks, and it works alongside your exercises, footwear and load management rather than instead of them." |
| Give the reason for every instruction | "Ice and anti-inflammatories settle inflammation down, and shockwave works by starting it." |
| Plain word first, term second | "strong sound waves, called pressure waves" |
| Be honest about limits | "Shockwave is not a quick fix, and not a substitute for the rest of your treatment." |
| Use real numbers | "aiming for about five: uncomfortable but manageable", "7 to 15 minutes", "within 72 hours" |
| Name what the patient will feel | "It feels like a broad, dull thumping." |
| Land the point with a colon | "That is the point: it starts the repair process again." |
| Tell them what we do, as "we" | "We ask for a score out of ten as we go." |
| Quote the source of any figure, plainly | "Manufacturer-reported, 2017." |

## Rules

- Write to "you". The clinic is "we". The clinician is "your {profession}".
- One idea per sentence, mostly under 20 words. Paragraphs of two to four sentences.
- Headings are short, plain statements or the patient's own question: "What it is", "Is it right for you?", "What a session is like", "After each treatment". Sentence case.
- Eyebrows name the stage or category in two or three words: "Before we start", "Afterwards", "On the day", "Fees".
- Numbers: digits for times, doses, measurements and money ("8 to 12 weeks", "$96.50"); write ranges with "to", never a dash.
- Lists are things a patient does or checks. Start each item with the action ("Keep moving, let pain guide you").
- Every safety or "call us" box says exactly what to look for, and what is urgent ("Spreading redness, heat or fever needs same-day advice.").
- Australian English: organised, colour, centre, orthoses, paracetamol.
- "Podiatrist" and "Podiatry" are capitalised. No em or en dashes. No exclamation marks.
- Prices, item codes, Medicare figures and dates come from the clinic's own price list in Clinic Chimp or a document the clinic supplied, never from memory. Clinic details come only from the profile. Each priced document states the date the fees are current from.
- Clinical claims come from a Podiatrist-approved guide or an approved recommendation in the evidence repository. Never add a statistic, success rate or claim that has no source. How that evidence is shown depends on who reads it (see Who reads it).

## Words and habits that make writing sound generated

Remove these on sight. If a sentence needs one of them to work, rewrite the sentence.

- Openers and filler: "Whether you're...", "When it comes to...", "In today's...", "It's important to note", "Simply", "Don't worry", "Rest assured".
- Sales words: "state-of-the-art", "cutting-edge", "revolutionary", "innovative", "world-class", "holistic", "tailored", "bespoke", "seamless", "empower", "unlock", "journey", "transform", "solution", "dedicated team", "passionate".
- Stacked adjectives and the reflex list of three ("safe, effective and proven").
- Rhetorical questions in body text ("Tired of heel pain?"). A heading may be the patient's real question, once.
- "Not only... but also", "It's not just X, it's Y", "X isn't Y. It's Z."
- Vague promises: "get back to doing what you love", "feel your best", "take the first step".
- Exclamation marks, all caps for emphasis, emoji.
- Hedging piles: "may potentially help to reduce".
- Ending a section with a summary of what it just said.

## The editing pass

Every document gets a separate edit before it is rendered, done after the draft is finished, not while writing:

1. **Cut.** Remove every sentence that repeats another, praises the clinic, or tells the reader nothing they can act on or understand better. Aim to cut a fifth.
2. **Check the list above** line by line against the draft.
3. **Read it aloud** (or as if aloud). Anything a Podiatrist would not say to a patient in the room is rewritten.
4. **Compare with the Shockwave flyer.** Put a paragraph of the draft next to one from `examples/clinic-chimp-shockwave-a4.json`. If the draft sounds louder, vaguer or more formal, rewrite it.
5. **Check every fact** (number, price, code, clinic, claim) against its source.
6. **Fit.** If the layout check fails, cut words. Never shrink the type or the spacing.
