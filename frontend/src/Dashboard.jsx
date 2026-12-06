import { useState, useEffect } from "react";
import {
    Activity, Layers, AlertTriangle,
    ShieldAlert, RefreshCw, FileCode
} from "lucide-react";

import { apiFetch } from "./api";
import "./Dashboard.css";

export default function Dashboard({ user }) {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function loadDashboard() {
        setLoading(true);
        setError("");

        try {
            const response = await apiFetch(
                `${import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"}/history`
            );

            if (!response.ok) {
                throw new Error("Unable to load dashboard.");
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
        loadDashboard();

        window.addEventListener(
            "guardian-analysis-saved",
            loadDashboard
        );

        return () => window.removeEventListener(
            "guardian-analysis-saved",
            loadDashboard
        );
    }, []);

    const total = history.length;

    const breaking = history.reduce(
        (sum, item) => sum + item.breaking_changes, 0
    );

    const average = total
        ? Math.round(history.reduce(
            (sum, item) => sum + item.risk_score, 0
        ) / total)
        : 0;

    const highRisk = history.filter(
        item => item.risk_level === "HIGH"
    ).length;

    const stats = [
        { label: "Total Analyses", value: total, Icon: Layers },
        { label: "Breaking Changes", value: breaking, Icon: AlertTriangle },
        { label: "Average Risk", value: `${average}/100`, Icon: Activity },
        { label: "High Risk Reports", value: highRisk, Icon: ShieldAlert }
    ];

    return (
        <section className="personal-dashboard" id="dashboard">

            <div className="dashboard-header">
                <div>
                    <p className="dashboard-label">
                        PERSONAL WORKSPACE
                    </p>

                    <h1>Welcome back, {user?.name || "Developer"}.</h1>

                    <p className="dashboard-subtitle">
                        Track, analyze and protect your APIs.
                    </p>
                </div>

                <button
                    className="dashboard-refresh"
                    onClick={loadDashboard}
                    disabled={loading}
                >
                    <RefreshCw size={18} />
                    Refresh
                </button>
            </div>

            {loading ? (
                <p>Loading dashboard...</p>
            ) : error ? (
                <p className="dashboard-error">{error}</p>
            ) : (
                <>
                    <div className="dashboard-grid">
                        {stats.map(({ label, value, Icon }) => (
                            <div className="dashboard-stat" key={label}>
                                <Icon size={26} />
                                <p>{label}</p>
                                <h2>{value}</h2>
                            </div>
                        ))}
                    </div>

                    <div className="dashboard-panel">
                        <h2>Risk Score Overview</h2>

                        {total === 0 ? (
                            <p>No analyses available yet.</p>
                        ) : (
                            <div className="dashboard-chart">
                                {history.slice(0, 10).reverse().map(item => (
                                    <div className="dashboard-bar-column" key={item.id}>
                                        <span>{item.risk_score}</span>

                                        <div className="dashboard-bar-track">
                                            <div
                                                className="dashboard-bar"
                                                style={{
                                                    height: `${item.risk_score}%`
                                                }}
                                            />
                                        </div>

                                        <small>#{item.id}</small>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="dashboard-panel">
                        <h2>Recent Analyses</h2>

                        {total === 0 && (
                            <p>Run your first API comparison to get started.</p>
                        )}

                        {history.slice(0, 5).map(item => (
                            <div className="dashboard-report" key={item.id}>
                                <FileCode size={24} />

                                <div className="dashboard-report-info">
                                    <strong>Analysis #{item.id}</strong>
                                    <p>Risk: {item.risk_score}/100</p>
                                </div>

                                <span className={`dashboard-risk ${item.risk_level.toLowerCase()}`}>
                                    {item.risk_level}
                                </span>
                            </div>
                        ))}
                    </div>
                </>
            )}

        </section>
    );
}

