import { FormEvent, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  Play,
  Trash2,
} from "lucide-react";
import {
  clearTrainingFeedback,
  fetchTrainingFeedback,
  fetchTrainingStatus,
  startTraining,
} from "../api/client";
import type {
  DatasetSource,
  FeedbackSummaryItem,
  ModelOption,
  TrainingStatusResponse,
} from "../types/ranking";

interface TrainingPanelProps {
  apiUrl: string;
  models: ModelOption[];
  feedbackVersion: number;
  onTrainingCompleted: (modelId: string | null) => void;
}

export default function TrainingPanel({
  apiUrl,
  models,
  feedbackVersion,
  onTrainingCompleted,
}: TrainingPanelProps) {
  const [datasetSource, setDatasetSource] = useState<DatasetSource>("feedback");
  const [modelName, setModelName] = useState("cv-ranker-finetuned");
  const [baseModel, setBaseModel] = useState("sentence-transformers/all-MiniLM-L6-v2");
  const [epochs, setEpochs] = useState(3);
  const [batchSize, setBatchSize] = useState(4);

  const [feedbackCount, setFeedbackCount] = useState(0);
  const [records, setRecords] = useState<FeedbackSummaryItem[]>([]);
  const [status, setStatus] = useState<TrainingStatusResponse | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadTrainingInfo = async () => {
    try {
      const [fb, st] = await Promise.all([
        fetchTrainingFeedback(apiUrl),
        fetchTrainingStatus(apiUrl),
      ]);
      setFeedbackCount(fb.total_records);
      setRecords(fb.records);
      setStatus(st);
    } catch {
      // Ignore silent background refresh errors while API is offline
    }
  };

  useEffect(() => {
    void loadTrainingInfo();
  }, [apiUrl, feedbackVersion]);

  useEffect(() => {
    if (status?.state !== "running") return;
    const timer = window.setInterval(() => {
      fetchTrainingStatus(apiUrl)
        .then((next) => {
          setStatus(next);
          if (next.state === "completed") {
            onTrainingCompleted(next.model_id);
          }
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearInterval(timer);
  }, [status?.state, apiUrl, onTrainingCompleted]);

  const handleStartTraining = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      setSubmitting(true);
      const res = await startTraining({
        payload: {
          model_name: modelName.trim() || "cv-ranker-finetuned",
          base_model: baseModel,
          dataset_source: datasetSource,
          epochs,
          batch_size: batchSize,
        },
        baseUrl: apiUrl,
      });
      setStatus(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memulai proses training."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearFeedback = async () => {
    setError("");
    try {
      await clearTrainingFeedback(apiUrl);
      await loadTrainingInfo();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus data feedback."
      );
    }
  };

  const isRunning = status?.state === "running";

  return (
    <form onSubmit={handleStartTraining} className="space-y-4">
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-zinc-600" />
            <span className="text-xs font-semibold text-zinc-800">
              Dataset Rating HRD: {feedbackCount} data
            </span>
          </div>
          {feedbackCount > 0 && (
            <button
              type="button"
              onClick={() => void handleClearFeedback()}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-red-600"
            >
              <Trash2 className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>

        {records.length === 0 ? (
          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
            Belum ada rating tersimpan. Lakukan ranking CV terlebih dahulu, beri
            rating (0–3) di panel kanan, lalu klik{" "}
            <span className="font-medium text-zinc-700">
              Simpan ke Dataset Training
            </span>
            .
          </p>
        ) : (
          <ul className="mt-2.5 max-h-36 space-y-1.5 overflow-y-auto pr-1">
            {records.slice(0, 12).map((item, idx) => (
              <li
                key={`${item.candidate_id}-${idx}`}
                className="flex items-center justify-between rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px]"
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate font-medium text-zinc-800">
                    {item.candidate_id}
                  </p>
                  <p className="truncate text-zinc-400">{item.job_title}</p>
                </div>
                <span className="shrink-0 rounded bg-zinc-100 px-2 py-0.5 font-mono text-zinc-700">
                  grade {item.relevance_grade}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label
          htmlFor="dataset-source"
          className="mb-1.5 block text-xs font-semibold text-zinc-700"
        >
          Sumber Data Training
        </label>
        <select
          id="dataset-source"
          value={datasetSource}
          onChange={(e) => setDatasetSource(e.target.value as DatasetSource)}
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
        >
          <option value="feedback">Data Rating HRD ({feedbackCount} data)</option>
          <option value="excel">Dataset PoC Excel (ISO 27001)</option>
          <option value="all">Gabungan (Rating HRD + PoC Excel)</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="train-model-name"
          className="mb-1.5 block text-xs font-semibold text-zinc-700"
        >
          Nama Model Output (di folder models/)
        </label>
        <input
          id="train-model-name"
          type="text"
          value={modelName}
          onChange={(e) => setModelName(e.target.value)}
          placeholder="cv-ranker-finetuned"
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="train-base-model"
          className="mb-1.5 block text-xs font-semibold text-zinc-700"
        >
          Base Model Awal
        </label>
        <select
          id="train-base-model"
          value={baseModel}
          onChange={(e) => setBaseModel(e.target.value)}
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
        >
          <option value="sentence-transformers/all-MiniLM-L6-v2">
            all-MiniLM-L6-v2 (Base English)
          </option>
          {models
            .filter((m) => m.source === "local")
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="train-epochs"
            className="mb-1.5 block text-xs font-semibold text-zinc-700"
          >
            Epochs
          </label>
          <input
            id="train-epochs"
            type="number"
            min={1}
            max={20}
            value={epochs}
            onChange={(e) => setEpochs(Number(e.target.value) || 1)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="train-batch"
            className="mb-1.5 block text-xs font-semibold text-zinc-700"
          >
            Batch Size
          </label>
          <input
            id="train-batch"
            type="number"
            min={1}
            max={32}
            value={batchSize}
            onChange={(e) => setBatchSize(Number(e.target.value) || 1)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
          />
        </div>
      </div>

      {status && status.state !== "idle" && (
        <div
          className={`rounded-lg border p-3 text-xs ${
            status.state === "running"
              ? "border-zinc-300 bg-zinc-50 text-zinc-700"
              : status.state === "completed"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            {status.state === "running" && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {status.state === "completed" && (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
            {status.state === "failed" && <AlertCircle className="h-3.5 w-3.5" />}
            <span>{status.message}</span>
          </div>
          {status.error && <p className="mt-1 text-[11px]">{status.error}</p>}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isRunning || submitting}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isRunning || submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Sedang Training Model...
          </>
        ) : (
          <>
            <Play className="h-4 w-4" />
            Start Training
          </>
        )}
      </button>
    </form>
  );
}
