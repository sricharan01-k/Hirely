# User Flows: Hirely

## 1. Main flow (happy path)
```mermaid
flowchart TD
  A[Open site] --> B[Intro: AI hand meets human hand]
  B --> C[Landing hero]
  C --> D[Tap: Try the voice demo]
  D --> E[Choose language]
  E --> F[Consent note and mic permission]
  F --> G[Agent: What work do you do?]
  G --> H[Tap mic and speak]
  H --> I[Agent repeats: Security guard. Correct?]
  I -- yes --> J[Ask years, confirm]
  J --> K[Ask area, confirm]
  K --> L[Profile card]
  L --> M[Agent reads job 1]
  M -- yes --> N[Application sent]
  M -- next --> M2[Read next job]
  M -- stop --> Z[End politely]
  N --> O[My applications]
```

## 2. Step table (Ramesh's session)
| # | Agent says | User says | System does |
| --- | --- | --- | --- |
| 1 | "Namaskaram! What work do you do?" | "Security guard" (Telugu) | Extracts category `security` |
| 2 | "Security guard. Correct?" | "Yes" | Moves to years |
| 3 | "How many years?" | "Eight years" | Extracts `8` |
| 4 | "8 years. Correct?" | "Yes" | Moves to area |
| 5 | "Which area?" | "Gachibowli" | Fuzzy-matches area |
| 6 | "Gachibowli. Correct?" | "Yes" | Saves profile, shows card |
| 7 | "Security guard, Gachibowli, 16,000 rupees a month. Apply?" | "Yes" | Creates application |
| 8 | "Your application is sent." | - | Shows success screen |

## 3. Error branches
| Situation | Detection | Product response |
| --- | --- | --- |
| Too noisy / unclear | Empty or low-confidence result | "I couldn't hear you clearly, please say it again." Retry up to 2 times |
| Third failure | `retries >= 2` | Show 3 tap buttons (Guard / Driver / Cook) |
| Silence | No speech for 8 s | Ask once more, then wait with mic ready |
| Mixed languages | Telugu with English/Hindi words | Treated as normal input |
| Accent variation | Close but non-exact word | Fuzzy match to nearest known title or area, then confirm |
| User says "no" at confirm | Intent = no | Re-ask the same question; never guess |
| Odd salary or years | Outside range | Ask to confirm the number |
| Mic permission denied | `not-allowed` error | Friendly message plus retry plus demo mode |
| Speech unsupported | No `SpeechRecognition` | "Use Chrome" message plus demo mode plus tap buttons |
| API down | Fetch error | Continue with sample jobs; skip saving |
| User says "stop" | Intent = stop | End politely, offer restart |

## 4. Secondary flows
**Switch language:** language chip on the conversation screen. The agent restarts the current question in the new language.
**Replay:** speaker button replays the current agent line.
**My applications:** list with status "Sent"; speaker button reads the list aloud: "You have one application. The employer has not replied yet."
**Demo mode:** plays a scripted sample conversation with no mic.
**Skip intro:** "Skip" button or reduced-motion preference.

## 5. Intro flow
Page load -> overlay covers site -> hand video plays + progress bar -> touch moment (about 4 s, 2.5 s minimum, 6 s maximum) -> glow and ring -> overlay fades 900 ms -> particles assemble -> UI fades in.
