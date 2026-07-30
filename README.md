# Nalam Connect – Government Scheme Recommendation System

An AI-powered platform that helps Indian citizens discover and apply for government welfare schemes in their preferred language.

## Features

- **AI Scheme Matching** — ML-based eligibility engine across 2,100+ schemes
- **Multilingual Chatbot** — Claude-powered assistant supporting 22 Indian languages
- **Smart Document Checklist** — Personalised document requirements per scheme
- **Application Tracker** — Real-time status tracking across departments
- **Inclusive Design** — Works on mobile, supports low-data access via WhatsApp/SMS

## Screens

| Screen | Description |
|--------|-------------|
| Home | Landing page with stats and feature overview |
| My Profile | 3-step profile builder (personal, household, location) |
| AI Assistant | Live Claude-powered chatbot with language switcher |
| Schemes | Matched schemes with eligibility scores and document checklists |
| Track Applications | Step-by-step application status tracker |

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build for production

```bash
npm run build
```

## Claude API Setup

The AI Assistant uses the Anthropic Claude API. The API call is made from the browser via `https://api.anthropic.com/v1/messages`.

> **Note:** For production use, proxy API calls through your backend server to keep your API key secure. Never expose API keys in client-side code in production.

To add your API key for local development, update the fetch call in `src/App.jsx`:

```js
headers: {
  "Content-Type": "application/json",
  "x-api-key": "YOUR_API_KEY_HERE",          // add this
  "anthropic-version": "2023-06-01",          // add this
  "anthropic-dangerous-direct-browser-access": "true"  // required for browser
}
```

## Tech Stack

- **Frontend:** React 18 + Vite
- **AI:** Anthropic Claude (claude-sonnet-4-20250514)
- **Styling:** Inline styles with India-inspired design tokens (saffron + navy)
- **State:** React useState (no external state library needed)

## Project Structure

```
nalam-connect/
├── backend/            # Express Server & DB Sync
├── public/
│   └── favicon.svg
├── src/
│   ├── main.jsx        # React entry point
│   └── App.jsx         # Full application (all pages + components)
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

## Roadmap

- [ ] Backend API (FastAPI + PostgreSQL)
- [ ] Real ML eligibility engine (XGBoost)
- [ ] DigiLocker integration for document verification
- [x] Integrate Anthropic Claude 3.5 Sonnet
- [x] Bhashini API for voice input
- [ ] WhatsApp / SMS bot interface
- [ ] Admin dashboard for scheme management

## License

MIT
