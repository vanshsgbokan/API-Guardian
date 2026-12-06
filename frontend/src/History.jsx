import { apiFetch } from "./api";
import { useEffect, useState } from "react";
import {
  History as HistoryIcon,
  RefreshCw,
  Trash2,
  FileText,
  Activity,
  ShieldAlert,
  Eye,
  X
} from "lucide-react";

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

export default function History() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  async function loadHistory() {
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch(`${API_URL}/history`);

      if (!response.ok) {
        throw new Error("Unable to load history.");
      }

      const data = await response.json();
      setHistory(data.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();

    window.addEventListener(
      "guardian-analysis-saved",
      loadHistory
    );

    return () => {
      window.removeEventListener(
        "guardian-analysis-saved",
        loadHistory
      );
    };
  }, []);

  async function deleteReport(id) {
    if (!window.confirm("Delete this analysis report?")) {
      return;
    }

    try {
      const response = await apiFetch(
        `${API_URL}/history/${id}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Unable to delete report.");
      }

      if (selected?.id === id) {
        setSelected(null);
      }

      await loadHistory();
    } catch (err) {
      setError(err.message);
    }
  }

  const totalChanges = history.reduce(
    (total, item) => total + item.breaking_changes,
    0
  );

  const averageRisk = history.length
    ? Math.round(
        history.reduce(
          (total, item) => total + item.risk_score,
          0
        ) / history.length
      )
    : 0;

  return (
    <section className="history-section" id="history">

      <p className="history-label">
        03 - ANALYSIS ARCHIVE
      </p>

      <div className="history-header">
        <h2>
          <HistoryIcon size={32} />
          Analysis History
        </h2>

        <button
          className="history-button"
          onClick={loadHistory}
          disabled={loading}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <p className="history-description">
        View and manage your previous API compatibility reports.
      </p>

      <div className="history-stats">

        <div>
          <FileText />
          <p>Total Reports</p>
          <h3>{history.length}</h3>
        </div>

        <div>
          <ShieldAlert />
          <p>Breaking Changes</p>
          <h3>{totalChanges}</h3>
        </div>

        <div>
          <Activity />
          <p>Average Risk</p>
          <h3>{averageRisk}/100</h3>
        </div>

      </div>

      {error && (
        <p className="history-error">{error}</p>
      )}

      {loading && <p>Loading reports...</p>}

      {!loading && !error && history.length === 0 && (
        <div className="history-empty">
          <HistoryIcon size={40} />
          <h3>No saved reports yet</h3>
          <p>Compare two APIs to create your first report.</p>
        </div>
      )}

      <div className="history-list">

        {history.map((item) => (
          <div className="history-card" key={item.id}>

            <div className="history-info">
              <FileText size={25} />

              <div>
                <h3>
                  Analysis #{String(item.id).padStart(3, "0")}
                </h3>

                <p>
                  {new Date(item.created_at).toLocaleString()}
                </p>

                <p>
                  {item.breaking_changes} breaking changes
                </p>
              </div>
            </div>

            <div className="history-risk">
              <strong>{item.risk_score}/100</strong>

              <span
                className={`risk-badge ${item.risk_level.toLowerCase()}`}
              >
                {item.risk_level}
              </span>
            </div>

            <div className="history-actions">

              <button
                className="history-button"
                onClick={() => setSelected(item)}
              >
                <Eye size={16} />
                View Report
              </button>

              <button
                className="history-delete"
                onClick={() => deleteReport(item.id)}
              >
                <Trash2 size={16} />
                Delete
              </button>

            </div>

          </div>
        ))}

      </div>

      {selected && (
        <div
          className="history-modal-overlay"
          onClick={() => setSelected(null)}
        >
          <div
            className="history-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Saved analysis report"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="history-header">
              <h2>Analysis #{selected.id}</h2>

              <button
                className="history-button"
                onClick={() => setSelected(null)}
                aria-label="Close report"
              >
                <X size={22} />
              </button>
            </div>

            <p>
              Risk Score: {selected.risk_score}/100
            </p>

            <p>
              Risk Level: {selected.risk_level}
            </p>

            <h3>Detected Changes</h3>

            {(selected.report?.changes || []).map(
              (change, index) => (
                <div className="history-change" key={index}>
                  <strong>
                    {change.severity || "HIGH"}
                  </strong>
                  <p>{change.message}</p>
                </div>
              )
            )}

            {!selected.report?.changes?.length && (
              <p>No breaking changes detected by current checks.</p>
            )}

          </div>
        </div>
      )}

    </section>
  );
}


