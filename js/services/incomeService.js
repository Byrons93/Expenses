(function () {
  const {
    supabaseClient: sb,
    sessionService,
    dataMappers,
    databaseService
  } = window.AppServices;

  const { getActiveWorkspaceId } = sessionService;

  const {
    mapIncomeFromDb,
    mapIncomeToDb
  } = dataMappers;

  const { syncScopedTable } = databaseService;

  const incomeService = {

    // READ
    async getIncomes(overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) return [];

      const { data, error } = await sb
        .from('incomes')
        .select('*')
        .eq('workspace_id', wsId)
        .order('income_date', { ascending: false });

      if (error) {
        throw new Error(
          'Could not load Incomes: ' + error.message
        );
      }

      return (data || []).map(mapIncomeFromDb);
    },

    // CREATE
    async createIncome(income, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) {
        throw new Error('Cloud connection is required.');
      }

      const { data, error } = await sb
        .from('incomes')
        .insert([mapIncomeToDb(income, wsId)])
        .select('id');

      if (error || !data || data.length !== 1) {
        throw new Error(
          'Could not create income: ' +
          (error?.message || 'No row returned.')
        );
      }

      return income;
    },

    // DELETE
    async deleteIncome(incomeId, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) {
        throw new Error('Cloud connection is required.');
      }

      const { data, error } = await sb
        .from('incomes')
        .delete()
        .eq('id', String(incomeId))
        .eq('workspace_id', wsId)
        .select('id');

      if (error || !data || data.length !== 1) {
        throw new Error(
          'Could not delete income: ' +
          (error?.message || 'Income not found.')
        );
      }

      return true;
    },

    // BULK SYNCHRONIZATION
    async saveIncomes(incomes, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (!sb) return incomes;

      await syncScopedTable(
        'incomes',
        'id',
        incomes.map(x => mapIncomeToDb(x, wsId)),
        wsId
      );

      return incomes;
    }
  };

  window.AppServices.incomeService = incomeService;
})();