import { useState } from "react";
import { GitBranch, GitCompare, LoaderCircle } from "lucide-react";
import { apiFetch } from "./api";
import "./GitHubIntegration.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

export default function GitHubIntegration() {
    const [repository, setRepository] = useState("");
    const [filePath, setFilePath] = useState("openapi.json");
    const [oldBranch, setOldBranch] = useState("main");
    const [newBranch, setNewBranch] = useState("develop");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);

    async function compare(event) {
        event.preventDefault();
        setLoading(true);
        setError("");
        setResult(null);

        try {
            const response = await apiFetch(`${API}/github/import`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    repository,
                    file_path: filePath,
                    old_branch: oldBranch,
                    new_branch: newBranch
                })
            });

            const imported = await response.json();

            if (!response.ok) {
                throw new Error(
                    typeof imported.detail === "string"
                        ? imported.detail
                        : "GitHub import failed."
                );
            }

            const comparison = await apiFetch(`${API}/compare`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    old_api: imported.old_api,
                    new_api: imported.new_api
                })
            });

            const data = await comparison.json();

            if (!comparison.ok) {
                throw new Error(
                    typeof data.detail === "string"
                        ? data.detail
                        : "API comparison failed."
                );
            }

            setResult(data);

            window.dispatchEvent(
                new Event("guardian-analysis-saved")
            );

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="github-page">
            <GitBranch size={48} className="github-logo" />

            <p className="github-label">
                REPOSITORY INTELLIGENCE
            </p>

            <h1>GitHub Integration</h1>

            <p className="github-description">
                Import and compare API specifications
                directly from GitHub.
            </p>

            <form className="github-form" onSubmit={compare}>
                <label>Repository URL</label>
                <input
                    type="url"
                    placeholder="https://github.com/user/project"
                    value={repository}
                    onChange={e => setRepository(e.target.value)}
                    required
                />

                <label>OpenAPI File Path</label>
                <input
                    value={filePath}
                    onChange={e => setFilePath(e.target.value)}
                    required
                />

                <div className="github-branches">
                    <div>
                        <label>Old Branch</label>
                        <input
                            value={oldBranch}
                            onChange={e => setOldBranch(e.target.value)}
                            required
                        />
                    </div>

                    <div>
                        <label>New Branch</label>
                        <input
                            value={newBranch}
                            onChange={e => setNewBranch(e.target.value)}
                            required
                        />
                    </div>
                </div>

                <button disabled={loading} type="submit">
                    {loading
                        ? <LoaderCircle className="github-spinner" />
                        : <GitCompare size={20} />
                    }

                    {loading
                        ? "Analyzing repository..."
                        : "Import & Compare APIs"
                    }
                </button>

                <small>
                    Public repositories only.
                    Supports OpenAPI 3.x JSON and YAML.
                </small>
            </form>

            {error && (
                <div className="github-error">{error}</div>
            )}

            {result && (
                <div className="github-results">
                    <h2>Compatibility Report</h2>

                    <div className="github-stats">
                        <div>
                            <small>Breaking Changes</small>
                            <h2>{result.breakingChanges}</h2>
                        </div>

                        <div>
                            <small>Risk Score</small>
                            <h2>{result.riskScore}/100</h2>
                        </div>

                        <div>
                            <small>Risk Level</small>
                            <h2>{result.riskLevel}</h2>
                        </div>
                    </div>

                    {(result.changes || []).map((change, index) => (
                        <div className="github-change" key={index}>
                            <strong>{change.severity}</strong>
                            <p>{change.message}</p>
                        </div>
                    ))}

                    {result.changes?.length === 0 && (
                        <p>No breaking changes detected.</p>
                    )}
                </div>
            )}
        </section>
    );
}


