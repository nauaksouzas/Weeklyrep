const fs = require('fs');
const path = require('path');

function processDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      content = content.replace(/dark:bg-gray-[0-9]+ dark:bg-gray-[0-9]+/g, (match) => {
         return match.split(' ')[0];
      });
      content = content.replace(/dark:text-white dark:text-[a-z0-9-]+/g, 'dark:text-white');
      content = content.replace(/dark:text-gray-[0-9]+ dark:text-gray-[0-9]+/g, (match) => {
         return match.split(' ')[0];
      });
      content = content.replace(/dark:border-gray-[0-9]+ dark:border-gray-[0-9]+/g, (match) => {
         return match.split(' ')[0];
      });

      fs.writeFileSync(fullPath, content, 'utf8');
    }
  }
}

processDir(path.join(__dirname, 'src'));
console.log('Duplicates removed!');
