import { useState, useEffect, useRef } from 'react';
import JoinRoom from './components/JoinRoom.js';
import Sidebar from './components/Sidebar.js';
import InfiniteCanvas from './components/InfiniteCanvas.js';
import { StickyNote, User, WSMessage } from './types.js';

export default function App() {
  const [userName, setUserName] = useState<string | null>(null);
  const [userColor, setUserColor] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Collaboration States
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [peerCursors, setPeerCursors] = useState<
    Record<string, { name: string; color: string; x: number; y: number; lastActive: number }>
  >({});

  // Canvas viewport translation states
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  // Socket instance reference
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  // Sniff room code from shared URL on initial boot
  const [urlRoomCode, setUrlRoomCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') || '';
  });

  // Persist notes list locally whenever they change, supporting standalone or offline modes
  useEffect(() => {
    if (!roomCode) return;
    localStorage.setItem(`brainboard_notes_${roomCode.toUpperCase()}`, JSON.stringify(notes));
  }, [notes, roomCode]);

  // Handle entry submission from first welcome screen
  const handleJoinDetails = (joinedRoom: string, name: string, color: string) => {
    const cleanRoom = joinedRoom.trim().toUpperCase();
    setUserName(name);
    setUserColor(color);
    setRoomCode(cleanRoom);

    // Pre-assign a reliable local user-id so they can edit sticky notes instantly or offline
    const fallbackId = `user_local_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setUserId(fallbackId);

    // Preload cached notes immediately for offline first experience
    const cached = localStorage.getItem(`brainboard_notes_${cleanRoom}`);
    if (cached) {
      try {
        setNotes(JSON.parse(cached));
      } catch (e) {
        console.warn('Stale cache, starting fresh', e);
      }
    }

    setUsers([{ id: fallbackId, name, color, lastActive: Date.now() }]);

    // Push room to query parameters so they can share their tab URL
    window.history.replaceState(null, '', `?room=${cleanRoom}`);
  };

  // Build the network loop for real-time WebSockets
  useEffect(() => {
    if (!roomCode || !userName || !userColor) return;

    let socket: WebSocket | null = null;

    const connect = () => {
      // Find websocket protocol (ws vs wss securely)
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUri = `${protocol}//${window.location.host}/ws`;

      console.log(`Connecting to server: ${wsUri}`);
      socket = new WebSocket(wsUri);
      wsRef.current = socket;

      socket.onopen = () => {
        setIsConnected(true);
        // Send join event
        const joinMsg: WSMessage = {
          type: 'join',
          roomCode,
          userName,
          userColor,
        };
        socket?.send(JSON.stringify(joinMsg));
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as WSMessage;

          switch (msg.type) {
            case 'join-confirm':
              setUserId(msg.userId);
              setNotes(msg.notes);
              setUsers(msg.users);
              break;

            case 'user-joined':
              // Overwrite or append with idempotency check
              setUsers((prev) => {
                const filtered = prev.filter((u) => u.id !== msg.user.id);
                return [...filtered, msg.user];
              });
              break;

            case 'user-left':
              setUsers((prev) => prev.filter((u) => u.id !== msg.userId));
              setPeerCursors((prev) => {
                const clone = { ...prev };
                delete clone[msg.userId];
                return clone;
              });
              break;

            case 'cursor-broadcast': {
              const creator = users.find((u) => u.id === msg.userId);
              if (creator) {
                setPeerCursors((prev) => ({
                  ...prev,
                  [msg.userId]: {
                    name: creator.name,
                    color: creator.color,
                    x: msg.x,
                    y: msg.y,
                    lastActive: Date.now(),
                  },
                }));
              }
              break;
            }

            case 'note-create':
              setNotes((prev) => {
                // Return same if already caught to prevent flicker duplicates
                if (prev.some((n) => n.id === msg.note.id)) return prev;
                return [...prev, msg.note];
              });
              break;

            case 'note-update':
              setNotes((prev) =>
                prev.map((n) => (n.id === msg.noteId ? { ...n, ...msg.updates } : n))
              );
              break;

            case 'note-delete':
              setNotes((prev) => prev.filter((n) => n.id !== msg.noteId));
              break;

            case 'error':
              console.error('Server side session error:', msg.message);
              break;

            default:
              break;
          }
        } catch (err) {
          console.error('Failed to parse websocket message packet:', err);
        }
      };

      socket.onclose = (event) => {
        setIsConnected(false);
        console.log('Socket connection severed. Retrying soon...', event.reason);
        // Automatic reconnection retry
        reconnectTimeoutRef.current = window.setTimeout(() => {
          connect();
        }, 3000);
      };

      socket.onerror = (err) => {
        console.error('Socket encounter error:', err);
        socket?.close();
      };
    };

    connect();

    return () => {
      // Cleanup on unmount
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [roomCode, userName, userColor]);

  // Sync our cursor location through the WebSocket
  const handleCursorMove = (x: number, y: number) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && isConnected) {
      const cursorPacket: WSMessage = {
        type: 'cursor-move',
        x,
        y,
      };
      wsRef.current.send(JSON.stringify(cursorPacket));
    }
  };

  // CREATE Note optimistically
  const handleNoteCreate = (newNote: StickyNote) => {
    setNotes((prev) => [...prev, newNote]);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && isConnected) {
      wsRef.current.send(
        JSON.stringify({
          type: 'note-create',
          note: newNote,
        })
      );
    }
  };

  // UPDATE Note coordinates / colors / content
  const handleNoteUpdate = (
    noteId: string,
    updates: Partial<Pick<StickyNote, 'x' | 'y' | 'content' | 'color'>>
  ) => {
    setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, ...updates } : n)));
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && isConnected) {
      wsRef.current.send(
        JSON.stringify({
          type: 'note-update',
          noteId,
          updates,
        })
      );
    }
  };

  // DELETE Note optimistically
  const handleNoteDelete = (noteId: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && isConnected) {
      wsRef.current.send(
        JSON.stringify({
          type: 'note-delete',
          noteId,
        })
      );
    }
  };

  // UPVOTE Note
  const handleNoteUpvote = (noteId: string) => {
    if (!userId) return;

    // Optimistic local toggle
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id === noteId) {
          const hasVoted = n.upvotes.includes(userId);
          const nextUpvotes = hasVoted
            ? n.upvotes.filter((uid) => uid !== userId)
            : [...n.upvotes, userId];
          return { ...n, upvotes: nextUpvotes };
        }
        return n;
      })
    );

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && isConnected) {
      wsRef.current.send(
        JSON.stringify({
          type: 'note-upvote',
          noteId,
        })
      );
    }
  };

  // Focus and Center a specific note coordinate
  const handleFocusNote = (noteX: number, noteY: number) => {
    // Math to center the note coordinate in the screen container
    const screenWidth = window.innerWidth - 320; // discount sidebar width
    const screenHeight = window.innerHeight;

    // Center equation: panX = screenWidth/2 - noteX * zoom
    const centeredPanX = Math.round(screenWidth / 2 - noteX * zoom);
    const centeredPanY = Math.round(screenHeight / 2 - noteY * zoom);

    setPan({ x: centeredPanX, y: centeredPanY });
  };

  // Nicely exit session
  const handleLeaveSession = () => {
    if (wsRef.current) {
      wsRef.current.close();
    }
    setRoomCode(null);
    setUserId(null);
    setNotes([]);
    setUsers([]);
    setPeerCursors({});
    // Strip shared room query param
    window.history.replaceState(null, '', window.location.pathname);
  };

  // RENDER SWITCHBOARD: Welcome join screen vs Active workspace canvas
  if (!roomCode) {
    return <JoinRoom onJoin={handleJoinDetails} initialRoomCode={urlRoomCode} />;
  }

  return (
    <div id="app-root-shell" className="h-screen w-screen flex overflow-hidden bg-slate-950 font-sans">
      {/* 1. Collaborative Whiteboard Canvas */}
      <InfiniteCanvas
        notes={notes}
        users={users}
        currentUserId={userId || ''}
        pan={pan}
        setPan={setPan}
        zoom={zoom}
        setZoom={setZoom}
        onNoteCreate={handleNoteCreate}
        onNoteUpdate={handleNoteUpdate}
        onNoteDelete={handleNoteDelete}
        onNoteUpvote={handleNoteUpvote}
        onCursorMove={handleCursorMove}
        peerCursors={peerCursors}
      />

      {/* 2. Side Panel */}
      <Sidebar
        roomCode={roomCode}
        users={users}
        notes={notes}
        currentUserId={userId || ''}
        onFocusNote={handleFocusNote}
        onLeave={handleLeaveSession}
        isConnected={isConnected}
      />
    </div>
  );
}
