require('dotenv').config();
const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const OBSWebSocket = require('obs-websocket-js').default;
const path = require('path');
const { execSync } = require('child_process');

const PORT = process.env.PORT || 3000;
const OBS_WS_PASSWORD = process.env.OBS_WS_PASSWORD || '';

// Resolve the Windows host IP from WSL
function getWindowsHostIP() {
  try {
    return execSync("ip route show default | awk '{print $3}'", { encoding: 'utf-8' }).trim();
  } catch {
    return 'localhost';
  }
}

const OBS_WS_URL = process.env.OBS_WS_URL || `ws://${getWindowsHostIP()}:4455`;

const app = express();
const server = http.createServer(app);

// Serve static files (HTML, SVG, etc.)
app.use(express.static(path.join(__dirname)));

// OBS connection state
const obs = new OBSWebSocket();
let obsConnected = false;

async function connectToOBS() {
  try {
    await obs.connect(OBS_WS_URL, OBS_WS_PASSWORD);
    obsConnected = true;
    console.log('Connected to OBS WebSocket');
    broadcastStatus();
  } catch (err) {
    obsConnected = false;
    console.error(`Failed to connect to OBS: ${err.message}`);
    // Retry in 5 seconds
    setTimeout(connectToOBS, 5000);
  }
}

obs.on('ConnectionClosed', () => {
  obsConnected = false;
  console.log('OBS connection closed. Reconnecting in 5s...');
  broadcastStatus();
  setTimeout(connectToOBS, 5000);
});

// WebSocket server for clients (browser pages)
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastStatus() {
  const msg = JSON.stringify({ type: 'status', connected: obsConnected });
  for (const client of wss.clients) {
    if (client.readyState === 1) { // WebSocket.OPEN
      client.send(msg);
    }
  }
}

wss.on('connection', (ws) => {
  console.log('Client connected');

  // Send current OBS status immediately
  ws.send(JSON.stringify({ type: 'status', connected: obsConnected }));

  ws.on('message', async (data) => {
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      return;
    }

    if (msg.type === 'addChapter') {
      if (!obsConnected) {
        ws.send(JSON.stringify({ type: 'error', message: 'Not connected to OBS' }));
        return;
      }

      try {
        await obs.call('CallVendorRequest', {
          vendorName: 'streamup-chapter-manager',
          requestType: 'setChapterMarker',
          requestData: {
            chapterName: msg.chapterName,
            chapterSource: 'Chapter Marker Button'
          }
        });

        if (msg.annotationText) {
          await obs.call('CallVendorRequest', {
            vendorName: 'streamup-chapter-manager',
            requestType: 'setAnnotation',
            requestData: {
              annotationText: msg.annotationText,
              annotationSource: 'Chapter Marker Button'
            }
          });
        }

        ws.send(JSON.stringify({ type: 'success' }));
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', message: err.message }));
      }
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
  });
});

// Start
server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`OBS WebSocket target: ${OBS_WS_URL}`);
  connectToOBS();
});
