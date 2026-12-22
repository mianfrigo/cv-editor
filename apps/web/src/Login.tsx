import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { authClient } from "./api.ts";

export function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const { error } =
      mode === "in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: String(f.get("name")) });
    if (error) setError(error.message ?? "Could not sign in");
    else navigate("/");
  }

  return (
    <form className="card login" onSubmit={submit}>
      <h1>{mode === "in" ? "Sign in" : "Create account"}</h1>
      {mode === "up" && (
        <label>
          Name <input name="name" required autoComplete="name" />
        </label>
      )}
      <label>
        Email <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        Password{" "}
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="current-password"
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit">{mode === "in" ? "Sign in" : "Sign up"}</button>
      <button type="button" className="link" onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {mode === "in" ? "No account? Sign up" : "Have an account? Sign in"}
      </button>
    </form>
  );
}
