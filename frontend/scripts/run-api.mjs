/**
 * Start FastAPI from ../backend using that folder's .venv Python (Windows + Unix).
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..', '..', 'backend');
const py =
  process.platform === 'win32'
    ? path.join(backendRoot, '.venv', 'Scripts', 'python.exe')
    : path.join(backendRoot, '.venv', 'bin', 'python');

const args = [
  '-m',
  'uvicorn',
  'app.main:app',
  '--reload',
  '--host',
  '127.0.0.1',
  '--port',
  '5055',
];

const child = spawn(py, args, {
  cwd: backendRoot,
  stdio: 'inherit',
  shell: false,
  env: { ...process.env },
});

child.on('exit', (code) => process.exit(code ?? 0));
