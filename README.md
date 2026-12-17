# CodeSync

A real-time collaborative code editor built with **React, Monaco Editor, Yjs (CRDT), Socket.IO, and Docker**. Create a room, share the link, and code together with zero setup.

- **Live Demo:** https://codesync-kz6c.onrender.com *(Free tier may take ~30–50s to wake up if idle)*
- **Docker Hub:** `ayaan139/code-editor:latest`

---


https://github.com/user-attachments/assets/be993cb1-ec87-427d-adfb-a7f11050019f


---

## Features

- **Real-Time Conflict-Free Sync:** Simultaneous edits merge cleanly using Yjs CRDTs (`y-monaco` + `y-socket.io`).
- **Private Shareable Rooms:** Create a room on the home page or join an existing room via link or ID (`/room?id=...`).
- **Live Users & Remote Cursors:** See who is online in the 3-state collapsible sidebar (Full / Half / Hidden) and toggle remote cursors on/off.
- **Synced Language Selector:** Switching languages updates syntax highlighting for everyone in the room via `Y.Map`.
- **Universal Remote Undo:** Undo changes made by remote users without affecting local `Ctrl+Z` history (`Y.UndoManager`).
- **Run Code (40+ Languages):** Execute code directly from the editor via **Judge0 CE** with a VS Code-style drag-resizable output panel.
- **Download Code:** Export the current editor contents with the matching file extension.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, `@monaco-editor/react`
- **Real-Time Sync:** Yjs (`Y.Doc`, `Y.Text`, `Y.Map`, `Y.UndoManager`), `y-monaco`, `y-socket.io`
- **Backend:** Node.js, Express, Socket.IO (`y-socket.io/dist/server`), Judge0 CE API
- **Deployment:** Multi-stage Docker build, Docker Hub, Render

---

## How It Works

1. **Editor ↔ Yjs (`MonacoBinding`):**
   `MonacoBinding` connects the Monaco editor to a shared `ytext` (`Y.Text`) inside `ydoc` (`Y.Doc`). Keystrokes update `ytext`, and incoming `ytext` changes update Monaco without resetting your cursor.
2. **Browser ↔ Server (`SocketIOProvider` ↔ `YSocketIO`):**
   `ydoc` turns edits into compact CRDT binary updates, which `SocketIOProvider` syncs over Socket.IO to the Express/Socket.IO backend (`YSocketIO`). The server keeps each room's `Y.Doc` in memory so late joiners immediately receive the full document.
3. **Shared Room Language (`Y.Map`):**
   A shared `ydoc.getMap("meta")` stores the active language so switching languages syncs across all connected tabs.
4. **Code Execution (`POST /run`):**
   Clicking **▶ Run** sends `{ language, code }` to the Express `/run` endpoint, which forwards it to **Judge0 CE** for sandboxed execution and returns `stdout`/`stderr` to the resizable output panel.

---

## How the Multi-Stage Docker Build Works

Instead of running two separate containers/ports for the frontend and backend, [Dockerfile](Dockerfile) uses a **2-stage build**:

1. **Stage 1 (`frontend-builder`):** Uses `node:22-alpine` to install `FrontEnd` dependencies and run `npm run build`, compiling the React + Monaco app into static files inside `/app/dist`.
2. **Stage 2 (Runtime):** Starts a fresh `node:20-alpine` image, installs only `BackEnd` dependencies, and copies `/app/dist` from Stage 1 into `/app/public` (`COPY --from=frontend-builder /app/dist /app/public`).

This throws away heavy frontend build tools (`node_modules`, Vite, TypeScript) from the final image and lets Express serve both the React app (`public/`) and Socket.IO WebSockets on **one single port (`3000`)**.

---

## Run Locally

### Option 1: Docker Hub (Fastest — Zero Setup)
The pre-built image is hosted publicly on Docker Hub at [`docker.io/ayaan139/code-editor:latest`](https://hub.docker.com/r/ayaan139/code-editor). If you don't have it locally, Docker will automatically pull it from `docker.io` and start the app:
```bash
docker pull docker.io/ayaan139/code-editor:latest   # optional (run pulls automatically)
docker run -p 3000:3000 ayaan139/code-editor:latest
```
Open `http://localhost:3000`.

### Option 2: Build Docker Image Yourself
```bash
docker build -t code-editor .
docker run -p 3000:3000 code-editor
```

### Option 3: Local Dev (Two Terminals)
**Backend:**
```bash
cd BackEnd
npm install
npm run dev
```

**Frontend:**
```bash
cd FrontEnd
npm install
npm run dev
```
Open `http://localhost:5173` (Vite proxies `/socket.io` and `/run` to `http://localhost:3000`).
