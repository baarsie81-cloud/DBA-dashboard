"use client";

import { useActionState } from "react";
import { addEmployeeAction, archiveEmployeeAction, blockEmployeeAction, type ManageUserResult } from "./actions";

const fieldClass = "h-10 w-full rounded-lg border border-dba-border bg-dba-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-dba-green";
const initial: ManageUserResult = {};

function Feedback({ result }: { result: ManageUserResult }) {
  if (result.error) return <p role="alert" className="text-sm text-red-800">{result.error}</p>;
  if (result.notice) return <p role="status" className="text-sm text-dba-dark-green">{result.notice}</p>;
  return null;
}

export function AddEmployeeForm() {
  const [result, action, pending] = useActionState(addEmployeeAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Naam
          <input className={fieldClass} name="name" required maxLength={120} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Zakelijk e-mailadres
          <input className={fieldClass} name="email" type="email" required maxLength={254} />
        </label>
      </div>
      <Feedback result={result} />
      <button type="submit" disabled={pending}
        className="min-h-10 self-start rounded-lg bg-dba-dark-green px-4 text-sm font-medium text-white hover:bg-dba-green disabled:opacity-60">
        {pending ? "Bezig…" : "Medewerker toevoegen"}
      </button>
    </form>
  );
}

export function EmployeeAccessForm({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [result, action, pending] = useActionState(active ? blockEmployeeAction : archiveEmployeeAction, initial);
  const label = active ? "Toegang intrekken" : "Archiveren";
  const confirmation = active
    ? `Wil je de toegang van ${name} intrekken?`
    : `Wil je ${name} archiveren? De toegang blijft geblokkeerd en de medewerker verdwijnt uit het overzicht.`;
  return (
    <form action={action} onSubmit={(event) => {
      if (!window.confirm(confirmation)) event.preventDefault();
    }} className="flex flex-col items-start gap-1">
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} aria-label={`${label} voor ${name}`}
        className="min-h-9 rounded-lg border border-dba-border px-3 text-sm font-medium text-red-800 hover:bg-red-50 disabled:opacity-60">
        {pending ? "Bezig…" : label}
      </button>
      <Feedback result={result} />
    </form>
  );
}
