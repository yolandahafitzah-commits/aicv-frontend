import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Cpu,
  FileSpreadsheet,
  Files,
  History,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  Type,
} from "lucide-react";

import {
  checkHealth,
  fetchLogDetail,
  fetchModels,
  getApiBaseUrl,
  rankExcel,
  rankFiles,
  rankJson,
  resetApiBaseUrl,
  setApiBaseUrl,
} from "./api/client";
import FileDropzone from "./components/FileDropzone";
import HistoryPanel from "./components/HistoryPanel";
import RankingResults from "./components/RankingResults";
import TrainingPanel from "./components/TrainingPanel";
import type {
  CandidateInput,
  InputMode,
  ModelOption,
  RankingData,
  RankingMethod,
} from "./types/ranking";

interface HealthState {
  status: "checking" | "online" | "offline";
  model: string;
  error: string;
}

const SAMPLE_PRESETS = {
  programmer: {
    title: "Software Engineer / Programmer",
    description: `We are looking for a Software Engineer / Programmer to design, develop, and maintain scalable web applications and backend services.

Key Responsibilities:
- Build and maintain RESTful APIs and backend services using Python (FastAPI/Django) or Node.js.
- Develop responsive and maintainable frontend interfaces using React, TypeScript, and TailwindCSS.
- Design relational database schemas, write optimized SQL queries (PostgreSQL/MySQL), and ensure data integrity.
- Write clean, modular, well-tested code, perform code reviews, and debug production issues.
- Containerize and deploy applications using Docker and Git-based CI/CD workflows.

Requirements:
- Bachelor's degree in Computer Science, Informatics, or equivalent practical experience.
- Proven experience with Python, JavaScript/TypeScript, React, and REST API integration.
- Familiarity with SQL databases, Git version control, and Docker containerization.`,
  },
  iso27001: {
    title: "ISO/IEC 27001 Information Security Consultant",
    description: `We are seeking an experienced ISO/IEC 27001 Information Security Consultant / Lead Implementer to design, implement, and audit our Information Security Management System (ISMS).
Key responsibilities:
- Conduct gap analysis, risk assessment, and Statement of Applicability (SoA) preparation based on ISO 27001:2022.
- Develop information security policies, access control standards, incident response procedures, and business continuity plans.
- Coordinate internal audits and support external certification audits.
Requirements:
- Proven experience implementing ISO 27001 / ISMS frameworks.
- Strong understanding of Annex A controls, risk management, and compliance documentation.`,
  },
};

const INITIAL_MANUAL_CANDIDATES: CandidateInput[] = [
  {
    candidate_id: "CAND_001",
    cv_text:
      "Software Engineer with 5 years of experience in Python, FastAPI, React, TypeScript, PostgreSQL, and Docker deployments.",
  },
  {
    candidate_id: "CAND_002",
    cv_text:
      "Frontend Web Developer skilled in React, TailwindCSS, and responsive UI design with 3 years of experience building SaaS dashboards.",
  },
];

export default function App() {
  const [apiUrl, setApiUrl] = useState<string>(getApiBaseUrl);
  const [showSettings, setShowSettings] = useState(false);
  const [health, setHealth] = useState<HealthState>({
    status: "checking",
    model: "",
    error: "",
  });

  const [models, setModels] = useState<ModelOption[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [feedbackVersion, setFeedbackVersion] = useState(0);
  const [historyVersion, setHistoryVersion] = useState(0);

  const [mode, setMode] = useState<InputMode>("files");
  const [method, setMethod] = useState<RankingMethod>("semantic");
  const [jobTitle, setJobTitle] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [cvFiles, setCvFiles] = useState<File[]>([]);
  const [excelFiles, setExcelFiles] = useState<File[]>([]);
  const [manualCandidates, setManualCandidates] = useState<CandidateInput[]>(
    INITIAL_MANUAL_CANDIDATES
  );

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<RankingData | null>(null);

  const refreshBackendState = useCallback(
    async (targetUrl: string = apiUrl, preferModelId?: string | null) => {
      setHealth({ status: "checking", model: "", error: "" });
      try {
        const [healthInfo, modelsInfo] = await Promise.all([
          checkHealth(targetUrl),
          fetchModels(targetUrl),
        ]);
        setHealth({ status: "online", model: healthInfo.model, error: "" });
        setModels(modelsInfo.models);
        setSelectedModel((prev) => {
          if (
            preferModelId &&
            modelsInfo.models.some((m) => m.id === preferModelId)
          ) {
            return preferModelId;
          }
          if (prev && modelsInfo.models.some((m) => m.id === prev)) {
            return prev;
          }
          return modelsInfo.default_model;
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "API tidak terjangkau";
        setHealth({ status: "offline", model: "", error: message });
      }
    },
    [apiUrl]
  );

  useEffect(() => {
    void refreshBackendState();
  }, [refreshBackendState]);

  const handleSaveApiUrl = (e: FormEvent) => {
    e.preventDefault();
    const saved = setApiBaseUrl(apiUrl);
    setApiUrl(saved);
    void refreshBackendState(saved);
    setShowSettings(false);
  };

  const handleResetApiUrl = () => {
    const def = resetApiBaseUrl();
    setApiUrl(def);
    void refreshBackendState(def);
    setShowSettings(false);
  };

  const applyPreset = (key: keyof typeof SAMPLE_PRESETS) => {
    setJobTitle(SAMPLE_PRESETS[key].title);
    setJobDescription(SAMPLE_PRESETS[key].description);
  };

  const handleAddCvFiles = (incoming: File[]) => {
    setCvFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const unique = incoming.filter((f) => !existingKeys.has(`${f.name}-${f.size}`));
      return [...prev, ...unique];
    });
  };

  const handleAddManualCandidate = () => {
    setManualCandidates((prev) => [
      ...prev,
      { candidate_id: `CAND_00${prev.length + 1}`, cv_text: "" },
    ]);
  };

  const handleUpdateManualCandidate = (
    index: number,
    field: keyof CandidateInput,
    value: string
  ) => {
    setManualCandidates((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveManualCandidate = (index: number) => {
    setManualCandidates((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSelectLog = async (filename: string) => {
    setError("");
    setResults(null);
    try {
      setIsLoading(true);
      const logData = await fetchLogDetail(filename, apiUrl);
      setResults(logData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat detail log."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setResults(null);

    try {
      setIsLoading(true);
      const effectiveTitle = jobTitle.trim() || "Untitled Job";
      const modelToUse = selectedModel || undefined;

      if (mode === "files") {
        if (!jobTitle.trim()) {
          throw new Error("Title Job wajib diisi terlebih dahulu.");
        }
        if (!jobDescription.trim()) {
          throw new Error("Job Description wajib diisi terlebih dahulu.");
        }
        if (cvFiles.length === 0) {
          throw new Error("Pilih minimal 1 file CV (PDF, DOCX, atau TXT).");
        }
        const data = await rankFiles({
          jobTitle: effectiveTitle,
          jobDescription: jobDescription.trim(),
          files: cvFiles,
          model: modelToUse,
          baseUrl: apiUrl,
        });
        setResults(data);
      } else if (mode === "excel") {
        if (excelFiles.length === 0) {
          throw new Error("Pilih 1 file Excel (.xlsx / .xls) terlebih dahulu.");
        }
        const data = await rankExcel({
          file: excelFiles[0],
          model: modelToUse,
          baseUrl: apiUrl,
        });
        setResults(data);
      } else if (mode === "manual") {
        if (!jobTitle.trim()) {
          throw new Error("Title Job wajib diisi terlebih dahulu.");
        }
        if (!jobDescription.trim()) {
          throw new Error("Job Description wajib diisi terlebih dahulu.");
        }
        const validCandidates = manualCandidates.filter(
          (c) => c.candidate_id.trim() && c.cv_text.trim()
        );
        if (validCandidates.length === 0) {
          throw new Error("Isi minimal 1 kandidat dengan ID dan teks CV.");
        }
        const data = await rankJson({
          jobTitle: effectiveTitle,
          jobDescription: jobDescription.trim(),
          candidates: validCandidates,
          method,
          model: modelToUse,
          baseUrl: apiUrl,
        });
        setResults(data);
      }

      setHistoryVersion((v) => v + 1);
      fetchModels(apiUrl)
        .then((info) => setModels(info.models))
        .catch(() => {});
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Terjadi kesalahan saat memproses CV.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const activeModelOption = models.find((m) => m.id === selectedModel);
  const showModelSelector =
    mode !== "train" &&
    mode !== "history" &&
    models.length > 0 &&
    (mode !== "manual" || method === "semantic");

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-900 text-white">
              <Briefcase className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-zinc-900">
                AICV — HRD Screening
              </h1>
              <p className="text-xs text-zinc-500">
                Pemeringkatan CV kandidat terhadap kebutuhan lowongan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs">
              {health.status === "online" && (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  <span className="font-medium text-zinc-700">API Online</span>
                  <span className="hidden text-zinc-400 sm:inline">
                    • {(selectedModel || health.model).split("/").pop()}
                  </span>
                </>
              )}
              {health.status === "checking" && (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-500" />
                  <span className="text-zinc-600">Checking API...</span>
                </>
              )}
              {health.status === "offline" && (
                <>
                  <span className="h-2 w-2 rounded-full bg-red-600" />
                  <span className="font-medium text-red-700">API Offline</span>
                </>
              )}
              <button
                type="button"
                onClick={() => void refreshBackendState()}
                title="Cek ulang koneksi API"
                className="ml-1 text-zinc-400 hover:text-zinc-700"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Settings2 className="h-3.5 w-3.5" />
              API URL
            </button>
          </div>
        </div>

        {showSettings && (
          <form
            onSubmit={handleSaveApiUrl}
            className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 sm:px-6"
          >
            <label htmlFor="api-url" className="text-xs font-medium text-zinc-600">
              FastAPI Base URL:
            </label>
            <input
              id="api-url"
              type="text"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="/api atau http://127.0.0.1:8000"
              className="w-72 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
            >
              Simpan &amp; Tes
            </button>
            <button
              type="button"
              onClick={handleResetApiUrl}
              className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Reset Default
            </button>
          </form>
        )}
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <div className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5">
            <div className="grid grid-cols-5 gap-1 rounded-lg bg-zinc-100 p-1">
              <button
                type="button"
                onClick={() => setMode("files")}
                className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium transition ${
                  mode === "files"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <Files className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Multi-CV</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium transition ${
                  mode === "manual"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <Type className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Teks</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("excel")}
                className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium transition ${
                  mode === "excel"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Excel</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("history")}
                className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium transition ${
                  mode === "history"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <History className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Riwayat</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("train")}
                className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium transition ${
                  mode === "train"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <Cpu className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Training</span>
              </button>
            </div>

            {mode === "history" ? (
              <HistoryPanel
                apiUrl={apiUrl}
                selectedLogFile={results?.log_file || null}
                historyVersion={historyVersion}
                onSelectLog={(filename) => void handleSelectLog(filename)}
                onLogDeleted={(filename) => {
                  if (results?.log_file === filename) {
                    setResults(null);
                  }
                }}
              />
            ) : mode === "train" ? (
              <TrainingPanel
                apiUrl={apiUrl}
                models={models}
                feedbackVersion={feedbackVersion}
                onTrainingCompleted={(modelId) => {
                  void refreshBackendState(apiUrl, modelId);
                }}
              />
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {showModelSelector && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="model-select"
                        className="text-xs font-semibold text-zinc-700"
                      >
                        Model AI
                      </label>
                      {activeModelOption && (
                        <span className="text-[11px] text-zinc-500">
                          {activeModelOption.loaded
                            ? "Sudah dimuat di memori"
                            : "Dimuat saat pertama dipakai"}
                        </span>
                      )}
                    </div>
                    <select
                      id="model-select"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
                    >
                      {models.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    {activeModelOption?.description && (
                      <p className="mt-1 text-[11px] text-zinc-500">
                        {activeModelOption.description}
                      </p>
                    )}
                  </div>
                )}

                {mode !== "excel" && (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor="job-title"
                          className="text-xs font-semibold text-zinc-700"
                        >
                          Title Job
                        </label>
                        <div className="flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => applyPreset("programmer")}
                            className="font-medium text-zinc-700 underline underline-offset-2 hover:text-zinc-900"
                          >
                            Contoh Programmer
                          </button>
                          <span className="text-zinc-300">|</span>
                          <button
                            type="button"
                            onClick={() => applyPreset("iso27001")}
                            className="text-zinc-500 underline underline-offset-2 hover:text-zinc-800"
                          >
                            ISO 27001
                          </button>
                        </div>
                      </div>
                      <input
                        id="job-title"
                        type="text"
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder="Contoh: Software Engineer / Programmer"
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="job-description"
                        className="mb-1.5 block text-xs font-semibold text-zinc-700"
                      >
                        Job Description
                      </label>
                      <textarea
                        id="job-description"
                        rows={6}
                        value={jobDescription}
                        onChange={(e) => setJobDescription(e.target.value)}
                        placeholder="Tempel atau tulis deskripsi pekerjaan, requirement, dan kualifikasi di sini..."
                        className="w-full rounded-lg border border-zinc-300 bg-white p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-zinc-900 focus:outline-none"
                      />
                      <p className="mt-1 text-right text-[11px] text-zinc-400">
                        {jobDescription.length} karakter
                      </p>
                    </div>
                  </div>
                )}

                {mode === "files" && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-zinc-700">
                      Upload CV Kandidat (Banyak File Sekaligus)
                    </p>
                    <FileDropzone
                      files={cvFiles}
                      onAddFiles={handleAddCvFiles}
                      onRemoveFile={(idx) =>
                        setCvFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      onClearFiles={() => setCvFiles([])}
                    />
                  </div>
                )}

                {mode === "excel" && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-zinc-700">
                      Upload Dataset Excel (.xlsx)
                    </p>
                    <FileDropzone
                      files={excelFiles}
                      multiple={false}
                      accept=".xlsx,.xls"
                      helperText="File Excel harus memiliki sheet Job_Description dan CV_Dataset"
                      onAddFiles={(incoming) => setExcelFiles([incoming[0]])}
                      onRemoveFile={() => setExcelFiles([])}
                      onClearFiles={() => setExcelFiles([])}
                    />
                  </div>
                )}

                {mode === "manual" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-700">
                        Daftar CV Kandidat
                      </span>
                      <button
                        type="button"
                        onClick={handleAddManualCandidate}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Tambah CV
                      </button>
                    </div>

                    <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                      {manualCandidates.map((cand, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-zinc-200 bg-zinc-50 p-3"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={cand.candidate_id}
                              onChange={(e) =>
                                handleUpdateManualCandidate(
                                  idx,
                                  "candidate_id",
                                  e.target.value
                                )
                              }
                              placeholder="ID / Nama Kandidat"
                              className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-900 focus:border-zinc-900 focus:outline-none"
                            />
                            {manualCandidates.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveManualCandidate(idx)}
                                className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <textarea
                            rows={3}
                            value={cand.cv_text}
                            onChange={(e) =>
                              handleUpdateManualCandidate(
                                idx,
                                "cv_text",
                                e.target.value
                              )
                            }
                            placeholder="Tulis atau tempel isi CV kandidat..."
                            className="w-full rounded-md border border-zinc-300 bg-white p-2 text-xs text-zinc-800 placeholder-zinc-400 focus:border-zinc-900 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
                      <span className="text-xs text-zinc-600">Metode Ranking:</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setMethod("semantic")}
                          className={`rounded px-2.5 py-1 text-xs font-medium ${
                            method === "semantic"
                              ? "bg-zinc-900 text-white"
                              : "border border-zinc-200 bg-white text-zinc-600"
                          }`}
                        >
                          Semantic AI
                        </button>
                        <button
                          type="button"
                          onClick={() => setMethod("tfidf")}
                          className={`rounded px-2.5 py-1 text-xs font-medium ${
                            method === "tfidf"
                              ? "bg-zinc-900 text-white"
                              : "border border-zinc-200 bg-white text-zinc-600"
                          }`}
                        >
                          TF-IDF
                        </button>
                      </div>
                    </div>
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
                  disabled={isLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Memproses CV...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Proses &amp; Ranking CV
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </section>

        <section className="lg:col-span-7">
          <RankingResults
            data={results}
            isLoading={isLoading}
            apiUrl={apiUrl}
            onFeedbackSaved={() => setFeedbackVersion((v) => v + 1)}
          />
        </section>
      </main>
    </div>
  );
}
