import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileCode2,
  FileSearch,
  FileText,
  Layers,
  Loader2,
  Save,
} from "lucide-react";
import { submitTrainingFeedback } from "../api/client";
import type {
  CandidateRankResult,
  RankingData,
  TfidfRankResponse,
  TfidfRankResult,
} from "../types/ranking";

interface RankingResultsProps {
  data: RankingData | null;
  isLoading: boolean;
  apiUrl: string;
  onFeedbackSaved?: () => void;
}

type ExpandedSection = "chunks" | "cv";

const GRADE_OPTIONS = [
  { grade: 3, label: "3 • Sangat Cocok" },
  { grade: 2, label: "2 • Cocok" },
  { grade: 1, label: "1 • Kurang" },
  { grade: 0, label: "0 • Tidak Cocok" },
];

function isTfidfResponse(data: RankingData): data is TfidfRankResponse {
  return !("jd_chunk_count" in data);
}

function getRankBadgeStyle(rank: number): string {
  if (rank === 1) return "bg-zinc-900 text-white border-zinc-900";
  return "bg-zinc-100 text-zinc-700 border-zinc-200";
}

function getBarColor(rank: number): string {
  if (rank === 1) return "bg-zinc-900";
  if (rank === 2) return "bg-zinc-600";
  return "bg-zinc-400";
}

function exportCsv(data: RankingData): void {
  const tfidf = isTfidfResponse(data);
  const headers = tfidf
    ? ["ranking", "candidate_id", "tfidf_score"]
    : [
        "ranking",
        "candidate_id",
        "similarity_score",
        "max_chunk_similarity",
        "total_tokens",
        "chunk_count",
      ];

  const rows = tfidf
    ? data.results.map((row: TfidfRankResult) => [
        row.ranking_tfidf,
        `"${row.candidate_id}"`,
        row.tfidf_score,
      ])
    : data.results.map((row: CandidateRankResult) => [
        row.ranking,
        `"${row.candidate_id}"`,
        row.similarity_score,
        row.max_chunk_similarity,
        row.total_tokens,
        row.chunk_count,
      ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "hasil_ranking_cv.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function RankingResults({
  data,
  isLoading,
  apiUrl,
  onFeedbackSaved,
}: RankingResultsProps) {
  const [expanded, setExpanded] = useState<{
    key: string;
    section: ExpandedSection;
  } | null>(null);
  const [showJd, setShowJd] = useState(false);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState("");
  const [feedbackError, setFeedbackError] = useState("");

  useEffect(() => {
    setRatings({});
    setFeedbackNotice("");
    setFeedbackError("");
    setExpanded(null);
    setShowJd(false);
  }, [data?.log_file]);

  if (isLoading) {
    return (
      <div className="flex h-full min-h-[440px] flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-8 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
        <h3 className="text-sm font-semibold text-zinc-900">
          Sedang memproses &amp; meranking CV...
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
          Sistem sedang membaca dokumen, membuat embedding, dan menghitung skor
          kecocokan terhadap Job Description.
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex h-full min-h-[440px] flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-8 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600">
          <FileSearch className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-zinc-900">
          Belum ada hasil pemeringkatan
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
          Isi Title Job dan Job Description di panel kiri, upload beberapa file
          CV kandidat (PDF, DOCX, atau TXT), atau buka tab{" "}
          <span className="font-medium text-zinc-800">Riwayat</span> untuk
          melihat log sebelumnya.
        </p>
      </div>
    );
  }

  const tfidf = isTfidfResponse(data);
  const results = data.results;
  const topScore =
    results.length === 0
      ? 0
      : tfidf
        ? (results[0] as TfidfRankResult).tfidf_score
        : (results[0] as CandidateRankResult).similarity_score;

  const ratedEntries = Object.entries(ratings).map(
    ([candidate_id, relevance_grade]) => ({
      candidate_id,
      relevance_grade,
    })
  );

  const handleSaveFeedback = async () => {
    if (!data.log_file || ratedEntries.length === 0) return;
    setFeedbackError("");
    setFeedbackNotice("");
    try {
      setSavingFeedback(true);
      const res = await submitTrainingFeedback({
        logFile: data.log_file,
        ratings: ratedEntries,
        baseUrl: apiUrl,
      });
      setFeedbackNotice(
        `Tersimpan (${res.added} baru, ${res.updated} diperbarui). Total dataset training: ${res.total_records} data.`
      );
      onFeedbackSaved?.();
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : "Gagal menyimpan data training."
      );
    } finally {
      setSavingFeedback(false);
    }
  };

  const toggleSection = (key: string, section: ExpandedSection) => {
    setExpanded((prev) =>
      prev && prev.key === key && prev.section === section
        ? null
        : { key, section }
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-3.5">
          <p className="text-xs text-zinc-500">Total Kandidat</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-zinc-900">
            {results.length}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-3.5">
          <p className="text-xs text-zinc-500">Skor Tertinggi</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-zinc-900">
            {(topScore * 100).toFixed(1)}%
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-3.5">
          <p className="text-xs text-zinc-500">JD Token / Chunk</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-zinc-900">
            {tfidf ? "-" : `${data.jd_token_count} / ${data.jd_chunk_count}`}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-3.5">
          <p className="text-xs text-zinc-500">Model</p>
          <p className="mt-1.5 truncate text-xs font-semibold text-zinc-800">
            {tfidf ? "TF-IDF Baseline" : data.model.split("/").pop()}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Hasil Ranking — {data.job_title}
            </h2>
            {data.log_file && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-500">
                <FileCode2 className="h-3 w-3 text-zinc-500" />
                Log:{" "}
                <span className="font-mono text-zinc-700">
                  logging/{data.log_file}
                </span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data.job_description_raw && (
              <button
                type="button"
                onClick={() => setShowJd((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                <FileText className="h-3.5 w-3.5" />
                {showJd ? "Tutup JD" : "Lihat JD"}
              </button>
            )}
            {results.length > 0 && (
              <button
                type="button"
                onClick={() => exportCsv(data)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            )}
          </div>
        </div>

        {showJd && data.job_description_raw && (
          <div className="mb-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Job Description yang Digunakan
            </p>
            <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-700">
              {data.job_description_raw}
            </pre>
          </div>
        )}

        <div className="space-y-3">
          {results.map((item) => {
            const rank = tfidf
              ? (item as TfidfRankResult).ranking_tfidf
              : (item as CandidateRankResult).ranking;
            const score = tfidf
              ? (item as TfidfRankResult).tfidf_score
              : (item as CandidateRankResult).similarity_score;
            const semanticItem = tfidf ? null : (item as CandidateRankResult);
            const percent = Math.max(0, Math.min(100, score * 100));
            const itemKey = `${rank}-${item.candidate_id}`;
            const isChunksOpen =
              expanded?.key === itemKey && expanded.section === "chunks";
            const isCvOpen =
              expanded?.key === itemKey && expanded.section === "cv";
            const extractedText =
              semanticItem?.cv_text_clean || semanticItem?.cv_text_preview || "";
            const isPreviewOnly =
              !semanticItem?.cv_text_clean &&
              Boolean(semanticItem?.cv_text_preview);
            const currentGrade = ratings[item.candidate_id];

            return (
              <div
                key={itemKey}
                className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-4 transition hover:border-zinc-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold tabular-nums ${getRankBadgeStyle(
                        rank
                      )}`}
                    >
                      {rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-zinc-900">
                        {item.candidate_id}
                      </p>
                      {semanticItem && (
                        <p className="mt-0.5 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="h-3 w-3" />
                            {semanticItem.chunk_count} chunk (
                            {semanticItem.total_tokens} token)
                          </span>
                          <span>•</span>
                          <span>
                            Max chunk:{" "}
                            {(semanticItem.max_chunk_similarity * 100).toFixed(
                              1
                            )}
                            %
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="text-base font-semibold text-zinc-900">
                      {percent.toFixed(2)}%
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      score: {score.toFixed(4)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${getBarColor(
                      rank
                    )}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>

                {!tfidf && data.log_file && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/70 pt-3">
                    <span className="text-[11px] font-medium text-zinc-600">
                      Koreksi HRD (untuk training):
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {GRADE_OPTIONS.map((opt) => {
                        const selected = currentGrade === opt.grade;
                        return (
                          <button
                            key={opt.grade}
                            type="button"
                            onClick={() =>
                              setRatings((prev) => ({
                                ...prev,
                                [item.candidate_id]: opt.grade,
                              }))
                            }
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                              selected
                                ? "border-zinc-900 bg-zinc-900 text-white"
                                : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {semanticItem && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-4">
                    {semanticItem.chunk_details.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleSection(itemKey, "chunks")}
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                      >
                        {isChunksOpen ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" />
                            Sembunyikan detail chunk
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" />
                            Lihat detail perhitungan (
                            {semanticItem.chunk_details.length} chunk)
                          </>
                        )}
                      </button>
                    )}

                    {extractedText && (
                      <button
                        type="button"
                        onClick={() => toggleSection(itemKey, "cv")}
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {isCvOpen ? "Tutup teks CV" : "Preview teks CV"}
                      </button>
                    )}
                  </div>
                )}

                {isChunksOpen && semanticItem && (
                  <div className="mt-2.5 space-y-2 rounded-md border border-zinc-200 bg-white p-3">
                    {semanticItem.chunk_details.map((chunk) => (
                      <div
                        key={chunk.chunk_index}
                        className="rounded border border-zinc-200/80 bg-zinc-50 p-2.5 text-xs"
                      >
                        <div className="mb-1 flex items-center justify-between text-zinc-700">
                          <span className="font-medium">
                            Chunk #{chunk.chunk_index} ({chunk.token_count}{" "}
                            token)
                          </span>
                          <span className="font-mono text-zinc-900">
                            {chunk.similarity_to_jd.toFixed(4)} (
                            {(chunk.similarity_to_jd * 100).toFixed(1)}%)
                          </span>
                        </div>
                        <p className="line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
                          {chunk.text_preview}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {isCvOpen && extractedText && (
                  <div className="mt-2.5 rounded-md border border-zinc-200 bg-white p-3">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="font-semibold uppercase tracking-wider">
                        {isPreviewOnly
                          ? "Preview Teks CV (Log Lama)"
                          : "Teks Hasil Ekstraksi CV"}
                      </span>
                      <span>{extractedText.length} karakter</span>
                    </div>
                    <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded border border-zinc-100 bg-zinc-50 p-2.5 font-mono text-[11px] leading-relaxed text-zinc-700">
                      {extractedText}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!tfidf && data.log_file && results.length > 0 && (
          <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-zinc-600">
                <span className="font-semibold text-zinc-800">
                  {ratedEntries.length} dari {results.length}
                </span>{" "}
                kandidat sudah diberi rating HRD.
              </div>
              <button
                type="button"
                disabled={ratedEntries.length === 0 || savingFeedback}
                onClick={() => void handleSaveFeedback()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingFeedback ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    Simpan ke Dataset Training
                  </>
                )}
              </button>
            </div>

            {feedbackNotice && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {feedbackNotice}
              </p>
            )}
            {feedbackError && (
              <p className="mt-2 text-xs text-red-700">{feedbackError}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
