(function () {
  const { storageService } = window.AppServices;

  function useIncomes({
    currentUser,
    incomeSources,
    setIncomeSources,
    incomes,
    setIncomes,
    auditLogs,
    setAuditLogs,
    activeCycle,
    setActiveCycle
  }) {
    const handleAddIncomeSource = async (newSourceName) => {
      if (!currentUser || !currentUser.permissions.canEditBudgets) return;
      const nextSources = [...incomeSources, newSourceName];
      setIncomeSources(nextSources);
      await storageService.saveIncomeSources(nextSources);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_TYPE_ADDED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Added income type "${newSourceName}"`],
        reason: 'Income types configuration'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    const handleRenameIncomeSource = async (oldName, newName) => {
      if (!currentUser || !currentUser.permissions.canEditBudgets) return;
      const nextSources = incomeSources.map((s) => (s === oldName ? newName : s));
      const nextIncomes = incomes.map((inc) =>
        inc.source === oldName ? { ...inc, source: newName } : inc
      );

      setIncomeSources(nextSources);
      setIncomes(nextIncomes);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_TYPE_RENAMED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Renamed income type "${oldName}" -> "${newName}"`],
        reason: 'Income types configuration'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);

      await Promise.all([
        storageService.saveIncomeSources(nextSources),
        storageService.saveIncomes(nextIncomes),
        storageService.saveAuditLogs(nextLogs)
      ]);
    };

    const handleDeleteIncomeSource = async (sourceName) => {
      if (!currentUser || !currentUser.permissions.canEditBudgets || incomeSources.length <= 1) return;
      const nextSources = incomeSources.filter((s) => s !== sourceName);
      setIncomeSources(nextSources);
      await storageService.saveIncomeSources(nextSources);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_TYPE_REMOVED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Removed income type "${sourceName}"`],
        reason: 'Income types configuration'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    const handleAddIncome = async (newIncome) => {
      const nextIncomes = [newIncome, ...incomes];
      setIncomes(nextIncomes);
      await storageService.saveIncomes(nextIncomes);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_ADDED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Recorded income "${newIncome.description}" (+$${newIncome.amount.toFixed(2)} - ${newIncome.source})`],
        reason: 'Cash inflow recorded'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);

      if (newIncome.date && newIncome.date.length >= 7) {
        const incMonth = newIncome.date.slice(0, 7);
        if (incMonth !== activeCycle) setActiveCycle(incMonth);
      }
    };

    const handleDeleteIncome = async (incomeToDelete) => {
      if (!currentUser || !currentUser.permissions.canDelete) {
        alert('Access Denied: You do not have permission to delete records.');
        return;
      }

      const nextIncomes = incomes.filter((item) => item.id !== incomeToDelete.id);
      setIncomes(nextIncomes);
      await storageService.saveIncomes(nextIncomes);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_DELETED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Removed income "${incomeToDelete.description}" ($${incomeToDelete.amount.toFixed(2)} - ${incomeToDelete.source})`],
        reason: `Deleted by ${currentUser.name}`
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    return {
      handleAddIncomeSource,
      handleRenameIncomeSource,
      handleDeleteIncomeSource,
      handleAddIncome,
      handleDeleteIncome
    };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useIncomes = useIncomes;
})();
