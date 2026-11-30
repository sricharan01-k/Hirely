# Acceptance Criteria: Hirely

Each item is pass/fail. Test on mobile Chrome (360 px) and desktop Chrome.

## A. Voice flow
- [ ] A1 With Telugu selected, the agent speaks the greeting and shows the same text on screen.
- [ ] A2 One tap on the mic listens for one answer; the screen shows "Listening..." with animation.
- [ ] A3 After "work", "years" and "area", the agent repeats the answer and asks for confirmation.
- [ ] A4 Saying "no" at a confirmation re-asks the same question; the value is not saved.
- [ ] A5 Saying "yes" at the job offer shows the success screen within 1 second.
- [ ] A6 "Next" reads the next job; "stop" ends politely.
- [ ] A7 Every spoken agent line is under 15 words and also visible as text.
- [ ] A8 There is no typing field anywhere in the conversation flow.

## B. Understanding
- [ ] B1 "Security", "guard", "సెక్యూరిటీ" and "गार्ड" all map to the security category.
- [ ] B2 "8", "eight", "ఎనిమిది" and "आठ" all parse as 8 years.
- [ ] B3 A mixed sentence like "ఎనిమిది years experience" parses correctly.
- [ ] B4 A slightly misspelled area (e.g. "Gachibowly") matches "Gachibowli", then asks to confirm.
- [ ] B5 Yes/no/next/stop words work in all three languages.
- [ ] B6 An unrecognised answer never fills a field; the agent re-asks.

## C. Errors and edge cases
- [ ] C1 After 2 failed attempts, 3 tap buttons (Guard / Driver / Cook) appear.
- [ ] C2 After 8 seconds of silence the agent asks once more, then waits.
- [ ] C3 Denying mic permission shows a friendly message, a retry button and demo mode.
- [ ] C4 In a browser without speech recognition, a "use Chrome" message and demo mode appear.
- [ ] C5 If no Telugu voice exists, the text is shown prominently and the app does not crash.
- [ ] C6 With the API offline, the full demo still completes using sample data.
- [ ] C7 Unrealistic salary or years triggers a confirmation question.

## D. Landing and intro
- [ ] D1 On first load a full-screen overlay covers the site with a progress bar and "LOADING HIRELY".
- [ ] D2 The AI-hand/human-hand animation plays; at the touch moment a glow and ring appear, then the overlay fades out in about 900 ms.
- [ ] D3 The intro lasts at least 2.5 s and at most 6 s, and has a working Skip button.
- [ ] D4 With `prefers-reduced-motion`, the intro is skipped.
- [ ] D5 The headline "Apply for jobs by just talking." and both CTAs are visible without scrolling.
- [ ] D6 The particle cloud forms a hollow ring and reacts to the cursor; it settles within 2 seconds.
- [ ] D7 If WebGL float textures fail, a 2D fallback shows and the page is never blank.
- [ ] D8 Below 760 px, chips and the card list hide and the text column becomes a bottom sheet.

## E. Data and privacy
- [ ] E1 Audio is never uploaded or stored by the app; only transcript text goes to the API, and only on fallback.
- [ ] E2 Job cards show a "SAMPLE" badge.
- [ ] E3 A consent note appears before the first mic use.
- [ ] E4 No secrets appear in frontend code or the repo; `.env` is gitignored.
- [ ] E5 A duplicate application returns a friendly "already applied" message.

## F. Quality
- [ ] F1 No console errors during the full flow.
- [ ] F2 All interactive elements have visible focus and aria-labels.
- [ ] F3 Text contrast meets WCAG AA.
- [ ] F4 Touch targets are at least 56 px.
- [ ] F5 First meaningful screen renders in under 3 seconds on a mid-range phone over 4G.
- [ ] F6 The full demo (open to "Application sent") takes under 2 minutes.

## G. Hackathon impact check
- [ ] G1 A first-time tester completes a profile and sends an application by voice in under 5 minutes.
- [ ] G2 A tester who does not read English can finish the flow without help.
