import express from 'express';
import path from 'path';
import http from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';
import { StickyNote, User, WSMessage } from './src/types.js';

// Setup Express and HTTP Server
const app = express();
const PORT = 3000;
const server = http.createServer(app);

// Keep track of rooms and notes in memory
interface RoomState {
  roomCode: string;
  notes: Map<string, StickyNote>;
  users: Map<string, User>;
}

const rooms = new Map<string, RoomState>();

// Keep track of active connection sockets mapped by room code
interface ConnectionMetadata {
  ws: WebSocket;
  userId: string;
  roomCode: string;
}

const connections = new Set<ConnectionMetadata>();

// Server API simple healthcheck
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    roomsCount: rooms.size,
    clientsCount: connections.size
  });
});

// Setup WebSocket Server
const wss = new WebSocketServer({ noServer: true });

// Handle WebSocket connection upgrade manually
server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url || '', `http://${request.headers.host}`).pathname;

  if (pathname === '/ws') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    // If not we, pass or let Vite handle its websocket in dev
    if (process.env.NODE_ENV !== 'production') {
      // In dev, let Vite handle HMR socket upgrades if any
    } else {
      socket.destroy();
    }
  }
});

function broadcastToRoom(roomCode: string, msg: WSMessage, excludeUserId?: string) {
  const payload = JSON.stringify(msg);
  for (const conn of connections) {
    if (conn.roomCode === roomCode) {
      if (excludeUserId && conn.userId === excludeUserId) {
        continue;
      }
      if (conn.ws.readyState === WebSocket.OPEN) {
        conn.ws.send(payload);
      }
    }
  }
}

wss.on('connection', (ws: WebSocket) => {
  let joinedUserId = '';
  let joinedRoomCode = '';

  ws.on('message', (messageData: string) => {
    try {
      const data = JSON.parse(messageData) as WSMessage;

      switch (data.type) {
        case 'join': {
          const roomCode = data.roomCode.trim().toUpperCase();
          const userName = data.userName.trim() || 'Anonymous Designer';
          const userColor = data.userColor || '#3B82F6';

          // Ensure room exists
          if (!rooms.has(roomCode)) {
            rooms.set(roomCode, {
              roomCode,
              notes: new Map<string, StickyNote>(),
              users: new Map<string, User>(),
            });
          }

          const room = rooms.get(roomCode)!;
          const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

          const newUser: User = {
            id: userId,
            name: userName,
            color: userColor,
            lastActive: Date.now(),
          };

          room.users.set(userId, newUser);

          // Track this client
          joinedUserId = userId;
          joinedRoomCode = roomCode;
          connections.add({ ws, userId, roomCode });

          // 1. Send confirmation back to original sender
          const confirmMsg: WSMessage = {
            type: 'join-confirm',
            userId,
            roomCode,
            notes: Array.from(room.notes.values()),
            users: Array.from(room.users.values()),
          };
          ws.send(JSON.stringify(confirmMsg));

          // 2. Broadcast to other room members that someone joined
          const joinedBroadcast: WSMessage = {
            type: 'user-joined',
            user: newUser,
          };
          broadcastToRoom(roomCode, joinedBroadcast, userId);
          break;
        }

        case 'cursor-move': {
          if (!joinedRoomCode || !joinedUserId) return;
          const room = rooms.get(joinedRoomCode);
          if (!room) return;

          const user = room.users.get(joinedUserId);
          if (user) {
            user.x = data.x;
            user.y = data.y;
            user.lastActive = Date.now();
          }

          const broadcastMsg: WSMessage = {
            type: 'cursor-broadcast',
            userId: joinedUserId,
            x: data.x,
            y: data.y,
          };
          broadcastToRoom(joinedRoomCode, broadcastMsg, joinedUserId);
          break;
        }

        case 'note-create': {
          if (!joinedRoomCode) return;
          const room = rooms.get(joinedRoomCode);
          if (!room) return;

          // Double check to write to server-side room
          const note = data.note;
          room.notes.set(note.id, note);

          // Broadcast Note creation to all in the room
          broadcastToRoom(joinedRoomCode, {
            type: 'note-create',
            note,
          });
          break;
        }

        case 'note-update': {
          if (!joinedRoomCode) return;
          const room = rooms.get(joinedRoomCode);
          if (!room) return;

          const { noteId, updates } = data;
          const note = room.notes.get(noteId);
          if (note) {
            Object.assign(note, updates);

            // Broadcast Note updates
            broadcastToRoom(joinedRoomCode, {
              type: 'note-update',
              noteId,
              updates,
            });
          }
          break;
        }

        case 'note-delete': {
          if (!joinedRoomCode) return;
          const room = rooms.get(joinedRoomCode);
          if (!room) return;

          const { noteId } = data;
          if (room.notes.has(noteId)) {
            room.notes.delete(noteId);

            broadcastToRoom(joinedRoomCode, {
              type: 'note-delete',
              noteId,
            });
          }
          break;
        }

        case 'note-upvote': {
          if (!joinedRoomCode || !joinedUserId) return;
          const room = rooms.get(joinedRoomCode);
          if (!room) return;

          const { noteId } = data;
          const note = room.notes.get(noteId);
          if (note) {
            const hasVoted = note.upvotes.includes(joinedUserId);
            if (hasVoted) {
              note.upvotes = note.upvotes.filter((uid) => uid !== joinedUserId);
            } else {
              note.upvotes.push(joinedUserId);
            }

            // Sync updated upvotes array
            broadcastToRoom(joinedRoomCode, {
              type: 'note-update',
              noteId,
              updates: { upvotes: note.upvotes },
            });
          }
          break;
        }

        default:
          break;
      }
    } catch (err) {
      console.error('Error handling websocket message:', err);
      try {
        ws.send(JSON.stringify({ type: 'error', message: 'Failed to process message' }));
      } catch {}
    }
  });

  ws.on('close', () => {
    // Cleanup on disconnection
    let metadataToRemove: ConnectionMetadata | null = null;
    for (const conn of connections) {
      if (conn.ws === ws) {
        metadataToRemove = conn;
        break;
      }
    }

    if (metadataToRemove) {
      connections.delete(metadataToRemove);
      const { userId, roomCode } = metadataToRemove;

      const room = rooms.get(roomCode);
      if (room) {
        room.users.delete(userId);

        // Broadcast to remaining room members
        broadcastToRoom(roomCode, {
          type: 'user-left',
          userId,
        });

        // Optional: delete room if vacant for performance/cleanup
        if (room.users.size === 0) {
          // Keep notes so they can rejoin later, but clean up stale rooms if they grow huge.
          if (rooms.size > 200) {
            rooms.delete(roomCode);
          }
        }
      }
    }
  });

  ws.on('error', (err) => {
    console.error('WebSocket connection error:', err);
  });
});

// Setup Express routing & Vite Integration
async function main() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Live Server running on port ${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
});
