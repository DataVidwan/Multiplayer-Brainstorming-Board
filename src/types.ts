export interface User {
  id: string;
  name: string;
  color: string;
  x?: number;
  y?: number;
  lastActive: number;
}

export interface StickyNote {
  id: string;
  x: number;
  y: number;
  content: string;
  color: string;
  authorName: string;
  authorId: string;
  timestamp: number;
  upvotes: string[]; // List of user IDs who upvoted
}

export type WSMessage =
  | { type: 'join'; roomCode: string; userName: string; userColor: string }
  | { type: 'join-confirm'; userId: string; roomCode: string; notes: StickyNote[]; users: User[] }
  | { type: 'user-joined'; user: User }
  | { type: 'user-left'; userId: string }
  | { type: 'cursor-move'; x: number; y: number }
  | { type: 'cursor-broadcast'; userId: string; x: number; y: number }
  | { type: 'note-create'; note: StickyNote }
  | { type: 'note-update'; noteId: string; updates: Partial<Pick<StickyNote, 'x' | 'y' | 'content' | 'color' | 'upvotes'>> }
  | { type: 'note-delete'; noteId: string }
  | { type: 'note-upvote'; noteId: string }
  | { type: 'error'; message: string };
