import { spawn } from 'node:child_process';

const workspaceCommands = ['backend', 'frontend'];
const children = workspaceCommands.map((workspace) => {
  console.log(`Starting ${workspace} development server...`);
  const command = process.platform === 'win32' ? 'cmd.exe' : 'npm';
  const args = process.platform === 'win32'
    ? ['/d', '/s', '/c', `npm run dev --workspace ${workspace}`]
    : ['run', 'dev', '--workspace', workspace];
  return spawn(command, args, { stdio: 'inherit' });
});

let stopping = false;
function stopAll(exitCode = 0) {
  if (stopping) return;
  stopping = true;

  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue;
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }

  process.exitCode = exitCode;
}

for (const child of children) {
  child.on('error', (error) => {
    console.error('Could not start a development server:', error.message);
    stopAll(1);
  });
  child.on('exit', (code) => {
    if (!stopping) stopAll(code ?? 1);
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
