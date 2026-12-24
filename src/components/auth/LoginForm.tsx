"use client";

import { useState, type FormEvent } from "react";
import { DASHBOARD_HOME } from "@/lib/auth/config";

const inputClass = "h-10 rounded-lg border border-dba-border bg-dba-background px-3 text-sm text-dba-charcoal outline-none focus-visible:border-dba-green focus-visible:ring-2 focus-visible:ring-dba-green focus-visible:ring-offset-1";
const buttonClass = "mt-2 inline-flex h-10 items-center justify-center rounded-lg bg-dba-dark-green px-4 text-sm font-medium text-white transition-colors hover:bg-dba-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dba-dark-green focus-visible:ring-offset-2 disabled:opacity-60";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [requested, setRequested] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const resend = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "resend";
    const step = requested && !resend ? "verify" : "request";
    const address = requested ? email : String(data.get("email") ?? "").trim();
    setPending(true);
    setError("");
    try {
      const result = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step, email: address, code: data.get("code") }),
      });
      if (step === "verify" && result.ok) {
        window.location.assign(DASHBOARD_HOME);
        return;
      }
      if (step === "request" && result.ok) {
        setEmail(address);
        setRequested(true);
        setNotice("Als je toegang hebt, ontvang je per e-mail een code.");
      } else {
        setError(step === "verify" && result.status === 400
          ? "Deze code is ongeldig of verlopen. Vraag zo nodig een nieuwe code aan."
          : "Inloggen is tijdelijk niet beschikbaar. Probeer het zo opnieuw.");
      }
    } catch {
      setError("Controleer je verbinding en probeer het opnieuw.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 flex flex-col gap-4">
      {requested ? (
        <div className="flex flex-col gap-1.5">
          <p role="status" className="text-sm text-dba-muted">{notice}</p>
          <label htmlFor="code" className="text-[13px] font-medium text-dba-charcoal">E-mailcode</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code"
            maxLength={6} pattern="[0-9]{6}" required className={inputClass} />
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-[13px] font-medium text-dba-charcoal">Zakelijk e-mailadres</label>
          <input id="email" name="email" type="email" autoComplete="email" maxLength={254}
            defaultValue={email} required className={inputClass} />
        </div>
      )}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Bezig…" : requested ? "Inloggen" : "Code aanvragen"}
      </button>
      {requested && (
        <div className="flex flex-wrap justify-between gap-2 text-sm text-dba-dark-green">
          <button type="button" disabled={pending} className="underline" onClick={() => {
            setRequested(false);
            setError("");
          }}>Ander e-mailadres</button>
          <button type="submit" value="resend" formNoValidate disabled={pending} className="underline">Nieuwe code aanvragen</button>
        </div>
      )}
    </form>
  );
}
