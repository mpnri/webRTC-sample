import { useEffect, useRef, useState, useCallback } from "react";
import { WebRTCClient } from "./pc";
import "./App.css";

interface RemoteUser {
  userId: string;
  stream: MediaStream;
}

const App = () => {
  const [webrtcClient, setWebrtcClient] = useState<WebRTCClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [roomId, setRoomId] = useState("room1");
  const [joinedRoom, setJoinedRoom] = useState<string | undefined>();
  const [remoteUsers, setRemoteUsers] = useState<RemoteUser[]>([]);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("Not connected");

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  const initializeWebRTC = useCallback(async () => {
    if (webrtcClient) return;

    try {
      setStatus("Initializing WebRTC...");
      setError(null);

      const client = new WebRTCClient({
        serverUrl: "http://localhost:3001"
      });

      // Set up event handlers
      client.onLocalStreamReady = (stream: MediaStream) => {
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setStatus("Camera and microphone ready");
      };

      client.onRemoteStreamReady = (userId: string, stream: MediaStream) => {
        setRemoteUsers(prev => {
          const updated = prev.filter(user => user.userId !== userId);
          return [...updated, { userId, stream }];
        });
        setStatus(`Connected to ${userId}`);
      };

      client.onRemoteStreamRemoved = (userId: string) => {
        setRemoteUsers(prev => prev.filter(user => user.userId !== userId));
        setStatus(`${userId} disconnected`);
      };

      client.onUserJoined = (userId: string) => {
        setStatus(`${userId} joined the room`);
      };

      client.onUserLeft = (userId: string) => {
        setStatus(`${userId} left the room`);
      };

      client.onRoomJoined = (roomId: string, otherUsers: string[]) => {
        setJoinedRoom(roomId);
        setIsConnected(true);
        setStatus(`Joined room ${roomId} with ${otherUsers.length} users`);
      };

      client.onError = (errorMsg: string) => {
        setError(errorMsg);
        setStatus(`Error: ${errorMsg}`);
      };

      // Initialize local stream
      await client.initializeLocalStream();
      setWebrtcClient(client);
      setStatus("Ready to join room");

    } catch (err) {
      console.error("Failed to initialize WebRTC:", err);
      setError("Failed to access camera/microphone. Please check permissions.");
      setStatus("Failed to initialize");
    }
  }, [webrtcClient]);

  const joinRoom = useCallback(() => {
    if (webrtcClient && roomId.trim()) {
      setStatus(`Joining room ${roomId}...`);
      webrtcClient.joinRoom(roomId.trim());
    }
  }, [webrtcClient, roomId]);

  const leaveRoom = useCallback(() => {
    if (webrtcClient) {
      webrtcClient.disconnect();
      setWebrtcClient(null);
      setIsConnected(false);
      setJoinedRoom(undefined);
      setRemoteUsers([]);
      setStatus("Disconnected");
    }
  }, [webrtcClient]);

  const toggleVideo = useCallback(() => {
    if (webrtcClient) {
      const newState = !isVideoEnabled;
      webrtcClient.toggleVideo(newState);
      setIsVideoEnabled(newState);
      setStatus(newState ? "Video enabled" : "Video disabled");
    }
  }, [webrtcClient, isVideoEnabled]);

  const toggleAudio = useCallback(() => {
    if (webrtcClient) {
      const newState = !isAudioEnabled;
      webrtcClient.toggleAudio(newState);
      setIsAudioEnabled(newState);
      setStatus(newState ? "Audio enabled" : "Audio disabled");
    }
  }, [webrtcClient, isAudioEnabled]);

  // Effect to assign video elements to remote streams
  useEffect(() => {
    remoteUsers.forEach(user => {
      const videoElement = remoteVideoRefs.current.get(user.userId);
      if (videoElement && videoElement.srcObject !== user.stream) {
        videoElement.srcObject = user.stream;
      }
    });
  }, [remoteUsers]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>🎥 WebRTC Video Chat</h1>
        <div className="status">
          Status: <span className={error ? "error" : "normal"}>{status}</span>
        </div>
        {error && <div className="error-message">{error}</div>}
      </header>

      <main className="app-main">
        {!webrtcClient ? (
          <div className="connect-section">
            <h2>Initialize Video Chat</h2>
            <p>Click below to enable your camera and microphone</p>
            <button type="button" onClick={initializeWebRTC} className="btn btn-primary">
              🎥 Enable Camera & Microphone
            </button>
          </div>
        ) : !isConnected ? (
          <div className="room-section">
            <h2>Join a Room</h2>
            <div className="room-controls">
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="Enter room ID"
                className="room-input"
              />
              <button type="button" onClick={joinRoom} className="btn btn-primary">
                Join Room
              </button>
            </div>
          </div>
        ) : null}

        {isConnected && (
          <div className="video-section">
            <div className="video-header">
              <h2>Room: {joinedRoom}</h2>
              <div className="controls">
                <button
                  type="button"
                  onClick={toggleVideo}
                  className={`btn ${isVideoEnabled ? "btn-success" : "btn-danger"}`}
                >
                  {isVideoEnabled ? "📹" : "📷"} Video
                </button>
                <button
                  type="button"
                  onClick={toggleAudio}
                  className={`btn ${isAudioEnabled ? "btn-success" : "btn-danger"}`}
                >
                  {isAudioEnabled ? "🎤" : "🔇"} Audio
                </button>
                <button type="button" onClick={leaveRoom} className="btn btn-secondary">
                  Leave Room
                </button>
              </div>
            </div>

            <div className="video-grid">
              <div className="video-container local">
                                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="video-element"
                    aria-label="Local video stream"
                  >
                    <track kind="captions" />
                  </video>
                <div className="video-label">You (Local)</div>
              </div>

              {remoteUsers.map(user => (
                <div key={user.userId} className="video-container remote">
                  <video
                    ref={(el) => {
                      if (el) {
                        remoteVideoRefs.current.set(user.userId, el);
                      } else {
                        remoteVideoRefs.current.delete(user.userId);
                      }
                    }}
                    autoPlay
                    playsInline
                    className="video-element"
                    aria-label={`Remote video stream from ${user.userId}`}
                  >
                    <track kind="captions" />
                  </video>
                  <div className="video-label">{user.userId}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
