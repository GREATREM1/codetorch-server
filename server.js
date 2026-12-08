const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });

console.log(`Multiplayer relay server running on port ${PORT}`);

wss.on('connection', (ws) => {
  ws.playerId = null;
  ws.roomId = null;

  ws.on('message', (rawMessage) => {
    let data;
    try {
      data = JSON.parse(rawMessage);
    } catch (e) {
      return;
    }

    // Save player and room info so we can clean up on disconnect
    if (data.id) ws.playerId = data.id;
    if (data.room) ws.roomId = data.room;

    // Handle ping checks directly from the server
    if (data.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', room: data.room }));
      return;
    }

    // Relay the message to all other connected clients in the same room
    wss.clients.forEach((client) => {
      if (client !== ws && client.readyState === WebSocket.OPEN && client.roomId === data.room) {
        client.send(JSON.stringify(data));
      }
    });
  });

  // Notify the room when a player closes their tab or disconnects
  ws.on('close', () => {
    if (ws.playerId && ws.roomId) {
      const leaveMsg = JSON.stringify({
        type: 'leave',
        room: ws.roomId,
        id: ws.playerId
      });
      wss.clients.forEach((client) => {
        if (client !== ws && client.readyState === WebSocket.OPEN && client.roomId === ws.roomId) {
          client.send(leaveMsg);
        }
      });
    }
  });
});
