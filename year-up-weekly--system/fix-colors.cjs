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
      
      content = content.replace(/text-\[#6B7280\]/g, 'text-gray-600');
      content = content.replace(/text-\[#9CA3AF\]/g, 'text-gray-500');
      content = content.replace(/text-\[#FF7A00\]/g, 'text-[#CC5500]'); // darker orange text
      content = content.replace(/bg-\[#FF7A00\]/g, 'bg-[#E65C00]'); // darker bg
      content = content.replace(/border-\[#FF7A00\]/g, 'border-[#E65C00]');
      content = content.replace(/ring-\[#FF7A00\]/g, 'ring-[#E65C00]');
      // also replace the raw hex where it might be in strings/objects (e.g., charts)
      content = content.replace(/'#FF7A00'/g, "'#E65C00'");
      content = content.replace(/"#FF7A00"/g, '"#E65C00"');

      fs.writeFileSync(fullPath, content, 'utf8');
    }
  }
}

processDir(path.join(__dirname, 'src'));
console.log('Colors fixed!');
