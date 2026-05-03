export type FileType = 'file' | 'folder';

export type FileNode = {
  name: string;
  type: FileType;
  path: string;
  content?: string;
  proposedContent?: string;
  children?: FileNode[];
  // Reference to the native browser File object to allow lazy loading mapping.
  nativeFile?: File;
};

export type ChatRole = 'user' | 'ai' | 'system';

export type ChatMessage = {
  role: ChatRole;
  content: string;
  timestamp?: number;
};
