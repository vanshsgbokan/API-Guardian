import { useState, useEffect } from "react";
import {
    Activity,
    Bell,
    GitBranch,
    Plus,
    RefreshCw,
    Trash2
} from "lucide-react";

import { apiFetch } from "./api";
import "./Monitoring.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

export default function Monitoring() {

    const [monitors, setMonitors] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [scheduler, setScheduler] = useState("unknown");
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        name: "",
        repository: "",
        file_path: "openapi.json",
        branch: "main",
        interval_minutes: 5
    });

    async function request(path, options = {}) {

        const response = await apiFetch(
            `${API}/monitoring${path}`,
            options
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                typeof data.detail === "string"
                    ? data.detail
                    : "Monitoring request failed."
            );
        }

        return data;
    }

    async function loadMonitoring() {

        setLoading(true);
        setError("");

        try {

            const [monitorData, alertData, statusData] =
                await Promise.all([
                    request("/list"),
                    request("/alerts"),
                    request("/status")
                ]);

            setMonitors(monitorData.monitors || []);
            setAlerts(alertData.alerts || []);
            setScheduler(statusData.scheduler);

        } catch (err) {

            setError(err.message);

        } finally {

            setLoading(false);

        }
    }

    useEffect(() => {

        loadMonitoring();

        const timer = setInterval(
            loadMonitoring,
            60000
        );

        return () => clearInterval(timer);

    }, []);

    function updateField(event) {

        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: name === "interval_minutes"
                ? Number(value)
                : value
        }));
    }

    async function createMonitor(event) {

        event.preventDefault();

        setSaving(true);
        setError("");

        try {

            await request("/create", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(form)
            });

            setForm({
                name: "",
                repository: "",
                file_path: "openapi.json",
                branch: "main",
                interval_minutes: 5
            });

            await loadMonitoring();

        } catch (err) {

            setError(err.message);

        } finally {

            setSaving(false);

        }
    }

    async function deleteMonitor(id) {

        if (!window.confirm(
            "Delete this monitor and its alerts?"
        )) return;

        try {

            await request(`/${id}`, {
                method: "DELETE"
            });

            await loadMonitoring();

        } catch (err) {

            setError(err.message);

        }
    }

    const healthy = monitors.filter(
        monitor => monitor.status === "HEALTHY"
    ).length;

    const risky = monitors.filter(
        monitor => monitor.status === "RISK"
    ).length;

    return (

        <section className="monitoring-page" id="monitoring">

            <div className="monitoring-header">

                <div>
                    <p className="monitoring-label">
                        AUTOMATED API INTELLIGENCE
                    </p>

                    <h1>API Monitoring</h1>

                    <p>
                        Track API changes and compatibility risks.
                    </p>
                </div>

                <button
                    className="monitor-refresh"
                    onClick={loadMonitoring}
                    disabled={loading}
                >
                    <RefreshCw size={18}/>
                    Refresh
                </button>

            </div>

            <div className="monitor-scheduler">

                <Activity size={20}/>

                Scheduler: {scheduler}

            </div>

            {error && (
                <div className="monitor-error">
                    {error}
                </div>
            )}

            <div className="monitor-stats">

                {[
                    ["Total Monitors", monitors.length],
                    ["Healthy APIs", healthy],
                    ["Risky APIs", risky],
                    ["Recent Alerts", alerts.length]
                ].map(([label, value]) => (

                    <div
                        className="monitor-stat"
                        key={label}
                    >
                        <p>{label}</p>
                        <h2>{value}</h2>
                    </div>

                ))}

            </div>

            <div className="monitor-panel">

                <h2>Add API Monitor</h2>

                <form
                    className="monitor-form"
                    onSubmit={createMonitor}
                >

                    <label>Monitor Name</label>

                    <input
                        name="name"
                        placeholder="Student API"
                        value={form.name}
                        onChange={updateField}
                        maxLength={100}
                        required
                    />

                    <label>GitHub Repository</label>

                    <input
                        type="url"
                        name="repository"
                        placeholder="https://github.com/user/project"
                        value={form.repository}
                        onChange={updateField}
                        required
                    />

                    <label>OpenAPI File Path</label>

                    <input
                        name="file_path"
                        value={form.file_path}
                        onChange={updateField}
                        required
                    />

                    <label>Branch</label>

                    <input
                        name="branch"
                        value={form.branch}
                        onChange={updateField}
                        required
                    />

                    <label>Check Interval</label>

                    <select
                        name="interval_minutes"
                        value={form.interval_minutes}
                        onChange={updateField}
                    >
                        <option value={5}>5 minutes</option>
                        <option value={15}>15 minutes</option>
                        <option value={30}>30 minutes</option>
                        <option value={60}>1 hour</option>
                        <option value={1440}>24 hours</option>
                    </select>

                    <button
                        type="submit"
                        className="monitor-create"
                        disabled={saving}
                    >
                        <Plus size={20}/>

                        {saving
                            ? "Creating..."
                            : "Create Monitor"}
                    </button>

                </form>

                <small>
                    Public GitHub repositories and OpenAPI 3.x only.
                    The first successful check establishes a baseline.
                </small>

            </div>

            <div className="monitor-panel">

                <h2>Monitored APIs</h2>

                {loading && <p>Refreshing...</p>}

                {!monitors.length && !loading && (
                    <p>No monitors created yet.</p>
                )}

                {monitors.map(monitor => (

                    <div
                        className="monitor-item"
                        key={monitor.id}
                    >

                        <GitBranch size={26}/>

                        <div className="monitor-info">

                            <h3>{monitor.name}</h3>

                            <p>{monitor.repository}</p>

                            <p>
                                {monitor.branch} |
                                Every {monitor.interval_minutes} min
                            </p>

                            <small>
                                Last checked: {
                                    monitor.last_checked
                                    ? new Date(
                                        monitor.last_checked
                                      ).toLocaleString()
                                    : "Waiting for first check"
                                }
                            </small>

                            {monitor.last_error && (
                                <p className="monitor-error-text">
                                    {monitor.last_error}
                                </p>
                            )}

                        </div>

                        <div className="monitor-item-risk">

                            <span className={
                                `monitor-badge ${
                                    monitor.status.toLowerCase()
                                }`
                            }>
                                {monitor.status}
                            </span>

                            <p>
                                Risk: {monitor.risk_score}/100
                            </p>

                            <p>
                                Breaking: {monitor.breaking_changes}
                            </p>

                        </div>

                        <button
                            className="monitor-delete"
                            aria-label={`Delete ${monitor.name}`}
                            onClick={() =>
                                deleteMonitor(monitor.id)
                            }
                        >
                            <Trash2 size={20}/>
                        </button>

                    </div>

                ))}

            </div>

            <div className="monitor-panel">

                <h2>
                    <Bell size={22}/>
                    Recent Risk Alerts
                </h2>

                {!alerts.length && (
                    <p>No risk alerts available.</p>
                )}

                {alerts.map(alert => (

                    <div
                        className="monitor-alert"
                        key={alert.id}
                    >

                        <Bell size={22}/>

                        <div>

                            <strong>
                                {
                                    monitors.find(
                                        m => m.id === alert.monitor_id
                                    )?.name || "API Monitor"
                                }
                            </strong>

                            <p>{alert.message}</p>

                            <small>
                                {alert.created_at} UTC
                            </small>

                        </div>

                        <strong>
                            {alert.risk_score}/100
                        </strong>

                    </div>

                ))}

            </div>

        </section>
    );
}

