
(function () {

  const {
    supabaseClient: sb,
    sessionService,
    dataMappers,
    databaseService
  } = window.AppServices;

  const {
    getActiveWorkspaceId
  } = sessionService;

  const {
    mapAuditFromDb,
    mapAuditToDb
  } = dataMappers;

  const {
    syncScopedTable
  } = databaseService;

  const auditService = {

    // ========================================
    // GET AUDIT LOGS
    // ========================================

    async getAuditLogs(overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return [];

      const { data, error } = await sb
        .from('audit_logs')
        .select('*')
        .eq('workspace_id', wsId)
        .order('id', {
          ascending: false
        });

      if (error) {
        throw new Error(
          'Could not load AuditLogs: ' +
          error.message
        );
      }

      return (data || []).map(
        mapAuditFromDb
      );

    },

    // ========================================
    // SAVE AUDIT LOGS
    // ========================================

    async saveAuditLogs(auditLogs, overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return auditLogs;

      const mapped = auditLogs.map(
        (log) => mapAuditToDb(log, wsId)
      );

      await syncScopedTable(
        'audit_logs',
        'id',
        mapped,
        wsId
      );

      return auditLogs;

    }

  };

  // Export Audit Service
  window.AppServices.auditService = auditService;

})();
