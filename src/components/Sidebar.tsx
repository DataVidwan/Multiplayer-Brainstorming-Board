import { useState, useMemo } from 'react';
import { Users, Flame, Copy, Check, LogOut, ArrowRight, MapPin } from 'lucide-react';
import { StickyNote, User } from '../types.js';
import { NOTE_COLORS } from '../utils.js';

interface SidebarProps {
  roomCode: string;
  users: User[];
  notes: StickyNote[];
  currentUserId: string;
  onFocusNote: (x: number, y: number) => void;
  onLeave: () => void;
  isConnected: boolean;
}

export default function Sidebar({
  roomCode,
  users,
  notes,
  currentUserId,
  onFocusNote,
  onLeave,
  isConnected,
}: SidebarProps) {
  const [copied, setCopied] = useState(false);

  // Copy room link / code to clipboard
  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  // Compute trending / most-upvoted notes
  const trendingNotes = useMemo(() => {
    return [...notes]
      .filter((note) => note.upvotes.length > 0)
      .sort((a, b) => b.upvotes.length - a.upvotes.length);
  }, [notes]);

  return (
    <aside
      id="side-bar"
      className="w-80 bg-slate-900 border-l border-slate-800 flex flex-col h-full shrink-0 select-none text-slate-200 z-30 shadow-xl"
    >
      {/* HEADER SECTION */}
      <div id="side-section-header" className="p-6 border-b border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              id="status-dot"
              className={`w-2.5 h-2.5 rounded-full ${
                isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-pulse'
              }`}
            ></span>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
              {isConnected ? 'ONLINE (LIVE SYNC)' : 'OFFLINE (LOCAL CACHE)'}
            </span>
          </div>

          <button
            id="leave-room-button"
            onClick={onLeave}
            className="text-slate-400 hover:text-rose-400 p-1.5 hover:bg-slate-800 rounded-lg transition flex items-center gap-1.5 text-xs cursor-pointer"
            title="Leave Session"
          >
            <LogOut className="w-4 h-4" />
            Exit
          </button>
        </div>

        <div>
          <span className="text-xs text-slate-500 block uppercase font-medium">Active Board</span>
          <div className="flex items-center justify-between mt-1">
            <h2 id="room-code-display" className="text-2xl font-bold font-mono tracking-wider text-white">
              {roomCode}
            </h2>
            <button
              id="copy-code-btn"
              onClick={handleCopyCode}
              className="p-2 bg-slate-950 hover:bg-slate-800 text-indigo-400 hover:text-indigo-300 rounded-lg border border-slate-800 transition cursor-pointer flex items-center gap-1.5 text-xs"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* CORE SCROLLABLE CONTENT */}
      <div id="side-scroll-area" className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* USERS LIST */}
        <section id="sidebar-presences" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-400">
              <Users className="w-4 h-4" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Collaborators ({users.length})</h3>
            </div>
          </div>

          <div id="active-members" className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {users.map((user) => {
              const isSelf = user.id === currentUserId;
              const initials = user.name
                ? user.name
                    ?.split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()
                : 'A';

              return (
                <div
                  id={`user-item-${user.id}`}
                  key={user.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-950/40 border border-slate-950/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm"
                      style={{ backgroundColor: user.color }}
                    >
                      {initials}
                    </div>
                    <span className="text-sm font-medium text-slate-300 truncate">
                      {user.name}
                      {isSelf && <span className="text-[10px] text-slate-500 ml-1.5 px-1 py-0.5 bg-slate-800 rounded">You</span>}
                    </span>
                  </div>
                  {/* Presence indicator */}
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                </div>
              );
            })}
          </div>
        </section>

        {/* MOST UPVOTED LEADERPBOARD */}
        <section id="sidebar-trending" className="space-y-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Flame className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider">High Votes ({trendingNotes.length})</h3>
          </div>

          <div id="voted-stickies" className="space-y-2.5">
            {trendingNotes.length === 0 ? (
              <div id="no-votes-promo" className="text-center py-8 px-4 rounded-xl border border-dashed border-slate-800 text-slate-500">
                <Flame className="w-5 h-5 mx-auto mb-2 opacity-30" />
                <p className="text-xs">No votes cast yet.</p>
                <p className="text-[10px] mt-1 leading-relaxed">Upvote notes on the board to watch them surface here.</p>
              </div>
            ) : (
              trendingNotes.map((note: StickyNote) => {
                const noteTheme = NOTE_COLORS.find((nc) => nc.raw === note.color) || NOTE_COLORS[0];
                const cleanContent = note.content.trim() || 'Empty Sticky Note';

                return (
                  <div
                    id={`leaderboard-item-${note.id}`}
                    key={note.id}
                    onClick={() => onFocusNote(note.x, note.y)}
                    className="group bg-slate-950 hover:bg-slate-800 border border-slate-850 hover:border-slate-700 p-3 rounded-xl transition cursor-pointer flex flex-col gap-2 relative overflow-hidden"
                  >
                    {/* Visual indicator ribbon */}
                    <div className={`absolute top-0 left-0 w-1.5 h-full ${noteTheme.bg}`}></div>

                    <div className="flex items-center justify-between pl-1">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase truncate max-w-[120px]">
                        By {note.authorName}
                      </span>
                      <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded-md text-[10px] font-bold text-amber-400 shrink-0">
                        <Flame className="w-3 h-3 text-amber-500 fill-amber-500/30" />
                        {note.upvotes.length}
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 font-medium line-clamp-2 leading-relaxed pl-1">
                      {cleanContent}
                    </p>

                    <div className="flex items-center justify-end text-[10px] text-indigo-400 hover:text-indigo-300 gap-1 mt-1 pl-1 opacity-0 group-hover:opacity-100 transition duration-150 font-semibold self-end">
                      <MapPin className="w-3 h-3" />
                      Warp to Note
                      <ArrowRight className="w-3 h-3" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* QUICK FOOTER TIPS */}
      <div id="side-footer" className="p-4 bg-slate-950/60 border-t border-slate-800 text-center">
        <p className="text-[10px] text-slate-500 leading-relaxed font-mono">
          Drag background to pan canvas.<br />
          Scroll wheel / Pinch to Zoom.
        </p>
      </div>
    </aside>
  );
}
