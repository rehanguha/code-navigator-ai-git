import type { ChatMessage, FileNode } from '../types';

/**
 * Mock API Facade layer representing the internal endpoints. 
 * Swap these out with actual fetch() or Axios POST bindings to the FastAPI LLM application.
 */

export const apiService = {
  /**
   * Dispatches a user query to the AI Backend given the focused context string contextually
   */
  async chatWithAgent(query: string, activeContextPath?: string): Promise<ChatMessage> {
    console.log(`[API MOCK] Routing to /api/chat. Query: ${query}. Context: ${activeContextPath}`);
    
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          role: 'ai',
          content: `I am analyzing your codebase structure. For context, you are focused on \`${activeContextPath || 'No File'}\`. How else can I assist?`,
          timestamp: Date.now()
        });
      }, 800);
    });
  },

  /**
   * Lazily fetches file content from the filesystem or backend index seamlessly.
   */
  async getFileContent(node: FileNode): Promise<string> {
    return new Promise((resolve, reject) => {
      if (node.nativeFile) {
        // Local File reference simulation for POC
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string || '');
        reader.onerror = () => reject('File read failed');
        reader.readAsText(node.nativeFile);
      } else {
        // Backend DB retrieval representation
        resolve('// Placeholder content retrieved from backend \n');
      }
    });
  }
};
