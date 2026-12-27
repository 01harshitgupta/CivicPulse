import { LocalJsonRepository } from './local-repo.js';

async function main() {
  const repo = new LocalJsonRepository({ persist: true });
  await repo.init();
  repo.resetToSeed();
  const org = await repo.getDefaultOrganization();
  const complaints = await repo.listAllComplaints(org.id);
  const departments = await repo.listDepartments(org.id);
  console.log(
    `[CivicPulse Seed] Initialized local demo DB with ${complaints.length} complaints and ${departments.length} departments for "${org.name}".`
  );
}

main().catch((err) => {
  console.error('[CivicPulse Seed] Failed:', err);
  process.exit(1);
});
