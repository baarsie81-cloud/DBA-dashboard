import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { listDashboardUsers } from "@/db/queries/dashboard-users";
import { requireManager } from "@/lib/auth/session";
import { AddEmployeeForm, EmployeeAccessForm } from "./forms";

export default async function GebruikersbeheerPage() {
  await requireManager();
  const users = await listDashboardUsers();
  return (
    <div className="max-w-3xl space-y-6">
      <DashboardHeader title="Gebruikersbeheer" subtitle="Beheer wie toegang heeft tot het hypotheekdashboard." />
      <section className="rounded-xl border border-dba-border bg-dba-surface p-5">
        <AddEmployeeForm />
      </section>
      <section aria-label="Gebruikers" className="divide-y divide-dba-border rounded-xl border border-dba-border bg-dba-surface">
        {users.map((user) => (
          <div key={user.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="break-words font-medium text-dba-charcoal">{user.name}</p>
              <p className="break-all text-sm text-dba-muted">{user.email}</p>
              <p className="mt-1 text-xs text-dba-muted">
                {user.role === "manager" ? "Manager" : "Medewerker"} · {user.active ? "Actief" : "Geblokkeerd"}
              </p>
            </div>
            {user.role === "medewerker" && <EmployeeAccessForm key={String(user.active)}
              id={user.id} name={user.name} active={user.active} />}
          </div>
        ))}
      </section>
    </div>
  );
}
