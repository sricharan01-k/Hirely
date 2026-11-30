import 'dotenv/config';
import config from './config.js';
import { createApp } from './app.js';
import { createMemoryRepos } from './repositories/memory.js';
import { createSupabaseRepos } from './repositories/supabase.js';
import type { Repos } from './repositories/types.js';

let repos: Repos;

if (config.DATA_MODE === 'supabase') {
  repos = createSupabaseRepos(config.SUPABASE_URL!, config.SUPABASE_SERVICE_ROLE_KEY!);
} else {
  repos = createMemoryRepos();
}

const app = createApp(repos);

app.listen(config.PORT, () => {
  console.log(
    JSON.stringify({
      event: 'server_start',
      port: config.PORT,
      mode: config.DATA_MODE,
      env: config.NODE_ENV,
    }),
  );
});
