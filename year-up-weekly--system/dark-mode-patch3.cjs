const fs = require('fs');
const path = require('path');

const mappings = [
  { search: /bg-\[#FAFAFA\](?! dark:bg-)/g, replace: 'bg-[#FAFAFA] dark:bg-gray-950' },
  { search: /bg-gray-50(?! dark:bg-)/g, replace: 'bg-gray-50 dark:bg-gray-900' }
];

function processDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      for (const { search, replace } of mappings) {
        content = content.replace(search, replace);
      }

      fs.writeFileSync(fullPath, content, 'utf8');
    }
  }
}

processDir(path.join(__dirname, 'src'));
console.log('Final missing dark mode classes added');
