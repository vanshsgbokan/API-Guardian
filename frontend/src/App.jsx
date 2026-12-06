import { apiFetch } from "./api";
import GuardianAI from "./GuardianAI";
import Recommendations from "./Recommendations";
import { generatePDF } from "./pdfReport";
import History from "./History";

import { useMemo, useState } from "react";
import Scene from "./Scene";

import {
  ShieldCheck,
  ArrowUpRight,
  GitCompare,
  AlertTriangle,
  CheckCircle,
  LoaderCircle,
  Download,
  Upload,
  Search,
  Activity,
  ShieldAlert,
} from "lucide-react";

import "./App.css";

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

// Previous API example
const oldExample = JSON.stringify(
  {
    openapi: "3.0.0",
    info: {
      title: "Student API",
      version: "1.0",
    },
    paths: {
      "/students": {
        get: {
          responses: {
            "200": { description: "Success" },
          },
        },
        post: {
          responses: {
            "201": { description: "Created" },
          },
        },
      },
      "/teachers": {
        get: {
          responses: {
            "200": { description: "Success" },
          },
        },
      },
    },
  },
  null,
  2
);

// Updated API example
const newExample = JSON.stringify(
  {
    openapi: "3.0.0",
    info: {
      title: "Student API",
      version: "2.0",
    },
    paths: {
      "/students": {
        get: {
          responses: {
            "200": { description: "Success" },
          },
        },
      },
    },
  },
  null,
  2
);

// Download helper
function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function App() {
  const [oldAPI, setOldAPI] = useState(oldExample);
  const [newAPI, setNewAPI] = useState(newExample);

  const [oldFileName, setOldFileName] = useState("");
  const [newFileName, setNewFileName] = useState("");

  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  // Upload OpenAPI JSON files
  async function handleFileUpload(event, version) {
    const file = event.target.files?.[0];

    if (!file) return;

    event.target.value = "";
    setError("");

    if (!file.name.toLowerCase().endsWith(".json")) {
      setError("Please select a .json file.");
      return;
    }

    try {
      const content = await file.text();
      const parsed = JSON.parse(content);

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed) ||
        typeof parsed.openapi !== "string" ||
        !parsed.paths ||
        typeof parsed.paths !== "object" ||
        Array.isArray(parsed.paths)
      ) {
        throw new Error(
          "File must contain a valid OpenAPI JSON object with paths."
        );
      }

      const formatted = JSON.stringify(parsed, null, 2);

      if (version === "old") {
        setOldAPI(formatted);
        setOldFileName(file.name);
      } else {
        setNewAPI(formatted);
        setNewFileName(file.name);
      }

      setResults(null);
      setFilter("ALL");
      setSearch("");
    } catch (err) {
      setError(
        err instanceof SyntaxError
          ? "Invalid JSON file. Please check its contents."
          : err.message || "Unable to read JSON file."
      );
    }
  }

  // Filter detected changes
  const filteredChanges = useMemo(() => {
    if (!results) return [];

    return (results.changes || []).filter((change) => {
      const severity = change.severity || "HIGH";

      const matchesFilter =
        filter === "ALL" || severity === filter;

      const matchesSearch = (change.message || "")
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesFilter && matchesSearch;
    });
  }, [results, filter, search]);

  // Send API specifications to Python backend
  async function compareAPIs() {
    setError("");
    setResults(null);
    setLoading(true);
    setFilter("ALL");
    setSearch("");

    try {
      const oldData = JSON.parse(oldAPI);
      const newData = JSON.parse(newAPI);

      if (
        !oldData ||
        !newData ||
        typeof oldData !== "object" ||
        typeof newData !== "object" ||
        Array.isArray(oldData) ||
        Array.isArray(newData)
      ) {
        throw new Error(
          "Both API specifications must be JSON objects."
        );
      }

      const response = await apiFetch(`${API_URL}/compare`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          old_api: oldData,
          new_api: newData,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "API comparison failed."
        );
      }

      if (data.error) {
        throw new Error(data.error);
      }

      if (!Array.isArray(data.changes)) {
        throw new Error(
          "Unexpected response from the backend."
        );
      }

      setResults(data); window.dispatchEvent(new Event("guardian-analysis-saved"));
    } catch (err) {
      if (err instanceof SyntaxError) {
        setError("Invalid JSON. Check both API documents.");
      } else if (err instanceof TypeError) {
        setError(
          "Cannot connect to FastAPI. Make sure the backend is running on port 8000."
        );
      } else {
        setError(err.message || "Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  }

  // Download JSON report
  function downloadJSON() {
    if (!results) return;

    const report = {
      project: "API Guardian",
      generatedAt: new Date().toISOString(),
      previousFile: oldFileName || "Manual input",
      updatedFile: newFileName || "Manual input",
      ...results,
    };

    downloadFile(
      JSON.stringify(report, null, 2),
      "api-guardian-report.json",
      "application/json"
    );
  }

  // Download CSV report
  function downloadCSV() {
    if (!results) return;

    const escapeCSV = (value) =>
      `"${String(value ?? "").replaceAll('"', '""')}"`;

    const rows = [
      ["Severity", "Type", "Message"],
      ...results.changes.map((change) => [
        change.severity || "HIGH",
        change.type || "breaking",
        change.message || "",
      ]),
    ];

    const csv = rows
      .map((row) => row.map(escapeCSV).join(","))
      .join("\r\n");

    downloadFile(
      "\uFEFF" + csv,
      "api-guardian-report.csv",
      "text/csv;charset=utf-8"
    );
  }

  // Restore sample JSON
  function resetExamples() {
    setOldAPI(oldExample);
    setNewAPI(newExample);
    setOldFileName("");
    setNewFileName("");
    setResults(null);
    setError("");
    setFilter("ALL");
    setSearch("");
  }

  return (
    <div className="website">

      {/* NAVIGATION */}
      <nav>
        <div className="logo">
          <ShieldCheck />
          <span>API GUARDIAN</span>
        </div>

        <div className="links">
          <a href="#home">Home</a>
          <a href="#analyzer">Analyzer</a>
          <a href="#history">History</a><a href="#about">About</a>
        </div>
      </nav>

      {/* HERO */}
      <section className="hero" id="home">
        <Scene />

        <div className="content">
          <p>
            EST. 2026 â€” INTELLIGENT API ANALYSIS
          </p>

          <h1>
            CHANGE.
            <br />
            WITHOUT
            <br />
            <span>FEAR.</span>
          </h1>

          <p className="description">
            Detect breaking API changes before they
            impact your applications.
          </p>

          <a className="button" href="#analyzer">
            Start Analyzing
            <ArrowUpRight size={20} />
          </a>
        </div>
      </section>

      {/* BANNER */}
      <div className="banner">
        DETECT âœ³ COMPARE âœ³ PROTECT âœ³
      </div>

      {/* ANALYZER */}
      <section className="analyzer" id="analyzer">
        <p>01 â€” INTELLIGENT ANALYSIS ENGINE</p>

        <h2>Protect your APIs.</h2>

        <p className="description">
          Upload or paste two OpenAPI JSON specifications
          to discover potential compatibility issues.
        </p>

        {/* API EDITORS */}
        <div className="editors">

          {/* PREVIOUS API */}
          <div>
            <h3>Previous API â€” V1</h3>

            <label className="upload-btn">
              <Upload size={17} />
              Upload V1 JSON

              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) =>
                  handleFileUpload(e, "old")
                }
                hidden
              />
            </label>

            {oldFileName && (
              <p className="uploaded-file-name">
                Selected: {oldFileName}
              </p>
            )}

            <textarea
              value={oldAPI}
              onChange={(e) => {
                setOldAPI(e.target.value);
                setOldFileName("");
                setResults(null);
              }}
              placeholder="Paste previous OpenAPI JSON..."
              spellCheck={false}
            />
          </div>

          {/* UPDATED API */}
          <div>
            <h3>Updated API â€” V2</h3>

            <label className="upload-btn">
              <Upload size={17} />
              Upload V2 JSON

              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) =>
                  handleFileUpload(e, "new")
                }
                hidden
              />
            </label>

            {newFileName && (
              <p className="uploaded-file-name">
                Selected: {newFileName}
              </p>
            )}

            <textarea
              value={newAPI}
              onChange={(e) => {
                setNewAPI(e.target.value);
                setNewFileName("");
                setResults(null);
              }}
              placeholder="Paste updated OpenAPI JSON..."
              spellCheck={false}
            />
          </div>

        </div>

        {/* COMPARE + RESET */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "15px",
            marginTop: "30px",
          }}
        >
          <button
            type="button"
            className="compare-btn"
            onClick={compareAPIs}
            disabled={loading}
            style={{ marginTop: 0 }}
          >
            {loading ? (
              <LoaderCircle size={20} />
            ) : (
              <GitCompare size={20} />
            )}

            {loading ? "Analyzing..." : "Compare APIs"}

            <ArrowUpRight size={18} />
          </button>

          <button
            type="button"
            onClick={resetExamples}
            disabled={loading}
            style={{
              padding: "15px 25px",
              borderRadius: "30px",
              border: "1px solid #555",
              background: "#202020",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Reset Example
          </button>
        </div>

        {/* ERROR */}
        {error && (
          <div className="error-message" role="alert">
            <AlertTriangle size={20} />
            <span>{error}</span>
          </div>
        )}

        {/* RESULTS */}
        {results && (
          <div className="results-panel">

            <div className="dashboard-header">
              <div>
                <p>02 â€” COMPATIBILITY REPORT</p>
                <h2>Analysis Results</h2>
              </div>

              <div className="report-actions"><button type="button" onClick={() => generatePDF(results)}>PDF</button>
                <button
                  type="button"
                  onClick={downloadJSON}
                >
                  <Download size={16} />
                  JSON
                </button>

                <button
                  type="button"
                  onClick={downloadCSV}
                >
                  <Download size={16} />
                  CSV
                </button>
              </div>
            </div>

            {/* DASHBOARD STATS */}
            <div className="result-stats">

              <div>
                <ShieldAlert size={24} />
                <p>Breaking Changes</p>
                <h2>
                  {results.breakingChanges ??
                    results.changes.length}
                </h2>
              </div>

              <div>
                <Activity size={24} />
                <p>Risk Score</p>
                <h2>{results.riskScore}/100</h2>
              </div>

              <div>
                <AlertTriangle size={24} />
                <p>Risk Level</p>
                <h2>{results.riskLevel}</h2>
              </div>

            </div>

            {/* RISK BAR */}
            <div className="risk-track">
              <div
                className="risk-fill"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, results.riskScore || 0)
                  )}%`,
                }}
              />
            </div>

            {/* FILTERS */}
            <div className="dashboard-tools">

              <div className="filter-buttons">
                {[
                  "ALL",
                  "CRITICAL",
                  "HIGH",
                  "MEDIUM",
                ].map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={
                      filter === item ? "active" : ""
                    }
                    onClick={() => setFilter(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>

              <div className="search-box">
                <Search size={18} />

                <input
                  type="text"
                  placeholder="Search changes..."
                  value={search}
                  onChange={(e) =>
                    setSearch(e.target.value)
                  }
                />
              </div>

            </div>

            <h3>
              Detected Changes ({filteredChanges.length})
            </h3>

            {/* CHANGE LIST */}
            {filteredChanges.length === 0 ? (
              <div className="success-message">
                <CheckCircle size={20} />

                {results.changes.length === 0
                  ? "No compatibility issues detected by the current checks."
                  : "No changes match your filters."}
              </div>
            ) : (
              filteredChanges.map((change, index) => (
                <div
                  className="change-card"
                  key={`${index}-${change.message}`}
                >
                  <AlertTriangle size={20} />

                  <div>
                    <strong>
                      {change.severity || "HIGH"}
                    </strong>

                    <p>{change.message}</p>
                  </div>
                </div>
              ))
            )}

          </div>
        )}

      </section>

      {/* FOOTER */}
      <Recommendations results={results} /><GuardianAI key={results?.analysisId ?? JSON.stringify(results)} results={results} /><History /><footer id="about">
        API GUARDIAN â€” Built for developers.
      </footer>

    </div>
  );
}

export default App;





