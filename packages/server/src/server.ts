import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
const server = createServer(app);

// Configure CORS for Socket.IO
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3015", // Client dev server
    methods: ["GET", "POST"],
    credentials: true
  }
});

app.use(cors({
  origin: "http://localhost:3015",
  credentials: true
}));

app.use(express.json());

// Store connected users and their rooms
const users = new Map<string, { socketId: string; roomId?: string }>();
const rooms = new Map<string, Set<string>>();

app.get('/', (_req, res) => {
  res.json({ message: 'WebRTC Signaling Server is running!' });
});

app.get('/health', (_req, res) => {
  res.json({ 
    status: 'ok', 
    connectedUsers: users.size,
    activeRooms: rooms.size 
  });
});

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);
  
  // Register user
  socket.on('register', (userId: string) => {
    users.set(userId, { socketId: socket.id });
    socket.emit('registered', { userId, socketId: socket.id });
    console.log(`User registered: ${userId}`);
  });

  // Join room
  socket.on('join-room', (data: { userId: string; roomId: string }) => {
    const { userId, roomId } = data;
    
    // Leave previous room if any
    const user = users.get(userId);
    if (user?.roomId) {
      socket.leave(user.roomId);
      const oldRoom = rooms.get(user.roomId);
      if (oldRoom) {
        oldRoom.delete(userId);
        if (oldRoom.size === 0) {
          rooms.delete(user.roomId);
        } else {
          // Notify others in old room
          socket.to(user.roomId).emit('user-left', { userId });
        }
      }
    }

    // Join new room
    socket.join(roomId);
    
    if (!rooms.has(roomId)) {
      rooms.set(roomId, new Set());
    }
    
    let room = rooms.get(roomId);
    if (!room) {
      room = new Set();
      rooms.set(roomId, room);
    }
    const otherUsers = Array.from(room || []);
    
    room.add(userId);
    users.set(userId, { socketId: socket.id, roomId });
    
    // Notify user of other users in room
    socket.emit('room-joined', { roomId, otherUsers });
    
    // Notify other users of new user
    socket.to(roomId).emit('user-joined', { userId });
    
    console.log(`User ${userId} joined room ${roomId}. Room size: ${room.size}`);
  });

  // WebRTC signaling messages
  socket.on('offer', (data: { 
    offer: RTCSessionDescriptionInit; 
    targetUserId: string; 
    fromUserId: string 
  }) => {
    const targetUser = users.get(data.targetUserId);
    if (targetUser) {
      io.to(targetUser.socketId).emit('offer', {
        offer: data.offer,
        fromUserId: data.fromUserId
      });
      console.log(`Offer sent from ${data.fromUserId} to ${data.targetUserId}`);
    }
  });

  socket.on('answer', (data: { 
    answer: RTCSessionDescriptionInit; 
    targetUserId: string; 
    fromUserId: string 
  }) => {
    const targetUser = users.get(data.targetUserId);
    if (targetUser) {
      io.to(targetUser.socketId).emit('answer', {
        answer: data.answer,
        fromUserId: data.fromUserId
      });
      console.log(`Answer sent from ${data.fromUserId} to ${data.targetUserId}`);
    }
  });

  socket.on('ice-candidate', (data: { 
    candidate: RTCIceCandidateInit; 
    targetUserId: string; 
    fromUserId: string 
  }) => {
    const targetUser = users.get(data.targetUserId);
    if (targetUser) {
      io.to(targetUser.socketId).emit('ice-candidate', {
        candidate: data.candidate,
        fromUserId: data.fromUserId
      });
    }
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    
    // Find and remove user
    let disconnectedUserId: string | null = null;
    for (const [userId, user] of users.entries()) {
      if (user.socketId === socket.id) {
        disconnectedUserId = userId;
        
        // Remove from room
        if (user.roomId) {
          const room = rooms.get(user.roomId);
          if (room) {
            room.delete(userId);
            if (room.size === 0) {
              rooms.delete(user.roomId);
            } else {
              // Notify others in room
              socket.to(user.roomId).emit('user-left', { userId });
            }
          }
        }
        
        users.delete(userId);
        break;
      }
    }
    
    if (disconnectedUserId) {
      console.log(`User ${disconnectedUserId} removed from all rooms`);
    }
  });
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`🚀 WebRTC Signaling Server running on port ${PORT}`);
  console.log(`📡 Socket.IO ready for connections`);
});
