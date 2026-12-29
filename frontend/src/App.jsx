import { useRef, useState } from "react";
import {
  Activity, BarChart3, BookOpen, ChartNoAxesCombined,
  ChevronRight, Database, FileSpreadsheet, FileUp,
  Home, Menu, Settings, ShieldCheck, UploadCloud,
  X, CheckCircle2, AlertCircle, LoaderCircle
} from "lucide-react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "";

function App() {
  const fileInput = useRef(null);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeMenu, setActiveMenu] = useState("dashboard");
  const [variableNames, setVariableNames] = useState({});
  const [savingNames, setSavingNames] = useState(false);
  const [namesSaved, setNamesSaved] = useState(false);
  const [selectedX, setSelectedX] = useState([]);
  const [selectedY, setSelectedY] = useState("");
  const [alpha, setAlpha] = useState("0.05");
  const [runningAnalysis, setRunningAnalysis] = useState(false);
  const [analysisResults, setAnalysisResults] = useState(null);
  const [analysisError, setAnalysisError] = useState("");
  const [descriptiveResults, setDescriptiveResults] = useState(null);
  const [descriptiveLoading, setDescriptiveLoading] = useState(false);
  const [descriptiveError, setDescriptiveError] = useState("");
  const [assumptionsResults, setAssumptionsResults] = useState(null);
  const [assumptionsLoading, setAssumptionsLoading] = useState(false);
  const [assumptionsError, setAssumptionsError] = useState("");

  const selectFile = (selected) => {
    if (!selected) return;

    const extension = selected.name.split(".").pop().toLowerCase();

    if (!["csv", "xlsx"].includes(extension)) {
      setError("Format file harus CSV atau XLSX.");
      return;
    }

    setFile(selected);
    setResult(null);
    setVariableNames({});
    setNamesSaved(false);
    setSelectedX([]);
    setSelectedY("");
    setAnalysisResults(null);
    setAnalysisError("");
    setAssumptionsResults(null);
    setAssumptionsError("");
    setDescriptiveResults(null);
    setDescriptiveError("");
    setError("");
  };

  const handleUpload = async () => {
    if (!file) return;

    setLoading(true);
    setError("");
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${API_URL}/api/upload`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Gagal mengunggah dataset.");
      }

      setResult(data);
      setVariableNames(
        Object.fromEntries(data.columns.map((column) => [column.name, column.name]))
      );
      setNamesSaved(false);
      setSelectedX([]);
      setSelectedY("");
      setAnalysisResults(null);
      setAnalysisError("");
    } catch (err) {
      setError(err.message || "Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNames = async () => {
    if (!result) return;

    const names = Object.values(variableNames).map((name) => name.trim());

    if (names.some((name) => !name)) {
      setError("Semua nama variabel wajib diisi.");
      return;
    }

    if (names.some((name) => name.length > 100)) {
      setError("Nama variabel maksimal 100 karakter.");
      return;
    }

    if (new Set(names.map((name) => name.toLowerCase())).size !== names.length) {
      setError("Nama variabel tidak boleh sama.");
      return;
    }

    setSavingNames(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/variables`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataset_id: result.dataset_id,
          variable_names: Object.fromEntries(
            Object.entries(variableNames).map(([key, value]) => [key, value.trim()])
          ),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Gagal menyimpan nama variabel.");
      }

      setNamesSaved(true);
    } catch (err) {
      setError(err.message || "Tidak dapat terhubung ke server.");
    } finally {
      setSavingNames(false);
    }
  };

  const handleDescriptive = async () => {
    if (!result || !namesSaved) {
      setDescriptiveError("Simpan nama variabel terlebih dahulu.");
      return;
    }

    if (numericColumns.length === 0) {
      setDescriptiveError("Tidak ada variabel numerik untuk dihitung.");
      return;
    }

    setDescriptiveLoading(true);
    setDescriptiveError("");
    setDescriptiveResults(null);

    try {
      const response = await fetch(`${API_URL}/api/descriptive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataset_id: result.dataset_id,
          columns: numericColumns.map((column) => column.name),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Gagal menghitung statistik deskriptif.");
      }

      setDescriptiveResults(data);
    } catch (err) {
      setDescriptiveError(err.message || "Tidak dapat terhubung ke server.");
    } finally {
      setDescriptiveLoading(false);
    }
  };

  const handleRunAssumptions = async () => {
    if (!result || !namesSaved) {
      setAssumptionsError("Simpan nama variabel terlebih dahulu.");
      return;
    }

    if (selectedX.length === 0 || !selectedY) {
      setAssumptionsError("Pilih variabel X dan Y terlebih dahulu.");
      return;
    }

    setAssumptionsLoading(true);
    setAssumptionsError("");
    setAssumptionsResults(null);

    try {
      const response = await fetch(`${API_URL}/api/assumptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataset_id: result.dataset_id,
          x_columns: selectedX,
          y_column: selectedY,
          alpha: Number(alpha),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Uji asumsi klasik gagal dijalankan.");
      }

      setAssumptionsResults(data);
    } catch (err) {
      setAssumptionsError(
        err.message || "Tidak dapat terhubung ke server."
      );
    } finally {
      setAssumptionsLoading(false);
    }
  };

  const numericColumns = result
    ? result.columns.filter((column) =>
        /^(int|float|uint)/i.test(column.type)
      )
    : [];

  const handleRunAnalysis = async () => {
    if (!result || !namesSaved) {
      setAnalysisError("Simpan nama variabel terlebih dahulu.");
      return;
    }

    if (selectedX.length === 0) {
      setAnalysisError("Pilih minimal satu variabel X.");
      return;
    }

    if (!selectedY) {
      setAnalysisError("Pilih variabel Y terlebih dahulu.");
      return;
    }

    if (selectedX.includes(selectedY)) {
      setAnalysisError("Variabel Y tidak boleh sama dengan variabel X.");
      return;
    }

    setRunningAnalysis(true);
    setAnalysisError("");
    setAnalysisResults(null);

    const payload = {
      dataset_id: result.dataset_id,
      x_columns: selectedX,
      y_column: selectedY,
      alpha: Number(alpha),
    };

    try {
      const endpoints = ["analysis", "hypotheses", "conclusions"];

      const responses = await Promise.all(
        endpoints.map((endpoint) =>
          fetch(`${API_URL}/api/${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        )
      );

      const data = await Promise.all(
        responses.map(async (response) => {
          const body = await response.json();
          if (!response.ok) {
            throw new Error(body.detail || "Analisis gagal dijalankan.");
          }
          return body;
        })
      );

      setAnalysisResults({
        analysis: data[0],
        hypotheses: data[1],
        conclusions: data[2],
      });
    } catch (err) {
      setAnalysisError(err.message || "Tidak dapat terhubung ke server.");
    } finally {
      setRunningAnalysis(false);
    }
  };

  const formatStat = (value, digits = 2) => {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) {
      return "—";
    }

    return Number(value).toLocaleString("id-ID", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  };

  const formatP = (value) => {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) {
      return "—";
    }

    return Number(value) < 0.001 ? "< 0,001" : formatStat(value, 3);
  };

  const workflowSteps = [
    { title: "Upload dataset", detail: "Masukkan file penelitian", done: Boolean(result) },
    { title: "Identifikasi variabel", detail: "Beri nama variabel", done: Boolean(namesSaved) },
    { title: "Statistik deskriptif", detail: "Kenali karakteristik data", done: Boolean(descriptiveResults) },
    { title: "Analisis penelitian", detail: "Uji asumsi dan hipotesis", done: Boolean(analysisResults) },
  ];
  const completedSteps = workflowSteps.filter((step) => step.done).length;
  const workflowProgress = Math.round(completedSteps / workflowSteps.length * 100);

  return (
    <div className="app">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <img src="/statly-logo.png" alt="Statly Logo" />
          </div>
          <div>
            <h2>Statly</h2>
            <span>PLATFORM ANALISIS STATISTIK</span>
          </div>
          <button className="mobile-close" onClick={() => setMobileMenu(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="nav-label">MENU UTAMA</div>
        <nav className="navigation">
          <a
            className={`nav-item ${activeMenu === "dashboard" ? "active" : ""}`}
            href="#dashboard"
            onClick={() => { setActiveMenu("dashboard"); setMobileMenu(false); }}
          >
            <Home size={19} /> Dashboard
          </a>
          <a
            className={`nav-item ${activeMenu === "upload" ? "active" : ""}`}
            href="#upload"
            onClick={() => { setActiveMenu("upload"); setMobileMenu(false); }}
          >
            <FileSpreadsheet size={19} /> Dataset
          </a>
          <a
            className={`nav-item ${activeMenu === "analysis" ? "active" : ""}`}
            href="#analysis"
            onClick={() => { setActiveMenu("analysis"); setMobileMenu(false); }}
          >
            <BarChart3 size={19} /> Analisis Statistik
          </a>
          <a
            className={`nav-item ${activeMenu === "guide" ? "active" : ""}`}
            href="#guide"
            onClick={() => { setActiveMenu("guide"); setMobileMenu(false); }}
          >
            <BookOpen size={19} /> Panduan
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="privacy-card">
            <ShieldCheck size={21} />
            <div>
              <strong>Privasi Terjaga</strong>
              <p>Data diproses sementara di server dan tidak disimpan permanen.</p>
            </div>
          </div>
          <div className="sidebar-footer">
            <span>Statly v1.0</span>
            <span>© 2026 Statly</span>
          </div>
        </div>
      </aside>

      {mobileMenu && (
        <div className="sidebar-overlay" onClick={() => setMobileMenu(false)} />
      )}

      <main className="main-content" id="dashboard">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileMenu(true)}>
            <Menu size={23} />
          </button>
          <div className="breadcrumb">
            Workspace <ChevronRight size={15} /> <strong>Dashboard</strong>
          </div>
          <div className="topbar-right">
            <span className="status-dot" />
            <span>System Online</span>
          </div>
        </header>

        <div className="page-container">
          <section className="welcome-section">
            <div>
              <div className="eyebrow">PLATFORM ANALISIS STATISTIK</div>
              <h1>Selamat datang di <span>Statly.</span></h1>
              <p>
                Olah data, lakukan analisis statistik, dan dapatkan
                kesimpulan penelitian dengan lebih mudah.
              </p>
            </div>
            <div className="welcome-illustration">
              <div className="illustration-circle">
                <BarChart3 size={53} />
              </div>
              <div className="floating-icon icon-one"><Activity size={20} /></div>
              <div className="floating-icon icon-two"><Database size={20} /></div>
            </div>
          </section>

          <section className="stats-grid dashboard-stats">
            <div className="stat-card">
              <div className="stat-icon blue"><FileSpreadsheet size={21} /></div>
              <div>
                <span>Status dataset</span>
                <h3>{result ? "Siap dianalisis" : "Belum ada dataset"}</h3>
                <small>{result ? result.filename : "Unggah CSV atau XLSX untuk memulai"}</small>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon purple"><Database size={21} /></div>
              <div>
                <span>Jumlah observasi</span>
                <h3>{result ? Number(result.total_rows).toLocaleString("id-ID") : "—"}</h3>
                <small>{result ? `${result.total_columns} kolom terdeteksi` : "Menunggu dataset diunggah"}</small>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon cyan"><BarChart3 size={21} /></div>
              <div>
                <span>Variabel numerik</span>
                <h3>{result ? numericColumns.length : "—"}</h3>
                <small>{result ? "Tersedia untuk analisis" : "Terdeteksi otomatis"}</small>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon green"><ShieldCheck size={21} /></div>
              <div>
                <span>Progres penelitian</span>
                <h3>{workflowProgress}%</h3>
                <small>{completedSteps} dari 4 tahapan selesai</small>
              </div>
            </div>
          </section>

          <section className="workflow-panel">
            <div className="workflow-heading">
              <div>
                <div className="eyebrow">RESEARCH WORKSPACE</div>
                <h2>Alur penelitianmu</h2>
                <p>Ikuti tahapan berikut untuk mendapatkan hasil analisis yang terstruktur.</p>
              </div>
              <div className="workflow-progress-number">{workflowProgress}%</div>
            </div>
            <div className="workflow-progress-track">
              <div className="workflow-progress-fill" style={{ width: `${workflowProgress}%` }} />
            </div>
            <div className="workflow-steps">
              {workflowSteps.map((step, index) => (
                <div className={`workflow-step ${step.done ? "is-complete" : ""}`} key={step.title}>
                  <div className="workflow-step-number">
                    {step.done ? <CheckCircle2 size={18} /> : `0${index + 1}`}
                  </div>
                  <div>
                    <strong>{step.title}</strong>
                    <span>{step.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="workspace-section" id="upload">
            <div className="section-heading">
              <div>
                <div className="eyebrow">MULAI ANALISIS</div>
                <h2>Upload Dataset</h2>
                <p>Unggah data penelitian untuk memulai proses analisis statistik.</p>
              </div>
              <div className="step-indicator">
                <span className="step-active">01</span>
                <span>Upload Data</span>
              </div>
            </div>

            <div
              className={`upload-area ${file ? "has-file" : ""}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                selectFile(e.dataTransfer.files[0]);
              }}
              onClick={() => fileInput.current?.click()}
            >
              <input
                ref={fileInput}
                type="file"
                accept=".csv,.xlsx"
                hidden
                onChange={(e) => selectFile(e.target.files[0])}
              />

              <div className="upload-icon">
                <UploadCloud size={32} />
              </div>

              {file ? (
                <>
                  <h3>{file.name}</h3>
                  <p>{(file.size / 1024).toFixed(1)} KB · Klik untuk mengganti file</p>
                </>
              ) : (
                <>
                  <h3>Drag & drop file dataset di sini</h3>
                  <p>atau <span>pilih file dari perangkat</span></p>
                  <div className="file-formats">
                    <span><FileSpreadsheet size={15} /> CSV</span>
                    <span><FileSpreadsheet size={15} /> XLSX</span>
                    <span>Maks. 10 MB</span>
                  </div>
                </>
              )}
            </div>

            {error && (
              <div className="message error-message">
                <AlertCircle size={18} /> {error}
              </div>
            )}

            {result && (
              <div className="upload-result">
                <div className="success-heading">
                  <CheckCircle2 size={21} />
                  <strong>Dataset berhasil diunggah!</strong>
                </div>
                <div className="result-grid">
                  <div><span>Nama file</span><strong>{result.filename}</strong></div>
                  <div><span>Jumlah baris</span><strong>{result.total_rows}</strong></div>
                  <div><span>Jumlah kolom</span><strong>{result.total_columns}</strong></div>
                </div>
                <div className="dataset-id">
                  <span>Dataset ID</span>
                  <code>{result.dataset_id}</code>
                </div>
              </div>
            )}

            {result && (
              <div className="variable-form">
                <div className="variable-form-heading">
                  <div>
                    <div className="eyebrow">LANGKAH SELANJUTNYA</div>
                    <h3>Identifikasi Variabel</h3>
                    <p>Berikan nama yang sesuai untuk setiap variabel penelitianmu.</p>
                  </div>
                  {namesSaved && <span className="saved-label">Tersimpan</span>}
                </div>

                <div className="variable-list">
                  {result.columns.map((column, index) => (
                    <div className="variable-field" key={column.name}>
                      <label htmlFor={`variable-${index}`}>
                        <span className="variable-code">{column.name}</span>
                        <span>Nama variabel</span>
                      </label>
                      <input
                        id={`variable-${index}`}
                        type="text"
                        maxLength={100}
                        value={variableNames[column.name] ?? ""}
                        onChange={(e) => {
                          setVariableNames((previous) => ({
                            ...previous,
                            [column.name]: e.target.value,
                          }));
                          setNamesSaved(false);
                        }}
                        placeholder={`Masukkan nama untuk ${column.name}`}
                      />
                    </div>
                  ))}
                </div>

                <div className="variable-form-footer">
                  <span>Nama ini akan digunakan dalam tabel dan kesimpulan analisis.</span>
                  <button
                    className="primary-button"
                    onClick={handleSaveNames}
                    disabled={savingNames || namesSaved}
                  >
                    {savingNames
                      ? "Menyimpan..."
                      : namesSaved
                        ? "Nama Berhasil Disimpan"
                        : "Simpan Nama Variabel"}
                    {!savingNames && !namesSaved && <ChevronRight size={18} />}
                  </button>
                </div>
              </div>
            )}

            {result && namesSaved && (
              <div className="variable-form descriptive-section">
                <div className="variable-form-heading">
                  <div>
                    <div className="eyebrow">ANALISIS DATA AWAL</div>
                    <h3>Statistik Deskriptif</h3>
                    <p>Lihat gambaran umum data setiap variabel numerik.</p>
                  </div>
                </div>

                {descriptiveError && (
                  <div className="message error-message">
                    <AlertCircle size={18} /> {descriptiveError}
                  </div>
                )}

                <div className="variable-form-footer">
                  <span>
                    {numericColumns.length} variabel numerik tersedia.
                  </span>
                  <button
                    className="primary-button"
                    onClick={handleDescriptive}
                    disabled={descriptiveLoading || numericColumns.length === 0}
                  >
                    {descriptiveLoading ? (
                      <><LoaderCircle size={18} className="spin" /> Menghitung...</>
                    ) : (
                      <>Hitung Statistik Deskriptif <ChevronRight size={18} /></>
                    )}
                  </button>
                </div>

                {descriptiveResults && (
                  <div className="descriptive-results">
                    <div className="success-heading">
                      <CheckCircle2 size={20} />
                      <strong>Statistik deskriptif berhasil dihitung</strong>
                    </div>
                    <div className="table-wrapper">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Statistik</th>
                            {Object.keys(descriptiveResults.statistics).map((column) => (
                              <th key={column}>
                                {variableNames[column] || column}
                                <small>({column})</small>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            ["Jumlah Data", "count"],
                            ["Jumlah Nilai", "sum"],
                            ["Mean", "mean"],
                            ["Median", "median"],
                            ["Modus", "mode"],
                            ["Standar Deviasi", "std_dev"],
                            ["Varians", "variance"],
                            ["Minimum", "minimum"],
                            ["Maksimum", "maximum"],
                            ["Range", "range"],
                          ].map(([label, key]) => (
                            <tr key={key}>
                              <td><strong>{label}</strong></td>
                              {Object.values(descriptiveResults.statistics).map((item, index) => (
                                <td key={index}>
                                  {key === "mode"
                                    ? item.mode.map((value) => formatStat(value)).join(", ")
                                    : key === "count"
                                      ? item[key]
                                      : formatStat(item[key])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {result && namesSaved && (
              <div className="variable-form analysis-config">
                <div className="variable-form-heading">
                  <div>
                    <div className="eyebrow">LANGKAH ANALISIS</div>
                    <h3>Tentukan Variabel Penelitian</h3>
                    <p>Pilih variabel bebas (X) dan variabel terikat (Y).</p>
                  </div>
                  <span className="saved-label">Siap dianalisis</span>
                </div>

                <div className="analysis-selection-grid">
                  <div className="selection-panel">
                    <h4>Variabel Bebas (X)</h4>
                    <p>Pilih satu atau lebih variabel independen.</p>
                    {numericColumns.map((column) => (
                      <label className="selection-option" key={column.name}>
                        <input
                          type="checkbox"
                          checked={selectedX.includes(column.name)}
                          disabled={selectedY === column.name}
                          onChange={(e) => {
                            setSelectedX((previous) =>
                              e.target.checked
                                ? [...previous, column.name]
                                : previous.filter((item) => item !== column.name)
                            );
                            setAnalysisResults(null);
                          }}
                        />
                        <span>
                          <strong>{variableNames[column.name] || column.name}</strong>
                          <small>{column.name} · {column.type}</small>
                        </span>
                      </label>
                    ))}
                  </div>

                  <div className="selection-panel">
                    <h4>Variabel Terikat (Y)</h4>
                    <p>Pilih satu variabel dependen.</p>
                    <select
                      className="analysis-select"
                      value={selectedY}
                      onChange={(e) => {
                        setSelectedY(e.target.value);
                        setSelectedX((previous) =>
                          previous.filter((item) => item !== e.target.value)
                        );
                        setAnalysisResults(null);
                      }}
                    >
                      <option value="">Pilih variabel Y</option>
                      {numericColumns.map((column) => (
                        <option
                          key={column.name}
                          value={column.name}
                          disabled={selectedX.includes(column.name)}
                        >
                          {variableNames[column.name] || column.name} ({column.name})
                        </option>
                      ))}
                    </select>
                    {selectedY && (
                      <div className="selected-variable">
                        Y = {variableNames[selectedY] || selectedY}
                      </div>
                    )}
                  </div>
                </div>

                <div className="alpha-setting">
                  <label htmlFor="alpha-level">Tingkat Signifikansi (α)</label>
                  <select
                    id="alpha-level"
                    className="analysis-select alpha-select"
                    value={alpha}
                    onChange={(e) => setAlpha(e.target.value)}
                  >
                    {Array.from({ length: 10 }, (_, index) => {
                      const value = ((index + 1) * 5 / 100).toFixed(2);
                      return (
                        <option key={value} value={value}>
                          {(Number(value) * 100).toFixed(0)}%
                        </option>
                      );
                    })}
                  </select>
                  <small>Nilai standar penelitian adalah 5%.</small>
                </div>

                {numericColumns.length < 2 && (
                  <div className="message error-message">
                    Dataset harus memiliki minimal dua kolom numerik.
                  </div>
                )}

                {analysisError && (
                  <div className="message error-message">
                    <AlertCircle size={18} /> {analysisError}
                  </div>
                )}

                <div className="variable-form-footer">
                  <span>
                    {selectedX.length} variabel X dipilih.
                    Analisis menggunakan {alpha === "0.05" ? "α = 5%" : `α = ${(Number(alpha) * 100).toFixed(0)}%`}.
                  </span>
                  <button
                    className="secondary-button"
                    onClick={handleRunAssumptions}
                    disabled={assumptionsLoading || selectedX.length === 0 || !selectedY}
                  >
                    {assumptionsLoading ? (
                      <><LoaderCircle size={18} className="spin" /> Menguji...</>
                    ) : (
                      <>Uji Asumsi Klasik <ShieldCheck size={18} /></>
                    )}
                  </button>
                  <button
                    className="primary-button"
                    onClick={handleRunAnalysis}
                    disabled={runningAnalysis || numericColumns.length < 2}
                  >
                    {runningAnalysis ? (
                      <><LoaderCircle size={18} className="spin" /> Menganalisis...</>
                    ) : (
                      <>Mulai Analisis <ChevronRight size={18} /></>
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className="upload-actions">
              <div className="upload-note">
                <ShieldCheck size={17} />
                Data diproses sementara dan tidak disimpan permanen.
              </div>
              <button
                className="primary-button"
                disabled={!file || loading}
                onClick={(e) => {
                  e.stopPropagation();
                  handleUpload();
                }}
              >
                {loading ? (
                  <><LoaderCircle size={18} className="spin" /> Mengunggah...</>
                ) : (
                  <>Upload Dataset <ChevronRight size={18} /></>
                )}
              </button>
            </div>
          </section>

          {analysisResults && (
            <section className="results-section" id="analysis-results">
              {(() => {
                const a = analysisResults.analysis;
                const c = analysisResults.conclusions;
                const h = analysisResults.hypotheses;
                const reg = a.regression;

                return (
                  <>
                    <div className="section-heading">
                      <div>
                        <div className="eyebrow">HASIL PERHITUNGAN</div>
                        <h2>Hasil Analisis Statistik</h2>
                        <p>
                          {c.filename} · {c.observations} observasi ·
                          Alpha {(c.alpha * 100).toFixed(0)}%
                        </p>
                      </div>
                      <span className="saved-label">Analisis berhasil</span>
                    </div>

                    <div className="result-summary-grid">
                      <div className="summary-card">
                        <span>Multiple R</span>
                        <strong>{formatStat(c.correlation.multiple_r)}</strong>
                        <small>{c.correlation.multiple_r_strength}</small>
                      </div>
                      <div className="summary-card">
                        <span>R Square</span>
                        <strong>{formatStat(c.determination.r_squared)}</strong>
                        <small>{formatStat(c.determination.r_squared_percentage, 2)}% variasi Y</small>
                      </div>
                      <div className="summary-card">
                        <span>Adjusted R Square</span>
                        <strong>{formatStat(c.determination.adjusted_r_squared)}</strong>
                        <small>Koefisien determinasi terkoreksi</small>
                      </div>
                      <div className="summary-card">
                        <span>Jumlah Observasi</span>
                        <strong>{c.observations}</strong>
                        <small>Data yang dianalisis</small>
                      </div>
                    </div>

                    <div className="result-panel">
                      <div className="result-panel-heading">
                        <div className="analysis-icon purple"><Activity size={20} /></div>
                        <div>
                          <h3>1. Analisis Korelasi Pearson</h3>
                          <p>Hubungan setiap variabel bebas dengan variabel terikat.</p>
                        </div>
                      </div>
                      <div className="table-scroll">
                        <table className="result-table">
                          <thead>
                            <tr>
                              <th>Variabel</th>
                              <th>Koefisien</th>
                              <th>Signifikansi</th>
                              <th>Arah</th>
                              <th>Kategori</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.correlation.results.map((item) => (
                              <tr key={item.variable}>
                                <td>{item.variable_name}</td>
                                <td>{formatStat(item.coefficient)}</td>
                                <td>{formatP(item.p_value)}</td>
                                <td>{item.direction}</td>
                                <td>{item.strength}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="result-conclusion">{c.correlation.conclusion}</p>
                    </div>

                    <div className="result-panel">
                      <div className="result-panel-heading">
                        <div className="analysis-icon green"><ChartNoAxesCombined size={20} /></div>
                        <div>
                          <h3>2. Koefisien Determinasi</h3>
                          <p>Besarnya kemampuan model dalam menjelaskan variasi Y.</p>
                        </div>
                      </div>
                      <div className="metric-row">
                        <div><span>R Square</span><strong>{formatStat(c.determination.r_squared_percentage, 2)}%</strong></div>
                        <div><span>Adjusted R Square</span><strong>{formatStat(c.determination.adjusted_r_squared * 100, 2)}%</strong></div>
                      </div>
                      <p className="result-conclusion">{c.determination.conclusion}</p>
                    </div>

                    <div className="result-panel">
                      <div className="result-panel-heading">
                        <div className="analysis-icon blue"><BarChart3 size={20} /></div>
                        <div>
                          <h3>3. Regresi Linear Berganda</h3>
                          <p>Persamaan regresi dan koefisien tidak terstandarisasi (B).</p>
                        </div>
                      </div>
                      <div className="equation-box">
                        <span>Persamaan regresi</span>
                        <strong>{c.regression.equation}</strong>
                      </div>
                      <div className="table-scroll">
                        <table className="result-table">
                          <thead>
                            <tr>
                              <th>Variabel</th>
                              <th>Koefisien B</th>
                              <th>Std. Error</th>
                              <th>t hitung</th>
                              <th>Sig.</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>Konstanta</td>
                              <td>{formatStat(reg.coefficients.const.coefficient)}</td>
                              <td>{formatStat(reg.coefficients.const.std_error)}</td>
                              <td>{formatStat(reg.coefficients.const.t_statistic)}</td>
                              <td>{formatP(reg.coefficients.const.p_value)}</td>
                            </tr>
                            {a.independent_variables.map((column) => (
                              <tr key={column}>
                                <td>{a.independent_variable_names[column] || column}</td>
                                <td>{formatStat(reg.coefficients[column].coefficient)}</td>
                                <td>{formatStat(reg.coefficients[column].std_error)}</td>
                                <td>{formatStat(reg.coefficients[column].t_statistic)}</td>
                                <td>{formatP(reg.coefficients[column].p_value)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="result-conclusion">{c.regression.conclusion}</p>
                    </div>

                    <div className="result-panel">
                      <div className="result-panel-heading">
                        <div className="analysis-icon orange"><Activity size={20} /></div>
                        <div>
                          <h3>4. Uji F (Simultan)</h3>
                          <p>Pengujian pengaruh seluruh variabel X secara bersama-sama.</p>
                        </div>
                      </div>
                      <div className="metric-row">
                        <div><span>F hitung</span><strong>{formatStat(c.f_test.f_statistic)}</strong></div>
                        <div><span>F tabel</span><strong>{formatStat(c.f_test.f_critical)}</strong></div>
                        <div><span>Signifikansi</span><strong>{formatP(c.f_test.p_value)}</strong></div>
                      </div>
                      <div className={`decision-label ${c.f_test.significant ? "decision-success" : "decision-warning"}`}>
                        {c.f_test.decision}
                      </div>
                      <p className="result-conclusion">{c.f_test.conclusion}</p>
                    </div>

                    <div className="result-panel">
                      <div className="result-panel-heading">
                        <div className="analysis-icon pink"><Activity size={20} /></div>
                        <div>
                          <h3>5. Uji t (Parsial)</h3>
                          <p>Pengujian pengaruh setiap variabel X secara individual.</p>
                        </div>
                      </div>
                      <div className="table-scroll">
                        <table className="result-table">
                          <thead>
                            <tr>
                              <th>Variabel</th>
                              <th>t hitung</th>
                              <th>t tabel</th>
                              <th>Sig.</th>
                              <th>Keputusan</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.t_test.results.map((item) => (
                              <tr key={item.variable}>
                                <td>{item.variable_name}</td>
                                <td>{formatStat(item.t_statistic)}</td>
                                <td>{formatStat(item.t_critical)}</td>
                                <td>{formatP(item.p_value)}</td>
                                <td>
                                  <span className={`decision-label ${item.significant ? "decision-success" : "decision-warning"}`}>
                                    {item.significant ? "Signifikan" : "Tidak signifikan"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="result-conclusion">{c.t_test.conclusion}</p>
                    </div>

                    <div className="result-panel">
                      <div className="result-panel-heading">
                        <div className="analysis-icon purple"><BookOpen size={20} /></div>
                        <div>
                          <h3>6. Pengujian Hipotesis</h3>
                          <p>Hipotesis penelitian dan aturan pengambilan keputusan.</p>
                        </div>
                      </div>

                      {h.partial_hypotheses.map((item) => (
                        <div className="hypothesis-item" key={item.variable}>
                          <h4>Hipotesis parsial: {item.variable_name}</h4>
                          <p><strong>H0:</strong> {item.h0}</p>
                          <p><strong>H1:</strong> {item.h1}</p>
                          <div className="decision-rules">
                            <span>H0 ditolak: {item.decision_rule.reject_h0}</span>
                            <span>H0 tidak ditolak: {item.decision_rule.fail_to_reject_h0}</span>
                          </div>
                        </div>
                      ))}

                      <div className="hypothesis-item">
                        <h4>Hipotesis simultan</h4>
                        <p><strong>H0:</strong> {h.simultaneous_hypothesis.h0}</p>
                        <p><strong>H1:</strong> {h.simultaneous_hypothesis.h1}</p>
                        <div className="decision-rules">
                          <span>H0 ditolak: {h.simultaneous_hypothesis.decision_rule.reject_h0}</span>
                          <span>H0 tidak ditolak: {h.simultaneous_hypothesis.decision_rule.fail_to_reject_h0}</span>
                        </div>
                      </div>
                    </div>

                    <div className="result-panel final-conclusion">
                      <div className="result-panel-heading">
                        <div className="analysis-icon green"><CheckCircle2 size={20} /></div>
                        <div>
                          <h3>7. Kesimpulan Penelitian</h3>
                          <p>Ringkasan hasil analisis secara keseluruhan.</p>
                        </div>
                      </div>
                      <p className="result-conclusion">{c.overall_conclusion}</p>
                    </div>
                  </>
                );
              })()}
            </section>
          )}

          {assumptionsError && (
            <div className="message error-message">
              <AlertCircle size={18} /> {assumptionsError}
            </div>
          )}

          {assumptionsResults && (
            <section className="assumptions-results" id="assumptions-results">
              <div className="assumptions-heading">
                <div>
                  <div className="eyebrow">HASIL PENGUJIAN</div>
                  <h2>Uji Asumsi Klasik</h2>
                  <p>
                    Dataset {assumptionsResults.filename} ·
                    {assumptionsResults.observations} observasi ·
                    α = {(assumptionsResults.alpha * 100).toFixed(0)}%
                  </p>
                </div>
                <ShieldCheck size={30} />
              </div>

              <div className="assumption-card">
                <div className="assumption-card-heading">
                  <h3>1. Uji Normalitas</h3>
                  <span className={`assumption-status ${assumptionsResults.normality.passed ? "passed" : "failed"}`}>
                    {assumptionsResults.normality.passed ? "Terpenuhi" : "Tidak terpenuhi"}
                  </span>
                </div>
                <p>Metode: Shapiro-Wilk</p>
                <div className="assumption-stats">
                  <span>Statistik: <strong>{formatStat(assumptionsResults.normality.statistic)}</strong></span>
                  <span>Sig.: <strong>{formatP(assumptionsResults.normality.p_value)}</strong></span>
                </div>
                <p className="assumption-conclusion">
                  {assumptionsResults.normality.passed
                    ? "Nilai signifikansi lebih besar dari α. Residual berdistribusi normal."
                    : "Nilai signifikansi lebih kecil atau sama dengan α. Residual tidak memenuhi asumsi normalitas."}
                </p>
              </div>

              <div className="assumption-card">
                <div className="assumption-card-heading">
                  <h3>2. Uji Multikolinearitas</h3>
                  <span className={`assumption-status ${assumptionsResults.multicollinearity.passed ? "passed" : "failed"}`}>
                    {assumptionsResults.multicollinearity.passed ? "Terpenuhi" : "Tidak terpenuhi"}
                  </span>
                </div>
                <p>Metode: Tolerance dan Variance Inflation Factor (VIF)</p>
                <div className="assumption-table-wrap">
                  <table className="assumption-table">
                    <thead>
                      <tr><th>Variabel</th><th>Tolerance</th><th>VIF</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {Object.entries(assumptionsResults.multicollinearity.variables).map(([name, item]) => (
                        <tr key={name}>
                          <td>{variableNames[name] || name}</td>
                          <td>{formatStat(item.tolerance, 3)}</td>
                          <td>{formatStat(item.vif, 3)}</td>
                          <td>{item.passed ? "Terpenuhi" : "Tidak terpenuhi"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="assumption-conclusion">
                  Kriteria: Tolerance &gt; 0,10 dan VIF &lt; 10.
                  {assumptionsResults.multicollinearity.passed
                    ? " Seluruh variabel bebas tidak menunjukkan gejala multikolinearitas."
                    : " Terdapat variabel yang menunjukkan gejala multikolinearitas."}
                </p>
              </div>

              <div className="assumption-card">
                <div className="assumption-card-heading">
                  <h3>3. Uji Heteroskedastisitas</h3>
                  <span className={`assumption-status ${assumptionsResults.heteroskedasticity.passed ? "passed" : "failed"}`}>
                    {assumptionsResults.heteroskedasticity.passed ? "Terpenuhi" : "Tidak terpenuhi"}
                  </span>
                </div>
                <p>Metode: Glejser</p>
                <div className="assumption-table-wrap">
                  <table className="assumption-table">
                    <thead>
                      <tr><th>Variabel</th><th>Koefisien</th><th>Sig.</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {Object.entries(assumptionsResults.heteroskedasticity.variables).map(([name, item]) => (
                        <tr key={name}>
                          <td>{variableNames[name] || name}</td>
                          <td>{formatStat(item.coefficient)}</td>
                          <td>{formatP(item.p_value)}</td>
                          <td>{item.passed ? "Terpenuhi" : "Tidak terpenuhi"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="assumption-conclusion">
                  {assumptionsResults.heteroskedasticity.passed
                    ? "Seluruh nilai signifikansi lebih besar dari α. Tidak ditemukan indikasi heteroskedastisitas berdasarkan uji Glejser."
                    : "Terdapat nilai signifikansi yang lebih kecil atau sama dengan α. Terdapat indikasi heteroskedastisitas."}
                </p>
              </div>

              <div className="assumption-card">
                <div className="assumption-card-heading">
                  <h3>4. Uji Autokorelasi</h3>
                  <span className="assumption-status pending">Perlu pembanding</span>
                </div>
                <p>Metode: Durbin-Watson</p>
                <div className="assumption-stats">
                  <span>Nilai Durbin-Watson:
                    <strong>{formatStat(assumptionsResults.autocorrelation.statistic)}</strong>
                  </span>
                </div>
                <p className="assumption-conclusion">
                  {assumptionsResults.autocorrelation.note}
                </p>
              </div>
            </section>
          )}

          <section className="analysis-section" id="analysis">
            <div className="section-heading">
              <div>
                <div className="eyebrow">FITUR STATISTIK</div>
                <h2>Analisis yang tersedia</h2>
                <p>Berbagai metode statistik untuk mendukung penelitianmu.</p>
              </div>
            </div>

            <div className="analysis-grid">
              <div className="analysis-card">
                <div className="analysis-icon blue"><Activity size={21} /></div>
                <h3>Statistik Deskriptif</h3>
                <p>Mean, median, modus, standar deviasi, varians, dan lainnya.</p>
              </div>
              <div className="analysis-card">
                <div className="analysis-icon purple"><ChartNoAxesCombined size={21} /></div>
                <h3>Korelasi</h3>
                <p>Analisis hubungan antarvariabel menggunakan Pearson dan Spearman.</p>
              </div>
              <div className="analysis-card">
                <div className="analysis-icon green"><BarChart3 size={21} /></div>
                <h3>Regresi Linear</h3>
                <p>Analisis regresi linear sederhana maupun berganda.</p>
              </div>
              <div className="analysis-card">
                <div className="analysis-icon orange"><Activity size={21} /></div>
                <h3>Uji t (Parsial)</h3>
                <p>Mengetahui signifikansi pengaruh setiap variabel bebas.</p>
              </div>
              <div className="analysis-card">
                <div className="analysis-icon pink"><BarChart3 size={21} /></div>
                <h3>Uji F (Simultan)</h3>
                <p>Mengetahui signifikansi variabel bebas secara bersama-sama.</p>
              </div>
            </div>
          </section>

          <section className="guide-section" id="guide">
            <div className="section-heading">
              <div>
                <div className="eyebrow">PANDUAN PENGGUNAAN</div>
                <h2>Mulai gunakan Statly</h2>
                <p>Ikuti langkah berikut untuk melakukan analisis statistik.</p>
              </div>
            </div>

            <div className="guide-grid">
              <div className="guide-step">
                <span className="guide-number">01</span>
                <h3>Upload Dataset</h3>
                <p>Unggah dataset penelitian dalam format Excel melalui bagian Upload Dataset.</p>
              </div>
              <div className="guide-step">
                <span className="guide-number">02</span>
                <h3>Pilih Variabel</h3>
                <p>Tentukan variabel yang akan dianalisis dan berikan nama variabel sesuai penelitian.</p>
              </div>
              <div className="guide-step">
                <span className="guide-number">03</span>
                <h3>Statistik Deskriptif</h3>
                <p>Lihat ringkasan data seperti mean, median, standar deviasi, varians, dan lainnya.</p>
              </div>
              <div className="guide-step">
                <span className="guide-number">04</span>
                <h3>Uji Asumsi</h3>
                <p>Periksa hasil uji normalitas, multikolinearitas, heteroskedastisitas, dan autokorelasi.</p>
              </div>
              <div className="guide-step">
                <span className="guide-number">05</span>
                <h3>Baca Hasil Analisis</h3>
                <p>Pelajari hasil pengujian hipotesis dan kesimpulan berdasarkan data penelitian.</p>
              </div>
            </div>
          </section>

          <footer className="page-footer">
            <span>Statly — Statistical Analysis Platform</span>
            <span>Dibuat untuk mempermudah analisis data penelitian.</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default App;
