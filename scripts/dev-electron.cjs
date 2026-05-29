const { spawn } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');

const vite = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1'], {
  cwd: root,
  stdio: 'inherit',
  shell: false,
});

const electron = spawn(process.execPath, [path.join(root, 'node_modules/electron/cli.js'), '.'], {
  cwd: root,
  stdio: 'inherit',
  shell: false,
  env: {
    ...process.env,
    VITE_DEV_SERVER_URL: 'http://127.0.0.1:5173',
  },
});

const shutdown = () => {
  vite.kill();
  electron.kill();
};

electron.on('exit', shutdown);
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
