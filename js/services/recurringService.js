(function () {
  const {
    supabaseClient: sb,
    sessionService,
    dataMappers,
    databaseService
  } = window.AppServices;

  const { getActiveWorkspaceId } = sessionService;

  const {
    mapRecurringFromDb,
    mapRecurringToDb
  } = dataMappers;

  const { syncScopedTable } = databaseService;

  const recurringService = {

    // READ
    async getRecurringTemplates(overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) return [];

      const { data, error } = await sb
        .from('recurring_templates')
        .select('*')
        .eq('workspace_id', wsId);

      if (error) {
        throw new Error(
          'Could not load RecurringTemplates: ' + error.message
        );
      }

      return (data || []).map(mapRecurringFromDb);
    },

    // CREATE
    async createRecurringTemplate(template, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) {
        throw new Error('Cloud connection is required.');
      }

      const { data, error } = await sb
        .from('recurring_templates')
        .insert([mapRecurringToDb(template, wsId)])
        .select('id');

      if (error || !data || data.length !== 1) {
        throw new Error(
          'Could not create recurring template: ' +
          (error?.message || 'No row returned.')
        );
      }

      return template;
    },

    // UPDATE STATUS
    async setRecurringTemplateActive(
      templateId,
      isActive,
      overrideWsId
    ) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) {
        throw new Error('Cloud connection is required.');
      }

      const { data, error } = await sb
        .from('recurring_templates')
        .update({
          is_active: Boolean(isActive)
        })
        .eq('id', String(templateId))
        .eq('workspace_id', wsId)
        .select('id');

      if (error || !data || data.length !== 1) {
        throw new Error(
          'Could not update recurring template: ' +
          (error?.message || 'Template not found.')
        );
      }

      return true;
    },

    // DELETE
    async deleteRecurringTemplate(templateId, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) {
        throw new Error('Cloud connection is required.');
      }

      const { data, error } = await sb
        .from('recurring_templates')
        .delete()
        .eq('id', String(templateId))
        .eq('workspace_id', wsId)
        .select('id');

      if (error || !data || data.length !== 1) {
        throw new Error(
          'Could not delete recurring template: ' +
          (error?.message || 'Template not found.')
        );
      }

      return true;
    },

    // BULK SYNCHRONIZATION
    async saveRecurringTemplates(templates, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) return templates;

      await syncScopedTable(
        'recurring_templates',
        'id',
        templates.map(x => mapRecurringToDb(x, wsId)),
        wsId
      );

      return templates;
    }
  };

  window.AppServices.recurringService = recurringService;
})();