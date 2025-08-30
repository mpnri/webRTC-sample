import { io, Socket } from 'socket.io-client';

export interface WebRTCConfig {
  serverUrl: string;
  iceServers?: RTCIceServer[];
}

export interface PeerConnection {
  userId: string;
  connection: RTCPeerConnection;
  localStream?: MediaStream;
  remoteStream?: MediaStream;
}

export class WebRTCClient {
  private socket: Socket;
  private localUserId: string;
  private currentRoomId?: string;
  private localStream?: MediaStream;
  private peerConnections = new Map<string, PeerConnection>();
  private config: RTCConfiguration;

  // Event callbacks
  public onLocalStreamReady?: (stream: MediaStream) => void;
  public onRemoteStreamReady?: (userId: string, stream: MediaStream) => void;
  public onRemoteStreamRemoved?: (userId: string) => void;
  public onUserJoined?: (userId: string) => void;
  public onUserLeft?: (userId: string) => void;
  public onRoomJoined?: (roomId: string, otherUsers: string[]) => void;
  public onError?: (error: string) => void;

  constructor(config: WebRTCConfig) {
    this.localUserId = `user_${Math.random().toString(36).substr(2, 9)}`;
    this.socket = io(config.serverUrl);
    this.config = {
      iceServers: config.iceServers || [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };

    this.setupSocketListeners();
  }

  private setupSocketListeners(): void {
    this.socket.on('connect', () => {
      console.log('Connected to signaling server');
      this.socket.emit('register', this.localUserId);
    });

    this.socket.on('registered', (data: { userId: string; socketId: string }) => {
      console.log('Registered with server:', data);
    });

    this.socket.on('room-joined', (data: { roomId: string; otherUsers: string[] }) => {
      console.log('Joined room:', data);
      this.currentRoomId = data.roomId;
      this.onRoomJoined?.(data.roomId, data.otherUsers);
      
      // Create offers for existing users
      data.otherUsers.forEach(userId => {
        this.createPeerConnection(userId, true);
      });
    });

    this.socket.on('user-joined', (data: { userId: string }) => {
      console.log('User joined:', data.userId);
      this.onUserJoined?.(data.userId);
      this.createPeerConnection(data.userId, false);
    });

    this.socket.on('user-left', (data: { userId: string }) => {
      console.log('User left:', data.userId);
      this.removePeerConnection(data.userId);
      this.onUserLeft?.(data.userId);
    });

    this.socket.on('offer', async (data: { offer: RTCSessionDescriptionInit; fromUserId: string }) => {
      console.log('Received offer from:', data.fromUserId);
      await this.handleOffer(data.fromUserId, data.offer);
    });

    this.socket.on('answer', async (data: { answer: RTCSessionDescriptionInit; fromUserId: string }) => {
      console.log('Received answer from:', data.fromUserId);
      await this.handleAnswer(data.fromUserId, data.answer);
    });

    this.socket.on('ice-candidate', async (data: { candidate: RTCIceCandidateInit; fromUserId: string }) => {
      await this.handleIceCandidate(data.fromUserId, data.candidate);
    });

    this.socket.on('connect_error', (error: Error) => {
      console.error('Socket connection error:', error);
      this.onError?.('Failed to connect to signaling server');
    });
  }

  async initializeLocalStream(constraints: MediaStreamConstraints = { video: true, audio: true }): Promise<MediaStream> {
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.onLocalStreamReady?.(this.localStream);
      return this.localStream;
    } catch (error) {
      console.error('Error accessing media devices:', error);
      this.onError?.('Failed to access camera/microphone');
      throw error;
    }
  }

  joinRoom(roomId: string): void {
    this.socket.emit('join-room', { userId: this.localUserId, roomId });
  }

  private createPeerConnection(userId: string, shouldCreateOffer: boolean): void {
    const pc = new RTCPeerConnection(this.config);
    
    // Add local stream tracks
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream!);
      });
    }

    // Handle remote stream
    pc.ontrack = (event) => {
      console.log('Received remote track from:', userId);
      const remoteStream = event.streams[0];
      const peerConn = this.peerConnections.get(userId);
      if (peerConn) {
        peerConn.remoteStream = remoteStream;
        this.onRemoteStreamReady?.(userId, remoteStream);
      }
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('ice-candidate', {
          candidate: event.candidate.toJSON(),
          targetUserId: userId,
          fromUserId: this.localUserId
        });
      }
    };

    // Handle connection state changes
    pc.onconnectionstatechange = () => {
      console.log(`Connection state with ${userId}:`, pc.connectionState);
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        this.removePeerConnection(userId);
      }
    };

    const peerConnection: PeerConnection = {
      userId,
      connection: pc,
      localStream: this.localStream
    };

    this.peerConnections.set(userId, peerConnection);

    if (shouldCreateOffer) {
      this.createOffer(userId);
    }
  }

  private async createOffer(userId: string): Promise<void> {
    const peerConn = this.peerConnections.get(userId);
    if (!peerConn) return;

    try {
      const offer = await peerConn.connection.createOffer();
      await peerConn.connection.setLocalDescription(offer);
      
      this.socket.emit('offer', {
        offer: offer,
        targetUserId: userId,
        fromUserId: this.localUserId
      });
    } catch (error) {
      console.error('Error creating offer:', error);
      this.onError?.('Failed to create offer');
    }
  }

  private async handleOffer(fromUserId: string, offer: RTCSessionDescriptionInit): Promise<void> {
    let peerConn = this.peerConnections.get(fromUserId);
    
    if (!peerConn) {
      this.createPeerConnection(fromUserId, false);
      peerConn = this.peerConnections.get(fromUserId);
    }

    if (!peerConn) return;

    try {
      await peerConn.connection.setRemoteDescription(offer);
      const answer = await peerConn.connection.createAnswer();
      await peerConn.connection.setLocalDescription(answer);
      
      this.socket.emit('answer', {
        answer: answer,
        targetUserId: fromUserId,
        fromUserId: this.localUserId
      });
    } catch (error) {
      console.error('Error handling offer:', error);
      this.onError?.('Failed to handle offer');
    }
  }

  private async handleAnswer(fromUserId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    const peerConn = this.peerConnections.get(fromUserId);
    if (!peerConn) return;

    try {
      await peerConn.connection.setRemoteDescription(answer);
    } catch (error) {
      console.error('Error handling answer:', error);
      this.onError?.('Failed to handle answer');
    }
  }

  private async handleIceCandidate(fromUserId: string, candidateInit: RTCIceCandidateInit): Promise<void> {
    const peerConn = this.peerConnections.get(fromUserId);
    if (!peerConn) return;

    try {
      const candidate = new RTCIceCandidate(candidateInit);
      await peerConn.connection.addIceCandidate(candidate);
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  }

  private removePeerConnection(userId: string): void {
    const peerConn = this.peerConnections.get(userId);
    if (peerConn) {
      peerConn.connection.close();
      this.peerConnections.delete(userId);
      this.onRemoteStreamRemoved?.(userId);
    }
  }

  toggleVideo(enabled: boolean): void {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach(track => {
        track.enabled = enabled;
      });
    }
  }

  toggleAudio(enabled: boolean): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach(track => {
        track.enabled = enabled;
      });
    }
  }

  disconnect(): void {
    // Clean up all peer connections
    this.peerConnections.forEach((peerConn) => {
      peerConn.connection.close();
    });
    this.peerConnections.clear();

    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
    }

    // Disconnect socket
    this.socket.disconnect();
  }

  get userId(): string {
    return this.localUserId;
  }

  get roomId(): string | undefined {
    return this.currentRoomId;
  }

  get connectedUsers(): string[] {
    return Array.from(this.peerConnections.keys());
  }
}
