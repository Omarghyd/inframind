// Seeds the "Northbridge Water" demo organisation. Run with `npm run db:seed`.
// Uses the service-role key directly (not src/lib/supabase/admin.ts, which is
// guarded by the "server-only" package and throws when imported outside Next's
// server-component bundler — this script runs under plain node via tsx).
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });

import { createClient } from "@supabase/supabase-js";
import { env } from "../src/lib/env";
import { CONTRIBUTION_POINTS } from "../src/lib/domain/contribution-scoring";

if (!env.isDemoMode()) {
  console.error("Refusing to seed: set NEXT_PUBLIC_DEMO_MODE=true in .env.local first.");
  process.exit(1);
}

const admin = createClient(env.supabaseUrl(), env.supabaseServiceRoleKey(), {
  auth: { autoRefreshToken: false, persistSession: false },
});

const ORG_NAME = "Northbridge Water";
const DEMO_PASSWORD = "InfraMind2025!";

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const isoTs = (d: Date) => d.toISOString();

async function insert<T = Record<string, unknown>>(table: string, rows: Record<string, unknown>[]): Promise<T[]> {
  const { data, error } = await admin.from(table).insert(rows).select();
  if (error) throw new Error(`insert into ${table} failed: ${error.message}`);
  return data as T[];
}
async function insertOne<T = Record<string, unknown>>(table: string, row: Record<string, unknown>): Promise<T> {
  return (await insert<T>(table, [row]))[0];
}
async function update(table: string, id: string, patch: Record<string, unknown>) {
  const { error } = await admin.from(table).update(patch).eq("id", id);
  if (error) throw new Error(`update ${table}.${id} failed: ${error.message}`);
}

async function getOrCreateUser(email: string, fullName: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (!error && data.user) return data.user.id;
  if (error && /already been registered|already exists/i.test(error.message)) {
    const { data: list, error: listErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (listErr) throw new Error(`listUsers failed: ${listErr.message}`);
    const existing = list.users.find((u) => u.email === email);
    if (existing) return existing.id;
  }
  throw new Error(`could not create or find user ${email}: ${error?.message}`);
}

type ActivityEvent = { action: string; entity_type: string; entity_id?: string; user_id?: string; metadata?: Record<string, unknown> };
const activityEvents: ActivityEvent[] = [];
const log = (e: ActivityEvent) => activityEvents.push(e);

async function main() {
  console.log(`Seeding "${ORG_NAME}"...`);

  const { data: existingOrg } = await admin.from("organisations").select("id").eq("name", ORG_NAME).maybeSingle();
  if (existingOrg) {
    console.log("Removing previous demo organisation data...");
    const { error } = await admin.from("organisations").delete().eq("id", existingOrg.id);
    if (error) throw new Error(`failed to remove existing org: ${error.message}`);
  }

  // -- Users --------------------------------------------------------------
  const people = [
    { slug: "sarah", email: "sarah.whitfield@northbridgewater.example", name: "Sarah Whitfield", jobTitle: "Chief Operating Officer", role: "org_admin" },
    { slug: "james", email: "james.okafor@northbridgewater.example", name: "James Okafor", jobTitle: "Knowledge & Continuity Manager", role: "knowledge_manager" },
    { slug: "emma", email: "emma.clarke@northbridgewater.example", name: "Emma Clarke", jobTitle: "Senior Process Engineer", role: "subject_matter_expert" },
    { slug: "david", email: "david.morgan@northbridgewater.example", name: "David Morgan", jobTitle: "Network Control Manager", role: "subject_matter_expert" },
    { slug: "aisha", email: "aisha.rahman@northbridgewater.example", name: "Aisha Rahman", jobTitle: "Wastewater Operations Lead", role: "subject_matter_expert" },
    { slug: "tom", email: "tom.bennett@northbridgewater.example", name: "Tom Bennett", jobTitle: "Pumping Station Technician", role: "subject_matter_expert" },
    { slug: "rachel", email: "rachel.evans@northbridgewater.example", name: "Rachel Evans", jobTitle: "Asset Strategy Manager", role: "subject_matter_expert" },
    { slug: "daniel", email: "daniel.hughes@northbridgewater.example", name: "Daniel Hughes", jobTitle: "Water Quality Compliance Specialist", role: "subject_matter_expert" },
    { slug: "priya", email: "priya.nair@northbridgewater.example", name: "Priya Nair", jobTitle: "Customer Operations Advisor", role: "employee" },
  ] as const;

  const userIds: Record<string, string> = {};
  for (const p of people) {
    userIds[p.slug] = await getOrCreateUser(p.email, p.name);
    await update("user_profiles", userIds[p.slug], { job_title: p.jobTitle });
  }
  console.log(`Created/reused ${people.length} auth users.`);

  const org = await insertOne<{ id: string }>("organisations", {
    name: ORG_NAME,
    utility_type: "water",
    employee_count: 340,
    operating_regions: ["North West England", "Yorkshire"],
    regulatory_environment: "Regulated by Ofwat and the Drinking Water Inspectorate (DWI); Environment Agency oversight for wastewater consents.",
    created_by: userIds.sarah,
  });
  const orgId = org.id;
  log({ action: "organisation_created", entity_type: "organisation", entity_id: orgId, user_id: userIds.sarah });

  // -- Business areas -------------------------------------------------------
  const businessAreaDefs = [
    { slug: "water_treatment", name: "Water Treatment", description: "Potable water treatment works and process operations." },
    { slug: "network", name: "Network & Distribution", description: "Pumping, storage, pressure management and distribution network." },
    { slug: "wastewater", name: "Wastewater Operations", description: "Sewage collection, treatment and environmental compliance." },
    { slug: "asset_mgmt", name: "Asset Management & Engineering", description: "Asset strategy, capital delivery and engineering standards." },
    { slug: "customer_regulatory", name: "Customer & Regulatory Affairs", description: "Customer service, billing and regulatory reporting." },
  ];
  const businessAreas = await insert<{ id: string }>(
    "business_areas",
    businessAreaDefs.map((b) => ({ organisation_id: orgId, name: b.name, description: b.description, created_by: userIds.sarah }))
  );
  const baId: Record<string, string> = {};
  businessAreaDefs.forEach((b, i) => (baId[b.slug] = businessAreas[i].id));

  // -- Sites ------------------------------------------------------------
  const siteDefs = [
    { slug: "hollowmere", name: "Hollowmere Water Treatment Works", site_type: "water_treatment_works", ba: "water_treatment", region: "North West England", address: "Hollowmere Lane, Bolton" },
    { slug: "cairnbridge", name: "Cairnbridge Pumping Station", site_type: "pumping_station", ba: "network", region: "North West England", address: "Cairnbridge Road, Bury" },
    { slug: "denholme", name: "Denholme Service Reservoir", site_type: "service_reservoir", ba: "network", region: "Yorkshire", address: "Denholme Moor, Bradford" },
    { slug: "ashgrove", name: "Ashgrove Wastewater Treatment Works", site_type: "wastewater_treatment_works", ba: "wastewater", region: "North West England", address: "Ashgrove Way, Salford" },
    { slug: "control_centre", name: "Northbridge Network Control Centre", site_type: "control_centre", ba: "network", region: "North West England", address: "Northbridge House, Manchester" },
  ];
  const sites = await insert<{ id: string }>(
    "utility_sites",
    siteDefs.map((s) => ({ organisation_id: orgId, name: s.name, site_type: s.site_type, business_area_id: baId[s.ba], region: s.region, address: s.address, created_by: userIds.sarah }))
  );
  const siteId: Record<string, string> = {};
  siteDefs.forEach((s, i) => (siteId[s.slug] = sites[i].id));

  // -- Org members ------------------------------------------------------
  const memberBa: Record<string, string | null> = {
    sarah: null, james: null, emma: baId.water_treatment, david: baId.network, aisha: baId.wastewater,
    tom: baId.network, rachel: baId.asset_mgmt, daniel: baId.customer_regulatory, priya: baId.customer_regulatory,
  };
  await insert(
    "organisation_members",
    people.map((p) => ({ organisation_id: orgId, user_id: userIds[p.slug], role: p.role, business_area_id: memberBa[p.slug], status: "active" }))
  );
  people.forEach((p) => log({ action: "member_joined", entity_type: "organisation_member", user_id: userIds[p.slug], metadata: { role: p.role } }));

  // -- Assets -------------------------------------------------------------
  const assetDefs: { slug: string; name: string; site: string; asset_class: string; criticality: string }[] = [
    { slug: "coag_tank_1", name: "Coagulation Tank 1", site: "hollowmere", asset_class: "Coagulation", criticality: "high" },
    { slug: "coag_tank_2", name: "Coagulation Tank 2", site: "hollowmere", asset_class: "Coagulation", criticality: "high" },
    { slug: "rgf_bank_a", name: "Rapid Gravity Filter Bank A", site: "hollowmere", asset_class: "Filtration", criticality: "high" },
    { slug: "rgf_bank_b", name: "Rapid Gravity Filter Bank B", site: "hollowmere", asset_class: "Filtration", criticality: "high" },
    { slug: "chlorine_skid_1", name: "Chlorine Dosing Skid 1", site: "hollowmere", asset_class: "Disinfection", criticality: "critical" },
    { slug: "chlorine_skid_2", name: "Chlorine Dosing Skid 2", site: "hollowmere", asset_class: "Disinfection", criticality: "critical" },
    { slug: "clearwater_tank", name: "Clearwater Storage Tank", site: "hollowmere", asset_class: "Storage", criticality: "high" },
    { slug: "uv_unit_1", name: "UV Disinfection Unit 1", site: "hollowmere", asset_class: "Disinfection", criticality: "medium" },
    { slug: "hlp_1", name: "High Lift Pump 1", site: "cairnbridge", asset_class: "Pumping", criticality: "critical" },
    { slug: "hlp_2", name: "High Lift Pump 2", site: "cairnbridge", asset_class: "Pumping", criticality: "critical" },
    { slug: "hlp_3", name: "High Lift Pump 3", site: "cairnbridge", asset_class: "Pumping", criticality: "high" },
    { slug: "standby_generator", name: "Standby Diesel Generator", site: "cairnbridge", asset_class: "Power", criticality: "high" },
    { slug: "prv_bank", name: "Pressure Relief Valve Bank", site: "cairnbridge", asset_class: "Valves", criticality: "medium" },
    { slug: "reservoir_inlet", name: "Reservoir Inlet Valve", site: "denholme", asset_class: "Valves", criticality: "medium" },
    { slug: "reservoir_outlet", name: "Reservoir Outlet Valve", site: "denholme", asset_class: "Valves", criticality: "medium" },
    { slug: "level_monitoring", name: "Level Monitoring System", site: "denholme", asset_class: "Instrumentation", criticality: "medium" },
    { slug: "clarifier_1", name: "Primary Clarifier 1", site: "ashgrove", asset_class: "Primary Treatment", criticality: "high" },
    { slug: "clarifier_2", name: "Primary Clarifier 2", site: "ashgrove", asset_class: "Primary Treatment", criticality: "high" },
    { slug: "aeration_basin_1", name: "Aeration Basin 1", site: "ashgrove", asset_class: "Secondary Treatment", criticality: "high" },
    { slug: "digester_1", name: "Sludge Digester 1", site: "ashgrove", asset_class: "Sludge Treatment", criticality: "high" },
    { slug: "odour_scrubber", name: "Odour Control Scrubber", site: "ashgrove", asset_class: "Odour Control", criticality: "medium" },
    { slug: "scada_master", name: "SCADA Master Server", site: "control_centre", asset_class: "Control Systems", criticality: "critical" },
    { slug: "telemetry_radio", name: "Telemetry Radio Network", site: "control_centre", asset_class: "Control Systems", criticality: "critical" },
    { slug: "pressure_mgmt", name: "Network Pressure Management System", site: "control_centre", asset_class: "Control Systems", criticality: "high" },
  ];
  const assetsInserted = await insert<{ id: string }>(
    "assets",
    assetDefs.map((a) => ({
      organisation_id: orgId, site_id: siteId[a.site], name: a.name, asset_class: a.asset_class,
      criticality: a.criticality, created_by: userIds.sarah,
    }))
  );
  const assetId: Record<string, string> = {};
  assetDefs.forEach((a, i) => (assetId[a.slug] = assetsInserted[i].id));
  console.log(`Created ${assetDefs.length} assets.`);

  // -- Systems --------------------------------------------------------------
  const systemDefs = [
    { slug: "scada_system", name: "SCADA & Telemetry Network", system_type: "control", site: "control_centre", description: "Central SCADA platform and radio telemetry linking all sites." },
    { slug: "chlorine_system", name: "Chlorine Dosing Control System", system_type: "process_control", site: "hollowmere", description: "Automated chlorine dosing and analyser loop at Hollowmere." },
    { slug: "pressure_system", name: "Network Pressure Management System", system_type: "control", site: "control_centre", description: "District metering and pressure reduction across the network." },
    { slug: "wastewater_system", name: "Wastewater Process Control System", system_type: "process_control", site: "ashgrove", description: "Process control for primary/secondary treatment and sludge handling at Ashgrove." },
  ];
  const systemsInserted = await insert<{ id: string }>(
    "systems",
    systemDefs.map((s) => ({ organisation_id: orgId, name: s.name, system_type: s.system_type, description: s.description, related_site_id: siteId[s.site], created_by: userIds.sarah }))
  );
  const systemId: Record<string, string> = {};
  systemDefs.forEach((s, i) => (systemId[s.slug] = systemsInserted[i].id));

  // -- Experts ----------------------------------------------------------
  const expertDefs = [
    { slug: "emma", user: "emma", name: "Emma Clarke", jobTitle: "Senior Process Engineer", dept: "Water Treatment", ba: "water_treatment", site: "hollowmere", years: 22, certs: ["Water Treatment Level 4", "IOSH Managing Safely"], resp: "Owns chlorine dosing chemistry, coagulation optimisation and DWI compliance sampling at Hollowmere.", departure: isoDate(daysAgo(-120)) },
    { slug: "david", user: "david", name: "David Morgan", jobTitle: "Network Control Manager", dept: "Network & Distribution", ba: "network", site: "control_centre", years: 18, certs: ["SCADA Systems Engineer", "Confined Space Supervisor"], resp: "Manages SCADA failover, telemetry alarms and network pressure incident response.", departure: null },
    { slug: "aisha", user: "aisha", name: "Aisha Rahman", jobTitle: "Wastewater Operations Lead", dept: "Wastewater Operations", ba: "wastewater", site: "ashgrove", years: 15, certs: ["Wastewater Treatment Level 3", "Environmental Permitting"], resp: "Leads Ashgrove process operations, odour management and consent compliance.", departure: null },
    { slug: "tom", user: "tom", name: "Tom Bennett", jobTitle: "Pumping Station Technician", dept: "Network & Distribution", ba: "network", site: "cairnbridge", years: 27, certs: ["Mechanical Fitter NVQ3", "High Voltage Authorised Person"], resp: "Maintains and troubleshoots Cairnbridge high-lift pumps and standby power.", departure: isoDate(daysAgo(-60)) },
    { slug: "rachel", user: "rachel", name: "Rachel Evans", jobTitle: "Asset Strategy Manager", dept: "Asset Management & Engineering", ba: "asset_mgmt", site: null, years: 12, certs: ["Chartered Engineer (IWEM)"], resp: "Sets asset renewal strategy and coordinates emergency contractor relationships.", departure: null },
    { slug: "daniel", user: "daniel", name: "Daniel Hughes", jobTitle: "Water Quality Compliance Specialist", dept: "Customer & Regulatory Affairs", ba: "customer_regulatory", site: "hollowmere", years: 9, certs: ["Drinking Water Quality Certificate"], resp: "Manages DWI sampling programme and regulatory notification obligations.", departure: null },
  ];
  const expertsInserted = await insert<{ id: string }>(
    "experts",
    expertDefs.map((e) => ({
      organisation_id: orgId, user_id: userIds[e.user], name: e.name, job_title: e.jobTitle, department: e.dept,
      business_area_id: baId[e.ba], site_id: e.site ? siteId[e.site] : null, region: "North West England",
      years_experience: e.years, certifications: e.certs, critical_responsibilities: e.resp,
      planned_departure_date: e.departure, created_by: userIds.sarah,
    }))
  );
  const expertId: Record<string, string> = {};
  expertDefs.forEach((e, i) => (expertId[e.slug] = expertsInserted[i].id));
  people.forEach((p) => {
    if (expertId[p.slug]) log({ action: "expert_added", entity_type: "expert", entity_id: expertId[p.slug], user_id: userIds.sarah, metadata: { name: p.name } });
  });

  await update("experts", expertId.emma, { backup_expert_ids: [expertId.daniel] });
  await update("experts", expertId.tom, { backup_expert_ids: [] });
  await update("experts", expertId.david, { backup_expert_ids: [expertId.rachel] });

  await insert("expert_expertise_areas", [
    { expert_id: expertId.emma, area: "Chlorine disinfection chemistry", related_asset_id: assetId.chlorine_skid_1 },
    { expert_id: expertId.emma, area: "Coagulation optimisation", related_asset_id: assetId.coag_tank_1 },
    { expert_id: expertId.david, area: "SCADA failover", related_system_id: systemId.scada_system },
    { expert_id: expertId.david, area: "Network pressure management", related_system_id: systemId.pressure_system },
    { expert_id: expertId.aisha, area: "Odour control", related_asset_id: assetId.odour_scrubber },
    { expert_id: expertId.aisha, area: "Sludge digestion", related_asset_id: assetId.digester_1 },
    { expert_id: expertId.tom, area: "High-lift pump maintenance", related_asset_id: assetId.hlp_1 },
    { expert_id: expertId.tom, area: "Standby power systems", related_asset_id: assetId.standby_generator },
    { expert_id: expertId.rachel, area: "Emergency contractor management" },
    { expert_id: expertId.daniel, area: "DWI regulatory sampling" },
  ]);

  console.log(`Created ${expertDefs.length} experts. Continuing with risks/programmes...`);

  await seedRisksAndProgrammes({ orgId, siteId, baId, assetId, systemId, expertId, userIds });
}

main()
  .then(() => console.log("Seed complete."))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });

async function seedRisksAndProgrammes(ctx: {
  orgId: string; siteId: Record<string, string>; baId: Record<string, string>;
  assetId: Record<string, string>; systemId: Record<string, string>; expertId: Record<string, string>; userIds: Record<string, string>;
}) {
  const { orgId, siteId, baId, assetId, expertId, userIds } = ctx;
  void assetId;

  const riskDefs = [
    { slug: "chlorine_dosing", area: "Chlorine dosing calibration and chemistry adjustment", desc: "Tacit knowledge of manual dosing overrides, seasonal setpoint adjustment and analyser fault diagnosis held almost entirely by one engineer.", ba: "water_treatment", sites: ["hollowmere"], primary: "emma", secondary: [] as string[], opCrit: "critical", safety: "high", regulatory: "high", validation: "in_progress", progress: 45, rating: "critical", freq: "constant", departure: isoDate(daysAgo(-120)) },
    { slug: "pump_cavitation", area: "Cairnbridge high-lift pump cavitation diagnosis", desc: "Early-warning diagnosis of pump cavitation and vibration sensor false trips relies on one technician's ear for it, with no documented successor.", ba: "network", sites: ["cairnbridge"], primary: "tom", secondary: [], opCrit: "high", safety: "medium", regulatory: "low", validation: "not_started", progress: 10, rating: "critical", freq: "occasional", departure: isoDate(daysAgo(-60)) },
    { slug: "scada_failover", area: "SCADA failover and manual override procedures", desc: "Manual failover steps for degraded (not crashed) SCADA states, and the 2023 split-brain incident lessons, are known only informally.", ba: "network", sites: ["control_centre", "cairnbridge", "denholme"], primary: "david", secondary: ["rachel"], opCrit: "critical", safety: "medium", regulatory: "medium", validation: "partially_validated", progress: 60, rating: "high", freq: "occasional", departure: null },
    { slug: "odour_triage", area: "Wastewater odour complaint triage and scrubber tuning", desc: "Distinguishing scrubber-lag odour from digester foaming events, and adjusting dosing accordingly, is undocumented judgement.", ba: "wastewater", sites: ["ashgrove"], primary: "aisha", secondary: [], opCrit: "medium", safety: "low", regulatory: "medium", validation: "in_progress", progress: 35, rating: "medium", freq: "frequent", departure: null },
    { slug: "contractor_relationships", area: "Emergency mutual-aid contractor relationships", desc: "Preferred emergency contractors for burst mains and confined space rescue exist only as personal relationships, not a documented list.", ba: "asset_mgmt", sites: [] as string[], primary: "rachel", secondary: [], opCrit: "high", safety: "none", regulatory: "low", validation: "not_started", progress: 5, rating: "high", freq: "rare", departure: null },
    { slug: "dwi_sampling", area: "DWI regulatory sampling exceptions and edge cases", desc: "Substitute sampling point rationale and access-exception handling for DWI compliance sampling is undocumented outside one specialist's notes.", ba: "customer_regulatory", sites: ["hollowmere"], primary: "daniel", secondary: [], opCrit: "high", safety: "low", regulatory: "high", validation: "in_progress", progress: 50, rating: "high", freq: "frequent", departure: null },
    { slug: "winter_pressure", area: "Winter network pressure management practices", desc: "Seasonal pressure management adjustments for freeze-thaw risk, now fully captured and validated.", ba: "network", sites: ["control_centre"], primary: "david", secondary: ["tom"], opCrit: "medium", safety: "low", regulatory: "low", validation: "validated", progress: 100, rating: "medium", freq: "occasional", departure: null },
  ];

  const risksInserted = await insert<{ id: string }>(
    "knowledge_risks",
    riskDefs.map((r) => ({
      organisation_id: orgId, knowledge_area: r.area, description: r.desc, business_area_id: baId[r.ba],
      related_site_ids: r.sites.map((s) => siteId[s]), primary_expert_id: expertId[r.primary],
      secondary_expert_ids: r.secondary.map((s) => expertId[s]), operational_criticality: r.opCrit,
      safety_impact: r.safety, regulatory_impact: r.regulatory, expert_count: 1 + r.secondary.length,
      capture_progress: r.progress, validation_status: r.validation, expected_departure_date: r.departure,
      last_review_date: isoDate(daysAgo(20)), frequency_of_use: r.freq, overall_risk_rating: r.rating,
      risk_score: r.rating === "critical" ? 90 : r.rating === "high" ? 70 : r.rating === "medium" ? 45 : 20,
      created_by: userIds.james,
    }))
  );
  const riskId: Record<string, string> = {};
  riskDefs.forEach((r, i) => (riskId[r.slug] = risksInserted[i].id));
  riskDefs.forEach((r) => log({ action: "risk_identified", entity_type: "knowledge_risk", entity_id: riskId[r.slug], user_id: userIds.james, metadata: { area: r.area } }));
  console.log(`Created ${riskDefs.length} knowledge risks.`);

  const programmeDefs = [
    { slug: "chlorine_dosing", name: "Chlorine Dosing Knowledge Capture", risk: "chlorine_dosing", desc: "Structured interviews to capture Emma Clarke's chlorine dosing decision-making before it is lost.", objective: "Ensure at least one other qualified operator can safely run manual chlorine dosing overrides.", ba: "water_treatment", site: "hollowmere", priority: "critical", status: "active", progress: 45, experts: [{ slug: "emma", role: "Lead expert" }, { slug: "daniel", role: "Contributing expert" }] },
    { slug: "cairnbridge_pump", name: "Cairnbridge Pump Reliability Handover", risk: "pump_cavitation", desc: "Capture Tom Bennett's pump diagnosis and maintenance knowledge ahead of his retirement.", objective: "Document early-warning signs and manual workarounds for Cairnbridge high-lift pumps.", ba: "network", site: "cairnbridge", priority: "critical", status: "active", progress: 15, experts: [{ slug: "tom", role: "Lead expert" }, { slug: "rachel", role: "Successor / capturing expert" }] },
    { slug: "scada_resilience", name: "SCADA Resilience & Failover Programme", risk: "scada_failover", desc: "Document manual SCADA failover procedures and incident lessons learned.", objective: "Reduce reliance on David Morgan as the sole person who can safely force a manual SCADA failover.", ba: "network", site: "control_centre", priority: "high", status: "awaiting_review", progress: 60, experts: [{ slug: "david", role: "Lead expert" }] },
    { slug: "regulatory_sampling", name: "Regulatory Sampling & Compliance Continuity", risk: "dwi_sampling", desc: "Capture the rationale and exception-handling behind DWI-compliant sampling arrangements.", objective: "Ensure DWI sampling continuity survives staff turnover in the compliance team.", ba: "customer_regulatory", site: "hollowmere", priority: "high", status: "active", progress: 50, experts: [{ slug: "daniel", role: "Lead expert" }] },
  ];

  const programmesInserted = await insert<{ id: string }>(
    "knowledge_programmes",
    programmeDefs.map((p) => ({
      organisation_id: orgId, knowledge_risk_id: riskId[p.risk], name: p.name, description: p.desc,
      business_objective: p.objective, business_area_id: baId[p.ba], site_id: siteId[p.site],
      knowledge_manager_id: userIds.james, start_date: isoDate(daysAgo(70)),
      target_completion_date: isoDate(daysAgo(-40)), priority: p.priority, status: p.status,
      progress: p.progress, created_by: userIds.james,
    }))
  );
  const programmeId: Record<string, string> = {};
  programmeDefs.forEach((p, i) => (programmeId[p.slug] = programmesInserted[i].id));
  programmeDefs.forEach((p) => log({ action: "programme_created", entity_type: "knowledge_programme", entity_id: programmeId[p.slug], user_id: userIds.james, metadata: { name: p.name } }));

  await insert(
    "programme_experts",
    programmeDefs.flatMap((p) => p.experts.map((e) => ({ programme_id: programmeId[p.slug], expert_id: expertId[e.slug], role_in_programme: e.role })))
  );

  const topicDefs = [
    { slug: "topic_coag_chem", programme: "chlorine_dosing", title: "Coagulation chemistry fundamentals", status: "covered", order: 1 },
    { slug: "topic_chlorine_calibration", programme: "chlorine_dosing", title: "Chlorine dosing calibration and adjustment", status: "covered", order: 2 },
    { slug: "topic_turbidity_dosing", programme: "chlorine_dosing", title: "Coagulant dosing during high turbidity events", status: "in_progress", order: 3 },
    { slug: "topic_chlorine_supply", programme: "chlorine_dosing", title: "Chlorine gas supply contingency", status: "gap_identified", order: 4 },
    { slug: "topic_dwi_handover", programme: "chlorine_dosing", title: "DWI compliance sampling handover", status: "not_started", order: 5 },
    { slug: "topic_pump_cavitation", programme: "cairnbridge_pump", title: "High-lift pump cavitation diagnosis", status: "in_progress", order: 1 },
    { slug: "topic_generator_startup", programme: "cairnbridge_pump", title: "Standby diesel generator start-up sequence", status: "not_started", order: 2 },
    { slug: "topic_bearing_wear", programme: "cairnbridge_pump", title: "Bearing wear early indicators", status: "covered", order: 3 },
    { slug: "topic_successor_training", programme: "cairnbridge_pump", title: "Successor training plan before retirement", status: "gap_identified", order: 4 },
    { slug: "topic_scada_failover", programme: "scada_resilience", title: "SCADA failover and manual override procedures", status: "covered", order: 1 },
    { slug: "topic_storm_alarms", programme: "scada_resilience", title: "Telemetry alarm triage during storm events", status: "in_progress", order: 2 },
    { slug: "topic_radio_dropout", programme: "scada_resilience", title: "Radio mast dropout mitigation", status: "covered", order: 3 },
    { slug: "topic_radio_lease", programme: "scada_resilience", title: "Third-party radio lease dependency", status: "gap_identified", order: 4 },
    { slug: "topic_dwi_exceptions", programme: "regulatory_sampling", title: "DWI sampling exceptions during equipment failure", status: "covered", order: 1 },
    { slug: "topic_sampling_rationale", programme: "regulatory_sampling", title: "Chlorine residual sampling site rationale", status: "covered", order: 2 },
    { slug: "topic_turbidity_thresholds", programme: "regulatory_sampling", title: "Turbidity exceedance notification thresholds", status: "covered", order: 3 },
    { slug: "topic_dwi_audit", programme: "regulatory_sampling", title: "Annual DWI audit preparation checklist", status: "not_started", order: 4 },
  ];
  const topicsInserted = await insert<{ id: string }>(
    "knowledge_topics",
    topicDefs.map((t) => ({ programme_id: programmeId[t.programme], title: t.title, sequence_order: t.order, status: t.status }))
  );
  const topicId: Record<string, string> = {};
  topicDefs.forEach((t, i) => (topicId[t.slug] = topicsInserted[i].id));
  topicDefs.filter((t) => t.status === "gap_identified").forEach((t) =>
    log({ action: "gap_identified", entity_type: "knowledge_topic", entity_id: topicId[t.slug], user_id: userIds.james, metadata: { title: t.title } })
  );

  console.log(`Created ${programmeDefs.length} programmes and ${topicDefs.length} topics. Continuing with interviews...`);

  await seedInterviews({ orgId, baId, expertId, programmeId, topicId, userIds });
}

type Msg = { role: "ai" | "expert"; stage: string; content: string; flaggedSensitive?: boolean; uncertain?: boolean };

async function seedInterviews(ctx: {
  orgId: string; baId: Record<string, string>; expertId: Record<string, string>; programmeId: Record<string, string>; topicId: Record<string, string>; userIds: Record<string, string>;
}) {
  const { orgId, baId, expertId, programmeId, topicId, userIds } = ctx;

  const sessionDefs = [
    { slug: "emma_chlorine_dosing", expert: "emma", programme: "chlorine_dosing", topic: "topic_chlorine_calibration", topicText: "Chlorine dosing calibration and adjustment", status: "completed", stage: "final_review", completion: 100, approval: "approved", started: 30 },
    { slug: "emma_coagulant_turbidity", expert: "emma", programme: "chlorine_dosing", topic: "topic_turbidity_dosing", topicText: "Coagulant dosing during high turbidity events", status: "in_progress", stage: "failures_incidents", completion: 55, approval: "pending", started: 6 },
    { slug: "daniel_dwi_sampling", expert: "daniel", programme: "regulatory_sampling", topic: "topic_dwi_exceptions", topicText: "DWI sampling exceptions during equipment failure", status: "completed", stage: "final_review", completion: 100, approval: "approved", started: 25 },
    { slug: "tom_pump_cavitation", expert: "tom", programme: "cairnbridge_pump", topic: "topic_pump_cavitation", topicText: "High-lift pump cavitation diagnosis", status: "awaiting_expert_review", stage: "warning_signs", completion: 80, approval: "pending", started: 4 },
    { slug: "tom_generator_startup", expert: "tom", programme: "cairnbridge_pump", topic: "topic_generator_startup", topicText: "Standby diesel generator start-up sequence", status: "not_started", stage: "responsibilities", completion: 0, approval: "pending", started: null },
    { slug: "david_scada_failover", expert: "david", programme: "scada_resilience", topic: "topic_scada_failover", topicText: "SCADA failover and manual override procedures", status: "completed", stage: "final_review", completion: 100, approval: "approved", started: 45 },
    { slug: "david_storm_alarms", expert: "david", programme: "scada_resilience", topic: "topic_storm_alarms", topicText: "Telemetry alarm triage during storm events", status: "in_progress", stage: "abnormal_conditions", completion: 40, approval: "pending", started: 3 },
    { slug: "aisha_odour_triage", expert: "aisha", programme: null, topic: null, topicText: "Odour complaint escalation and scrubber tuning", status: "completed", stage: "final_review", completion: 100, approval: "approved", started: 18 },
    { slug: "rachel_contractor_mutual_aid", expert: "rachel", programme: null, topic: null, topicText: "Emergency mutual-aid contractor relationships", status: "paused", stage: "related_experts", completion: 30, approval: "pending", started: 10 },
    { slug: "daniel_sampling_rationale", expert: "daniel", programme: "regulatory_sampling", topic: "topic_sampling_rationale", topicText: "Chlorine residual sampling site rationale", status: "completed", stage: "final_review", completion: 100, approval: "approved", started: 15 },
  ] as const;

  const sessionsInserted = await insert<{ id: string }>(
    "interview_sessions",
    sessionDefs.map((s) => ({
      organisation_id: orgId, programme_id: s.programme ? programmeId[s.programme] : null, expert_id: expertId[s.expert],
      topic_id: s.topic ? topicId[s.topic] : null, topic: s.topicText, status: s.status, current_stage: s.stage,
      started_at: s.started !== null ? isoTs(daysAgo(s.started)) : null,
      ended_at: s.status === "completed" ? isoTs(daysAgo(Math.max((s.started ?? 1) - 1, 0))) : null,
      completion_percentage: s.completion, expert_approval_status: s.approval, created_by: userIds[s.expert],
    }))
  );
  const sessionId: Record<string, string> = {};
  sessionDefs.forEach((s, i) => (sessionId[s.slug] = sessionsInserted[i].id));
  sessionDefs.forEach((s) => {
    if (s.started !== null) log({ action: "interview_started", entity_type: "interview_session", entity_id: sessionId[s.slug], user_id: userIds[s.expert], metadata: { topic: s.topicText } });
    if (s.status === "completed") log({ action: "interview_completed", entity_type: "interview_session", entity_id: sessionId[s.slug], user_id: userIds[s.expert], metadata: { topic: s.topicText } });
  });
  console.log(`Created ${sessionDefs.length} interview sessions.`);

  const transcripts: Record<string, Msg[]> = {
    emma_chlorine_dosing: [
      { role: "ai", stage: "critical_assets", content: "Let's start with the chlorine dosing system at Hollowmere. Which assets do you consider most critical to getting disinfection right, and why?" },
      { role: "expert", stage: "critical_assets", content: "The two chlorine dosing skids feeding the clearwater tank are the core of it. Skid 1 handles baseline dosing, Skid 2 is trim dosing based on the online chlorine analyser. If the analyser lags or reads wrong, we're flying blind on residual." },
      { role: "ai", stage: "critical_assets", content: "You mentioned the analyser can read wrong — how do you know when it's misbehaving versus a genuine process change?" },
      { role: "expert", stage: "critical_assets", content: "It reads erratically when the sample line partially blocks with biofilm, usually after 10-14 days without cleaning. The signature is a sudden jump of more than 0.3mg/l in under 5 minutes with no dosing change — that's not real, that's the sensor." },
      { role: "ai", stage: "difficult_decisions", content: "When that happens, what's your actual dosing decision in the moment — do you trust the reading or override it?" },
      { role: "expert", stage: "difficult_decisions", content: "I override to manual and hold the dose at the last known-good setpoint for that flow rate, then send someone to pull and clean the sample line within the hour. I never chase a spike reading with a dose change — that's how you get an under-dosing event." },
      { role: "ai", stage: "difficult_decisions", content: "Is that manual override procedure written down anywhere, or is it something you just know from experience?", flaggedSensitive: true },
      { role: "expert", stage: "difficult_decisions", content: "It's not written down. It's the kind of thing you learn after nearly under-dosing during a bank holiday when I was covering alone. I've shown it to two operators informally but it's never made it into the SOP.", flaggedSensitive: true },
      { role: "ai", stage: "difficult_decisions", content: "That's a good candidate for a formal record then. One more — is there a seasonal adjustment you make to the baseline setpoint?" },
      { role: "expert", stage: "difficult_decisions", content: "Yes, during algae bloom season (roughly June to September) raw water organics spike and I run the baseline dose about 15% higher than the winter setpoint, otherwise we get taste and odour complaints downstream even though the residual technically passes." },
    ],
    daniel_dwi_sampling: [
      { role: "ai", stage: "exceptions", content: "Walk me through a time the routine DWI sampling point wasn't accessible — what do you do?" },
      { role: "expert", stage: "exceptions", content: "Zone 3's standard sampling point is a tap inside a customer's front garden. When we can't get access — locked gate, no one home — DWI accepts a substitute point on the same main, but it has to be within 50 metres and upstream of any dead leg." },
      { role: "ai", stage: "exceptions", content: "How did that substitute point get approved, and is it documented anywhere DWI would recognise?" },
      { role: "expert", stage: "exceptions", content: "I got verbal sign-off from our DWI contact years ago and noted it in my own file, but it was never logged in the formal sampling plan. If I weren't here, whoever took over wouldn't know that substitute point exists or why it's valid.", uncertain: true },
      { role: "ai", stage: "dependencies", content: "Are there other zones with similar informal substitute arrangements?" },
      { role: "expert", stage: "dependencies", content: "Zone 3 is the only one I've personally set up, but I suspect there are two or three more across the network that predate me — old-timers used to do this on a handshake basis with DWI area inspectors." },
      { role: "ai", stage: "dependencies", content: "If equipment fails at the substitute point itself, what's the fallback?" },
      { role: "expert", stage: "dependencies", content: "Then I use the nearest hydrant on the same main and flush for at least 2 minutes before sampling, noting the deviation in the lab submission form so DWI can see why it's not the usual point." },
    ],
    david_scada_failover: [
      { role: "ai", stage: "abnormal_conditions", content: "If the primary SCADA server fails, walk me through what actually happens versus what the SOP says should happen." },
      { role: "expert", stage: "abnormal_conditions", content: "SOP says failover to the backup server is automatic within 30 seconds. In practice it only auto-fails cleanly if the primary crashes outright. If it's degraded — responding but sending garbled telemetry — the auto-failover doesn't trigger and you have to force it manually from the backup server console." },
      { role: "ai", stage: "abnormal_conditions", content: "How do you tell the difference between 'crashed' and 'degraded' quickly enough to act?" },
      { role: "expert", stage: "abnormal_conditions", content: "Degraded looks like flatlined trends on some tags but not all, and the alarm banner stops updating even though individual point values still tick over. If more than a third of your telemetry tags haven't changed in 90 seconds, treat it as degraded, not idle process." },
      { role: "ai", stage: "abnormal_conditions", content: "What's the manual failover procedure once you've made that call?" },
      { role: "expert", stage: "abnormal_conditions", content: "Log into the backup server directly — not through the client, the backup console is separate — and run the promote-to-primary script. It takes about 90 seconds and drops live control for that window, so I always call the shift lead before I do it, not after." },
      { role: "ai", stage: "failures_incidents", content: "Has that manual promotion ever gone wrong?", flaggedSensitive: true },
      { role: "expert", stage: "failures_incidents", content: "Once, in 2023, I promoted the backup while the primary was still partially writing to the database, and we got a split-brain situation with two servers both thinking they were primary for about four minutes. Since then I always confirm the primary is fully down — pull its network cable if I have to — before promoting the backup.", flaggedSensitive: true },
      { role: "ai", stage: "failures_incidents", content: "What about the network pressure valves — can they be controlled at all during a full SCADA outage?" },
      { role: "expert", stage: "failures_incidents", content: "Yes, but only manually at each site. Cairnbridge and Denholme both have local HMI panels that work independently of SCADA. Most junior operators don't know those panels exist because they've never needed them." },
    ],
    aisha_odour_triage: [
      { role: "ai", stage: "normal_conditions", content: "How do you triage an odour complaint about Ashgrove when it comes in?" },
      { role: "expert", stage: "normal_conditions", content: "First thing I check is wind direction against the complainant's address. If the wind's blowing from the works toward them, it's plausible; if it's blowing the other way, the smell probably isn't us, and I say so in the response rather than assuming it's ours by default." },
      { role: "ai", stage: "normal_conditions", content: "Assuming it likely is the works, what's your process from there?" },
      { role: "expert", stage: "normal_conditions", content: "I check the scrubber's dosing rate against our load — if we've had a high-strength trade effluent delivery in the last 12 hours, the scrubber can lag the odour load by a couple of hours, so I bump the dosing rate by about 20% and it usually resolves within that window." },
      { role: "ai", stage: "exceptions", content: "Is there a point where you'd escalate instead of just adjusting the scrubber?" },
      { role: "expert", stage: "exceptions", content: "If I've bumped dosing and it's still bad after 4 hours, or if it's a digester foaming event rather than normal loading, that's not a scrubber problem — that's a process problem, and I call the shift engineer rather than keep chasing it with dosing." },
      { role: "ai", stage: "exceptions", content: "How do you tell scrubber-lag odour apart from a digester foaming event?" },
      { role: "expert", stage: "exceptions", content: "Foaming events smell distinctly more sulphurous and usually come with a visible foam layer on the digester itself, not just a general works odour. If in doubt, I walk the digester deck before I touch the scrubber dosing." },
    ],
    daniel_sampling_rationale: [
      { role: "ai", stage: "normal_conditions", content: "Why was the zone 3 chlorine residual sampling point placed where it currently is, rather than closer to the treatment works?" },
      { role: "expert", stage: "normal_conditions", content: "It's deliberately at the far end of the zone, past the longest average retention time in that part of the network. DWI cares about worst-case residual, not best-case, so sampling near the works would give a falsely reassuring number." },
      { role: "ai", stage: "normal_conditions", content: "Has that rationale ever been challenged or does everyone agree with it?" },
      { role: "expert", stage: "normal_conditions", content: "New network engineers sometimes want to move it closer because it's an awkward access point, but moving it would understate risk in exactly the area most likely to fail compliance. I've had to explain this rationale to at least three different engineers over the years." },
      { role: "ai", stage: "related_experts", content: "Who else understands this reasoning well enough to defend it if you're not available?" },
      { role: "expert", stage: "related_experts", content: "Honestly, probably no one else on the compliance side right now. Rachel Evans understands the network hydraulics well enough to follow the argument, but she hasn't been the one making this specific call." },
    ],
  };

  for (const [slug, msgs] of Object.entries(transcripts)) {
    await insert(
      "interview_messages",
      msgs.map((m) => ({
        interview_session_id: sessionId[slug], role: m.role, content: m.content, stage: m.stage,
        is_flagged_sensitive: !!m.flaggedSensitive, is_uncertain: !!m.uncertain,
      }))
    );
  }

  const summaryDefs = [
    { slug: "emma_chlorine_dosing", summary: "Emma Clarke walked through chlorine analyser fault diagnosis, the manual dosing override procedure used when the analyser reads erratically, and the seasonal (algae bloom) baseline dose adjustment. The manual override procedure is not documented in the current SOP.", keyPoints: ["Analyser fault signature: >0.3mg/l jump within 5 minutes with no dosing change", "Manual override holds last known-good setpoint rather than chasing a spike reading", "Baseline dose raised ~15% during algae bloom season (June-September)"], followUp: ["Formalise the manual override procedure into the Hollowmere dosing SOP", "Confirm the seasonal setpoint table is consistent across both dosing skids"], related: ["Daniel Hughes"] },
    { slug: "daniel_dwi_sampling", summary: "Daniel Hughes explained the substitute sampling point arrangement for zone 3 when the standard DWI sampling point is inaccessible, including the informal historical approval and the hydrant flushing fallback.", keyPoints: ["Substitute point must be within 50m, upstream of any dead leg", "Zone 3 substitute point approved verbally by DWI years ago, never formally logged", "Hydrant fallback requires a minimum 2-minute flush before sampling"], followUp: ["Formally log the zone 3 substitute sampling point in the DWI sampling plan", "Audit other zones for similar undocumented historical arrangements"], related: [] },
    { slug: "david_scada_failover", summary: "David Morgan described the gap between the documented automatic SCADA failover and the manual procedure actually required for a 'degraded' (non-crashed) primary server, including the 2023 split-brain incident and local manual HMI panels.", keyPoints: ["Degraded-state signature: >1/3 of telemetry tags unchanged for 90 seconds", "Manual promote-to-primary script takes ~90 seconds and drops live control", "2023 split-brain incident: must confirm primary fully down before promoting backup", "Cairnbridge and Denholme have independent local HMI panels most operators don't know exist"], followUp: ["Update the SCADA SOP to describe the degraded-state manual failover trigger", "Train junior operators on the existence and use of local HMI panels"], related: ["Rachel Evans"] },
    { slug: "aisha_odour_triage", summary: "Aisha Rahman detailed the odour complaint triage process at Ashgrove, including wind-direction plausibility checks, scrubber dosing adjustment for high-strength loading, and how to distinguish scrubber lag from a digester foaming event.", keyPoints: ["Wind direction checked against complainant address before assuming works is the source", "Scrubber dosing bumped ~20% when high-strength trade effluent received in prior 12 hours", "Digester foaming smells more sulphurous with a visible foam layer; escalate to shift engineer rather than adjusting scrubber"], followUp: ["Document the wind-direction plausibility check as a standard first triage step"], related: [] },
    { slug: "daniel_sampling_rationale", summary: "Daniel Hughes explained the deliberate worst-case rationale behind the zone 3 chlorine residual sampling point location, and flagged that no one else on the compliance team currently understands the reasoning well enough to defend it.", keyPoints: ["Sampling point placed at longest retention time in zone, not near works, to capture worst-case residual", "Rationale has been challenged by new engineers at least three times"], followUp: ["Brief at least one other compliance team member on the sampling point rationale"], related: ["Rachel Evans"] },
  ];
  await insert(
    "interview_summaries",
    summaryDefs.map((s) => ({
      interview_session_id: sessionId[s.slug], summary: s.summary, key_points: s.keyPoints,
      follow_up_topics: s.followUp, related_experts: s.related, expert_reviewed: true,
    }))
  );
  console.log(`Created transcripts and summaries for ${Object.keys(transcripts).length} completed interviews.`);

  await seedKnowledgeRecords({ orgId, baId, expertId, programmeId, sessionId, userIds });
}

type RecordDef = {
  slug: string; expert: string; interview?: string; programme?: string; ba: string;
  title: string; summary: string; detail: string; type: string; confidence: string; validation: string;
  sensitivity: string; captured: number; lastReviewed?: number; reviewDue?: number;
  process?: string; decisionLogic?: string; warningSigns?: string; risks?: string; dependencies?: string;
  exceptions?: string;
};

async function seedKnowledgeRecords(ctx: {
  orgId: string; baId: Record<string, string>; expertId: Record<string, string>; programmeId: Record<string, string>; sessionId: Record<string, string>; userIds: Record<string, string>;
}) {
  const { orgId, baId, expertId, programmeId, sessionId, userIds } = ctx;

  const recordDefs: RecordDef[] = [
    { slug: "chlorine_setpoint_current", expert: "emma", interview: "emma_chlorine_dosing", programme: "chlorine_dosing", ba: "water_treatment", title: "Chlorine dosing setpoint adjustment for algae bloom season", summary: "Baseline chlorine dose is raised ~15% from June to September to counter raw water organics from algae blooms.", detail: "During algae bloom season (roughly June to September), raw water organics increase demand on the disinfection process. The baseline dosing setpoint on both Chlorine Dosing Skid 1 and Skid 2 should be raised approximately 15% above the winter setpoint for the equivalent flow rate. Without this adjustment, downstream taste and odour complaints occur even when the measured residual technically passes DWI thresholds.", type: "operational_insight", confidence: "high", validation: "expert_approved", sensitivity: "standard", captured: 30, lastReviewed: 5, reviewDue: -300, process: "Raise baseline dose ~15% above winter setpoint from June through September." },
    { slug: "chlorine_analyser_override", expert: "emma", interview: "emma_chlorine_dosing", programme: "chlorine_dosing", ba: "water_treatment", title: "Manual override procedure when chlorine analyser reads erratically", summary: "When the online chlorine analyser shows a sudden implausible jump, hold the last known-good dose and clean the sample line rather than reacting to the reading.", detail: "The chlorine analyser sample line can partially block with biofilm after 10-14 days without cleaning. The fault signature is a jump of more than 0.3mg/l within 5 minutes with no corresponding dosing change — this is a sensor fault, not a real process change. In this situation, switch dosing to manual and hold at the last known-good setpoint for the current flow rate. Do not adjust the dose in response to the spike reading. Dispatch an operator to pull and clean the sample line within the hour.", type: "troubleshooting_guidance", confidence: "high", validation: "expert_approved", sensitivity: "safety_sensitive", captured: 30, lastReviewed: 5, reviewDue: -300, warningSigns: "Chlorine residual reading jumps >0.3mg/l within 5 minutes with no dosing change.", decisionLogic: "Hold last known-good manual setpoint; never chase a spike reading with a dose change." },
    { slug: "prechlorination_backwash", expert: "emma", interview: "emma_chlorine_dosing", programme: "chlorine_dosing", ba: "water_treatment", title: "Undocumented practice: pre-chlorinating before filter backwash", summary: "A small pre-chlorination dose bump ahead of scheduled filter backwash reduces post-backwash turbidity spikes, but is not in the written SOP.", detail: "Ahead of a scheduled rapid gravity filter backwash, a small temporary increase to the pre-chlorination dose noticeably reduces the turbidity spike seen immediately after the backwash cycle completes. This is not currently documented in the filtration SOP and was learned through experience rather than formal process design.", type: "process_knowledge", confidence: "medium", validation: "draft", sensitivity: "internal", captured: 20, process: "Temporarily raise pre-chlorination dose ahead of scheduled filter backwash." },
    { slug: "dwi_sampling_exception", expert: "daniel", interview: "daniel_dwi_sampling", programme: "regulatory_sampling", ba: "customer_regulatory", title: "DWI sampling exception when access to sampling point is blocked", summary: "DWI accepts a substitute sampling point within 50m upstream of any dead leg if the standard point is inaccessible.", detail: "When the standard DWI compliance sampling point cannot be accessed (e.g. locked gate, no one home at a customer property), DWI accepts a substitute sampling point on the same main provided it is within 50 metres and upstream of any dead leg. If no suitable substitute point exists, use the nearest hydrant on the same main and flush for at least 2 minutes before sampling, recording the deviation on the lab submission form.", type: "regulatory_knowledge", confidence: "high", validation: "manager_approved", sensitivity: "internal", captured: 25, lastReviewed: 10, reviewDue: -200, exceptions: "Hydrant fallback with minimum 2-minute flush if no substitute point within 50m exists." },
    { slug: "zone3_substitute_point", expert: "daniel", interview: "daniel_dwi_sampling", programme: "regulatory_sampling", ba: "customer_regulatory", title: "Substitute sampling point approved by DWI for Hollowmere zone 3", summary: "Zone 3's substitute DWI sampling point was verbally approved years ago but was never logged in the formal sampling plan.", detail: "Zone 3's standard DWI sampling point is a tap inside a customer's front garden. A substitute point on the same main was verbally approved by a DWI area inspector some years ago, and noted only in Daniel Hughes's personal working file. It has never been logged in the formal DWI sampling plan, so a successor would not currently know it exists or why it is valid.", type: "regulatory_knowledge", confidence: "medium", validation: "draft", sensitivity: "internal", captured: 25 },
    { slug: "scada_failover_sequence", expert: "david", interview: "david_scada_failover", programme: "scada_resilience", ba: "network", title: "SCADA failover sequence to backup control server", summary: "Automatic failover only triggers on an outright primary crash; a 'degraded' primary requires a manual promote-to-primary script run from the backup console.", detail: "The documented SOP states failover to the backup SCADA server is automatic within 30 seconds. In practice, automatic failover only triggers cleanly when the primary server crashes outright. If the primary is 'degraded' — still responding but sending garbled telemetry — automatic failover does not trigger, and the backup must be manually promoted. Log into the backup server directly (not through the client — the backup console is separate) and run the promote-to-primary script, which takes approximately 90 seconds and drops live control for that window. Always confirm the shift lead before promoting, not after.", type: "operational_insight", confidence: "high", validation: "expert_approved", sensitivity: "restricted", captured: 45, lastReviewed: 8, reviewDue: -250, decisionLogic: "Treat as degraded (not idle) if >1/3 of telemetry tags are unchanged for 90 seconds." },
    { slug: "manual_pressure_override", expert: "david", interview: "david_scada_failover", programme: "scada_resilience", ba: "network", title: "Manual override steps for network pressure valves during SCADA outage", summary: "Cairnbridge and Denholme have independent local HMI panels that allow manual valve control during a full SCADA outage; most junior operators don't know they exist.", detail: "During a full SCADA outage, network pressure valves at Cairnbridge and Denholme can still be controlled manually via independent local HMI panels at each site. These panels operate entirely independently of the central SCADA system. Most junior operators are unaware these panels exist because they have never needed to use them, which is itself an operational risk during a prolonged outage.", type: "emergency_response_knowledge", confidence: "high", validation: "expert_approved", sensitivity: "restricted", captured: 45, lastReviewed: 8, reviewDue: -250 },
    { slug: "scada_split_brain_incident", expert: "david", interview: "david_scada_failover", programme: "scada_resilience", ba: "network", title: "2023 split-brain incident: confirm primary is fully down before promoting backup", summary: "Promoting the backup SCADA server while the primary is still partially writing to the database caused a 4-minute split-brain incident in 2023.", detail: "In 2023, the backup SCADA server was promoted to primary while the original primary server was still partially writing to the shared database. This caused a split-brain situation where both servers believed they were primary for approximately four minutes. Since this incident, the primary must be confirmed fully down — physically disconnecting its network cable if necessary — before promoting the backup.", type: "incident_lesson", confidence: "high", validation: "peer_validated", sensitivity: "restricted", captured: 45, lastReviewed: 8, reviewDue: -250, risks: "Split-brain data conflict if backup is promoted before primary is confirmed fully down." },
    { slug: "cairnbridge_telemetry_dropout", expert: "david", programme: "scada_resilience", ba: "network", title: "Known SCADA telemetry dropout pattern at Cairnbridge radio mast", summary: "Cairnbridge telemetry drops out briefly during heavy rainfall due to a known radio mast signal issue, distinct from a genuine SCADA fault.", detail: "The Cairnbridge radio telemetry link exhibits brief signal dropouts during heavy or sustained rainfall, caused by a known issue with the radio mast's weatherproofing. This should not be mistaken for a genuine SCADA or pump fault. The link typically recovers on its own within 10-15 minutes once rainfall intensity drops.", type: "failure_warning_sign", confidence: "medium", validation: "draft", sensitivity: "internal", captured: 15 },
    { slug: "odour_wind_triage", expert: "aisha", interview: "aisha_odour_triage", ba: "wastewater", title: "Odour complaint escalation matrix based on wind direction", summary: "Check wind direction against the complainant's address before assuming an odour complaint originates from Ashgrove.", detail: "When an odour complaint is received about Ashgrove, the wind direction should be checked against the complainant's address before assuming the works is the source. If the wind is blowing away from the complainant's location, the odour is unlikely to be from Ashgrove and this should be reflected in the response rather than assuming works origin by default.", type: "decision_rule", confidence: "high", validation: "expert_approved", sensitivity: "standard", captured: 18, lastReviewed: 6, reviewDue: -220 },
    { slug: "scrubber_dosing_adjustment", expert: "aisha", interview: "aisha_odour_triage", ba: "wastewater", title: "Scrubber dosing rate adjustment during high-load septic loading", summary: "Bump odour scrubber dosing ~20% following high-strength trade effluent deliveries; escalate to the shift engineer if odour persists beyond 4 hours or shows signs of digester foaming.", detail: "Following a high-strength trade effluent delivery in the prior 12 hours, the odour control scrubber's dosing rate should be increased by approximately 20%, which typically resolves the associated odour within a couple of hours. If odour persists beyond 4 hours after this adjustment, or presents as more sulphurous with a visible foam layer on the digester deck, this indicates a digester foaming event rather than normal scrubber lag, and should be escalated to the shift engineer rather than further scrubber dosing adjustment.", type: "operational_insight", confidence: "high", validation: "expert_approved", sensitivity: "standard", captured: 18, lastReviewed: 6, reviewDue: -220, decisionLogic: "Escalate to shift engineer if odour persists >4 hours post-adjustment or foaming is visible." },
    { slug: "sampling_point_rationale", expert: "daniel", interview: "daniel_sampling_rationale", programme: "regulatory_sampling", ba: "customer_regulatory", title: "Rationale for chlorine residual sampling point selection in zone 3", summary: "Zone 3's residual sampling point is deliberately placed at the longest retention time in the network to capture worst-case residual for DWI compliance.", detail: "The zone 3 chlorine residual sampling point is deliberately located at the point of longest average retention time within that part of the distribution network, rather than closer to the treatment works. DWI compliance is assessed against worst-case residual, so sampling nearer the works would understate risk in exactly the area of the network most likely to fail compliance. This rationale has been challenged by at least three different network engineers over the years who found the point awkward to access.", type: "regulatory_knowledge", confidence: "high", validation: "manager_approved", sensitivity: "internal", captured: 15, lastReviewed: 4, reviewDue: -180 },
    { slug: "pump_cavitation_warning_sounds", expert: "tom", programme: "cairnbridge_pump", ba: "network", title: "Cairnbridge pump cavitation early warning sounds", summary: "High-lift pumps make a distinctive rattling sound in the volute just before cavitation damage begins, audible before instrumentation shows any anomaly.", detail: "Before cavitation damage becomes visible in vibration or pressure instrumentation, the High Lift Pumps at Cairnbridge produce a distinctive intermittent rattling sound from the volute casing, most noticeable when standing directly beside the pump. This audible warning typically precedes measurable instrument readings by several hours to a couple of days.", type: "failure_warning_sign", confidence: "medium", validation: "draft", sensitivity: "standard", captured: 12 },
    { slug: "hlp2_vibration_workaround", expert: "tom", programme: "cairnbridge_pump", ba: "network", title: "Workaround for High Lift Pump 2 vibration sensor false trips", summary: "HLP2's vibration sensor gives false high-vibration trips below 15°C ambient; the workaround is a temporary alarm threshold offset rather than replacing the sensor.", detail: "High Lift Pump 2's vibration sensor produces false high-vibration alarm trips when ambient temperature at the pump house drops below 15°C, due to a known sensor calibration drift in cold conditions. Rather than replacing the sensor, the working practice is to apply a temporary +2mm/s alarm threshold offset during cold months, removed again once ambient temperature rises.", type: "temporary_workaround", confidence: "high", validation: "expert_approved", sensitivity: "standard", captured: 40, lastReviewed: 12, reviewDue: -150 },
    { slug: "hlp1_bearing_history", expert: "tom", programme: "cairnbridge_pump", ba: "network", title: "Historical failure pattern: bearing wear on High Lift Pump 1", summary: "HLP1's drive-end bearing has failed twice in the last five years, both times after roughly 14,000 running hours, earlier than the manufacturer's rated life.", detail: "High Lift Pump 1's drive-end bearing has failed on two occasions in the last five years, both around the 14,000 running-hour mark — notably earlier than the manufacturer's rated bearing life. The suspected cause is slight shaft misalignment introduced during the 2019 pump house refurbishment, though this has not been formally confirmed.", type: "asset_history", confidence: "medium", validation: "peer_validated", sensitivity: "standard", captured: 50, lastReviewed: 15, reviewDue: -100 },
    { slug: "emergency_tanker_contractor", expert: "rachel", ba: "asset_mgmt", title: "Preferred emergency tanker contractor for burst main response", summary: "Northwest Tankering Ltd is the preferred emergency response contractor for burst mains due to a faster call-out time than the framework default.", detail: "For burst main emergencies requiring tanker support, Northwest Tankering Ltd consistently provides a faster call-out response (typically under 45 minutes) than the standard procurement framework's default contractor, based on an informal working relationship built over several years. This preference is not reflected in the formal procurement framework documentation.", type: "supplier_insight", confidence: "medium", validation: "expert_approved", sensitivity: "internal", captured: 35, lastReviewed: 10, reviewDue: -100 },
    { slug: "confined_space_rescue_contacts", expert: "rachel", ba: "asset_mgmt", title: "Backup contractor relationships for confined space rescue", summary: "A small set of personal contacts at two specialist confined space rescue contractors are relied on for rapid response; not documented in any formal contractor list.", detail: "For confined space incidents requiring specialist rescue support beyond the standard framework contractor, Rachel Evans maintains personal working relationships with two additional specialist rescue contractors as backup options. These relationships and contact details exist only informally and are not recorded in any formal contractor list or emergency plan.", type: "relationship_knowledge", confidence: "low", validation: "draft", sensitivity: "internal", captured: 8 },
    { slug: "digester_foaming_indicators", expert: "aisha", ba: "wastewater", title: "Sludge digester foaming risk indicators", summary: "A rise in digester feed volatile solids concentration above typical levels often precedes a foaming event by 24-48 hours.", detail: "An increase in the volatile solids concentration of the sludge digester feed above the typical operating range is often an early indicator of an approaching foaming event, usually manifesting 24-48 hours before visible foam appears on the digester deck. Monitoring this trend allows for proactive dosing or loading adjustments before a foaming event fully develops.", type: "failure_warning_sign", confidence: "medium", validation: "expert_approved", sensitivity: "standard", captured: 22, lastReviewed: 7, reviewDue: -200 },
    { slug: "clarifier_bypass_exception", expert: "aisha", ba: "wastewater", title: "Exception to procedure: bypassing primary clarifier during storm surge", summary: "During extreme storm surge flows, Primary Clarifier 1 may be temporarily bypassed to protect downstream biological treatment, under specific consent-driven conditions.", detail: "Under extreme storm surge inflow conditions where hydraulic loading threatens to overwhelm the primary treatment stage, Primary Clarifier 1 may be temporarily bypassed to protect the downstream biological treatment process from being knocked out entirely. This is only permitted under the specific storm overflow conditions defined in the site's environmental consent, and must be logged and reported per the consent's notification requirements.", type: "exception_to_procedure", confidence: "high", validation: "manager_approved", sensitivity: "restricted", captured: 55, lastReviewed: 20, reviewDue: -60, exceptions: "Only permitted under storm overflow conditions defined in the site's environmental consent." },
    { slug: "dwi_turbidity_thresholds", expert: "daniel", programme: "regulatory_sampling", ba: "customer_regulatory", title: "Regulatory knowledge: DWI notification thresholds for turbidity exceedance", summary: "DWI requires notification within 24 hours for any turbidity exceedance above 1.0 NTU at final water, regardless of whether it self-corrects.", detail: "Any final water turbidity reading above 1.0 NTU requires notification to the DWI within 24 hours, even if the exceedance is brief and self-corrects before the notification is made. This is a stricter internal threshold than the statutory limit, applied deliberately to build in an early-warning margin.", type: "regulatory_knowledge", confidence: "high", validation: "manager_approved", sensitivity: "standard", captured: 60, lastReviewed: 18, reviewDue: -30 },
    { slug: "radio_lease_dependency", expert: "david", programme: "scada_resilience", ba: "network", title: "Dependency: telemetry network relies on third-party radio mast lease", summary: "Core SCADA telemetry depends on a leased radio mast slot from a third-party provider whose contract renewal timeline is not tracked by the network team.", detail: "The core telemetry radio network depends on a leased transmission slot on a mast owned and operated by a third-party telecoms provider, not Northbridge Water. The lease renewal timeline and provider relationship are currently managed by procurement rather than the network control team, creating a risk that a lapsed or renegotiated lease could disrupt telemetry without the operational team's awareness in advance.", type: "dependency", confidence: "medium", validation: "expert_approved", sensitivity: "internal", captured: 40, lastReviewed: 12, reviewDue: -150 },
    { slug: "chlorine_supply_risk", expert: "emma", programme: "chlorine_dosing", ba: "water_treatment", title: "Risk: single point of failure in chlorine gas supply from sole supplier", summary: "Hollowmere's chlorine gas supply comes from a single approved supplier with no qualified backup, creating a supply continuity risk.", detail: "Hollowmere WTW's chlorine gas supply is sourced from a single approved supplier. No backup or secondary supplier is currently qualified or approved, meaning a supply disruption from that one supplier would directly threaten disinfection continuity at the site.", type: "risk", confidence: "high", validation: "peer_validated", sensitivity: "restricted", captured: 28, lastReviewed: 9, reviewDue: -180, risks: "No qualified backup chlorine gas supplier currently approved." },
    { slug: "chlorine_setpoint_legacy", expert: "emma", ba: "water_treatment", title: "Old chlorine dosing setpoint table (pre-2023 calibration)", summary: "Superseded chlorine dosing setpoint table used before the 2023 analyser recalibration; retained for historical reference only.", detail: "This setpoint table reflects the chlorine dosing baseline used prior to the 2023 analyser recalibration exercise. It has been superseded by the current seasonal setpoint guidance and should not be used for live dosing decisions.", type: "operational_insight", confidence: "low", validation: "superseded", sensitivity: "standard", captured: 500, lastReviewed: 400, reviewDue: -400 },
    { slug: "legacy_pump_sequence", expert: "tom", ba: "network", title: "Legacy pump start sequence (pre-VFD upgrade)", summary: "Archived manual pump start sequence used before Cairnbridge's variable frequency drive upgrade; retained for historical context only.", detail: "This describes the manual high-lift pump start sequence used before the variable frequency drive (VFD) upgrade at Cairnbridge. It is no longer applicable to current operations and is retained purely for historical reference.", type: "process_knowledge", confidence: "low", validation: "archived", sensitivity: "standard", captured: 700, lastReviewed: 600, reviewDue: -600 },
    { slug: "scada_alarm_threshold_reservoir", expert: "david", programme: "scada_resilience", ba: "network", title: "Recommended SCADA alarm threshold for reservoir low level", summary: "Disputed: whether the Denholme reservoir low-level alarm should trigger at 15% or 10% remaining capacity.", detail: "There is an open disagreement about the correct low-level alarm threshold for Denholme Service Reservoir. One view sets the threshold at 15% remaining capacity based on worst-case demand draw during a 4-hour SCADA outage; another view argues 10% aligns better with asset strategy demand modelling and reduces nuisance alarms that operators have started to habitually dismiss.", type: "decision_rule", confidence: "medium", validation: "draft", sensitivity: "internal", captured: 10 },
  ];

  const insertedRecords = await insert<{ id: string }>(
    "knowledge_records",
    recordDefs.map((r) => ({
      organisation_id: orgId, title: r.title, short_summary: r.summary, detailed_explanation: r.detail,
      knowledge_type: r.type, source_expert_id: expertId[r.expert], source_interview_id: r.interview ? sessionId[r.interview] : null,
      programme_id: r.programme ? programmeId[r.programme] : null, business_area_id: baId[r.ba],
      confidence_level: r.confidence, validation_status: r.validation, sensitivity_level: r.sensitivity,
      date_captured: isoTs(daysAgo(r.captured)), last_reviewed: r.lastReviewed !== undefined ? isoDate(daysAgo(r.lastReviewed)) : null,
      review_due_date: r.reviewDue !== undefined ? isoDate(daysAgo(r.reviewDue)) : null,
      process: r.process ?? null, decision_logic: r.decisionLogic ?? null, warning_signs: r.warningSigns ?? null,
      risks: r.risks ?? null, dependencies: r.dependencies ?? null, exceptions: r.exceptions ?? null,
      created_by: userIds[r.expert],
    }))
  );
  const recordId: Record<string, string> = {};
  recordDefs.forEach((r, i) => (recordId[r.slug] = insertedRecords[i].id));
  recordDefs.forEach((r) => log({ action: "record_created", entity_type: "knowledge_record", entity_id: recordId[r.slug], user_id: userIds[r.expert], metadata: { title: r.title } }));
  recordDefs.filter((r) => !["draft", "superseded", "archived"].includes(r.validation)).forEach((r) =>
    log({ action: "record_validated", entity_type: "knowledge_record", entity_id: recordId[r.slug], user_id: userIds.james, metadata: { status: r.validation } })
  );
  console.log(`Created ${recordDefs.length} knowledge records.`);

  await update("knowledge_records", recordId.chlorine_setpoint_legacy, { superseded_by: recordId.chlorine_setpoint_current });

  await seedValidationsAndFeedback({ orgId, recordId, expertId, sessionId, userIds });
}

async function seedValidationsAndFeedback(ctx: {
  orgId: string; recordId: Record<string, string>; expertId: Record<string, string>; sessionId: Record<string, string>; userIds: Record<string, string>;
}) {
  const { orgId, recordId, expertId, sessionId, userIds } = ctx;

  await insert("knowledge_validations", [
    { knowledge_record_id: recordId.chlorine_setpoint_current, validator_id: userIds.james, validator_role: "knowledge_manager", action: "confirm", comment: "Cross-checked against dosing logs for the last two bloom seasons — consistent." },
    { knowledge_record_id: recordId.chlorine_analyser_override, validator_id: userIds.james, validator_role: "knowledge_manager", action: "confirm", comment: "Confirmed with the instrumentation team as the correct fault signature." },
    { knowledge_record_id: recordId.hlp1_bearing_history, validator_id: userIds.rachel, validator_role: "subject_matter_expert", action: "add_context", comment: "Adding: we're now tracking running hours on HLP1 specifically to test the misalignment theory ahead of the next planned failure window." },
    { knowledge_record_id: recordId.dwi_sampling_exception, validator_id: userIds.sarah, validator_role: "org_admin", action: "set_review_date", review_date: isoDate(daysAgo(-150)) },
    { knowledge_record_id: recordId.clarifier_bypass_exception, validator_id: userIds.james, validator_role: "knowledge_manager", action: "link_evidence", evidence_link: "Environmental consent EPR/AB1234CD, condition 4.2 (storm overflow provisions).", comment: "Linked to the governing consent condition." },
    { knowledge_record_id: recordId.chlorine_setpoint_legacy, validator_id: userIds.james, validator_role: "knowledge_manager", action: "mark_outdated", comment: "Superseded by the 2023 recalibration — retained for reference only." },
    { knowledge_record_id: recordId.chlorine_supply_risk, validator_id: userIds.rachel, validator_role: "subject_matter_expert", action: "confirm", comment: "Asset strategy team is aware and scoping a second approved supplier for 2027." },
  ]);

  const disagreement = await insertOne<{ id: string }>("knowledge_disagreements", {
    knowledge_record_id: recordId.scada_alarm_threshold_reservoir,
    raised_by: userIds.james,
    viewpoint_a: "Low-level alarm should trigger at 15% remaining capacity, based on worst-case demand draw during a 4-hour SCADA outage.",
    viewpoint_a_author: userIds.david,
    viewpoint_b: "15% is too conservative given actual demand data; 10% aligns with asset strategy modelling and avoids nuisance alarms that operators have started to ignore.",
    viewpoint_b_author: userIds.rachel,
    status: "open",
  });
  log({ action: "disagreement_raised", entity_type: "knowledge_disagreement", entity_id: disagreement.id, user_id: userIds.james, metadata: { record: "scada_alarm_threshold_reservoir" } });

  const feedbackDefs = [
    { record: "scrubber_dosing_adjustment", by: userIds.priya, type: "helpful", comment: "This answered exactly what I needed for a customer odour enquiry." },
    { record: "chlorine_setpoint_legacy", by: userIds.daniel, type: "possibly_outdated", comment: "Believe this has been superseded — worth double-checking against the 2023 recalibration." },
    { record: "scada_failover_sequence", by: userIds.priya, type: "needs_clarification", comment: "What counts as 'garbled telemetry' exactly? Could use an example." },
    { record: "prechlorination_backwash", by: userIds.daniel, type: "requires_expert_review", comment: "Would like this reviewed before it's relied on operationally." },
    { record: "scada_alarm_threshold_reservoir", by: userIds.rachel, type: "incorrect", comment: "Disagree with the 15% figure as written — see the open disagreement." },
  ];
  await insert(
    "knowledge_feedback",
    feedbackDefs.map((f) => ({ knowledge_record_id: recordId[f.record], submitted_by: f.by, feedback_type: f.type, comment: f.comment }))
  );
  feedbackDefs.forEach((f) => log({ action: "feedback_submitted", entity_type: "knowledge_record", entity_id: recordId[f.record], user_id: f.by, metadata: { type: f.type } }));

  await insert("knowledge_record_revisions", [
    { knowledge_record_id: recordId.chlorine_setpoint_legacy, version: 1, snapshot: { title: "Chlorine dosing setpoint table", short_summary: "Pre-2023 baseline dosing setpoints." }, changed_by: userIds.james, change_reason: "Superseded during the chlorine dosing knowledge capture programme review." },
    { knowledge_record_id: recordId.legacy_pump_sequence, version: 1, snapshot: { title: "Manual pump start sequence", short_summary: "Pre-VFD upgrade start sequence." }, changed_by: userIds.james, change_reason: "Archived after the VFD upgrade made the manual sequence obsolete." },
  ]);

  console.log("Validations, disagreement, feedback and revisions seeded.");

  await seedContributionsAndActivity({ orgId, recordId, expertId, sessionId, userIds });
}

async function seedContributionsAndActivity(ctx: {
  orgId: string; recordId: Record<string, string>; expertId: Record<string, string>; sessionId: Record<string, string>; userIds: Record<string, string>;
}) {
  const { orgId, recordId, expertId, sessionId, userIds } = ctx;

  const completedInterviews: { user: string; session: string }[] = [
    { user: "emma", session: "emma_chlorine_dosing" },
    { user: "daniel", session: "daniel_dwi_sampling" },
    { user: "david", session: "david_scada_failover" },
    { user: "aisha", session: "aisha_odour_triage" },
    { user: "daniel", session: "daniel_sampling_rationale" },
  ];
  const contributionEvents: { user_id: string; event_type: string; points: number; related_record_id?: string; related_interview_id?: string; notes?: string }[] = [];

  for (const ci of completedInterviews) {
    contributionEvents.push({
      user_id: userIds[ci.user], event_type: "interview_completed", points: CONTRIBUTION_POINTS.interview_completed,
      related_interview_id: sessionId[ci.session], notes: "Completed structured knowledge capture interview.",
    });
  }

  const recordOwners: Record<string, { expertUser: string; status: string }> = {
    chlorine_setpoint_current: { expertUser: "emma", status: "expert_approved" },
    chlorine_analyser_override: { expertUser: "emma", status: "expert_approved" },
    dwi_sampling_exception: { expertUser: "daniel", status: "manager_approved" },
    scada_failover_sequence: { expertUser: "david", status: "expert_approved" },
    manual_pressure_override: { expertUser: "david", status: "expert_approved" },
    scada_split_brain_incident: { expertUser: "david", status: "peer_validated" },
    odour_wind_triage: { expertUser: "aisha", status: "expert_approved" },
    scrubber_dosing_adjustment: { expertUser: "aisha", status: "expert_approved" },
    sampling_point_rationale: { expertUser: "daniel", status: "manager_approved" },
    hlp2_vibration_workaround: { expertUser: "tom", status: "expert_approved" },
    hlp1_bearing_history: { expertUser: "tom", status: "peer_validated" },
    emergency_tanker_contractor: { expertUser: "rachel", status: "expert_approved" },
    digester_foaming_indicators: { expertUser: "aisha", status: "expert_approved" },
    clarifier_bypass_exception: { expertUser: "aisha", status: "manager_approved" },
    dwi_turbidity_thresholds: { expertUser: "daniel", status: "manager_approved" },
    radio_lease_dependency: { expertUser: "david", status: "expert_approved" },
    chlorine_supply_risk: { expertUser: "emma", status: "peer_validated" },
  };
  for (const [slug, { expertUser, status }] of Object.entries(recordOwners)) {
    const eventType = status === "peer_validated" ? "record_peer_validated" : "record_expert_approved";
    contributionEvents.push({
      user_id: userIds[expertUser], event_type: eventType, points: CONTRIBUTION_POINTS[eventType as keyof typeof CONTRIBUTION_POINTS],
      related_record_id: recordId[slug], notes: `Record reached ${status.replaceAll("_", " ")}.`,
    });
  }

  contributionEvents.push(
    { user_id: userIds.aisha, event_type: "helpful_feedback_received", points: CONTRIBUTION_POINTS.helpful_feedback_received, related_record_id: recordId.scrubber_dosing_adjustment, notes: "Marked helpful by a customer operations advisor." },
    { user_id: userIds.david, event_type: "critical_gap_resolved", points: CONTRIBUTION_POINTS.critical_gap_resolved, related_interview_id: sessionId.david_scada_failover, notes: "Closed the SCADA manual failover knowledge gap." },
    { user_id: userIds.emma, event_type: "record_referenced_in_answer", points: CONTRIBUTION_POINTS.record_referenced_in_answer, related_record_id: recordId.chlorine_setpoint_current, notes: "Referenced in an Ask InfraMind answer." },
    { user_id: userIds.emma, event_type: "knowledge_updated_before_outdated", points: CONTRIBUTION_POINTS.knowledge_updated_before_outdated, related_record_id: recordId.chlorine_setpoint_current, notes: "Updated the dosing setpoint record ahead of its review due date." }
  );

  await insert("contribution_events", contributionEvents.map((e) => ({ organisation_id: orgId, ...e })));
  console.log(`Created ${contributionEvents.length} contribution events.`);

  await insert("qa_queries", [
    {
      organisation_id: orgId, asked_by: userIds.priya,
      question: "What should we do if the chlorine analyser at Hollowmere suddenly shows a big jump in residual?",
      answer: "Hold the dose at the last known-good manual setpoint rather than reacting to the reading, and get the sample line cleaned within the hour — a sudden jump of more than 0.3mg/l within 5 minutes with no dosing change is a sensor fault, not a real process change.",
      confidence_level: "high", has_approved_answer: true, referenced_record_ids: [recordId.chlorine_analyser_override],
    },
    {
      organisation_id: orgId, asked_by: userIds.daniel,
      question: "Is there a known early warning sign for pump cavitation at Cairnbridge?",
      answer: "High-lift pumps have been reported to make a distinctive intermittent rattling sound from the volute casing before cavitation damage shows up in instrumentation, though this is still a draft, unvalidated observation.",
      confidence_level: "medium", has_approved_answer: false, referenced_record_ids: [recordId.pump_cavitation_warning_sounds],
    },
    {
      organisation_id: orgId, asked_by: userIds.priya,
      question: "Who do we call for emergency confined space rescue support beyond our main contractor?",
      answer: null, confidence_level: null, has_approved_answer: false, referenced_record_ids: [],
      routed_to_expert_id: expertId.rachel,
    },
  ]);
  console.log("Seeded Ask InfraMind query history.");

  const N = activityEvents.length;
  const rows = activityEvents.map((e, i) => {
    const dayOffset = N > 1 ? Math.round(75 * (1 - i / (N - 1))) : 0;
    const ts = daysAgo(dayOffset);
    ts.setHours(8 + (i % 9), (i * 7) % 60, 0, 0);
    return {
      organisation_id: orgId, user_id: e.user_id ?? null, action: e.action, entity_type: e.entity_type,
      entity_id: e.entity_id ?? null, metadata: e.metadata ?? {}, created_at: isoTs(ts),
    };
  });
  await insert("activity_logs", rows);
  console.log(`Created ${rows.length} activity log entries.`);

  console.log("\nDemo organisation ready: Northbridge Water");
  console.log(`Sign in as any seeded user with password: ${DEMO_PASSWORD}`);
  console.log("  org_admin           sarah.whitfield@northbridgewater.example");
  console.log("  knowledge_manager   james.okafor@northbridgewater.example");
  console.log("  subject_matter_expert  emma.clarke@northbridgewater.example / david.morgan@northbridgewater.example / aisha.rahman@northbridgewater.example / tom.bennett@northbridgewater.example / rachel.evans@northbridgewater.example / daniel.hughes@northbridgewater.example");
  console.log("  employee            priya.nair@northbridgewater.example");
}
