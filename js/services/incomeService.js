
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
    mapIncomeFromDb,
    mapIncomeToDb
  } = dataMappers;

  const {
    syncScopedTable
  } = databaseService;

  const incomeService = {

    // ========================================
    // GET INCOMES
    // ========================================

    async getIncomes(overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return [];

      const { data, error } = await sb
        .from('incomes')
        .select('*')
        .eq('workspace_id', wsId)
        .order('income_date', {
          ascending: false
        });

      if (error) {
        throw new Error(
          'Could not load Incomes: ' + error.message
        );
      }

      return (data || []).map(mapIncomeFromDb);

    },

    // ========================================
    // SAVE INCOMES
    // ========================================

    async saveIncomes(incomes, overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return incomes;

      const mapped = incomes.map(
        (income) =>
          mapIncomeToDb(income, wsId)
      );

      await syncScopedTable(
        'incomes',
        'id',
        mapped,
        wsId
      );

      return incomes;

    }

  };

  window.AppServices.incomeService = incomeService;

})();
