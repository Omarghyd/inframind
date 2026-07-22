import { createSupabaseServerClient } from "@/lib/supabase/server";

// Shared lookups used across multiple create/edit forms (risks, programmes,
// experts, assets). Fetched together to keep those server components to a
// single round trip.
export async function getReferenceData(organisationId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: businessAreas }, { data: sites }, { data: assets }, { data: systems }, { data: experts }] =
    await Promise.all([
      supabase.from("business_areas").select("id, name").eq("organisation_id", organisationId).order("name"),
      supabase.from("utility_sites").select("id, name").eq("organisation_id", organisationId).order("name"),
      supabase.from("assets").select("id, name").eq("organisation_id", organisationId).order("name"),
      supabase.from("systems").select("id, name").eq("organisation_id", organisationId).order("name"),
      supabase.from("experts").select("id, name, job_title").eq("organisation_id", organisationId).order("name"),
    ]);

  return {
    businessAreas: businessAreas ?? [],
    sites: sites ?? [],
    assets: assets ?? [],
    systems: systems ?? [],
    experts: experts ?? [],
  };
}
