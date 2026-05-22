const fs = require('fs');
const path = require('path');

const mappings = [
  { search: /\bbg-white\b(?! dark:bg-)/g, replace: 'bg-white dark:bg-gray-900' },
  { search: /\bbg-gray-50\b(?! dark:bg-)/g, replace: 'bg-gray-50 dark:bg-gray-800' },
  { search: /\bbg-gray-100\b(?! dark:bg-)/g, replace: 'bg-gray-100 dark:bg-gray-800' },
  { search: /\bbg-\[#F5F5F5\]\b(?! dark:bg-)/g, replace: 'bg-[#F5F5F5] dark:bg-gray-800' },
  { search: /\bbg-\[#F8F9FA\]\b(?! dark:bg-)/g, replace: 'bg-[#F8F9FA] dark:bg-gray-950' },
  { search: /\bbg-\[#F9FAFB\]\b(?! dark:bg-)/g, replace: 'bg-[#F9FAFB] dark:bg-gray-950' },
  { search: /\btext-gray-900\b(?! dark:text-)/g, replace: 'text-gray-900 dark:text-white' },
  { search: /\btext-\[#0A0A0A\]\b(?! dark:text-)/g, replace: 'text-[#0A0A0A] dark:text-white' },
  { search: /\btext-[#1A1A1A]\b(?! dark:text-)/g, replace: 'text-[#1A1A1A] dark:text-gray-100' },
  { search: /\btext-gray-800\b(?! dark:text-)/g, replace: 'text-gray-800 dark:text-gray-200' },
  { search: /\btext-gray-700\b(?! dark:text-)/g, replace: 'text-gray-700 dark:text-gray-300' },
  { search: /\btext-gray-600\b(?! dark:text-)/g, replace: 'text-gray-600 dark:text-gray-300' },
  { search: /\btext-gray-500\b(?! dark:text-)/g, replace: 'text-gray-500 dark:text-gray-400' },
  { search: /\btext-gray-400\b(?! dark:text-)/g, replace: 'text-gray-400 dark:text-gray-500' },
  { search: /\bborder-gray-100\b(?! dark:border-)/g, replace: 'border-gray-100 dark:border-gray-800' },
  { search: /\bborder-gray-200\b(?! dark:border-)/g, replace: 'border-gray-200 dark:border-gray-700' },
  { search: /\bborder-\[#E5E7EB\]\b(?! dark:border-)/g, replace: 'border-[#E5E7EB] dark:border-gray-800' },
  { search: /\bborder-gray-300\b(?! dark:border-)/g, replace: 'border-gray-300 dark:border-gray-700' },
  { search: /\bbg-white\/95\b(?! dark:bg-)/g, replace: 'bg-white/95 dark:bg-gray-900/95' }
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
console.log('Dark mode classes added globally!');
