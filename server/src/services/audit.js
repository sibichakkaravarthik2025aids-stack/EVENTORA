import AuditLog from '../models/AuditLog.js';

export async function writeAuditLog({
  actor,
  actorRole,
  action,
  targetResource,
  resourceId,
  metadata = {},
  request,
}) {
  return AuditLog.create({
    actor,
    actorRole,
    action,
    targetResource,
    resourceId,
    metadata,
    ipAddress: request?.ip,
    correlationId: request?.correlationId,
  });
}
