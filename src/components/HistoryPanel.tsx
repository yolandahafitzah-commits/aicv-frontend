import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { deleteLog, fetchLogs } from "../api/client";
import type { LogSummaryItem } from "../types/ranking";

interface HistoryPanelProps {
  apiUrl: string;
  selectedLogFile: string | null;
  historyVersion: number;
  onSelectLog: (filename: string) => void;
  onLogDeleted: (filename: string) => void;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function HistoryPanel({
  apiUrl,
  selectedLogFile,
  historyVersion,
  onSelectLog,
  onLogDeleted,
}: HistoryPanelProps) {
  const [logs, setLogs] = useState<LogSummaryItem[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setError("");
    try {
      setLoading(true);
      const res = await fetchLogs(apiUrl);
      setLogs(res.logs);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat riwayat log."
      );
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs, historyVersion]);

  const handleDelete = async (filename: string) => {
    setError("");
    try {
      await deleteLog(filename, apiUrl);
      setLogs((prev) => prev.filter((item) => item.log_file !== filename));
      onLogDeleted(filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus log.");
    }
  };

  const filtered = logs.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.job_title || "").toLowerCase().includes(q) ||
      item.log_file.toLowerCase().includes(q) ||
      (item.top_candidate || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold text-zinc-800">
            Riwayat Ranking ({logs.length} log)
          </h2>
          <p className="text-[11px] text-zinc-500">
            Klik item untuk melihat hasil ranking &amp; preview teks CV
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadLogs()}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-zinc-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari judul job, nama file CV, atau log..."
          className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-8 text-xs text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:outline-none"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && logs.length === 0 ? (
        <div className="flex items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 py-10 text-xs text-zinc-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Memuat riwayat...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-8 text-center text-xs text-zinc-500">
          {logs.length === 0
            ? "Belum ada riwayat ranking tersimpan di folder logging/."
            : "Tidak ada riwayat yang cocok dengan pencarian."}
        </div>
      ) : (
        <ul className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
          {filtered.map((item) => {
            const active = selectedLogFile === item.log_file;
            const scorePercent =
              item.top_score !== null && item.top_score !== undefined
                ? `${(item.top_score * 100).toFixed(1)}%`
                : null;

            return (
              <li
                key={item.log_file}
                className={`rounded-lg border transition ${
                  active
                    ? "border-zinc-900 bg-zinc-100/80"
                    : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50"
                }`}
              >
                <div className="flex items-start justify-between gap-2 p-3">
                  <button
                    type="button"
                    onClick={() => onSelectLog(item.log_file)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-zinc-900">
                        {item.job_title || "Untitled Job"}
                      </span>
                      <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium uppercase text-zinc-600">
                        {item.method || "semantic"}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTimestamp(item.timestamp)}
                      </span>
                      <span>•</span>
                      <span>{item.total_candidates} kandidat</span>
                    </div>

                    {item.top_candidate && (
                      <p className="mt-1 truncate text-[11px] text-zinc-600">
                        Top #1:{" "}
                        <span className="font-medium text-zinc-800">
                          {item.top_candidate}
                        </span>
                        {scorePercent ? ` (${scorePercent})` : ""}
                      </p>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDelete(item.log_file)}
                    title="Hapus riwayat ini"
                    className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
