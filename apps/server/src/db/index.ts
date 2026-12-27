import { env, isPostgresConfigured } from '../config/env.js';
import { LocalJsonRepository } from './local-repo.js';
import { PostgresRepository } from './postgres-repo.js';
import type { CivicPulseRepository } from './repository.js';

let activeRepo: CivicPulseRepository | null = null;

export async function createRepository(options?: {
  forceLocal?: boolean;
  persist?: boolean;
  filePath?: string;
}): Promise<CivicPulseRepository> {
  if (!options?.forceLocal && isPostgresConfigured) {
    const pgRepo = new PostgresRepository(env.DATABASE_URL);
    await pgRepo.init();
    return pgRepo;
  }
  const local = new LocalJsonRepository({
    filePath: options?.filePath || env.LOCAL_DB_PATH || undefined,
    persist: options?.persist ?? true,
  });
  await local.init();
  return local;
}

export async function getRepository(): Promise<CivicPulseRepository> {
  if (!activeRepo) {
    activeRepo = await createRepository();
  }
  return activeRepo;
}

export function setRepository(repo: CivicPulseRepository): void {
  activeRepo = repo;
}
