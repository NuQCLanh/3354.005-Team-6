const path = require('node:path');
process.chdir(path.resolve(__dirname, '../..'));
require('jest').run(['--projects', path.join(__dirname, 'jest.config.cjs'), '--runInBand', ...process.argv.slice(2)]);
