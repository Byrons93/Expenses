(function () {
  const { storageService } = window.AppServices;
  const { EXTRA_COLORS, formatMonthLabel } = window.AppConfig;

  function useBudgets({
    currentUser,
    categories,
    setCategories,
    monthlyBudgets,
    setMonthlyBudgets,
    activeCycle,
    currentCycleBudgets,
    setActiveCycle,
    expenses,
    setExpenses,
    auditLogs,
    setAuditLogs,
    setActiveView,
    setIsNewCycleOpen,
    buildRecurringExpensesForCycle
  }) {
    const handleStartNewCycle = async (targetMonthKey, newBudgetsMap, autoImportRecurring) => {
      const nextBudgets = { ...monthlyBudgets, [targetMonthKey]: newBudgetsMap };
      setMonthlyBudgets(nextBudgets);
      await storageService.saveMonthlyBudgets(nextBudgets);

      let importedItems = [];
      if (autoImportRecurring) {
        importedItems = buildRecurringExpensesForCycle(targetMonthKey, expenses);
        if (importedItems.length > 0) {
          const nextExpenses = [...importedItems, ...expenses];
          setExpenses(nextExpenses);
          await storageService.saveExpenses(nextExpenses);
        }
      }

      setActiveCycle(targetMonthKey);
      setActiveView('dashboard');
      setIsNewCycleOpen(false);

      const totalNewBudget = Object.values(newBudgetsMap).reduce((s, v) => s + v, 0);
      const changeDetails = [`Initialized monthly cycle "${formatMonthLabel(targetMonthKey)}" with total budget $${totalNewBudget.toFixed(2)}`];
      if (importedItems.length > 0) changeDetails.push(`Auto-imported ${importedItems.length} recurring expense(s)`);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'NEW_CYCLE',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: changeDetails,
        reason: 'Monthly cycle setup'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    const handleAddCategory = async (categoryName, defaultBudget) => {
      if (!currentUser || !currentUser.permissions.canEditBudgets) return;
      const assignedColor = EXTRA_COLORS[categories.length % EXTRA_COLORS.length];
      const nextCategories = [...categories, { name: categoryName, budget: defaultBudget, color: assignedColor }];
      const nextBudgets = {
        ...monthlyBudgets,
        [activeCycle]: { ...(monthlyBudgets[activeCycle] || currentCycleBudgets), [categoryName]: defaultBudget }
      };

      setCategories(nextCategories);
      setMonthlyBudgets(nextBudgets);
      await Promise.all([
        storageService.saveCategories(nextCategories),
        storageService.saveMonthlyBudgets(nextBudgets)
      ]);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'CATEGORY_ADDED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Added category "${categoryName}" with default budget $${defaultBudget.toFixed(2)}`],
        reason: 'Category configuration'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    const handleDeleteCategory = async (categoryName) => {
      if (!currentUser || !currentUser.permissions.canEditBudgets || categories.length <= 1) return;
      const nextCategories = categories.filter((c) => c.name !== categoryName);
      setCategories(nextCategories);
      await storageService.saveCategories(nextCategories);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'CATEGORY_REMOVED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Removed category "${categoryName}" from active list`],
        reason: 'Category configuration'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    const handleUpdateBudget = async (categoryName, newValue) => {
      if (!currentUser.permissions.canEditBudgets) return;
      const nextBudgets = {
        ...monthlyBudgets,
        [activeCycle]: { ...(monthlyBudgets[activeCycle] || currentCycleBudgets), [categoryName]: Math.max(0, Number(newValue)) }
      };
      setMonthlyBudgets(nextBudgets);
      await storageService.saveMonthlyBudgets(nextBudgets);
    };

    return {
      handleStartNewCycle,
      handleAddCategory,
      handleDeleteCategory,
      handleUpdateBudget
    };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useBudgets = useBudgets;
})();
