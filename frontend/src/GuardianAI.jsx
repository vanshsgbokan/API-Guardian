import { apiFetch } from "./api";
import { useState } from "react";
import { BrainCircuit, Sparkles, Copy } from "lucide-react";

export default function GuardianAI({ results }) {
  const [analysis, setAnalysis] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!results) return null;

  async function generateAI() {
    setLoading(true);
    setError("");
    setAnalysis("");

    try {
      const response = await apiFetch(
        `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/ai/analyze`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            changes: results.changes || [],
            riskScore: results.riskScore,
            riskLevel: results.riskLevel
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "AI analysis failed"
        );
      }

      setAnalysis(data.analysis);

      if (data.status === "incomplete") {
        setError("AI response may be incomplete.");
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(analysis);
    } catch {
      setError("Unable to copy report.");
    }
  }

  return (
    <section className="guardian-ai" id="guardian-ai">

      <p className="ai-label">
        05 / GENERATIVE AI ENGINE
      </p>

      <div className="ai-heading">
        <BrainCircuit size={45} />
        <h2>Guardian AI</h2>
      </div>

      <p className="ai-description">
        Intelligent API compatibility analysis,
        migration strategies and code recommendations.
      </p>

      <p className="ai-note">
        Detected changes are sent to OpenAI.
        API charges may apply.
        Do not submit confidential information.
      </p>

      <button
        className="ai-generate"
        onClick={generateAI}
        disabled={loading}
      >
        <Sparkles size={20} />
        {loading
          ? "Analyzing API Changes..."
          : "Generate AI Analysis"}
      </button>

      {error && (
        <div className="ai-error">{error}</div>
      )}

      {analysis && (
        <div className="ai-report">

          <div className="ai-toolbar">
            <h3>AI Compatibility Report</h3>

            <button onClick={copyReport}>
              <Copy size={16} /> Copy
            </button>
          </div>

          <div className="ai-content">
            {analysis}
          </div>

        </div>
      )}

      <p className="ai-note">
        AI recommendations require developer
        review and testing before deployment.
      </p>

    </section>
  );
}


