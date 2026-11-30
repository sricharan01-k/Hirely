# Hirely 🎙️
### Your voice. Your skills. Your next opportunity.

Hirely is a voice-first job application assistant designed to make employment opportunities accessible to people who struggle with traditional online job applications.

Millions of workers have the skills, experience, and willingness to work, but applying for jobs online can be difficult when platforms require English proficiency, typing, complicated forms, or digital literacy.

**Hirely changes that. Instead of filling out forms, users simply talk.**

Built for the **Scaler × Wispr Flow – India Runs on Voice Hackathon**.

---

## 🚨 The Problem

For millions of blue-collar workers in India, finding a job online isn't as simple as opening an app and applying.

- Job platforms often require English reading and writing.
- Filling out lengthy forms can be difficult for people unfamiliar with digital platforms.
- Workers may depend on middlemen to find employment.
- Finding jobs near their location is difficult.
- Language barriers can prevent skilled workers from accessing opportunities.

A worker's lack of digital literacy shouldn't become a barrier to employment.

---

## 💡 Our Solution

Hirely turns the job application process into a natural voice conversation.

Users can speak in Telugu, Hindi, or English. Hirely collects their work details, builds a job profile, finds relevant opportunities, and helps them apply through simple voice interactions.

No complicated forms. No unnecessary typing. Just conversation.

---

## ✨ Features

- **Voice-first interaction** – Complete the experience through speech instead of traditional forms.
- **Multilingual experience** – Designed for Telugu, Hindi, and English speakers.
- **Conversational profile creation** – Collect job preferences, experience, and location through natural conversation.
- **Profile confirmation** – Users can review and confirm their information before proceeding.
- **Location-based job matching** – Discover relevant jobs around preferred locations.
- **Jobs read aloud** – Job titles, locations, and salaries are presented through voice.
- **Voice-based application flow** – Apply for jobs with a simple verbal confirmation.
- **Speech feedback** – Hirely responds using voice and on-screen text.
- **Demo mode** – Explore the experience even when microphone support is unavailable.
- **Accessibility-focused design** – Large text, simple interactions, and minimal cognitive load.

---

## 🔄 How It Works

```mermaid
flowchart TD
    A[User opens Hirely] --> B[Starts voice conversation]
    B --> C[Selects language]
    C --> D[Shares work experience]
    D --> E[Confirms personal job details]
    E --> F[Hirely creates job profile]
    F --> G[Finds relevant jobs]
    G --> H[Reads job details aloud]
    H --> I{User wants to apply?}
    I -->|Yes| J[Application flow]
    I -->|Next| G
    I -->|Stop| K[End conversation]
    J --> K
```

---

## 🎙️ Voice Interaction

Hirely is designed around the idea that speaking should be the primary way of interacting with technology.

The voice experience follows a simple conversational flow:

1. Hirely greets the user.
2. Asks what kind of work they are looking for.
3. Collects years of experience.
4. Asks about their preferred location.
5. Repeats the information for confirmation.
6. Creates a job profile.
7. Reads matching job opportunities one at a time.
8. The user decides whether to apply, hear another job, or stop.

The system is designed to handle everyday speech, regional accents, and code-switching between languages.

---

## 🧠 Why Voice First?

Most job platforms are designed around screens, keyboards, and forms.

Hirely takes a different approach.

| Traditional job platforms | Hirely |
|---|---|
| Typing information | Speaking naturally |
| English-heavy interfaces | Regional language support |
| Long forms | Guided conversation |
| Reading job listings | Jobs read aloud |
| Complex interactions | Simple voice commands |

Voice isn't just an extra feature in Hirely. It is the primary interface.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | User interface |
| TypeScript | Type safety |
| Vite | Development server and build tooling |
| Tailwind CSS | Styling and responsive design |
| Three.js | Animated interactive background |
| Web Speech API | Speech recognition and speech synthesis |
| Zustand | Voice agent state management |
| Node.js | Backend runtime |
| Express.js | Backend API |
| Supabase | Database and backend services |
| Gemini API (optional) | AI-powered language understanding fallback |

---

## 🏗️ Architecture

```mermaid
flowchart TD
    A[User Speech] --> B[Browser Speech Recognition]
    B --> C[Voice Agent State Machine]
    C --> D[Intent and Information Parsing]
    D --> E[Profile and Confirmation]
    E --> F[Job Matching]
    F --> G[Job Listing Response]
    G --> H[Speech Synthesis]
    H --> I[User Voice Confirmation]
    I --> J[Application Flow]

    C -. optional .-> K[Backend API]
    K -.-> L[Supabase]
    K -.-> M[Gemini API]
```

The browser handles the voice interaction and conversational flow. The backend is intended to support profile storage, job data, and application management when configured.

The voice demo can operate independently using sample data.

---

## 📂 Project Structure

```text
Hirely/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── features/
│   │   │   └── voice-agent/
│   │   ├── hooks/
│   │   ├── store/
│   │   ├── utils/
│   │   └── locales/
│   │
│   └── public/
│
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── middleware/
│   │   └── utils/
│   │
│   ├── tests/
│   └── .env.example
│
├── docs/
│
└── README.md
```

*Note: Directory structure may vary depending on the current implementation.*

---

## 🚀 Getting Started

### Prerequisites

- Node.js (LTS)
- npm
- Google Chrome (recommended for browser speech recognition)
- Supabase account (only if using backend integration)
- Gemini API key (only if the optional Gemini integration is enabled)

### Installation

Clone the repository:

```bash
git clone https://github.com/YOUR-USERNAME/Hirely.git
```

Navigate to the project:

```bash
cd Hirely
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in your terminal.

> Depending on the repository structure, frontend and backend may need to be started separately.

---

## 🔐 Environment Variables

For optional backend and AI integrations, configure the environment variables using your `.env.example` file.

Example:

```env
PORT=5000

SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

GEMINI_API_KEY=
```

**Security note:** Never expose service-role keys or Gemini API keys in frontend code, public repositories, or client-side environment variables.

---

## 🌐 Browser Compatibility

Hirely's voice experience depends on browser speech capabilities.

| Browser | Experience |
|---|---|
| Google Chrome | Recommended |
| Chromium-based browsers | Expected support; verify speech features |
| Firefox | Voice recognition may not be supported |
| Unsupported browsers | Demo/fallback mode where available |

Microphone access is required for live voice interaction. Browser speech recognition availability and language quality can vary across devices.

---

## 🛡️ Accessibility & Error Handling

Hirely is designed to account for real-world conditions:

- Microphone permission denied
- Background noise and unclear speech
- Missing Telugu speech synthesis voice
- Unsupported browser speech recognition
- Silence during conversations
- Incorrectly recognized responses
- Users switching between languages

When speech cannot be understood, Hirely should ask the user again instead of guessing.

---

## 📍 Demo Data Disclaimer

The job listings used in the demonstration may be sample data.

They are intended to demonstrate Hirely's voice-based job discovery and application flow and should not be treated as verified vacancies or real employer listings.

Hackathon demo functionality should not be confused with a fully deployed employment marketplace.

---

## 🔮 Future Roadmap

- Real-time verified job listings
- Employer onboarding and job posting dashboard
- Worker profiles with consent-based storage
- WhatsApp integration
- Application tracking through voice
- Interview notifications and reminders
- Voice-based interview preparation
- More Indian regional languages
- Improved speech recognition for regional accents and noisy environments
- Employer-worker direct communication
- Verified job providers to reduce fraudulent listings and middlemen

---

## 🌍 Our Vision

We believe the next generation of technology should not force everyone to adapt to the way computers work.

Instead, technology should adapt to the way people communicate.

Hirely aims to make job opportunities more accessible to people who have been left behind by digital-first employment systems.

**Because finding work should depend on your skills, not your ability to fill out a form.**

---

## 👥 Team

Built with passion for accessible AI, voice technology, and real-world problems.

**Project:** Hirely  
**Hackathon:** Scaler × Wispr Flow – India Runs on Voice

---

## 📜 License

This project is currently developed as a hackathon prototype. A license will be added when the project licensing terms are finalized.
