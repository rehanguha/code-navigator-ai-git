export type UploadResponse = {
  status: string;
  repo_name: string;
};

export type InlineCommentResponse = {
  status: string;
  repo_name: string;
  output_directory: string;
  graph_report: string;
  session_usage: Record<string, unknown>;
};

export type LLDResponse = Record<string, unknown>;

export type TechDebtResponse = {
  status: string;
  repo_name: string;
  analysis: Record<string, unknown>;
  session_usage: Record<string, unknown>;
};

export type ChatRequest = {
  repo_name: string;
  session_id: string;
  query: string;
  mode: string;
};

export type ResetChatResponse = {
  status: string;
  message: string;
};

export type StatusResponse = {
  status: string;
};
