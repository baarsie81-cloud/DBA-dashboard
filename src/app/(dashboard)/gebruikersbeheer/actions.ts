"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { archiveEmployee, blockEmployee, insertEmployee } from "@/db/queries/dashboard-users";
import { sameOrigin } from "@/lib/auth/config";
import { normalizeEmail } from "@/lib/auth/input";
import { requireManager } from "@/lib/auth/session";

export type ManageUserResult = { error?: string; notice?: string };
const unavailable = { error: "De wijziging kon niet worden opgeslagen. Probeer het opnieuw." };
const userIdPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function addEmployeeAction(
  _previous: ManageUserResult,
  form: FormData,
): Promise<ManageUserResult> {
  const actor = await requireManager();
  if (!sameOrigin(await headers())) return unavailable;
  const name = form.get("name");
  const email = normalizeEmail(form.get("email"));
  if (typeof name !== "string" || !name.trim() || name.trim().length > 120 || !email) {
    return { error: "Vul een naam en een geldig zakelijk e-mailadres in." };
  }

  try {
    const employee = await insertEmployee(name.trim(), email);
    if (!employee) return { error: "Dit e-mailadres is al geregistreerd." };
    console.info("dba_user_added", { actorId: actor.id, targetId: employee.id });
  } catch {
    return unavailable;
  }
  revalidatePath("/gebruikersbeheer");
  return { notice: "Medewerker toegevoegd." };
}

export async function blockEmployeeAction(
  _previous: ManageUserResult,
  form: FormData,
): Promise<ManageUserResult> {
  const actor = await requireManager();
  if (!sameOrigin(await headers())) return unavailable;
  const id = form.get("id");
  if (typeof id !== "string" || !userIdPattern.test(id)) {
    return { error: "Deze medewerker is niet beschikbaar." };
  }

  try {
    const employee = await blockEmployee(id);
    if (!employee) return { error: "Deze gebruiker kan niet worden geblokkeerd of is al geblokkeerd." };
    console.info("dba_user_blocked", { actorId: actor.id, targetId: employee.id });
  } catch {
    return unavailable;
  }
  revalidatePath("/gebruikersbeheer");
  return { notice: "Toegang ingetrokken." };
}

export async function archiveEmployeeAction(
  _previous: ManageUserResult,
  form: FormData,
): Promise<ManageUserResult> {
  const actor = await requireManager();
  if (!sameOrigin(await headers())) return unavailable;
  const id = form.get("id");
  if (typeof id !== "string" || !userIdPattern.test(id)) {
    return { error: "Deze medewerker is niet beschikbaar." };
  }

  try {
    const employee = await archiveEmployee(id);
    if (!employee) return { error: "Alleen een geblokkeerde medewerker kan worden gearchiveerd." };
    console.info("dba_user_archived", { actorId: actor.id, targetId: employee.id });
  } catch {
    return unavailable;
  }
  revalidatePath("/gebruikersbeheer");
  return { notice: "Medewerker gearchiveerd." };
}
