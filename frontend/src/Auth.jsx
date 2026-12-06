import { useState } from "react";
import {
  ShieldCheck, Mail, Lock, User,
  Eye, EyeOff, ArrowRight
} from "lucide-react";

import "./Auth.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

export default function Auth({ onLogin }) {
  const [register, setRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API}/auth/${register ? "register" : "login"}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(
            register
              ? { name, email, password }
              : { email, password }
          )
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Please check your details."
        );
      }

      if (register) {
        setRegister(false);
        setPassword("");
        setMessage("Account created. Please sign in.");
      } else {
        onLogin(data);
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">

      <div className="auth-brand">
        <ShieldCheck size={32} />
        API GUARDIAN
      </div>

      <div className="auth-card">

        <div className="auth-symbol">
          <ShieldCheck size={48} />
        </div>

        <span className="auth-tag">
          INTELLIGENT API PLATFORM
        </span>

        <h1>
          {register
            ? "Create your account."
            : "Welcome back."}
        </h1>

        <p className="auth-subtitle">
          Your intelligent API compatibility workspace.
        </p>

        <form onSubmit={handleSubmit}>

          {register && (
            <div className="auth-field">
              <User size={19} />
              <input
                aria-label="Full name"
                placeholder="Full name"
                value={name}
                onChange={e => setName(e.target.value)}
                minLength={2}
                maxLength={100}
                required
              />
            </div>
          )}

          <div className="auth-field">
            <Mail size={19} />
            <input
              aria-label="Email address"
              type="email"
              placeholder="Email address"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <Lock size={19} />

            <input
              aria-label="Password"
              type={show ? "text" : "password"}
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              minLength={register ? 8 : 1}
              maxLength={128}
              required
            />

            <button
              type="button"
              aria-label={show ? "Hide password" : "Show password"}
              onClick={() => setShow(!show)}
              className="auth-eye"
            >
              {show
                ? <EyeOff size={18} />
                : <Eye size={18} />}
            </button>
          </div>

          {error && (
            <p className="auth-error">{error}</p>
          )}

          {message && (
            <p className="auth-success">{message}</p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : register
                ? "Create account"
                : "Sign in to Guardian"}

            <ArrowRight size={19} />
          </button>

        </form>

        <p className="auth-switch">
          {register
            ? "Already have an account?"
            : "Don't have an account?"}

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setRegister(!register);
              setError("");
              setMessage("");
            }}
          >
            {register ? "Sign in" : "Register"}
          </button>
        </p>

      </div>

      <footer className="auth-footer">
        API GUARDIAN / ENGINEERING THE FUTURE
      </footer>

    </main>
  );
}

