import { useState, type FormEvent, type ReactNode } from "react";

interface RunResponse {
  id: string;
  url: string;
  status: string;
  screenshot: string | null;
  message?: string | string[];
}

interface LoginResponse {
  token?: string;
  message?: string | string[];
}

const apiUrl = import.meta.env.VITE_API_URL ?? "";
const storageKey = "bertuai.accessToken";

type StepDraft =
  | { id: string; type: "click"; selector: string }
  | { id: string; type: "fill"; selector: string; value: string };

export function App() {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(storageKey));

  function signIn(next: string) {
    sessionStorage.setItem(storageKey, next);
    setToken(next);
  }

  function signOut() {
    sessionStorage.removeItem(storageKey);
    setToken(null);
  }

  if (!token) {
    return (
      <Shell>
        <Login onSuccess={signIn} />
      </Shell>
    );
  }

  return (
    <Shell
      action={
        <button type="button" className="ghost" onClick={signOut}>
          Sign out
        </button>
      }
    >
      <Runner token={token} onUnauthorized={signOut} />
    </Shell>
  );
}

function Shell({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <div className="shell">
      <header className="nav">
        <a className="mark" href="/">
          <span aria-hidden="true" />
          Bertu
        </a>
        {action}
      </header>
      {children}
    </div>
  );
}

function Login({ onSuccess }: { onSuccess: (token: string) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const body = (await response.json()) as LoginResponse;
      if (!response.ok || !body.token) {
        setError(textFrom(body.message) ?? "Invalid credentials");
        return;
      }
      onSuccess(body.token);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign in failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="hero">
      <h1>Open a page. Keep the proof.</h1>
      <p className="lede">Sign in to run the agent.</p>
      <form className="sheet" onSubmit={onSubmit}>
        <label htmlFor="username">Username</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button type="submit" disabled={pending}>
          {pending ? "Signing in" : "Sign in"}
        </button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
    </main>
  );
}

function Runner({
  token,
  onUnauthorized,
}: {
  token: string;
  onUnauthorized: () => void;
}) {
  const [url, setUrl] = useState("https://example.com");
  const [steps, setSteps] = useState<StepDraft[]>([]);
  const [run, setRun] = useState<RunResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch(`${apiUrl}/runs`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          url,
          steps: steps.map((step) =>
            step.type === "click"
              ? { type: step.type, selector: step.selector }
              : { type: step.type, selector: step.selector, value: step.value },
          ),
        }),
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const body = (await response.json()) as RunResponse;
      if (!response.ok) {
        setRun(body.id ? body : null);
        setError(textFrom(body.message) ?? `Run ${body.status ?? "failed"}`);
        return;
      }
      setRun(body);
    } catch (cause) {
      setRun(null);
      setError(cause instanceof Error ? cause.message : "Run failed");
    } finally {
      setPending(false);
    }
  }

  function addStep(type: StepDraft["type"]) {
    setSteps((current) => [
      ...current,
      type === "click"
        ? { id: crypto.randomUUID(), type, selector: "" }
        : { id: crypto.randomUUID(), type, selector: "", value: "" },
    ]);
  }

  function removeStep(id: string) {
    setSteps((current) => current.filter((step) => step.id !== id));
  }

  function updateStep(id: string, patch: { selector?: string; value?: string }) {
    setSteps((current) =>
      current.map((step) => {
        if (step.id !== id) {
          return step;
        }
        if (step.type === "fill") {
          return { ...step, ...patch };
        }
        return { ...step, selector: patch.selector ?? step.selector };
      }),
    );
  }

  return (
    <main className="hero">
      <h1>Open a URL. Keep the screenshot.</h1>
      <p className="lede">Set the steps the agent runs on the page. The screenshot is the proof.</p>
      <form className="sheet" onSubmit={onSubmit}>
        <label htmlFor="url">URL</label>
        <input
          id="url"
          name="url"
          type="url"
          required
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <div className="steps">
          <div className="step-head">
            <span>Steps</span>
            <span className="row-actions">
              <button type="button" className="ghost tiny" onClick={() => addStep("click")}>
                Add click
              </button>
              <button type="button" className="ghost tiny" onClick={() => addStep("fill")}>
                Add fill
              </button>
            </span>
          </div>
          {steps.map((step, index) => (
            <div className="step" key={step.id}>
              <div className="step-head">
                <span>{step.type === "click" ? "Click" : "Fill"}</span>
                <button type="button" className="ghost tiny" onClick={() => removeStep(step.id)}>
                  Remove
                </button>
              </div>
              <label htmlFor={`selector-${step.id}`}>Selector</label>
              <input
                id={`selector-${step.id}`}
                name={`selector-${index}`}
                required
                value={step.selector}
                onChange={(event) => updateStep(step.id, { selector: event.target.value })}
              />
              {step.type === "fill" ? (
                <>
                  <label htmlFor={`value-${step.id}`}>Text</label>
                  <input
                    id={`value-${step.id}`}
                    name={`value-${index}`}
                    value={step.value}
                    onChange={(event) => updateStep(step.id, { value: event.target.value })}
                  />
                </>
              ) : null}
            </div>
          ))}
        </div>
        <button type="submit" disabled={pending}>
          {pending ? "Running" : "Run"}
        </button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
      {run ? (
        <section className="evidence">
          <p>
            {run.status} · {run.id}
          </p>
          {run.screenshot ? (
            <img alt="Run screenshot" src={`data:image/png;base64,${run.screenshot}`} />
          ) : null}
        </section>
      ) : null}
    </main>
  );
}

function textFrom(message: string | string[] | undefined): string | null {
  if (Array.isArray(message)) {
    return message.join(", ");
  }
  return message ?? null;
}
