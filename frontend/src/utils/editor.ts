export const getLanguageFromFilename = (filename: string): string => {
  const n = filename.toLowerCase();
  if (n.endsWith('.ts') || n.endsWith('.tsx')) return 'typescript';
  if (n.endsWith('.js') || n.endsWith('.jsx')) return 'javascript';
  if (n.endsWith('.json')) return 'json';
  if (n.endsWith('.css')) return 'css';
  if (n.endsWith('.html')) return 'html';
  if (n.endsWith('.md')) return 'markdown';
  if (n.endsWith('.py')) return 'python';
  if (n.endsWith('.java')) return 'java';
  if (n.endsWith('.go')) return 'go';
  if (n.endsWith('.rs')) return 'rust';
  
  return 'plaintext';
};
