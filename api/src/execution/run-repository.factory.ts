import { createClient } from "@supabase/supabase-js";

import { InMemoryRunRepository } from "./in-memory-run-repository.ts";
import type { RunRepository } from "./run-repository.ts";
import {
  createSupabaseRunsTable,
  SupabaseRunRepository,
} from "./supabase-run-repository.ts";

export function createRunRepository(
  env: NodeJS.ProcessEnv = process.env,
): RunRepository {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    return new SupabaseRunRepository(
      createSupabaseRunsTable(createClient(url, key)),
    );
  }

  return new InMemoryRunRepository();
}
