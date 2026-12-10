export type InputMode = "files" | "excel" | "manual" | "train" | "history";
export type RankingMethod = "semantic" | "tfidf";
export type DatasetSource = "feedback" | "excel" | "all";

export interface CandidateInput {
  candidate_id: string;
  cv_text: string;
}

export interface ChunkDetail {
  chunk_index: number;
  token_count: number;
  similarity_to_jd: number;
  text_preview: string;
}

export interface CandidateRankResult {
  candidate_id: string;
  similarity_score: number;
  similarity_percent: number;
  max_chunk_similarity: number;
  total_tokens: number;
  chunk_count: number;
  ranking: number;
  cv_text_clean?: string;
  cv_text_preview?: string;
  chunk_details: ChunkDetail[];
}

export interface RankResponse {
  job_title: string;
  model: string;
  chunk_size: number;
  jd_token_count: number;
  jd_chunk_count: number;
  log_file: string;
  timestamp?: string;
  job_description_raw?: string;
  results: CandidateRankResult[];
}

export interface TfidfRankResult {
  candidate_id: string;
  tfidf_score: number;
  ranking_tfidf: number;
}

export interface TfidfRankResponse {
  job_title: string;
  log_file: string;
  timestamp?: string;
  job_description_raw?: string;
  results: TfidfRankResult[];
}

export type RankingData = RankResponse | TfidfRankResponse;

export interface LogSummaryItem {
  log_file: string;
  timestamp: string | null;
  endpoint: string | null;
  method: string | null;
  model: string | null;
  job_title: string | null;
  total_candidates: number;
  top_candidate: string | null;
  top_score: number | null;
}

export interface LogsListResponse {
  logs: LogSummaryItem[];
}

export interface ModelOption {
  id: string;
  label: string;
  description: string;
  source: string;
  loaded: boolean;
}

export interface ModelsResponse {
  default_model: string;
  models: ModelOption[];
}

export interface HealthResponse {
  status: string;
  model: string;
  chunk_size: number;
}

export interface FeedbackRatingItem {
  candidate_id: string;
  relevance_grade: number;
}

export interface FeedbackSubmitResponse {
  added: number;
  updated: number;
  total_records: number;
}

export interface FeedbackSummaryItem {
  job_title: string;
  candidate_id: string;
  relevance_grade: number;
  normalized_score: number;
  updated_at: string;
}

export interface FeedbackListResponse {
  total_records: number;
  records: FeedbackSummaryItem[];
}

export interface TrainStartRequest {
  model_name: string;
  base_model: string;
  dataset_source: DatasetSource;
  epochs: number;
  batch_size: number;
}

export interface TrainingStatusResponse {
  state: "idle" | "running" | "completed" | "failed";
  feedback_count: number;
  model_id: string | null;
  dataset_source: string | null;
  total_examples: number;
  started_at: string | null;
  finished_at: string | null;
  message: string;
  error: string | null;
}
