# Design System: Hirely

## 1. Principles
1. **Voice is the interface.** One big mic button; everything else supports it.
2. **See what you hear.** Every spoken line is also large on-screen text.
3. **Calm and trustworthy.** Low clutter, high contrast, generous spacing.
4. **Never blame the user.** Errors say what to do next, in simple words.

## 2. Color tokens
| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | #F2F6F4 | #0E1815 | Page background (landing hero: #000) |
| `--surface` | #FFFFFF | #16231F | Cards |
| `--ink` | #13211E | #E7F0ED | Text |
| `--muted` | #4A5B57 | #9DB0AA | Secondary text |
| `--line` | #D3DEDA | #274039 | Borders |
| `--teal` | #0E6B5B | #3FBFA6 | Primary, success |
| `--gold` | #F2B33D | #F2B33D | Mic button, highlights |
| `--warn` | #B26A00 | #F2B33D | "Not understood" state |
| `--danger` | #B3261E | #FF8A80 | Hard errors |

Contrast: body text must meet WCAG AA (4.5:1).

## 3. Typography
- Display: **Bricolage Grotesque** 600/700.
- Body: **Noto Sans**, with **Noto Sans Telugu** and **Noto Sans Devanagari** fallbacks.
- Landing UI layer: system monospace stack, uppercase, 13 px (from the AXON brief).
- Scale (mobile / desktop): agent line 28 / 36 px, body 20 / 18 px, caption 14 px, headline 34 / 64 px.
- Line length under 62 characters. Telugu needs line-height 1.6+.

## 4. Spacing, shape, touch
8 px grid. Radius: 12 px cards, 999 px pills, circle for mic. Minimum touch target **56 px**. Mic button 120 px (mobile), 144 px (desktop).

## 5. Components
| Component | Spec |
| --- | --- |
| MicButton | States: **ready** (gold, "Tap to speak"), **listening** (animated waves, "Listening..."), **thinking** (spinner), **disabled**. Always bottom-centre, thumb reachable. |
| AgentLine | Huge text + smaller English subtitle. Speaker button replays audio. |
| YouSaidCard | Recognised text. Green tick = understood, yellow warning = unclear. |
| ProgressBar | 4 steps: Work, Experience, Area, Jobs. |
| ProfileCard | Job, Years, Area, Salary in large text. Actions: "Looks good", "Change". |
| JobCard | Title, area, salary/month, employer, "SAMPLE" badge. Buttons: Apply (green), Next, Stop. |
| LanguageButtons | తెలుగు, हिन्दी, English as three large buttons. |
| Toast/Banner | Short, actionable, never red unless blocking. |
| TapFallback | Three large buttons (Guard / Driver / Cook) after repeated voice failure. |

## 6. Screens
1. **Intro loader** (first visit only; skippable)
2. **Landing** (particle hero, headline, 2 CTAs)
3. **Language select**
4. **Conversation** (progress, agent line, you-said card, mic)
5. **Profile card**
6. **Job card**
7. **Success**
8. **My applications**

## 7. Intro loader spec (hand meets hand)
- Full-screen black overlay, z-index 100, covers the site while assets load.
- Centre: looping video of an orange AI wireframe hand reaching toward a human hand, muted, autoplay, playsinline. Fallback: SVG/CSS hands sliding in from left/right.
- Bottom: thin progress bar, mono label "LOADING HIRELY", percent counter.
- **Touch moment** (`TOUCH_TIME_SEC`, default 4.0 s; minimum 2.5 s total, maximum 6 s): teal-white glow pulse plus expanding ring at the fingertip. Overlay fades out over 900 ms. Particle cloud assembles from scattered points; UI fades in in sequence: brand, headline, buttons, cards, text column.
- "Skip" button bottom-right. `prefers-reduced-motion`: skip intro.
- Show only once per session (sessionStorage flag, guarded with try/catch).

## 8. Landing hero
Headline "Apply for jobs by just talking." Sub: "Hirely is a voice agent that speaks Telugu, Hindi and English. No forms. No typing." CTAs: filled gold "Try the voice demo", outlined "See how it works". Particle cloud (hollow twisted ring = voice ring), cursor stirs it; follow the AXON brief for simulation details.

## 9. Motion
One orchestrated moment (the intro). Elsewhere, motion only answers an action (mic state change, card slide-in, tick pop). Respect reduced motion.

## 10. Content and tone
Plain verbs, sentence case, spoken lines under 15 words, no jargon. Errors: what happened plus what to do.

| Key | Telugu | Hindi | English |
| --- | --- | --- | --- |
| greeting | నమస్కారం! మీరు ఏ పని చేస్తారు? | नमस्कार! आप कौन सा काम करते हैं? | Hello! What work do you do? |
| ask_years | ఎన్ని సంవత్సరాలుగా చేస్తున్నారు? | कितने साल से कर रहे हैं? | How many years have you done it? |
| ask_area | ఏ ప్రాంతంలో పని కావాలి? | किस इलाके में काम चाहिए? | Which area do you want work in? |
| not_heard | సరిగ్గా వినపడలేదు, మళ్లీ చెప్పండి. | ठीक से सुनाई नहीं दिया, फिर से बोलिए। | I couldn't hear you. Please say it again. |
| sent | మీ దరఖాస్తు పంపాను. | आपका आवेदन भेज दिया गया है। | Your application is sent. |

> Telugu and Hindi strings were drafted by an AI. Have a native speaker review them before public use.

## 11. Accessibility
Visible focus rings, aria-labels on all icon buttons, live region announces state changes, reduced-motion support, contrast AA, no information by color alone (icons plus text).

## 12. Responsive
Mobile-first at 360 px. At 760 px or less, hide chips and card list on the landing page; text column becomes a bottom sheet. At 1100 px or less, shrink text column to 320 px.
