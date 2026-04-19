# Automated Government Scheme Recommendation System

An AI-powered web platform that helps Indian citizens discover and access eligible central government welfare schemes based on their personal and socio-economic profile.

## Features
- 🤖 **ML-based Scheme Matching** — Python scoring engine matches users to 25+ schemes
- 🏛️ **25+ Central Government Schemes** — Agriculture, Health, Education, Housing, Employment & more
- 🔐 **DigiLocker Integration** — Connect digital documents for faster verification
- 📊 **Match Score Analysis** — AI confidence scores showing how well you match each scheme
- 🖨️ **Print & Download Reports** — Export recommendations as printable PDF reports
- 🔗 **Official Website Links** — Direct links to government portals for applications
- 📋 **Application Guidance** — Step-by-step apply instructions and documents required

## Tech Stack
- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Backend**: Node.js + Express.js
- **ML Layer**: Python (rule-based scoring with confidence engine)
- **Dataset**: JSON (25 Central Government Schemes from National Portal of India)
- **Auth**: JWT + bcryptjs

## Project Structure
```
SCHEME/
├── frontend/          # HTML/CSS/JS pages
│   ├── index.html     # Landing page
│   ├── login.html     # Login page
│   ├── signup.html    # Registration page
│   ├── profile.html   # User details form
│   ├── schemes.html   # Scheme recommendations
│   ├── css/main.css   # All styles
│   └── js/app.js      # Shared JS utilities
└── backend/
    ├── server.js          # Express API server
    ├── predict_bridge.py  # Python ML scoring engine
    ├── schemes_dataset.json # 25 scheme database
    └── package.json
```

## Getting Started

### Prerequisites
- Node.js (v16+)
- Python 3.x

### Installation
```bash
cd backend
npm install
node server.js
```

Open http://localhost:3001 in your browser.

## Data Source
Scheme data referenced from the [National Portal of India](https://www.india.gov.in) and [MyScheme Portal](https://www.myscheme.gov.in).

---
*Disclaimer: This is an educational/informational tool. Not affiliated with the Government of India.*
