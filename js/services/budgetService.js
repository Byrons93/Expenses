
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
        // CREATE CATEGORY
        async createCategory(category, overrideWsId) {
            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { data, error } = await sb
                .from('categories')
                .insert([{
                    workspace_id: wsId,
                    name: category.name,
                    budget: Number(category.budget),
                    color: category.color
                }])
                .select('name');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not create category: ' +
                    (error?.message || 'No row returned.')
                );
            }

            return category;
        },

        // DELETE CATEGORY
        async deleteCategory(categoryName, overrideWsId) {
            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { data, error } = await sb
                .from('categories')
                .delete()
                .eq('workspace_id', wsId)
                .eq('name', categoryName)
                .select('name');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not delete category: ' +
                    (error?.message || 'Category not found.')
                );
            }

            return true;
        },

        // UPSERT MONTHLY BUDGETS
        async saveCycleBudgets(
            cycleKey,
            budgetMap,
            overrideWsId
        ) {
            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const rows = Object.entries(budgetMap)
                .map(([name, limit]) => ({
                    workspace_id: wsId,
                    cycle_key: cycleKey,
                    category_name: name,
                    budget_limit: Number(limit)
                }));

            if (!rows.length) return budgetMap;

            const { error } = await sb
                .from('monthly_budgets')
                .upsert(rows, {
                    onConflict: 'workspace_id,cycle_key,category_name'
                });

            if (error) {
                throw new Error(
                    'Could not save budgets: ' + error.message
                );
            }

            return budgetMap;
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
        // CREATE INCOME SOURCE
        async createIncomeSource(name, overrideWsId) {

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { data, error } = await sb
                .from('income_sources')
                .insert([{
                    workspace_id: wsId,
                    name
                }])
                .select('name');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not create income source: ' +
                    (error?.message || 'No row returned.')
                );
            }

            return name;
        },

        // RENAME INCOME SOURCE
        async renameIncomeSource(
            oldName,
            newName,
            overrideWsId
        ) {

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { error } = await sb.rpc(
                'rename_income_source',
                {
                    p_workspace_id: wsId,
                    p_old_name: oldName,
                    p_new_name: newName
                }
            );

            if (error) {
                throw new Error(
                    'Could not rename income source: ' + error.message
                );
            }

            return true;
        },

        // DELETE INCOME SOURCE
        async deleteIncomeSource(name, overrideWsId) {

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            // Check whether the source has existing income
            const {
                data: used,
                error: readError
            } = await sb
                .from('incomes')
                .select('id')
                .eq('workspace_id', wsId)
                .eq('source', name)
                .limit(1);

            if (readError) {
                throw new Error(
                    'Could not check income source: ' + readError.message
                );
            }

            if (used?.length) {
                throw new Error(
                    'Cannot delete a source with recorded income.'
                );
            }

            const { data, error } = await sb
                .from('income_sources')
                .delete()
                .eq('workspace_id', wsId)
                .eq('name', name)
                .select('name');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not delete income source: ' +
                    (error?.message || 'Source not found.')
                );
            }

            return true;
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
