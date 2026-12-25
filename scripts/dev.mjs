import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const BACKEND_DIR = path.join(ROOT, 'backend');

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(600);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
    socket.connect(port, host);
  });
}

function findPythonWithUvicorn() {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const candidates = [
    path.join(localAppData, 'Python', 'pythoncore-3.14-64', 'python.exe'),
    path.join(localAppData, 'Python', 'pythoncore-3.13-64', 'python.exe'),
    path.join(localAppData, 'Python', 'pythoncore-3.12-64', 'python.exe'),
    path.join(BACKEND_DIR, '.venv', 'Scripts', 'python.exe'),
    path.join(BACKEND_DIR, '.venv', 'bin', 'python'),
    'python',
    'python3',
  ];

  for (const cmd of candidates) {
    if (cmd.includes(path.sep) && !fs.existsSync(cmd)) continue;
    try {
      const check = spawnSync(
        cmd,
        [
          '-c',
          "import importlib.util, sys; sys.exit(0 if all(importlib.util.find_spec(m) for m in ('fastapi','uvicorn','transformers')) else 1)",
        ],
        {
          stdio: 'ignore',
          timeout: 5000,
        }
      );
      if (check.status === 0) return cmd;
    } catch {
      // try next candidate
    }
  }
  return null;
}

const children = [];
let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    try {
      child.kill();
    } catch {
      // ignore kill error
    }
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

async function main() {
  const alreadyRunning = await isPortOpen(8000);
  if (!alreadyRunning) {
    const pythonExe = findPythonWithUvicorn();
    if (pythonExe) {
      console.log(`[dev] Starting Emotion AI FastAPI backend using ${pythonExe}...`);
      const backend = spawn(
        pythonExe,
        ['-m', 'uvicorn', 'main:app', '--app-dir', BACKEND_DIR, '--host', '127.0.0.1', '--port', '8000'],
        { stdio: 'inherit' }
      );
      backend.on('exit', (code) => {
        if (!shuttingDown && code !== 0) {
          console.warn(`[dev] Emotion AI backend exited with code ${code}.`);
        }
      });
      children.push(backend);
    } else {
      console.warn(
        '[dev] Python FastAPI/Transformers environment not found on PATH. Start backend/main.py manually for local AI Emotion Analysis.'
      );
    }
  } else {
    console.log('[dev] Emotion AI backend already running on http://127.0.0.1:8000.');
  }

  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const vite = spawn(process.execPath, [viteBin, ...process.argv.slice(2)], {
    stdio: 'inherit',
  });
  children.push(vite);

  vite.on('exit', (code) => {
    shutdown(code ?? 0);
  });
}

main();
