(function () {
  const {
    supabaseClient: sb,
    sessionService,
    dataMappers,
    databaseService
  } = window.AppServices;

  const { getActiveWorkspaceId } = sessionService;

  const {
    mapAuditFromDb,
    mapAuditToDb
  } = dataMappers;

  const { syncScopedTable } = databaseService;

  const auditService = {

    // READ
    async getAuditLogs(overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) return [];

      const { data, error } = await sb
        .from('audit_logs')
        .select('*')
        .eq('workspace_id', wsId)
        .order('id', { ascending: false });

      if (error) {
        throw new Error(
          'Could not load AuditLogs: ' + error.message
        );
      }

      return (data || []).map(mapAuditFromDb);
    },

    // APPEND SINGLE LOG
    async appendAuditLog(entry, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) {
        throw new Error('Cloud connection is required.');
      }

      const { error } = await sb
        .from('audit_logs')
        .insert([mapAuditToDb(entry, wsId)]);

      if (error) {
        throw new Error(
          'Could not append audit log: ' + error.message
        );
      }

      return entry;
    },

    // BULK SYNCHRONIZATION
    async saveAuditLogs(auditLogs, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) return auditLogs;

      await syncScopedTable(
        'audit_logs',
        'id',
        auditLogs.map(x => mapAuditToDb(x, wsId)),
        wsId
      );

      return auditLogs;
    }
  };

  window.AppServices.auditService = auditService;
})();