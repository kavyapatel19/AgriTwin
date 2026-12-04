const AuditLog = require('../models/AuditLog');

const logAudit = async ({ req, actor, action, resourceType, resourceId = '', details = {} }) => {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actor: user?._id || null,
      actorEmail: user?.email || 'system',
      actorRole: user?.role || 'system',
      action,
      resourceType,
      resourceId: String(resourceId || ''),
      details,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || '',
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to write audit log:', err.message);
  }
};

module.exports = { logAudit };
