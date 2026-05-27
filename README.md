# AI Generated Music Application

This is a full-stack application for AI-generated music with separated frontend and backend.

## Project Structure

```
ai-generated-music/
├── frontend/          # React + Vite frontend application
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── index.css
│   │   └── App.css
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── eslint.config.js
│
├── backend/           # Node.js backend server
│   ├── src/
│   │   └── index.js
│   ├── package.json
│   ├── .env.example
│   └── README.md
│
└── README.md          # This file
```

## Getting Started

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:5173`

### Backend Setup

```bash
cd backend
npm install
npm run dev
```

The backend will be available at `http://localhost:5000`

## Features

- **Frontend**: React-based UI with Vite for fast development
- **Music Generation**: In-browser AI music synthesis
- **Audio Download**: WAV and MIDI format support
- **History Management**: Track generated compositions
- **Backend Ready**: Express-based API structure ready for extension

## Technologies

### Frontend
- React 19
- Vite
- Tailwind CSS (or custom CSS)
- Lucide React (icons)
- Axios (HTTP client)

### Backend
- Node.js
- Express
- CORS
- Dotenv

## Development

Both frontend and backend can run independently. The frontend currently works in-browser, but the backend is ready to handle additional features like:
- User authentication
- Database storage for compositions
- Advanced AI model integration
- File processing and optimization

## Next Steps

1. Install dependencies in both `frontend/` and `backend/` directories
2. Start both development servers
3. Develop features independently or in parallel

For more details, see [frontend/README.md](frontend/README.md) and [backend/README.md](backend/README.md)
