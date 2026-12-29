
(function () {

  const {
    DEFAULT_CATEGORIES,
    DEFAULT_INCOME_SOURCES,
    getCurrentMonthKey
  } = window.AppConfig;

  const {
    supabaseClient: sb,
    sessionService,
    databaseService
  } = window.AppServices;

  const {
    getActiveWorkspaceId
  } = sessionService;

  const {
    syncScopedTable
  } = databaseService;

  const budgetService = {

    // ========================================
    // GET CATEGORIES
    // ========================================

    async getCategories(overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return DEFAULT_CATEGORIES;

      const { data, error } = await sb
        .from('categories')
        .select('*')
        .eq('workspace_id', wsId);

      if (error) {
        throw new Error(
          'Could not load Categories: ' +
          error.message
        );
      }

      if (!data || data.length === 0) {
        return DEFAULT_CATEGORIES;
      }

      return data.map((row) => ({
        name: row.name,
        budget: Number(row.budget),
        color: row.color
      }));

    },

    // ========================================
    // SAVE CATEGORIES
    // ========================================

    async saveCategories(categories, overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return categories;

      const rows = categories.map((category) => ({
        workspace_id: wsId,
        name: category.name,
        budget: Number(category.budget),
        color: category.color
      }));

      await syncScopedTable(
        'categories',
        'name',
        rows,
        wsId
      );

      return categories;

    },

    // ========================================
    // GET INCOME SOURCES
    // ========================================

    async getIncomeSources(overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return DEFAULT_INCOME_SOURCES;

      const { data, error } = await sb
        .from('income_sources')
        .select('*')
        .eq('workspace_id', wsId);

      if (error) {
        throw new Error(
          'Could not load IncomeSources: ' +
          error.message
        );
      }

      if (!data || data.length === 0) {
        return DEFAULT_INCOME_SOURCES;
      }

      return data.map((row) => row.name);

    },

    // ========================================
    // SAVE INCOME SOURCES
    // ========================================

    async saveIncomeSources(sources, overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return sources;

      const rows = sources.map((name) => ({
        workspace_id: wsId,
        name
      }));

      await syncScopedTable(
        'income_sources',
        'name',
        rows,
        wsId
      );

      return sources;

    },

    // ========================================
    // GET MONTHLY BUDGETS
    // ========================================

    async getMonthlyBudgets(overrideWsId) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      const initialCycle = getCurrentMonthKey();

      const defaultMap = {};

      DEFAULT_CATEGORIES.forEach((category) => {
        defaultMap[category.name] = category.budget;
      });

      if (!sb) {
        return {
          [initialCycle]: defaultMap
        };
      }

      const { data, error } = await sb
        .from('monthly_budgets')
        .select('*')
        .eq('workspace_id', wsId);

      if (error) {
        throw new Error(
          'Could not load MonthlyBudgets: ' +
          error.message
        );
      }

      if (!data || data.length === 0) {
        return {
          [initialCycle]: defaultMap
        };
      }

      const grouped = {};

      data.forEach((row) => {

        if (!grouped[row.cycle_key]) {
          grouped[row.cycle_key] = {};
        }

        grouped[row.cycle_key][row.category_name] =
          Number(row.budget_limit);

      });

      return grouped;

    },

    // ========================================
    // SAVE MONTHLY BUDGETS
    // ========================================

    async saveMonthlyBudgets(
      monthlyBudgets,
      overrideWsId
    ) {

      const wsId =
        overrideWsId || getActiveWorkspaceId();

      if (!sb) return monthlyBudgets;

      const flatRows = [];

      Object.entries(monthlyBudgets).forEach(
        ([cycleKey, categories]) => {

          Object.entries(categories || {}).forEach(
            ([categoryName, limit]) => {

              flatRows.push({
                workspace_id: wsId,
                cycle_key: cycleKey,
                category_name: categoryName,
                budget_limit: Number(limit)
              });

            }
          );

        }
      );

      const { error: deleteErr } = await sb
        .from('monthly_budgets')
        .delete()
        .eq('workspace_id', wsId);

      if (deleteErr) {
        throw new Error(
          'Supabase monthly_budgets delete error: ' +
          deleteErr.message
        );
      }

      if (flatRows.length > 0) {

        const { error } = await sb
          .from('monthly_budgets')
          .insert(flatRows);

        if (error) {
          throw new Error(
            'Supabase monthly_budgets error: ' +
            error.message
          );
        }

      }

      return monthlyBudgets;

    }

  };

  // Export Budget Service
  window.AppServices.budgetService = budgetService;

})();
