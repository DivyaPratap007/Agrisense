const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const cwd = __dirname;
const python = path.join(cwd, '.venv', 'Scripts', 'python.exe');
const out = fs.openSync(path.join(cwd, 'backend-node-launch.log'), 'a');
const child = spawn(python, ['-m', 'uvicorn', 'main:app', '--host', '0.0.0.0', '--port', '8000'], {
  cwd,
  detached: false,
  env: { ...process.env, DATABASE_URL: 'sqlite:///./agrisense_dev.db' },
  stdio: ['ignore', out, out],
});

child.on('exit', (code) => {
  fs.writeSync(out, `\nbackend exited with code ${code}\n`);
  process.exit(code || 0);
});

setInterval(() => {}, 60_000);
