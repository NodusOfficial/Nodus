import { createClient } from "npm:@supabase/supabase-js@2";

function createAdminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) throw new Error("Supabase service-role configuration is unavailable.");
  return createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "public, max-age=60",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  console.log("NODUS_DEMO_ENV", { url: !!Deno.env.get("SUPABASE_URL"), serviceRole: !!Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), anon: !!Deno.env.get("SUPABASE_ANON_KEY") });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "GET") return json({ error: "Method not allowed." }, 405);
  try {
    const admin = createAdminClient();
    const { data: org, error: orgError } = await admin.from("organizations")
      .select("id,name,industry,plan").eq("slug", "nodus-public-demo").single();
    if (orgError || !org) return json({ error: "Demonstration workspace is unavailable." }, 503);

    const [clients, projects, tasks, opportunities, recommendations, memory] = await Promise.all([
      admin.from("clients").select("id,name,company,status,last_interaction_at").eq("organization_id", org.id).order("company"),
      admin.from("projects").select("id,name,status,due_at,last_progress_at,client_id").eq("organization_id", org.id).order("name"),
      admin.from("tasks").select("id,title,status,priority,due_at,client_id,project_id").eq("organization_id", org.id).order("due_at"),
      admin.from("opportunities").select("id,title,stage,opportunity_type,estimated_value,currency,next_follow_up_at,client_id,project_id").eq("organization_id", org.id).order("updated_at", { ascending: false }),
      admin.from("recommendations").select("id,title,rationale,suggested_action,priority,confidence,source_finding_type,source_finding_id,verification_result,published_at,priority_score").eq("organization_id", org.id).eq("status", "published").order("priority_score", { ascending: false }),
      admin.from("business_memory_snapshots").select("snapshot_hash,source_counts,created_at").eq("organization_id", org.id).order("created_at", { ascending: false }).limit(1),
    ]);
    for (const result of [clients, projects, tasks, opportunities, recommendations, memory]) {
      if (result.error) throw new Error("Demonstration records could not be loaded.");
    }
    const ids = (recommendations.data || []).map((r) => r.id);
    const evidence = ids.length
      ? await admin.from("recommendation_evidence")
          .select("recommendation_id,source_table,source_field,observed_value,explanation,observed_at")
          .eq("organization_id", org.id).in("recommendation_id", ids)
      : { data: [], error: null };
    if (evidence.error) throw new Error("Demonstration evidence could not be loaded.");

    const evidenceBy: Record<string, unknown[]> = {};
    for (const item of evidence.data || []) (evidenceBy[item.recommendation_id] ||= []).push(item);
    return json({
      workspace: { name: org.name, industry: org.industry, plan: org.plan, synthetic: true },
      counts: {
        clients: clients.data?.length || 0,
        projects: projects.data?.length || 0,
        tasks: tasks.data?.length || 0,
        opportunities: opportunities.data?.filter((x) => !["won", "lost", "dormant"].includes(x.stage)).length || 0,
      },
      clients: clients.data || [],
      projects: projects.data || [],
      tasks: tasks.data || [],
      opportunities: opportunities.data || [],
      recommendations: (recommendations.data || []).map((r) => ({ ...r, evidence: evidenceBy[r.id] || [] })),
      memory: memory.data?.[0] || null,
    });
  } catch (error) {
    console.error("NODUS demo read failed:", error instanceof Error ? error.message : "unknown error");
    return json({ error: "The demonstration workspace could not be loaded." }, 503);
  }
});
