const path = require('node:path');
const { spawn } = require('node:child_process');
const child = spawn(process.execPath, [path.join(__dirname, 'signin-server.cjs')], {
  stdio: 'inherit',
  env: { ...process.env, NODE_PATH: path.join(__dirname, 'node_modules') },
});
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = code ?? 1; });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
