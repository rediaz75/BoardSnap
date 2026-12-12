# BoardSnap pitch: speaker script (7 minutes)

Presenter: **Ramon Diaz** (working alone) · Live app: https://boardsnap.netlify.app · Code: https://github.com/rediaz75/BoardSnap

How to read this: only the lines in `>` blocks are spoken. Text in *italics* is a stage direction (a click or a pause). Word counts and times come from `count-words.py` (in this folder) at **140 words per minute**. The demo slide is timed by its slot (spoken words plus clicks and waits), not by words alone. The timing table is at the end.

Where the numbers come from:
- Jonathan: **~20 min re-typing per class** (owner's figure) and **4 classes per week** (owner's figure, relayed by the orchestrator on 2026-12-12).
- Test results: `eval/results.json`, run 2026-12-12 in headless Chromium on a Linux test container (not a phone). **Mixed set** of 22 images: 5 own photos, 15 web images, 2 synthetic.
- Market: U.S. Bureau of Labor Statistics, Occupational Outlook Handbook, "Postsecondary Teachers" (page dated 2026-08-27), https://www.bls.gov/ooh/education-training-and-library/postsecondary-teachers.htm · NCES Fast Facts "Enrollment" (fall 2021 figures), https://nces.ed.gov/fastfacts/display.asp?id=98
- **Assumptions** (said out loud as assumptions): 15 weeks per semester; 1 % of undergraduates lose what Jonathan loses; the price on slide 8 is a **proposal**.

---

## Slide 1 · What I'm selling (0:20)

> Hi, I'm Ramon Diaz. BoardSnap turns any whiteboard photo into clean, searchable class notes in seconds. It runs entirely in your browser, at boardsnap dot netlify dot app. No account and no upload. I built it alone, for this course, and for one student in particular. Let me tell you about him.

## Slide 2 · The opening (0:40)

> End of class. The professor starts erasing the board, and you grab your phone. That night you open the photo. It's crooked, there's glare across the middle, and you can't search it or copy a single word. So you do what Jonathan does: you sit down and re-type it. About twenty minutes, every class. That number isn't mine. It's his. Twenty minutes of typing, not studying. And the class photo on his phone is still just a picture: crooked, shiny and silent. He has notes he can look at, but not notes he can use.

## Slide 3 · App or business? (0:40)

> Is this an app or a business? On the Business Model Canvas, three blocks matter most. Customers: students like Jonathan who photograph boards, and the instructors who write on them. Value: a board photo becomes editable notes, privately, on the phone they already own. Channels: instructors sharing the link in class, and campus offices that need accessible notes. And one quiet block: cost. All the processing runs on the user's own device, so there are no servers to pay for, and no student photos sitting on someone else's computer.

## Slide 4 · The pain (0:40)

> Let's count Jonathan's cost. Twenty minutes per class. He takes four classes a week. Twenty times four is eighty minutes a week of re-typing. Over a semester, if we assume fifteen weeks, and that's my assumption, not his, it's twenty hours. Twenty hours copying words that were already written once. And the photo stays a photo: he can't search it the night before the exam, when he's looking for the one line the professor said would be on it.

## Slide 5 · Life after (0:30)

> Life after: Jonathan takes the same photo. BoardSnap finds the board, flattens it, cleans it and reads the text. On my test set, the computer work took about a third of a second per board, median, on a test computer, not a phone. His eighty minutes of typing become a quick check, and his notes are searchable that same night, next to the photo they came from.

## Slide 6 · Live demo (2:00)

*Before class: Chrome open on https://boardsnap.netlify.app (the live site, not localhost), already loaded once so it is cached; the green "OpenCV ready" badge showing; `demo/backup-demo.webm` open in a second tab. Switch from the slides to the Chrome window.*

*Click 0, point at the badge.*
> This is the live site. That green badge means OpenCV, compiled to WebAssembly, is running inside my browser. Nothing goes to a server.

*Click 1: **Try synthetic sample A**. Then click **Original**.*
> I'll use a sample board. It's computer-drawn, so I'm labelling it synthetic. Look at the four blue dots: the app found the board's corners from its edges. If a corner is wrong, I just drag it.

*Click 2: **Scanned**.*
> Now watch. A perspective transform maps those four corners onto a flat rectangle, as if I were standing right in front of the board. Then it divides out the shadow and the glare.

*Click 3: **Black & white**, then back to **Color**.*
> This is an adaptive threshold. Each pixel is compared with its own neighbourhood, not one global value, so uneven light doesn't wipe out the ink. Back to colour, because the red and green marker matter.

*Click 4: **Read text**. Wait for "Text from the board" (about half a second in the recorded test runs).*
> Read text runs Tesseract, the OCR engine, also in the browser. Here's the text, and I can edit it. Words it isn't sure of are listed under "worth a second look", so Jonathan knows exactly what to check.

*Click 5: scroll up to **Export**, click **Word (.docx)**. Point at the "Saved" message.*
> And there's Jonathan's Word document. Also PDF with searchable text, and SVG.

*Point back at the slide, or say it while switching.*
> Does it really work? On my twenty-two image test set, a mixed set of five of my own photos, fifteen from the web and two synthetic, cleaning raised word accuracy from twenty-three to thirty-five percent. On my own photos, from twelve to thirty-eight. Those are honest numbers: handwriting is still hard.

**If the demo fails** (site will not load, Wi-Fi drops, or a step hangs for more than 10 seconds), say:
> The network isn't cooperating, so here is an automated recording of the real app doing the same steps.

*Play `demo/backup-demo.webm` (31 s, an automated Playwright recording of the real app, not a live run) and speak the same lines over it. If the video will not play either, flip through `demo/screenshots/02` to `05`.*

## Slide 7 · How big is the problem? (0:40)

> How big is this? Start from one person: eighty minutes a week. The National Center for Education Statistics counted fifteen point four million undergraduates in US colleges in fall twenty twenty-one. Now an assumption, and it is only an assumption: say one percent lose what Jonathan loses. That's a hundred and fifty-four thousand students, times eighty minutes: about two hundred and five thousand hours of re-typing every week. And the Bureau of Labor Statistics counts one point four million postsecondary teachers. They're my channel: every one of them who writes on a board can share one link with a room full of Jonathans.

## Slide 8 · How it would make money (0:30)

> How would it make money? This is a proposal, not data. Students: free. Scanning, text and every export. Campuses: a proposed licence of one dollar per student per year, for accessibility offices that need notes the same day. And each user costs me close to zero: it's a static site, and all the computing happens on the user's own device. More users don't mean a bigger server bill.

## Slide 9 · Why anyone would switch (0:30)

> Why would anyone switch? The real competitor is doing nothing, or re-typing, like Jonathan. There are also scanner apps: Microsoft Lens, Google Lens, Adobe Scan, your phone's notes app. I won't make claims about them. Here's what I can show about BoardSnap: it runs on your device, works offline after the first visit, it's free, it exports SVG, Word and searchable PDF, and the code is open, so anyone can check what it does with their photos.

## Slide 10 · The ask (0:20)

> Here's my ask. Scan this QR code. Photograph a whiteboard this week, in any class. Then tell me what broke: a wrong corner, a misread word. Every failure makes my test set better. That's boardsnap dot netlify dot app. Thank you.

---

## Timing

Produced by `python3 count-words.py` (spoken words only, 140 words per minute). Demo: spoken time plus about 25 s of clicks and waits, held to its 2:00 slot.

| # | Slide | Words | Spoken at 140 wpm | Slot |
|---|---|---|---|---|
| 1 | What I'm selling | 52 | 0:22 | 0:20 |
| 2 | The opening | 95 | 0:41 | 0:40 |
| 3 | App or business? | 89 | 0:38 | 0:40 |
| 4 | The pain | 79 | 0:34 | 0:40 |
| 5 | Life after | 67 | 0:29 | 0:30 |
| 6 | Live demo | 228 | 1:38 + ~25 s clicks/waits → 2:03 | 2:00 |
| 7 | How big is the problem? | 103 | 0:44 | 0:40 |
| 8 | How it would make money | 68 | 0:29 | 0:30 |
| 9 | Why anyone would switch | 77 | 0:33 | 0:30 |
| 10 | The ask | 41 | 0:18 | 0:20 |
| | **Total** | **899** | **6:50** | 7:10 |
