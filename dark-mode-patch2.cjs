const fs = require('fs');
const path = require('path');

const mappings = [
  { search: /bg-white(?! dark:bg-)/g, replace: 'bg-white dark:bg-gray-900' },
  { search: /bg-gray-50(?! dark:bg-)/g, replace: 'bg-gray-50 dark:bg-gray-800' },
  { search: /bg-gray-100(?! dark:bg-)/g, replace: 'bg-gray-100 dark:bg-gray-800' },
  { search: /bg-\[#F5F5F5\](?! dark:bg-)/g, replace: 'bg-[#F5F5F5] dark:bg-gray-800' },
  { search: /bg-\[#F8F9FA\](?! dark:bg-)/g, replace: 'bg-[#F8F9FA] dark:bg-gray-950' },
  { search: /bg-\[#F9FAFB\](?! dark:bg-)/g, replace: 'bg-[#F9FAFB] dark:bg-gray-950' },
  { search: /bg-\[#FFF4EB\](?! dark:bg-)/g, replace: 'bg-[#FFF4EB] dark:bg-[#E65C00]/20' },
  { search: /bg-\[#E65C00\]\/5(?! dark:bg-)/g, replace: 'bg-[#E65C00]/5 dark:bg-[#E65C00]/20' },
  { search: /bg-\[#E65C00\]\/10(?! dark:bg-)/g, replace: 'bg-[#E65C00]/10 dark:bg-[#E65C00]/20' },
  { search: /text-gray-900(?! dark:text-)/g, replace: 'text-gray-900 dark:text-white' },
  { search: /text-\[#0A0A0A\](?! dark:text-)/g, replace: 'text-[#0A0A0A] dark:text-white' },
  { search: /text-\[#1A1A1A\](?! dark:text-)/g, replace: 'text-[#1A1A1A] dark:text-gray-100' },
  { search: /text-gray-800(?! dark:text-)/g, replace: 'text-gray-800 dark:text-gray-200' },
  { search: /text-gray-700(?! dark:text-)/g, replace: 'text-gray-700 dark:text-gray-300' },
  { search: /text-gray-600(?! dark:text-)/g, replace: 'text-gray-600 dark:text-gray-300' },
  { search: /text-gray-500(?! dark:text-)/g, replace: 'text-gray-500 dark:text-gray-400' },
  { search: /text-gray-400(?! dark:text-)/g, replace: 'text-gray-400 dark:text-gray-500' },
  { search: /border-gray-100(?! dark:border-)/g, replace: 'border-gray-100 dark:border-gray-800' },
  { search: /border-gray-200(?! dark:border-)/g, replace: 'border-gray-200 dark:border-gray-700' },
  { search: /border-\[#E5E7EB\](?! dark:border-)/g, replace: 'border-[#E5E7EB] dark:border-gray-800' },
  { search: /border-gray-300(?! dark:border-)/g, replace: 'border-gray-300 dark:border-gray-700' },
  { search: /bg-white\/95(?! dark:bg-)/g, replace: 'bg-white/95 dark:bg-gray-900/95' },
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
console.log('Dark mode classes added globally without boundaries!');
