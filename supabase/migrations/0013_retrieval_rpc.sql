-- InfraMind: vector similarity search for Ask InfraMind retrieval.
-- security definer so the anon/authenticated role calling it doesn't need
-- direct table grants on knowledge_embeddings (which has no client policies);
-- it still scopes strictly to the caller-supplied organisation id.

create or replace function match_knowledge_embeddings(
  query_embedding vector(1024),
  match_organisation_id uuid,
  match_count int default 8
)
returns table (
  knowledge_record_id uuid,
  similarity float
)
language sql stable security definer set search_path = public
as $$
  select knowledge_record_id, 1 - (embedding <=> query_embedding) as similarity
  from knowledge_embeddings
  where organisation_id = match_organisation_id
  order by embedding <=> query_embedding
  limit match_count
$$;
