require('dotenv').config();
const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const OBSWebSocket = require('obs-websocket-js').default;
const path = require('path');
const fs = require('fs');

const PORT = process.env.PORT || 3000;
const OBS_WS_PASSWORD = process.env.OBS_WS_PASSWORD || '';

// Detect Windows host IP when running inside WSL; fall back to localhost on native OS
function getWindowsHostIP() {
  try {
    const { execSync } = require('child_process');
    return execSync("ip route show default | awk '{print $3}'", { encoding: 'utf8' }).trim();
  } catch {
    return 'localhost';
  }
}

const OBS_WS_URL = process.env.OBS_WS_URL || `ws://${getWindowsHostIP()}:4455`;
const DATA_DIR = path.join(__dirname, 'data');

fs.mkdirSync(DATA_DIR, { recursive: true });

function msToHMS(ms) {
  const s = Math.floor(Number(ms) / 1000);
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function getObsTimestamp(obs) {
  try {
    const rec = await obs.call('GetRecordStatus');
    if (rec.outputActive) return msToHMS(rec.outputDuration);
    const str = await obs.call('GetStreamStatus');
    if (str.outputActive) return msToHMS(str.outputDuration);
  } catch {
    // ignore - leave NA
  }
  return 'NA';
}

function appendCsvRow(groupId, speaker, uuid, userTime, timestamp, text) {
  const file = path.join(DATA_DIR, `${uuid}.csv`);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, 'group_id,speaker,uuid,timestamp_user,timestamp,text\n');
  }
  const row = [groupId, speaker, uuid, userTime, timestamp, text].map(csvEscape).join(',') + '\n';
  fs.appendFileSync(file, row);
}

const app = express();
const server = http.createServer(app);

app.use(express.static(path.join(__dirname)));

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
    setTimeout(connectToOBS, 5000);
  }
}

obs.on('ConnectionClosed', () => {
  obsConnected = false;
  console.log('OBS connection closed. Reconnecting in 5s...');
  broadcastStatus();
  setTimeout(connectToOBS, 5000);
});

const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastStatus() {
  const msg = JSON.stringify({ type: 'status', connected: obsConnected });
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(msg);
    }
  }
}

wss.on('connection', (ws) => {
  console.log('Client connected');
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
        const obsTime = await getObsTimestamp(obs);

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

        appendCsvRow(msg.groupId, msg.speaker, msg.uuid, msg.userTime, obsTime, msg.annotationText || '');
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

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`OBS WebSocket target: ${OBS_WS_URL}`);
  connectToOBS();
});
