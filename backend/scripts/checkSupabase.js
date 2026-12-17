import { env } from '../config/env.js';
import { inspectSupabaseDatabase, REQUIRED_TABLES } from '../services/supabaseHealth.js';

function printLine(label, value) {
  console.log(`${label}: ${value}`);
}

async function main() {
  printLine('Supabase URL present', env.supabaseUrl ? 'yes' : 'no');
  if (env.supabaseUrlWasNormalized) {
    printLine('Supabase URL format', 'REST API suffix safely normalized to the project root');
  }
  printLine('Public/anon key present', env.supabaseAnonKey ? 'yes' : 'no');
  printLine('Backend service key present', env.supabaseServiceRoleKey ? 'yes' : 'no');

  if (env.supabaseConfigurationIssues.length) {
    for (const issue of env.supabaseConfigurationIssues) printLine('Configuration issue', issue);
    printLine('Database connection', 'not attempted');
    process.exitCode = 1;
    return;
  }
  if (!env.isSupabaseConfigured) {
    printLine('Database connection', 'not attempted; Supabase credentials are not configured');
    printLine('Backend data mode', env.isDemoFallbackEnabled ? 'local demo fallback enabled' : 'not configured');
    process.exitCode = 1;
    return;
  }

  const inspection = await inspectSupabaseDatabase();
  printLine('Actual read-only database request', inspection.connected ? 'succeeded' : 'failed');
  if (!inspection.connected) {
    printLine(
      'Connection issue',
      inspection.code === 'PGRST125'
        ? 'Supabase rejected the request path; use the project root URL, not a REST endpoint URL'
        : inspection.issue === 'missing_or_unexposed'
          ? 'Supabase API responded, but no expected VYBE table is currently readable'
          : inspection.issue
    );
    if (inspection.code) printLine('Safe response code', inspection.code);
    if (inspection.status) printLine('HTTP status', inspection.status);
    if (inspection.tables) {
      for (const result of inspection.tables) {
        if (!result.exists) printLine(`Table ${result.table}`, result.issue);
      }
    }
    if (inspection.columns) {
      printLine('Migration 006 columns', 'not verifiable because no expected VYBE table is readable');
    }
    printLine('Migration ledger', 'not verifiable through the configured PostgREST read-only interface');
    printLine('Migrations 002–005', 'application/privileges cannot be conclusively verified through this interface');
    process.exitCode = 1;
    return;
  }

  const missingTables = inspection.tables.filter((item) => !item.exists);
  const missingColumns = inspection.columns.filter((item) => !item.exists);
  const presentTables = inspection.tables.length - missingTables.length;
  printLine('Backend data mode', 'Supabase PostgreSQL');
  printLine(
    'Migration 001 schema tables',
    missingTables.length === 0
      ? 'all expected tables are exposed and readable'
      : `${presentTables}/${REQUIRED_TABLES.length} expected tables are exposed; inspect listed results`
  );
  for (const result of inspection.tables) {
    if (!result.exists) printLine(`Table ${result.table}`, result.issue);
  }
  printLine(
    'Migration 006 schema columns',
    missingColumns.length === 0
      ? 'all checked columns are exposed and readable'
      : 'one or more checked columns are missing or inaccessible'
  );
  for (const result of missingColumns) {
    printLine(`Columns ${result.table}.${result.columns.join(',')}`, result.issue);
  }
  printLine('Migration ledger', 'not verifiable through the configured PostgREST read-only interface');
  printLine('Migrations 002–005', 'application/privileges cannot be conclusively verified through this interface');

  if (missingTables.length || missingColumns.length) process.exitCode = 1;
}

main().catch(() => {
  console.error('Supabase inspection failed. Check network access and backend configuration; sensitive values were not logged.');
  process.exitCode = 1;
});
