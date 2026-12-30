(function () {
    const {
        supabaseClient: sb,
        sessionService,
        dataMappers,
        databaseService
    } = window.AppServices;

    const { getActiveWorkspaceId } = sessionService;

    const {
        mapExpenseFromDb,
        mapExpenseToDb
    } = dataMappers;

    const { syncScopedTable } = databaseService;

    const expenseService = {

        // READ
        async getExpenses(overrideWsId) {
            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) return [];

            const { data, error } = await sb
                .from('expenses')
                .select('*')
                .eq('workspace_id', wsId)
                .order('expense_date', { ascending: false });

            if (error) {
                throw new Error(
                    'Could not load Expenses: ' + error.message
                );
            }

            return (data || []).map(mapExpenseFromDb);
        },

        // CREATE
        async createExpense(expense, overrideWsId) {
            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { data, error } = await sb
                .from('expenses')
                .insert([mapExpenseToDb(expense, wsId)])
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not create expense: ' +
                    (error?.message || 'No row returned.')
                );
            }

            return expense;
        },

        // UPDATE
        async updateExpense(expense, overrideWsId) {
            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { id, workspace_id, ...fields } =
                mapExpenseToDb(expense, wsId);

            const { data, error } = await sb
                .from('expenses')
                .update(fields)
                .eq('id', id)
                .eq('workspace_id', workspace_id)
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not update expense: ' +
                    (error?.message || 'Expense not found.')
                );
            }

            return expense;
        },

        // DELETE
        async deleteExpense(expenseId, overrideWsId) {
            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { data, error } = await sb
                .from('expenses')
                .delete()
                .eq('id', Number(expenseId))
                .eq('workspace_id', wsId)
                .select('id');

            if (error || !data || data.length !== 1) {
                throw new Error(
                    'Could not delete expense: ' +
                    (error?.message || 'Expense not found.')
                );
            }

            return true;
        },
        // BATCH INSERT
        async createExpenses(expenses, overrideWsId) {
            if (expenses.length === 0) return [];

            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) {
                throw new Error('Cloud connection is required.');
            }

            const { data, error } = await sb
                .from('expenses')
                .insert(
                    expenses.map(item =>
                        mapExpenseToDb(item, wsId)
                    )
                )
                .select('id');

            if (error || !data || data.length !== expenses.length) {
                throw new Error(
                    'Could not import expenses: ' +
                    (error?.message || 'Unexpected number of rows returned.')
                );
            }

            return expenses;
        },
        // BULK SYNCHRONIZATION
        async saveExpenses(expenses, overrideWsId) {
            const wsId = overrideWsId || getActiveWorkspaceId();

            if (!sb) return expenses;

            await syncScopedTable(
                'expenses',
                'id',
                expenses.map(x => mapExpenseToDb(x, wsId)),
                wsId
            );

            return expenses;
        }
    };

    window.AppServices.expenseService = expenseService;
})();