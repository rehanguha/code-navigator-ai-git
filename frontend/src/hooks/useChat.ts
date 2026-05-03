import { useState } from 'react';
import type { ChatMessage } from '../types';
import { apiService } from '../services/api';
import { useFiles } from '../context/FileContext';

const INITIAL_GREETING: ChatMessage = {
  role: 'ai',
  content: "Hello! I'm CodeNavigator AI. I can help explain this codebase, review PRs, or check for requirement alignment. What would you like to know?"
};

export const useChat = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [isTyping, setIsTyping] = useState(false);
  const { activeFile } = useFiles();

  const sendMessage = async (rawContent: string) => {
    const content = rawContent.trim();
    if (!content) return;

    // Append user query immediately.
    const userMessage: ChatMessage = { role: 'user', content, timestamp: Date.now() };
    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);

    try {
      // Async dispatch against the defined API facades
      const aiResponse = await apiService.chatWithAgent(content, activeFile?.path);
      setMessages(prev => [...prev, aiResponse]);
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, { role: 'system', content: 'Connection to AI Backend failed. Please retry.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  return {
    messages,
    isTyping,
    sendMessage
  };
};
