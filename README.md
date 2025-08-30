# WebRTC Video Chat Sample

A simple, understandable WebRTC implementation with TypeScript, Node.js, and React. This monorepo contains a signaling server and a React client for peer-to-peer video communication.

## 🏗️ Architecture

This project demonstrates a complete WebRTC solution with:

- **Signaling Server** (`packages/server/`) - WebSocket server using Socket.IO for WebRTC negotiation
- **React Client** (`packages/client/`) - Modern React app with WebRTC peer connections

### How it Works

1. **Signaling**: Server facilitates WebRTC handshake between peers
2. **Room System**: Users join rooms to connect with others
3. **Peer-to-Peer**: Direct media streaming between browsers after initial negotiation
4. **STUN Servers**: Google's public STUN servers help with NAT traversal

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- pnpm (recommended) or npm

### Installation & Development

1. **Install dependencies**:
   ```bash
   pnpm install
   ```

2. **Start both server and client in development mode**:
   ```bash
   pnpm dev
   ```
   
   This runs:
   - Server on `http://localhost:3001`
   - Client on `http://localhost:3015`

3. **Open multiple browser tabs** to `http://localhost:3015` to test video chat

### Individual Commands

```bash
# Start only the server
pnpm dev:server

# Start only the client  
pnpm dev:client

# Build everything
pnpm build

# Production server
pnpm build:server
pnpm start:server
```

## 🎮 How to Use

1. **Enable Camera/Microphone**: Click "Enable Camera & Microphone" 
2. **Join a Room**: Enter a room ID (e.g., "room1") and click "Join Room"
3. **Invite Others**: Share the same room ID with others
4. **Video Chat**: Control your video/audio with the toggle buttons

## 📁 Project Structure

```
webRTC-sample/
├── packages/
│   ├── client/                 # React WebRTC client
│   │   ├── src/
│   │   │   ├── App.tsx        # Main React component with UI
│   │   │   ├── App.css        # Modern responsive styles
│   │   │   ├── pc.ts          # WebRTC client class
│   │   │   └── index.tsx      # React entry point
│   │   └── package.json
│   └── server/                 # WebRTC signaling server
│       ├── src/
│       │   └── server.ts      # Socket.IO signaling server
│       └── package.json
├── package.json               # Root package with scripts
├── pnpm-workspace.yaml       # Monorepo configuration
└── README.md
```

## 🔧 Technical Details

### Server (`packages/server/`)

**Tech Stack**: Node.js, Express, Socket.IO, TypeScript

**Key Features**:
- Room-based user management
- WebRTC signaling (offer/answer/ICE candidates)
- User connection state tracking
- CORS configured for local development

**Endpoints**:
- `GET /` - Server status
- `GET /health` - Health check with statistics
- WebSocket connection on same port for signaling

### Client (`packages/client/`)

**Tech Stack**: React 19, TypeScript, Socket.IO Client, Rsbuild

**Key Features**:
- `WebRTCClient` class handles all WebRTC logic
- React hooks for state management
- Responsive video grid layout
- Camera/microphone controls
- Real-time connection status

### WebRTC Flow

1. **User Registration**: Client connects to signaling server
2. **Room Joining**: User joins a named room
3. **Peer Discovery**: Server notifies about other users in room
4. **Offer/Answer**: WebRTC negotiation via signaling server
5. **ICE Exchange**: Network traversal candidates exchanged
6. **Direct Connection**: Peer-to-peer media streaming established

## 🛠️ Development

### Adding Features

The codebase is designed to be easily extensible:

- **Server**: Add new Socket.IO event handlers in `server.ts`
- **Client**: Extend `WebRTCClient` class or add React components

### Key Classes

**`WebRTCClient`** (`packages/client/src/pc.ts`):
- Manages WebRTC peer connections
- Handles signaling via Socket.IO
- Provides event callbacks for UI integration
- Supports multiple simultaneous connections

### Environment Configuration

For production, update the server URL in `packages/client/src/App.tsx`:

```typescript
const client = new WebRTCClient({
  serverUrl: "https://your-production-server.com"
});
```

## 📱 Browser Support

- Chrome/Edge 80+
- Firefox 75+
- Safari 14+

Requires HTTPS in production for camera/microphone access.

## 🔍 Troubleshooting

**Camera/Microphone Access Denied**:
- Ensure HTTPS in production
- Check browser permissions
- Try different browsers

**Connection Issues**:
- Check firewall settings
- Verify STUN server accessibility
- For corporate networks, may need TURN servers

**Poor Video Quality**:
- Adjust video constraints in `pc.ts`
- Consider bandwidth limitations
- Check network connectivity

## 📄 License

ISC License - See package.json

## 🤝 Contributing

This is a sample project designed for learning WebRTC concepts. Feel free to fork and experiment!

---

Built with ❤️ for learning WebRTC fundamentals
