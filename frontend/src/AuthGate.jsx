import Monitoring from "./Monitoring";
import GitHubIntegration from "./GitHubIntegration";
import { useState, useEffect } from "react";
import {
    ShieldCheck,
    LayoutDashboard,
    House,
    Code2,
    History,
    BrainCircuit,
    LogOut,
    CircleUser,
    GitBranch,
    Menu
} from "lucide-react";

import Auth from "./Auth";
import App from "./App";
import Dashboard from "./Dashboard";

import {
    setAccessToken,
    clearAccessToken
} from "./api";

import "./Workspace.css";

export default function AuthGate() {

    const [session, setSession] = useState(null);
    const [page, setPage] = useState("dashboard");
    const [menuOpen, setMenuOpen] = useState(false);

    function handleLogin(data) {
        setAccessToken(data.access_token);
        setSession(data);
        setPage("dashboard");
    }

    function logout() {
        clearAccessToken();
        setSession(null);
        setPage("dashboard");
    }

    useEffect(() => {
        window.addEventListener(
            "guardian-session-expired",
            logout
        );

        return () => window.removeEventListener(
            "guardian-session-expired",
            logout
        );
    }, []);

    useEffect(() => {
        if (!session) return;

        const timer = setTimeout(
            logout,
            8 * 60 * 60 * 1000
        );

        return () => clearTimeout(timer);
    }, [session]);

    useEffect(() => {
        if (!session) return;

        const frame = requestAnimationFrame(() => {
            if (page === "dashboard") {
                window.scrollTo(0, 0);
            } else {
                const target = document.getElementById(page);

                if (target) {
                    target.scrollIntoView({
                        behavior: "auto",
                        block: "start"
                    });
                }
            }
        });

        return () => cancelAnimationFrame(frame);
    }, [page, session]);

    if (!session) {
        return <Auth onLogin={handleLogin} />;
    }

    const navigation = [
        { id: "dashboard", label: "Overview", Icon: LayoutDashboard },
        { id: "home", label: "Home", Icon: House },
        { id: "analyzer", label: "API Analyzer", Icon: Code2 },
        { id: "history", label: "History", Icon: History },
        { id: "guardian-ai", label: "Guardian AI", Icon: BrainCircuit },
        { id: "github", label: "GitHub", Icon: GitBranch }, { id: "monitoring", label: "Monitoring", Icon: GitBranch }
    ];

    function navigate(id) {
        setPage(id);
        setMenuOpen(false);

        if (id === page) {
            document.getElementById(id)?.scrollIntoView();
        }
    }

    return (
        <div className="workspace">

            <aside className={`workspace-sidebar ${menuOpen ? "open" : ""}`}>

                <div className="workspace-brand">
                    <ShieldCheck size={32} />
                    <div>
                        <strong>API GUARDIAN</strong>
                        <small>DEVELOPER WORKSPACE</small>
                    </div>
                </div>

                <p className="workspace-nav-label">
                    WORKSPACE
                </p>

                <nav className="workspace-navigation">
                    {navigation.map(({ id, label, Icon }) => (
                        <button
                            key={id}
                            className={page === id ? "active" : ""}
                            onClick={() => navigate(id)}
                        >
                            <Icon size={20} />
                            <span>{label}</span>
                        </button>
                    ))}
                </nav>

                <div className="workspace-account">
                    <CircleUser size={32} />

                    <div>
                        <strong>{session.user.name}</strong>
                        <small>Developer Account</small>
                    </div>
                </div>

                <button
                    className="workspace-logout"
                    onClick={logout}
                >
                    <LogOut size={19} />
                    Logout
                </button>

            </aside>

            <main className="workspace-main">

                <header className="workspace-topbar">

                    <button
                        className="workspace-menu"
                        aria-label="Toggle navigation"
                        onClick={() => setMenuOpen(!menuOpen)}
                    >
                        <Menu size={24} />
                    </button>

                    <span>
                        Workspace / {navigation.find(n => n.id === page)?.label}
                    </span>

                    <span className="workspace-status">
                        <span />
                        Signed in
                    </span>

                </header>

                <div hidden={page !== "dashboard"}>
                    <Dashboard user={session.user} />
                </div>

                <div hidden={page !== "github"}>
            <GitHubIntegration />
        </div>

        <div hidden={page !== "monitoring"}><Monitoring /></div>
<div hidden={page === "dashboard" || page === "github" || page === "monitoring"} className="workspace-app">

                    {page === "guardian-ai" && (
                        <div className="workspace-ai-note">
                            Run an API comparison first to unlock Guardian AI.
                        </div>
                    )}

                    <App />

                </div>

            </main>

        </div>
    );
}



