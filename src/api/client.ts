import type {
  CandidateInput,
  CandidateRankResult,
  FeedbackListResponse,
  FeedbackRatingItem,
  FeedbackSubmitResponse,
  HealthResponse,
  LogsListResponse,
  ModelsResponse,
  RankResponse,
  RankingData,
  RankingMethod,
  TfidfRankResult,
  TrainStartRequest,
  TrainingStatusResponse,
} from "../types/ranking";

const DEFAULT_API_URL: string =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export function getApiBaseUrl(): string {
  return localStorage.getItem("aicv_api_url") || DEFAULT_API_URL;
}

export function setApiBaseUrl(url: string): string {
  const normalized = url.trim().replace(/\/+$/, "");
  if (!normalized || normalized === DEFAULT_API_URL) {
    localStorage.removeItem("aicv_api_url");
    return DEFAULT_API_URL;
  }
  localStorage.setItem("aicv_api_url", normalized);
  return normalized;
}

export function resetApiBaseUrl(): string {
  localStorage.removeItem("aicv_api_url");
  return DEFAULT_API_URL;
}

function buildHeaders(
  baseUrl: string,
  extra: Record<string, string> = {}
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (baseUrl.toLowerCase().includes("ngrok")) {
    headers["ngrok-skip-browser-warning"] = "true";
  }
  return headers;
}

async function handleResponse<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as { detail?: string };
  if (!response.ok) {
    throw new Error(data.detail || `Request gagal (HTTP ${response.status})`);
  }
  return data as T;
}

export async function checkHealth(
  baseUrl: string = getApiBaseUrl()
): Promise<HealthResponse> {
  const response = await fetch(`${baseUrl}/health`, {
    headers: buildHeaders(baseUrl),
  });
  return handleResponse<HealthResponse>(response);
}

export async function fetchModels(
  baseUrl: string = getApiBaseUrl()
): Promise<ModelsResponse> {
  const response = await fetch(`${baseUrl}/models`, {
    headers: buildHeaders(baseUrl),
  });
  return handleResponse<ModelsResponse>(response);
}

export async function rankFiles({
  jobTitle,
  jobDescription,
  files,
  model,
  baseUrl = getApiBaseUrl(),
}: {
  jobTitle: string;
  jobDescription: string;
  files: File[];
  model?: string;
  baseUrl?: string;
}): Promise<RankResponse> {
  const formData = new FormData();
  formData.append("job_title", jobTitle);
  formData.append("job_description", jobDescription);
  if (model) {
    formData.append("model", model);
  }
  files.forEach((file) => formData.append("files", file));

  const response = await fetch(`${baseUrl}/rank/files`, {
    method: "POST",
    headers: buildHeaders(baseUrl),
    body: formData,
  });
  return handleResponse<RankResponse>(response);
}

export async function rankExcel({
  file,
  model,
  baseUrl = getApiBaseUrl(),
}: {
  file: File;
  model?: string;
  baseUrl?: string;
}): Promise<RankResponse> {
  const formData = new FormData();
  formData.append("file", file);
  if (model) {
    formData.append("model", model);
  }

  const response = await fetch(`${baseUrl}/rank/excel`, {
    method: "POST",
    headers: buildHeaders(baseUrl),
    body: formData,
  });
  return handleResponse<RankResponse>(response);
}

export async function rankJson({
  jobTitle,
  jobDescription,
  candidates,
  method = "semantic",
  model,
  baseUrl = getApiBaseUrl(),
}: {
  jobTitle: string;
  jobDescription: string;
  candidates: CandidateInput[];
  method?: RankingMethod;
  model?: string;
  baseUrl?: string;
}): Promise<RankingData> {
  const endpoint = method === "tfidf" ? "/rank/tfidf" : "/rank";
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method: "POST",
    headers: buildHeaders(baseUrl, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      job_title: jobTitle,
      job_description: jobDescription,
      model: method === "semantic" ? model : undefined,
      candidates,
    }),
  });
  return handleResponse<RankingData>(response);
}

export async function fetchLogs(
  baseUrl: string = getApiBaseUrl()
): Promise<LogsListResponse> {
  const response = await fetch(`${baseUrl}/logs`, {
    headers: buildHeaders(baseUrl),
  });
  return handleResponse<LogsListResponse>(response);
}

export async function fetchLogDetail(
  filename: string,
  baseUrl: string = getApiBaseUrl()
): Promise<RankingData> {
  const response = await fetch(
    `${baseUrl}/logs/${encodeURIComponent(filename)}`,
    { headers: buildHeaders(baseUrl) }
  );
  const raw = await handleResponse<{
    log_file?: string;
    timestamp?: string;
    method?: string;
    model?: string;
    chunk_size?: number;
    job_title?: string;
    job_description_raw?: string;
    jd_token_count?: number;
    jd_chunk_count?: number;
    ranking?: Array<CandidateRankResult | TfidfRankResult>;
  }>(response);

  const logFile = raw.log_file || filename;
  if (raw.method === "tfidf") {
    return {
      job_title: raw.job_title || "Untitled Job",
      log_file: logFile,
      timestamp: raw.timestamp,
      job_description_raw: raw.job_description_raw,
      results: (raw.ranking || []) as TfidfRankResult[],
    };
  }

  return {
    job_title: raw.job_title || "Untitled Job",
    model: raw.model || "unknown",
    chunk_size: raw.chunk_size || 220,
    jd_token_count: raw.jd_token_count || 0,
    jd_chunk_count: raw.jd_chunk_count || 0,
    log_file: logFile,
    timestamp: raw.timestamp,
    job_description_raw: raw.job_description_raw,
    results: (raw.ranking || []) as CandidateRankResult[],
  };
}

export async function deleteLog(
  filename: string,
  baseUrl: string = getApiBaseUrl()
): Promise<void> {
  const response = await fetch(
    `${baseUrl}/logs/${encodeURIComponent(filename)}`,
    {
      method: "DELETE",
      headers: buildHeaders(baseUrl),
    }
  );
  await handleResponse<{ status: string }>(response);
}

export async function fetchTrainingFeedback(
  baseUrl: string = getApiBaseUrl()
): Promise<FeedbackListResponse> {
  const response = await fetch(`${baseUrl}/training/feedback`, {
    headers: buildHeaders(baseUrl),
  });
  return handleResponse<FeedbackListResponse>(response);
}

export async function submitTrainingFeedback({
  logFile,
  ratings,
  baseUrl = getApiBaseUrl(),
}: {
  logFile: string;
  ratings: FeedbackRatingItem[];
  baseUrl?: string;
}): Promise<FeedbackSubmitResponse> {
  const response = await fetch(`${baseUrl}/training/feedback`, {
    method: "POST",
    headers: buildHeaders(baseUrl, { "Content-Type": "application/json" }),
    body: JSON.stringify({ log_file: logFile, ratings }),
  });
  return handleResponse<FeedbackSubmitResponse>(response);
}

export async function clearTrainingFeedback(
  baseUrl: string = getApiBaseUrl()
): Promise<void> {
  const response = await fetch(`${baseUrl}/training/feedback`, {
    method: "DELETE",
    headers: buildHeaders(baseUrl),
  });
  await handleResponse<{ status: string }>(response);
}

export async function fetchTrainingStatus(
  baseUrl: string = getApiBaseUrl()
): Promise<TrainingStatusResponse> {
  const response = await fetch(`${baseUrl}/training/status`, {
    headers: buildHeaders(baseUrl),
  });
  return handleResponse<TrainingStatusResponse>(response);
}

export async function startTraining({
  payload,
  baseUrl = getApiBaseUrl(),
}: {
  payload: TrainStartRequest;
  baseUrl?: string;
}): Promise<TrainingStatusResponse> {
  const response = await fetch(`${baseUrl}/training/start`, {
    method: "POST",
    headers: buildHeaders(baseUrl, { "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<TrainingStatusResponse>(response);
}
