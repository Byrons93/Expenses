(function () {
  const {
    DEFAULT_CATEGORIES,
    DEFAULT_INCOME_SOURCES
  } = window.AppConfig;

  const {
    sessionService,
    expenseService,
    incomeService,
    budgetService,
    userService,
    recurringService,
    auditService
  } = window.AppServices;

  const { getActiveWorkspaceId } = sessionService;

  const backupService = {
    async restoreFullSnapshot(snapshot, overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      if (
        (snapshot.users || []).some(
          u => (u.workspaceId || 'ws_default') !== wsId
        )
      ) {
        throw new Error(
          'Cannot restore users from a different workspace.'
        );
      }

      await Promise.all([
        expenseService.saveExpenses(
          snapshot.expenses || [], wsId
        ),

        incomeService.saveIncomes(
          snapshot.incomes || [], wsId
        ),

        budgetService.saveCategories(
          snapshot.categories || DEFAULT_CATEGORIES, wsId
        ),

        budgetService.saveIncomeSources(
          snapshot.incomeSources || DEFAULT_INCOME_SOURCES,
          wsId
        ),

        budgetService.saveMonthlyBudgets(
          snapshot.monthlyBudgets || {}, wsId
        ),

        userService.saveUsers(
          snapshot.users || [], wsId
        ),

        recurringService.saveRecurringTemplates(
          snapshot.recurringTemplates || [], wsId
        ),

        auditService.saveAuditLogs(
          snapshot.auditLogs || [], wsId
        )
      ]);

      return true;
    }
  };

  window.AppServices.backupService = backupService;
})();