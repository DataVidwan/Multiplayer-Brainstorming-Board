# Multiplayer Brainstorming Board

A real-time, collaborative brainstorming board on an infinite canvas. Features real-time sticky notes, live cursor tracking, upvoting, and instant room synchronization over WebSockets.

---

## Features

- **Infinite Canvas**: Smooth zooming, panning, and navigation.
- **Real-Time Collaboration**: Multi-user cursor tracking and synchronized updates powered by WebSockets.
- **Interactive Sticky Notes**: Color-coded notes with draggable positioning, live editing, and upvoting.
- **Instant Rooms**: Create or join any room with a custom room code or shared link.
- **Zero External Dependencies / No API Keys**: Completely self-contained and free to run locally.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Lucide Icons
- **Backend / Real-Time**: Node.js, Express, WebSockets (`ws`), `tsx`

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher recommended)

### 1. Clone the Repository

```bash
git clone <REPO_URL>
cd Multiple-Brain-Storming-Board
```

### 2. Install Dependencies

Install all dependencies locally:

```bash
npm install
```

### 3. Start the Development Server

```bash
npm run dev
```

The application will be live at:
```
http://localhost:3000
```

---

## How to Test Multi-User Collaboration

1. Open `http://localhost:3000` in your browser.
2. Enter your name and a room code (e.g., `DESIGN-101`), then click **Join Room**.
3. Open a **second browser window** (or incognito window) and navigate to `http://localhost:3000`.
4. Enter a different name and the same room code (`DESIGN-101`).
5. Move your mouse or create/upvote sticky notes to see live real-time updates and cursor movements across both windows!
# Multiplayer-Brainstorming-Board
Made with ❤️ at Data Vidwan!
