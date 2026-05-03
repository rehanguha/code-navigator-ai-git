import { FileCode, FileText, FileJson, Image, Box } from 'lucide-react';

export const getFileIcon = (name: string) => {
  const n = name.toLowerCase();
  if (n.endsWith('.tsx') || n.endsWith('.ts') || n.endsWith('.jsx') || n.endsWith('.js')) return FileCode;
  if (n.endsWith('.json')) return FileJson;
  if (n.endsWith('.png') || n.endsWith('.jpg') || n.endsWith('.svg')) return Image;
  if (n.endsWith('.md') || n.endsWith('.css') || n.endsWith('.html') || n.endsWith('.txt')) return FileText;
  
  return Box; // Generic fallback
};
