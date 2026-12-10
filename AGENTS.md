# Project Rules

## Database & Supabase Usage
Whenever the user asks about or works on anything related to the database (schemas, tables, columns, migrations, SQL queries, RLS policies, indexes, functions, triggers, extensions, debugging, or Supabase services):

1. **Always load the Supabase skills first**:
   - Read and follow `.agents/skills/supabase/SKILL.md` for Supabase platform, Auth, Edge Functions, Realtime, Storage, and CLI/MCP workflows.
   - Read and follow `.agents/skills/supabase-postgres-best-practices/SKILL.md` before writing or modifying any Postgres schema, migration, RLS policy, query, index, or function.
2. **Use the Supabase MCP server**:
   - Prefer the `supabase` MCP tools (configured in `.agents/plugins/supabase/mcp_config.json`) to inspect schema/tables, run queries, check logs/advisors, and manage migrations/branches rather than guessing database state.
