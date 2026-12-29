(function () {
  const {
    supabaseClient: sb,
    sessionService
  } = window.AppServices;

  const {
    getActiveWorkspaceId,
    ...sessionMethods
  } = sessionService;

  const {
    createNewWorkspace: registerWorkspace,
    ...userMethods
  } = window.AppServices.userService;

  const storageService = {
    isCloudConnected() {
      return Boolean(sb);
    },

    ...sessionMethods,
    ...userMethods,

    async createNewWorkspace(workspaceInfo) {
      return registerWorkspace(workspaceInfo, this);
    },

    ...window.AppServices.budgetService,

    ...window.AppServices.expenseService,

    ...window.AppServices.incomeService,

    ...window.AppServices.recurringService,

    ...window.AppServices.auditService,

    ...window.AppServices.backupService,

    async loadAllInitialData(overrideWsId) {
      const wsId = overrideWsId || getActiveWorkspaceId();

      const [
        users,
        categories,
        incomeSources,
        monthlyBudgets,
        expenses,
        incomes,
        recurringTemplates,
        auditLogs
      ] = await Promise.all([
        this.getUsers(wsId),
        this.getCategories(wsId),
        this.getIncomeSources(wsId),
        this.getMonthlyBudgets(wsId),
        this.getExpenses(wsId),
        this.getIncomes(wsId),
        this.getRecurringTemplates(wsId),
        this.getAuditLogs(wsId)
      ]);

      return {
        users,
        categories,
        incomeSources,
        monthlyBudgets,
        expenses,
        incomes,
        recurringTemplates,
        auditLogs
      };
    }
  };

  window.AppServices = window.AppServices || {};
  window.AppServices.storageService = storageService;
})();