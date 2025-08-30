async function main() {
  const peerConnection = new RTCPeerConnection();

  // Add media
  peerConnection.addTrack(audioTrack);
  peerConnection.addTrack(videoTrack);

  // Generate offer
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);

  // Send offer SDP to remote peer via your signaling server
  signaling.send("offer", offer.sdp);

  // Handle incoming tracks
  peerConnection.ontrack = (event) => {
    console.log("Received remote track!");
    remoteVideo.srcObject = event.streams[0];
  };

  // ICE candidate handling
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      console.log("New ICE candidate:", event.candidate);
      // Send to other peer via signaling
      sendToSignalingServer({
        type: "ice-candidate",
        candidate: event.candidate,
      });
    }
  };

  // Monitor connection state
  peerConnection.onconnectionstatechange = () => {
    console.log("Connection state:", peerConnection.connectionState);
  };
}
