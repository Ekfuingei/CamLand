# CamLand Disaster Recovery Runbook

**Target RTO: 4 hours** | **RPO: 1 hour** (hourly backups)

## Backup Strategy

### 1. Database (PostgreSQL + PostGIS)
- **Frequency**: Hourly incremental, daily full
- **Retention**: 7 days hourly, 30 days daily
- **Locations**: Primary DC (Cameroon), Secondary (Google Cloud), Tertiary (EU)

```bash
# Manual backup
pg_dump $DATABASE_URL -Fc -f backup-$(date +%Y%m%d-%H%M).dump

# Restore
pg_restore -d $DATABASE_URL --clean backup-YYYYMMDD-HHMM.dump
```

### 2. IPFS/Pinata
- Pinata retains pinned content; no local backup required
- Document hashes in DB allow re-pinning if needed

### 3. Blockchain State
- Polygon/Hyperledger: Immutable; no backup needed
- Wallet keys: Secured in HSM or vault; separate recovery procedure

### 4. Configuration
- `.env` and secrets in vault
- Kubernetes configs in Git

## Recovery Procedures

### Total Data Center Failure
1. **T+0**: Declare incident, notify team
2. **T+30min**: Failover DNS to secondary region
3. **T+1h**: Restore latest DB backup to secondary
4. **T+2h**: Start API, portals, Redis
5. **T+3h**: Verify connectivity, run smoke tests
6. **T+4h**: Cutover complete, monitor

### Database Corruption
1. Stop API to prevent further writes
2. Restore from last known good backup
3. Replay transaction logs if available
4. Restart services

### Ransomware / Security Incident
1. Isolate affected systems
2. Preserve evidence (logs, snapshots)
3. Restore from clean backup
4. Rotate all credentials
5. Forensic review

## Scripts

See `scripts/backup.sh` and `scripts/restore.sh` for automation.

## Contacts

- **Incident Commander**: [TBD]
- **DBA**: [TBD]
- **Infrastructure**: [TBD]
