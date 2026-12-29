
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
    mapExpenseFromDb,
    mapExpenseToDb
  } = dataMappers;

  const {
    syncScopedTable
  } = databaseService;

  const expenseService = {

    // ========================================
    // GET EXPENSES
    // ========================================

    async getExpenses(overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return [];

      const { data, error } = await sb
        .from('expenses')
        .select('*')
        .eq('workspace_id', wsId)
        .order('expense_date', {
          ascending: false
        });

      if (error) {
        throw new Error(
          'Could not load Expenses: ' + error.message
        );
      }

      return (data || []).map(mapExpenseFromDb);

    },

    // ========================================
    // SAVE EXPENSES
    // ========================================

    async saveExpenses(expenses, overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return expenses;

      const mapped = expenses.map(
        (expense) =>
          mapExpenseToDb(expense, wsId)
      );

      await syncScopedTable(
        'expenses',
        'id',
        mapped,
        wsId
      );

      return expenses;

    }

  };

  window.AppServices.expenseService = expenseService;

})();
