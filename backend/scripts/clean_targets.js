const fs = require('fs');
const path = require('path');
const targetPath = path.join(__dirname, '../data/targets.json');
fs.writeFileSync(targetPath, '[]', { encoding: 'utf8' });
console.log('targets.json cleaned');
