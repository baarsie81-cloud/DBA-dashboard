import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const mortgagePhaseEnum = pgEnum("mortgage_phase", [
  "prospect",
  "in_behandeling",
  "geannuleerd",
  "afgehandeld",
]);

export const advisors = pgTable("advisors", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lenders = pgTable("lenders", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lenderAliases = pgTable(
  "lender_aliases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    aliasName: text("alias_name").notNull(),
    normalizedAlias: text("normalized_alias").notNull(),
    lenderId: uuid("lender_id")
      .notNull()
      .references(() => lenders.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("lender_aliases_normalized_alias_uidx").on(
      table.normalizedAlias,
    ),
    index("lender_aliases_lender_id_idx").on(table.lenderId),
  ],
);

export const mortgageCases = pgTable(
  "mortgage_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    customerName: text("customer_name").notNull(),
    /** Optional manual invoice number entered by staff. */
    invoiceNumber: text("invoice_number"),
    /** Structured Klant 1 name parts; backfilled from customer_name where parseable. */
    customer1LastName: text("customer_1_last_name"),
    customer1Initials: text("customer_1_initials"),
    /** Structured Klant 2 / partner name parts; unused for legacy backfill. */
    customer2LastName: text("customer_2_last_name"),
    customer2Initials: text("customer_2_initials"),
    mortgageType: text("mortgage_type"),
    applicationDate: date("application_date"),
    lenderId: uuid("lender_id").references(() => lenders.id, {
      onDelete: "restrict",
    }),
    principalAmount: numeric("principal_amount", { precision: 14, scale: 2 }),
    lastCheckDate: date("last_check_date"),
    financingConditionDate: date("financing_condition_date"),
    bankGuarantee: text("bank_guarantee"),
    guaranteeDate: date("guarantee_date"),
    passingDate: date("passing_date"),
    offerExpiryDate: date("offer_expiry_date"),
    mortgageConfirmationDate: date("mortgage_confirmation_date"),
    fee: numeric("fee", { precision: 12, scale: 2 }),
    feeProcessingDate: date("fee_processing_date"),
    notes: text("notes"),
    /** Whether SVN applies to this dossier. */
    svn: boolean("svn").notNull().default(false),
    /** Signal that the case is ready and waiting to pass. */
    readyForPassing: boolean("ready_for_passing").notNull().default(false),
    hasPassed: boolean("has_passed").notNull().default(false),
    /** Administrative dossier year (not derived from dates). */
    dossierYear: integer("dossier_year"),
    /** Deterministic key for DBA Excel re-import; null for manually created cases. */
    legacyImportKey: text("legacy_import_key"),
    phase: mortgagePhaseEnum("phase").notNull().default("prospect"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("mortgage_cases_phase_idx").on(table.phase),
    index("mortgage_cases_lender_id_idx").on(table.lenderId),
    index("mortgage_cases_passing_date_idx").on(table.passingDate),
    index("mortgage_cases_financing_condition_date_idx").on(
      table.financingConditionDate,
    ),
    index("mortgage_cases_offer_expiry_date_idx").on(table.offerExpiryDate),
    index("mortgage_cases_application_date_idx").on(table.applicationDate),
    index("mortgage_cases_guarantee_date_idx").on(table.guaranteeDate),
    index("mortgage_cases_mortgage_confirmation_date_idx").on(
      table.mortgageConfirmationDate,
    ),
    index("mortgage_cases_fee_processing_date_idx").on(table.feeProcessingDate),
    index("mortgage_cases_dossier_year_idx").on(table.dossierYear),
    uniqueIndex("mortgage_cases_legacy_import_key_uidx").on(table.legacyImportKey),
  ],
);

/** Many-to-many: one mortgage case can have multiple advisors. */
export const mortgageCaseAdvisors = pgTable(
  "mortgage_case_advisors",
  {
    mortgageCaseId: uuid("mortgage_case_id")
      .notNull()
      .references(() => mortgageCases.id, { onDelete: "cascade" }),
    advisorId: uuid("advisor_id")
      .notNull()
      .references(() => advisors.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.mortgageCaseId, table.advisorId],
      name: "mortgage_case_advisors_pk",
    }),
    index("mortgage_case_advisors_advisor_id_idx").on(table.advisorId),
  ],
);

/** Generic key/value store for dashboard preferences (e.g. column order). */
export const dashboardSettings = pgTable("dashboard_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});


/** Lightweight log of executed Excel imports. */
export const excelImports = pgTable("excel_imports", {
  id: uuid("id").defaultRandom().primaryKey(),
  filename: text("filename").notNull(),
  importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
  totalRows: integer("total_rows").notNull(),
  newCount: integer("new_count").notNull(),
  updatedCount: integer("updated_count").notNull(),
  unchangedCount: integer("unchanged_count").notNull(),
  errorCount: integer("error_count").notNull(),
});

export type Advisor = typeof advisors.$inferSelect;
export type Lender = typeof lenders.$inferSelect;
export type LenderAlias = typeof lenderAliases.$inferSelect;
export type MortgageCase = typeof mortgageCases.$inferSelect;
export type MortgageCaseAdvisor = typeof mortgageCaseAdvisors.$inferSelect;
export type DashboardSetting = typeof dashboardSettings.$inferSelect;
export type ExcelImport = typeof excelImports.$inferSelect;
export type MortgagePhase = (typeof mortgagePhaseEnum.enumValues)[number];

export const dashboardUsers = pgTable("dashboard_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role", { enum: ["manager", "medewerker"] }).notNull().default("medewerker"),
  active: boolean("active").notNull().default(true),
  authUserId: text("auth_user_id").unique(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
}, (table) => [
  check("dashboard_users_name_check", sql`length(btrim(${table.name})) BETWEEN 1 AND 120`),
  check("dashboard_users_email_check", sql`length(${table.email}) BETWEEN 3 AND 254 AND ${table.email} = lower(btrim(${table.email}))`),
  check("dashboard_users_role_check", sql`${table.role} IN ('manager', 'medewerker')`),
  check("dashboard_users_archived_employee_check", sql`${table.archivedAt} IS NULL OR (${table.role} = 'medewerker' AND NOT ${table.active})`),
]);
