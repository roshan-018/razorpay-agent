"use client";
import { useSession, signIn, signOut, getProviders } from "next-auth/react";
import { UserRound, ChevronDown, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
export function LoginOptions() {
  const [google, setGoogle] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    getProviders().then((p) => setGoogle(!!p?.google));
  }, []);
  async function demo() {
    setBusy(true);
    try {
      const r = await signIn("guest", { redirect: false });
      if (!r?.ok) throw Error();
      location.reload();
    } catch {
      setError("Sign-in failed. Check database connectivity.");
      setBusy(false);
    }
  }
  return (
    <>
      <h3>Sign in to Hardware Assistant</h3>
      <p>Save orders and access invoices.</p>
      <button className="dark" onClick={demo} disabled={busy}>
        {busy ? "Signing in…" : "Try private guest demo"}
      </button>
      <button
        className="bordered"
        disabled={!google || busy}
        onClick={() => signIn("google")}
      >
        Continue with Google
      </button>
      {!google && <small>Google sign-in isn’t configured yet.</small>}
      <small>
        Guest history is private to this session and can’t be recovered after
        logout.
      </small>
      {error && <p>{error}</p>}
    </>
  );
}
export default function LoginButton({ login }) {
  const { data, status } = useSession(),
    user = data?.user;
  if (!user)
    return (
      <button className="dark" onClick={login} disabled={status === "loading"}>
        <UserRound />
        Sign in
      </button>
    );
  return (
    <details className="profile">
      <summary>
        {user.image ? <img alt="" src={user.image} /> : <UserRound />}
        {user.name?.split(" ")[0]}
        <ChevronDown />
      </summary>
      <div className="menu">
        <b>{user.name}</b>
        <p>{user.email || "Private demo session"}</p>
        <button
          onClick={() => {
            sessionStorage.removeItem("forge");
            signOut({ callbackUrl: "/" });
          }}
        >
          <LogOut /> Sign out
        </button>
      </div>
    </details>
  );
}
