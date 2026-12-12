# EnterpriseX Incident Response Runbook

## Initial Triage
1. Record incident time and affected service.
2. Preserve sanitized logs.
3. Check Docker service health and recent changes.
4. Never expose credentials or personal data.

## Health Checks
Run docker compose ps and inspect service logs.
Check API /health and analytics /health and /ready endpoints.

## Safe Recovery
- Prefer targeted service restarts.
- Never use docker compose down -v as routine troubleshooting.
- Never run prisma migrate reset against data that must be preserved.
- Verify important records after recovery.

## Backup and Restore
Test backups and restoration in a separate environment. Never commit database dumps or private environment files.

## Escalation
Escalate suspected data loss, authorization bypass, sensitive data exposure, and failed migrations.

## Closure
Verify service health, business records, root cause, and corrective actions.

## Current Scope
This is a local demo runbook. Production restore drills, centralized monitoring, and alerting are not claimed as complete.