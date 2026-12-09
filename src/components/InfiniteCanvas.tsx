import React, { useRef, useState, useEffect } from 'react';
import { ZoomIn, ZoomOut, Maximize, Plus, Trash2, Heart, Smile } from 'lucide-react';
import { StickyNote, User } from '../types.js';
import { NOTE_COLORS, PRESET_COLORS } from '../utils.js';

interface InfiniteCanvasProps {
  notes: StickyNote[];
  users: User[];
  currentUserId: string;
  pan: { x: number; y: number };
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  onNoteCreate: (note: StickyNote) => void;
  onNoteUpdate: (noteId: string, updates: Partial<Pick<StickyNote, 'x' | 'y' | 'content' | 'color'>>) => void;
  onNoteDelete: (noteId: string) => void;
  onNoteUpvote: (noteId: string) => void;
  onCursorMove: (x: number, y: number) => void;
  peerCursors: Record<string, { name: string; color: string; x: number; y: number; lastActive: number }>;
}

export default function InfiniteCanvas({
  notes,
  users,
  currentUserId,
  pan,
  setPan,
  zoom,
  setZoom,
  onNoteCreate,
  onNoteUpdate,
  onNoteDelete,
  onNoteUpvote,
  onCursorMove,
  peerCursors,
}: InfiniteCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // For dragging a specific sticky note
  const [draggingNoteId, setDraggingNoteId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Floating note creating selector at double-click position
  const [doubleClickPos, setDoubleClickPos] = useState<{ x: number; y: number } | null>(null);

  // Focus reference input for currently editable note contents
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');

  // Handle Board Panning & Cursor Movements
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // If clicking a button, input, or interactive, don't pan
    const target = e.target as HTMLElement;
    if (
      target.closest('.interactive-item') ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'BUTTON'
    ) {
      return;
    }

    e.preventDefault();
    setIsPanning(true);
    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    // Convert screen coordinates to canvas coordinate space
    const canvasX = Math.round((e.clientX - rect.left - pan.x) / zoom);
    const canvasY = Math.round((e.clientY - rect.top - pan.y) / zoom);

    // Call cursor updates throttled
    onCursorMove(canvasX, canvasY);

    if (isPanning) {
      setPan( {
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
      return;
    }

    if (draggingNoteId) {
      // Delta-based movement calculation adjusted for scale zoom
      const note = notes.find((n) => n.id === draggingNoteId);
      if (note) {
        const nextX = Math.round((e.clientX - rect.left - pan.x) / zoom - dragOffset.x);
        const nextY = Math.round((e.clientY - rect.top - pan.y) / zoom - dragOffset.y);
        onNoteUpdate(draggingNoteId, { x: nextX, y: nextY });
      }
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDraggingNoteId(null);
  };

  // Convert click coordinates to canvas coords and trigger sticky creation
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target !== containerRef.current && target !== canvasRef.current) {
      return; // Only double-click on background
    }

    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const canvasX = Math.round((e.clientX - rect.left - pan.x) / zoom);
    const canvasY = Math.round((e.clientY - rect.top - pan.y) / zoom);

    handleCreateNoteAt(canvasX, canvasY);
  };

  const handleCreateNoteAt = (canvasX: number, canvasY: number) => {
    const currentUser = users.find((u) => u.id === currentUserId);
    const rColorsColors = NOTE_COLORS.map((nc) => nc.raw);
    const randomNoteColor = rColorsColors[Math.floor(Math.random() * rColorsColors.length)];

    const newNote: StickyNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      x: canvasX - 100, // offset half note dimension
      y: canvasY - 100,
      content: '',
      color: randomNoteColor,
      authorName: currentUser?.name || 'Designer',
      authorId: currentUserId,
      timestamp: Date.now(),
      upvotes: [],
    };

    onNoteCreate(newNote);
    // Enter edit mode immediately
    setEditingNoteId(newNote.id);
    setEditingContent('');
  };

  // Drag handlers for specific stickies
  const startDragNote = (e: React.MouseEvent, note: StickyNote) => {
    e.stopPropagation();
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const canvasX = (e.clientX - rect.left - pan.x) / zoom;
    const canvasY = (e.clientY - rect.top - pan.y) / zoom;

    setDraggingNoteId(note.id);
    setDragOffset({
      x: canvasX - note.x,
      y: canvasY - note.y,
    });
  };

  // Zoom helpers
  const zoomIn = () => setZoom((prev) => Math.min(prev + 0.15, 3));
  const zoomOut = () => setZoom((prev) => Math.max(prev - 0.15, 0.25));
  const zoomReset = () => {
    setZoom(1);
    setPan({ x: window.innerWidth * 0.12, y: window.innerHeight * 0.2 }); // approximate center offsets
  };

  const handleWheel = (e: React.WheelEvent) => {
    // Zoom in-and-out relative to mouse cursor
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;

    const zoomIntensity = 0.05;
    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Relative mouse coordinate in board space before zoom update
    const boardX = (mouseX - pan.x) / zoom;
    const boardY = (mouseY - pan.y) / zoom;

    let zoomFactor = e.deltaY < 0 ? 1 + zoomIntensity : 1 - zoomIntensity;
    let nextZoom = zoom * zoomFactor;

    // Boundaries check
    nextZoom = Math.max(0.2, Math.min(nextZoom, 3));

    setZoom(nextZoom);
    setPan({
      x: mouseX - boardX * nextZoom,
      y: mouseY - boardY * nextZoom,
    });
  };

  // Inline content sync trigger on Blur / Typing completion
  const handleNoteContentBlur = (noteId: string) => {
    onNoteUpdate(noteId, { content: editingContent });
    setEditingNoteId(null);
  };

  const handleQuickAddNote = () => {
    const defaultX = Math.round((window.innerWidth / 2 - pan.x) / zoom);
    const defaultY = Math.round((window.innerHeight / 2 - pan.y) / zoom);
    handleCreateNoteAt(defaultX, defaultY);
  };

  useEffect(() => {
    // Setup initial pan offset to provide rich initial perspective space
    zoomReset();
  }, []);

  return (
    <div
      id="canvas-root-container"
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDoubleClick={handleDoubleClick}
      onWheel={handleWheel}
      className={`flex-1 h-full relative overflow-hidden select-none select-none bg-slate-950 canvas-grid outline-none ${
        isPanning ? 'pan-grabbing' : 'pan-active'
      }`}
    >
      {/* INFINITE DRAWN TRANSFORM LAYER */}
      <div
        id="collaborative-canvas"
        ref={canvasRef}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute top-0 left-0 w-1 h-1 pointer-events-none"
      >
        {/* PEER CURSORS RENDERS */}
        {Object.entries(peerCursors).map(([userId, cursor]) => {
          // Check timestamp to filter stale ghost cursors (within 10 seconds of activity)
          if (Date.now() - cursor.lastActive > 10000) return null;

          return (
            <div
              id={`cursor-overlay-${userId}`}
              key={userId}
              style={{
                position: 'absolute',
                left: `${cursor.x}px`,
                top: `${cursor.y}px`,
                transition: 'left 0.1s ease-out, top 0.1s ease-out',
                zIndex: 99,
              }}
              className="pointer-events-none flex flex-col items-start gap-1"
            >
              {/* Cursor Arrow Pointer */}
              <svg
                width="18"
                height="20"
                viewBox="0 0 18 20"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M1 1V17L6 12L10.5 21L13.5 19.5L9 11L16 11L1 1Z"
                  fill={cursor.color}
                  stroke="rgba(0,0,0,0.8)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
              {/* Player Name Bubble Label */}
              <div
                className="px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow-md select-none truncate max-w-[110px]"
                style={{ backgroundColor: cursor.color }}
              >
                {cursor.name}
              </div>
            </div>
          );
        })}

        {/* STICKY NOTES LIST ELEMENT CANVAS */}
        {notes.map((note) => {
          const isNoteCreator = note.authorId === currentUserId;
          const isMyUpvote = note.upvotes.includes(currentUserId);
          const isCurrentlyEditing = editingNoteId === note.id;

          // Find note background classes
          const colorTheme = NOTE_COLORS.find((nc) => nc.raw === note.color) || NOTE_COLORS[0];

          return (
            <div
              id={`sticky-note-element-${note.id}`}
              key={note.id}
              style={{
                position: 'absolute',
                left: `${note.x}px`,
                top: `${note.y}px`,
                width: '240px',
                zIndex: draggingNoteId === note.id ? 50 : 20,
              }}
              onMouseDown={(e) => startDragNote(e, note)}
              className={`pointer-events-auto rounded-xl p-4 border flex flex-col gap-3 sticky-glow border-slate-800 bg-slate-900 shadow-xl ${
                draggingNoteId === note.id ? 'scale-[1.02] shadow-2xl opacity-90' : ''
              }`}
            >
              {/* Sticky Heading Metadata bar / drag handle */}
              <div className="flex items-center justify-between pointer-events-none border-b border-white/5 pb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: note.color }}
                    title="Change Note Color"
                  ></span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide truncate max-w-[120px]">
                    {note.authorName}
                  </span>
                </div>

                {/* Right side delete / config buttons */}
                <div className="flex items-center gap-1 pointer-events-auto">
                  {/* Note color selectors */}
                  <div className="flex gap-0.5 mr-2">
                    {NOTE_COLORS.map((nc) => (
                      <button
                        key={nc.raw}
                        onClick={(e) => {
                          e.stopPropagation();
                          onNoteUpdate(note.id, { color: nc.raw });
                        }}
                        className={`w-2.5 h-2.5 rounded-full border border-black/30 hover:scale-110 active:scale-90 cursor-pointer ${
                          note.color === nc.raw ? 'ring-1 ring-indigo-500' : ''
                        }`}
                        title={`Make ${nc.name}`}
                        style={{ backgroundColor: nc.raw }}
                      ></button>
                    ))}
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNoteDelete(note.id);
                    }}
                    className="text-slate-500 hover:text-rose-400 p-1 rounded hover:bg-slate-800 transition cursor-pointer interactive-item"
                    title="Delete Note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Note Core Content TextArea */}
              <div className="flex-1 pointer-events-auto interactive-item min-h-[90px]">
                {isCurrentlyEditing ? (
                  <textarea
                    id={`textarea-${note.id}`}
                    value={editingContent}
                    autoFocus
                    onChange={(e) => setEditingContent(e.target.value)}
                    onBlur={() => handleNoteContentBlur(note.id)}
                    className={`w-full h-full bg-slate-950 text-slate-100 rounded-lg p-2 text-xs leading-relaxed outline-none focus:ring-1 focus:ring-indigo-500 font-sans border border-slate-800 resize-none`}
                    placeholder="Capture your thought..."
                    maxLength={280}
                  />
                ) : (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingNoteId(note.id);
                      setEditingContent(note.content);
                    }}
                    className={`w-full h-full text-slate-200 text-xs text-slate-300 leading-relaxed font-sans cursor-text whitespace-pre-wrap ${
                      !note.content.trim() ? 'text-slate-500 italic' : ''
                    }`}
                  >
                    {note.content.trim() || 'Empty Sticky Note. Click to write down a key breakthrough...'}
                  </div>
                )}
              </div>

              {/* Upvote and reactions Footer bar */}
              <div className="flex items-center justify-between border-t border-white/5 pt-2 mt-1">
                <span className="text-[9px] font-mono text-slate-500">
                  {new Date(note.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onNoteUpvote(note.id);
                  }}
                  className={`flex items-center gap-1.5 py-1 px-2.5 rounded-full border text-xs font-bold transition cursor-pointer interactive-item ${
                    isMyUpvote
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-amber-400 hover:bg-slate-800'
                  }`}
                  title={isMyUpvote ? 'Remove Upvote' : 'Upvote Sticky'}
                >
                  <Heart className={`w-3.5 h-3.5 ${isMyUpvote ? 'fill-amber-400 text-amber-400' : ''}`} />
                  <span>{note.upvotes.length}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* FLOATING ACTION UTILITY OVERLAYS */}

      {/* BOARD COORD SHOWCASE */}
      <div id="coordinate-stats" className="absolute bottom-4 left-4 bg-slate-900/90 backdrop-blur-md border border-slate-800 p-2.5 rounded-xl flex items-center gap-3 shadow-xl z-20 font-mono text-[10px] text-slate-400 pointer-events-none">
        <div className="flex gap-1">
          <span className="text-slate-500">ZOOM:</span>
          <span className="text-white font-bold">{Math.round(zoom * 100)}%</span>
        </div>
        <div className="h-3 w-[1px] bg-slate-800"></div>
        <div className="flex gap-1">
          <span className="text-slate-500">CENTER:</span>
          <span className="text-white font-bold">{Math.round(pan.x)}, {Math.round(pan.y)}</span>
        </div>
      </div>

      {/* FLOAT CENTER TOP: TIP FOR CANVAS DROPPING */}
      <div id="instructions-bar" className="absolute top-4 left-1/2 -translate-x-1/2 bg-slate-900/95 backdrop-blur-md border border-slate-800/80 py-1.5 px-4 rounded-full flex items-center gap-2 shadow-lg z-20 pointer-events-none text-xs text-slate-300">
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
        <span>Double-click canvas background to instantly plant a sticky note.</span>
      </div>

      {/* CORNER QUICK CONTROLS FLOATING BLOCK */}
      <div id="canvas-actions-panel" className="absolute bottom-4 right-4 flex flex-col gap-2 z-20">
        {/* ADD STICKY FLOATER BUTTON */}
        <button
          id="quick-add-note-btn"
          onClick={handleQuickAddNote}
          className="bg-indigo-600 hover:bg-indigo-500 text-white p-3.5 rounded-2xl shadow-xl transition transform hover:-translate-y-1 active:scale-95 cursor-pointer flex items-center justify-center gap-2 font-semibold text-sm border border-indigo-500/20"
          title="Create New Sticky"
        >
          <Plus className="w-5 h-5 font-bold" />
          <span>Add Sticky Note</span>
        </button>

        {/* CONTROLS TOGGLES */}
        <div className="bg-slate-900/90 backdrop-blur-md border border-slate-800 p-1.5 rounded-xl flex items-center gap-1 shadow-lg">
          <button
            id="zoom-in-btn"
            onClick={zoomIn}
            className="p-2 hover:bg-slate-800 text-slate-300 rounded-lg transition cursor-pointer"
            title="Zoom In (+)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            id="zoom-out-btn"
            onClick={zoomOut}
            className="p-2 hover:bg-slate-800 text-slate-300 rounded-lg transition cursor-pointer"
            title="Zoom Out (-)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            id="zoom-recenter-btn"
            onClick={zoomReset}
            className="p-2 hover:bg-slate-800 text-slate-300 rounded-lg transition cursor-pointer"
            title="Reset Scope Recenter"
          >
            <Maximize className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
