# CTC Planning Tool – Smart Line & AI Scheduler

Full-stack garment production planning & ERP application converted from the single-file HTML prototype.

## Tech Stack
- **Frontend:** React 18 + Vite + Tailwind CSS + Lucide React
- **Backend:** Node.js + Express + Mongoose
- **Database:** MongoDB

## Setup & Run

### 1. Install dependencies
```bash
npm install
```

For local development, copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` to a reachable MongoDB database.

### 2. Start the app
```bash
npm run dev
```
This starts both services together: the Vite frontend at `http://localhost:5173` and the Express API at `http://localhost:5000`. Vite proxies `/api` requests to the API. The backend seeds initial demo data when MongoDB is empty.
