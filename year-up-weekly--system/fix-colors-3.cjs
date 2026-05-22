const fs = require('fs');
const path = require('path');

const mappings = [
  { search: /bg-\[#E65C00\]/g, replace: 'bg-brand-orange-500' },
  { search: /text-\[#E65C00\]/g, replace: 'text-brand-orange-500' },
  { search: /border-\[#E65C00\]/g, replace: 'border-brand-orange-500' },
  { search: /ring-\[#E65C00\]/g, replace: 'ring-brand-orange-500' },
  { search: /fill-\[#E65C00\]/g, replace: 'fill-brand-orange-500' },
  { search: /shadow-\[.*?E65C00.*?\]/g, replace: 'shadow-md shadow-brand-orange-500/20' }, // Approximation for weird shadows

  { search: /bg-\[#CC5500\]/g, replace: 'bg-brand-orange-600' },
  { search: /text-\[#CC5500\]/g, replace: 'text-brand-orange-600' },
  { search: /border-\[#CC5500\]/g, replace: 'border-brand-orange-600' },
  { search: /ring-\[#CC5500\]/g, replace: 'ring-brand-orange-600' },

  { search: /bg-\[#FFF4EB\]/g, replace: 'bg-brand-orange-50' },
  { search: /text-\[#FFF4EB\]/g, replace: 'text-brand-orange-50' },
  { search: /border-\[#FFF4EB\]/g, replace: 'border-brand-orange-50' },

  { search: /bg-\[#FFE4CC\]/g, replace: 'bg-brand-orange-100' },
  { search: /text-\[#FFE4CC\]/g, replace: 'text-brand-orange-100' },
  { search: /border-\[#FFE4CC\]/g, replace: 'border-brand-orange-100' },

  { search: /hover:bg-\[#E66D00\]/g, replace: 'hover:bg-brand-orange-400' },
  { search: /hover:bg-\[#CC5500\]/g, replace: 'hover:bg-brand-orange-600' },
];

function processDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      
      let initialContent = content;
      
      for (const { search, replace } of mappings) {
        content = content.replace(search, replace);
      }

      if (initialContent !== content) {
        fs.writeFileSync(fullPath, content, 'utf8');
      }
    }
  }
}

processDir(path.join(__dirname, 'src'));
console.log('Colors standardized!');
