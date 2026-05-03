import type { ChatMessage } from '../types';
import type {
  UploadResponse,
  InlineCommentResponse,
  LLDResponse,
  TechDebtResponse,
  ResetChatResponse,
  StatusResponse,
} from '../types/api';

const VITE_API_URL = import.meta.env.VITE_API_URL as string | undefined;
const API_BASE = (VITE_API_URL && VITE_API_URL.trim() !== '') ? VITE_API_URL.replace(/\/$/, '') : '/api';

async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.text().catch(() => response.statusText);
    throw new Error(`API Error (${response.status}): ${error}`);
  }

  return response.json();
}

export const apiService = {
  async healthCheck(): Promise<StatusResponse> {
    return fetchApi<StatusResponse>('/status');
  },

  async uploadCodebase(file: File): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(`${API_BASE}/upload`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const error = await response.text().catch(() => response.statusText);
      throw new Error(`Upload failed (${response.status}): ${error}`);
    }

    return response.json();
  },

  async inlineComment(repoName: string): Promise<InlineCommentResponse> {
    return fetchApi<InlineCommentResponse>('/inlineComment', {
      method: 'POST',
      body: JSON.stringify({ input_repo: repoName }),
    });
  },

  async buildLLD(repoName: string): Promise<LLDResponse> {
    return fetchApi<LLDResponse>('/buildLLD', {
      method: 'POST',
      body: JSON.stringify({ input_repo: repoName }),
    });
  },

  async techDebtAnalyzer(repoName: string): Promise<TechDebtResponse> {
    return fetchApi<TechDebtResponse>('/techdebtAnalyzer', {
      method: 'POST',
      body: JSON.stringify({ input_repo: repoName }),
    });
  },

  streamChat(
    repoName: string,
    sessionId: string,
    query: string,
    mode: string,
    onChunk: (chunk: string) => void,
    onComplete: () => void,
    onError: (error: string) => void
  ): AbortController {
    const controller = new AbortController();

    fetch(`${API_BASE}/chat/codesearch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo_name: repoName,
        session_id: sessionId,
        query,
        mode,
      }),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok || !response.body) {
          const errorText = await response.text().catch(() => response.statusText);
          onError(`Chat failed (${response.status}): ${errorText}`);
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const text = decoder.decode(value, { stream: true });
            onChunk(text);
          }
          onComplete();
        } catch (err) {
          if (err instanceof Error && err.name !== 'AbortError') {
            onError(err.message);
          }
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          onError(err.message);
        }
      });

    return controller;
  },

  async resetChat(sessionId: string): Promise<ResetChatResponse> {
    return fetchApi<ResetChatResponse>('/chat/reset', {
      method: 'POST',
      body: JSON.stringify({ session_id: sessionId }),
    });
  },

  async chatWithAgent(query: string, activeContextPath?: string): Promise<ChatMessage> {
    return apiService.streamChat(
      '',
      '',
      query,
      'medium',
      () => {},
      () => {},
      () => {}
    ) as unknown as Promise<ChatMessage>;
  },

  async getFileTree(repoName: string): Promise<any> {
    return fetchApi<any>('/fileTree', {
      method: 'POST',
      body: JSON.stringify({ input_repo: repoName }),
    });
  },

  async getFileContent(path: string): Promise<{ content: string }> {
    // Fetch file content from backend
    const response = await fetch(`${API_BASE}/file-content/${path}`, {
      method: 'GET',
    });
    if (!response.ok) {
      const error = await response.text().catch(() => response.statusText);
      throw new Error(`Failed to load file (${response.status}): ${error}`);
    }
    return response.json();
  },
};
