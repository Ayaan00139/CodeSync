import '../App.css'
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function Home() {
  const navigate = useNavigate();
  const [joinInput, setJoinInput] = useState("");

  const HandelCreateRoom = () => {
    const hex = crypto.randomUUID().replace(/-/g, '');
    navigate(`/room?id=${hex}`);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinInput.trim();
    if (!raw) return;

    let roomId = raw;
    if (raw.includes("id=")) {
      try {
        roomId = new URL(raw).searchParams.get("id") || raw;
      } catch {
        roomId = raw.split("id=")[1]?.split("&")[0] || raw;
      }
    }
    navigate(`/room?id=${roomId}`);
  };

  return (
    <main className="relative min-h-screen w-full bg-gray-950 flex flex-col items-center justify-center p-6 overflow-hidden">
      {/* Subtle ambient glow */}
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-125 h-125 rounded-full bg-amber-500/10 blur-3xl" />

      <div className="relative bg-gray-900/90 backdrop-blur border border-gray-800 rounded-2xl p-8 sm:p-10 flex flex-col items-center gap-6 shadow-2xl max-w-md w-full text-center">
        <div className="w-12 h-12 rounded-xl bg-amber-50/10 border border-amber-50/20 flex items-center justify-center text-amber-100 font-mono font-bold text-lg">
          &lt;/&gt;
        </div>

        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            CodeSync
          </h1>
          <p className="text-gray-400 text-sm mt-2">
            Zero-setup real-time collaborative code editor. Share a link and code together instantly.
          </p>
        </div>

        <button
          onClick={HandelCreateRoom}
          className="w-full py-3 px-6 rounded-xl bg-amber-50 text-gray-950 font-bold text-base hover:bg-amber-200 active:scale-95 transition cursor-pointer shadow-lg"
        >
          + Create New Room
        </button>

        <div className="w-full flex items-center gap-3 text-xs text-gray-500">
          <div className="h-px flex-1 bg-gray-800" />
          <span>OR JOIN EXISTING</span>
          <div className="h-px flex-1 bg-gray-800" />
        </div>

        <form onSubmit={handleJoinRoom} className="w-full flex gap-2">
          <input
            type="text"
            value={joinInput}
            onChange={(e) => setJoinInput(e.target.value)}
            placeholder="Paste room link or ID..."
            className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-amber-200"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm font-semibold hover:bg-gray-700 active:scale-95 transition cursor-pointer shrink-0"
          >
            Join
          </button>
        </form>
      </div>
    </main>
  )
}

export default Home
