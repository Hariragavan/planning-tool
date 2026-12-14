# CTC Planning Tool – Smart Line & AI Scheduler

Full-stack garment production planning & ERP application converted from the single-file HTML prototype.

## Tech Stack
- **Frontend:** React 18 + Vite + Tailwind CSS + Lucide React
- **Backend:** Node.js + Express + Mongoose
- **Database:** MongoDB

## Setup & Run

### 1. Backend (Express + MongoDB)
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
The backend runs on `http://localhost:5000` and automatically seeds the initial demo data if MongoDB is empty.

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
The frontend runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.
