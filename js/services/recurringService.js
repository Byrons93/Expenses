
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
    mapRecurringFromDb,
    mapRecurringToDb
  } = dataMappers;

  const {
    syncScopedTable
  } = databaseService;

  const recurringService = {

    // ========================================
    // GET RECURRING TEMPLATES
    // ========================================

    async getRecurringTemplates(overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return [];

      const { data, error } = await sb
        .from('recurring_templates')
        .select('*')
        .eq('workspace_id', wsId);

      if (error) {
        throw new Error(
          'Could not load RecurringTemplates: ' +
          error.message
        );
      }

      return (data || []).map(
        mapRecurringFromDb
      );

    },

    // ========================================
    // SAVE RECURRING TEMPLATES
    // ========================================

    async saveRecurringTemplates(
      templates,
      overrideWsId
    ) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return templates;

      const mapped = templates.map(
        (template) =>
          mapRecurringToDb(template, wsId)
      );

      await syncScopedTable(
        'recurring_templates',
        'id',
        mapped,
        wsId
      );

      return templates;

    }

  };

  // Export Recurring Service
  window.AppServices.recurringService = recurringService;

})();
