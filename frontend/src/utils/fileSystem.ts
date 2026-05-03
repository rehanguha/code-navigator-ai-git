import type { FileNode } from '../types';
import { isBannedPath } from './sanitizer';

/**
 * Builds a virtual filesystem tree dynamically from dropped/selected Local Files.
 * It does NOT read contents synchronously to avoid heavy memory allocation, adhering to lazy loading patterns.
 */
export const buildVirtualTree = (files: FileList): FileNode => {
  const root: FileNode = { name: 'codebase_repo', path: 'codebase_repo', type: 'folder', children: [] };

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    
    // Sanitize: skip banned paths (node_modules, .git, binaries, lock files, etc.)
    const relativePath = file.webkitRelativePath || file.name;
    if (isBannedPath(relativePath)) continue;
    
    // When using webkitdirectory, paths look like "my-project/src/App.tsx".
    // Slice off the first segment (root folder name) so files sit directly under our root node.
    const pathParts = file.webkitRelativePath 
      ? file.webkitRelativePath.split('/').slice(1)  // skip the uploaded root folder name
      : [file.name];

    // Skip empty results (e.g. if file was directly at the root)
    if (pathParts.length === 0 || !pathParts[0]) continue;

    let currentLevel = root.children!;
    let currentPath = 'codebase_repo';

    for (let j = 0; j < pathParts.length; j++) {
      const part = pathParts[j];
      if (!part) continue;

      currentPath += `/${part}`;
      let existingNode = currentLevel.find(n => n.name === part);

      if (j === pathParts.length - 1) {
        // Leaf node representing file definition without loading actual bytes natively!
        if (!existingNode) {
          existingNode = { 
            name: part, 
            path: currentPath, 
            type: 'file',
            nativeFile: file // Keep file reference for delayed asynchronous fetching!
          };
          currentLevel.push(existingNode);
        }
      } else {
        // Parent folder mapping 
        if (!existingNode) {
          existingNode = { name: part, path: currentPath, type: 'folder', children: [] };
          currentLevel.push(existingNode);
        }
        currentLevel = existingNode.children!;
      }
    }
  }
  
  return root;
};
