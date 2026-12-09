import { useState } from 'react';
import { Shuffle, Sparkles, LogIn } from 'lucide-react';
import { generateRandomName, generateRoomCode, PRESET_COLORS } from '../utils.js';
import { motion } from 'motion/react';

interface JoinRoomProps {
  onJoin: (roomCode: string, name: string, color: string) => void;
  initialRoomCode?: string;
}

export default function JoinRoom({ onJoin, initialRoomCode = '' }: JoinRoomProps) {
  const [name, setName] = useState(() => generateRandomName());
  const [selectedColor, setSelectedColor] = useState(() => {
    return PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)];
  });
  const [roomInput, setRoomInput] = useState(initialRoomCode);

  const handleRandomizeName = (e: React.MouseEvent) => {
    e.preventDefault();
    setName(generateRandomName());
  };

  const handleJoin = (e: React.FormEvent, isCreate: boolean = false) => {
    e.preventDefault();
    let targetRoom = roomInput.trim().toUpperCase();
    if (isCreate) {
      targetRoom = generateRoomCode();
    }
    if (!name.trim()) return;
    if (!isCreate && !targetRoom) return;

    onJoin(targetRoom, name.trim(), selectedColor);
  };

  return (
    <div id="join-container" className="min-h-screen flex items-center justify-center bg-slate-950 p-6 canvas-grid relative overflow-hidden">
      {/* Decorative Blur Orbs */}
      <div id="bg-glow-rose" className="absolute -top-40 -left-40 w-96 h-96 bg-rose-500/10 rounded-full blur-[100px] pointer-events-none"></div>
      <div id="bg-glow-indigo" className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none"></div>

      <motion.div
        id="join-card"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl relative z-10"
      >
        <div id="join-header" className="text-center mb-8">
          <div id="join-logo" className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600/10 text-indigo-400 mb-3 border border-indigo-500/20">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 id="join-title" className="text-2xl font-bold tracking-tight text-white mb-2">
            Multiplayer Brainboard
          </h1>
          <p id="join-subtitle" className="text-sm text-slate-400 leading-relaxed">
            Brainstorm in real-time on an infinite collaborative canvas. No account required.
          </p>
        </div>

        <form onSubmit={(e) => handleJoin(e, false)} className="space-y-6">
          {/* USERNAME INPUT */}
          <div id="input-group-name" className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="user-name-input" className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Your Nickname
              </label>
              <button
                id="randomize-name-btn"
                onClick={handleRandomizeName}
                type="button"
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer transition"
                title="Randomize Nickname"
              >
                <Shuffle className="w-3 h-3" />
                Randomize
              </button>
            </div>
            <div className="relative">
              <input
                id="user-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={25}
                required
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-white text-sm outline-none transition"
                placeholder="Enter nickname..."
              />
            </div>
          </div>

          {/* AVATAR COLOR SELECTOR */}
          <div id="input-group-color" className="space-y-2">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Your Identifier Color
            </label>
            <div id="color-palette" className="flex items-center justify-between gap-2 p-1 bg-slate-950/60 rounded-xl border border-slate-800">
              {PRESET_COLORS.map((color) => (
                <button
                  id={`color-btn-${color.replace('#', '')}`}
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={`w-8 h-8 rounded-full border-2 transition transform hover:scale-110 relative ${
                    selectedColor === color ? 'border-indigo-400 scale-105' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: color }}
                >
                  {selectedColor === color && (
                    <span className="absolute inset-0 m-auto w-2.5 h-2.5 bg-white rounded-full shadow-sm animate-ping"></span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* ACTION FORK */}
          <div id="room-selection-separator" className="border-t border-slate-800 my-6 pt-4 space-y-4">
            {/* JOIN ROOM */}
            <div className="space-y-2">
              <label htmlFor="room-code-input" className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                Join Active Room
              </label>
              <div className="flex gap-2">
                <input
                  id="room-code-input"
                  type="text"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder="EX: ROOMABCD"
                  maxLength={10}
                  className="bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-white uppercase text-sm tracking-wider font-mono outline-none flex-1 transition"
                />
                <button
                  id="join-action-btn"
                  type="submit"
                  disabled={!roomInput.trim() || !name.trim()}
                  className="bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium px-5 rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Join
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center py-2">
              <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">or</span>
            </div>

            {/* CREATE NEW ROOM */}
            <button
              id="create-action-btn"
              type="button"
              onClick={(e) => handleJoin(e, true)}
              disabled={!name.trim()}
              className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-medium py-3 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-indigo-600/10"
            >
              <Sparkles className="w-4 h-4" />
              Create A New Session
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
