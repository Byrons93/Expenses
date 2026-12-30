(function () {
  const { storageService } = window.AppServices;

  const {
    EXTRA_COLORS,
    formatMonthLabel
  } = window.AppConfig;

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
    setAuditLogs,
    setActiveView,
    setIsNewCycleOpen,
    buildRecurringExpensesForCycle
  }) {

    // START NEW MONTHLY CYCLE
    const handleStartNewCycle = async (
      targetMonthKey,
      newBudgetsMap,
      autoImportRecurring
    ) => {

      if (
        !currentUser ||
        !currentUser.permissions.canEditBudgets
      ) {
        return false;
      }

      const wsId =
        currentUser.workspaceId || 'ws_default';

      try {
        await storageService.saveCycleBudgets(
          targetMonthKey,
          newBudgetsMap,
          wsId
        );

      } catch (error) {
        alert('Could not save cycle: ' + error.message);
        return false;
      }

      setMonthlyBudgets(prev => ({
        ...prev,
        [targetMonthKey]: {
          ...prev[targetMonthKey],
          ...newBudgetsMap
        }
      }));

      let importedItems = [];

      // IMPORT RECURRING EXPENSES
      if (autoImportRecurring) {

        importedItems = buildRecurringExpensesForCycle(
          targetMonthKey,
          expenses
        );

        if (importedItems.length > 0) {

          try {
            await storageService.createExpenses(
              importedItems,
              wsId
            );

          } catch (error) {
            alert(
              'Budget saved, but recurring import failed: '
              + error.message
            );

            return false;
          }

          setExpenses(prev => [
            ...importedItems,
            ...prev
          ]);
        }
      }

      setActiveCycle(targetMonthKey);
      setActiveView('dashboard');
      setIsNewCycleOpen(false);

      const totalNewBudget = Object.values(
        newBudgetsMap
      ).reduce((sum, value) => sum + value, 0);

      const changeDetails = [
        `Initialized monthly cycle "${formatMonthLabel(targetMonthKey)}" with total budget $${totalNewBudget.toFixed(2)}`
      ];

      if (importedItems.length > 0) {
        changeDetails.push(
          `Auto-imported ${importedItems.length} recurring expense(s)`
        );
      }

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

      try {
        await storageService.appendAuditLog(
          auditEntry,
          wsId
        );

        setAuditLogs(prev => [
          auditEntry,
          ...prev
        ]);

      } catch (error) {
        alert(
          'Cycle saved, but audit failed: '
          + error.message
        );
      }

      return true;
    };

    // AUDIT HELPER
    const appendBudgetAudit = async (entry, wsId) => {

      try {
        await storageService.appendAuditLog(
          entry,
          wsId
        );

        setAuditLogs(prev => [
          entry,
          ...prev
        ]);

      } catch (error) {
        alert(
          'Budget operation saved, but audit failed: '
          + error.message
        );
      }
    };

    // CREATE CATEGORY
    const handleAddCategory = async (
      categoryName,
      defaultBudget
    ) => {

      if (
        !currentUser ||
        !currentUser.permissions.canEditBudgets
      ) {
        return false;
      }

      const name = String(categoryName).trim();
      const budget = Number(defaultBudget);

      if (
        !name ||
        !Number.isFinite(budget) ||
        budget < 0 ||
        categories.some(c => c.name === name)
      ) {
        return false;
      }

      const wsId =
        currentUser.workspaceId || 'ws_default';

      const category = {
        name,
        budget,
        color: EXTRA_COLORS[
          categories.length % EXTRA_COLORS.length
        ]
      };

      try {
        await storageService.createCategory(
          category,
          wsId
        );

      } catch (error) {
        alert(
          'Could not create category: ' + error.message
        );
        return false;
      }

      setCategories(prev => [
        ...prev,
        category
      ]);

      try {
        await storageService.saveCycleBudgets(
          activeCycle,
          { [name]: budget },
          wsId
        );

        setMonthlyBudgets(prev => ({
          ...prev,
          [activeCycle]: {
            ...prev[activeCycle],
            [name]: budget
          }
        }));

      } catch (error) {
        alert(
          'Category created, but monthly budget could not be saved: '
          + error.message
        );
      }

      await appendBudgetAudit({
        id: Date.now(),
        expenseId: null,
        action: 'CATEGORY_ADDED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Added category "${name}" with default budget $${budget.toFixed(2)}`
        ],

        reason: 'Category configuration'

      }, wsId);

      return true;
    };

    // DELETE CATEGORY
    const handleDeleteCategory = async (categoryName) => {

      if (
        !currentUser ||
        !currentUser.permissions.canEditBudgets ||
        categories.length <= 1
      ) {
        return false;
      }

      const wsId =
        currentUser.workspaceId || 'ws_default';

      try {
        await storageService.deleteCategory(
          categoryName,
          wsId
        );

      } catch (error) {
        alert(
          'Could not delete category: ' + error.message
        );
        return false;
      }

      setCategories(prev =>
        prev.filter(c => c.name !== categoryName)
      );

      await appendBudgetAudit({
        id: Date.now(),
        expenseId: null,
        action: 'CATEGORY_REMOVED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Removed category "${categoryName}" from active list`
        ],

        reason: 'Category configuration'

      }, wsId);

      return true;
    };

    // UPDATE MONTHLY BUDGET
    const handleUpdateBudget = async (
      categoryName,
      newValue
    ) => {

      if (
        !currentUser ||
        !currentUser.permissions.canEditBudgets
      ) {
        return false;
      }

      const amount = Number(newValue);

      if (!Number.isFinite(amount)) {
        return false;
      }

      const limit = Math.max(0, amount);

      const wsId =
        currentUser.workspaceId || 'ws_default';

      try {
        await storageService.saveCycleBudgets(
          activeCycle,
          { [categoryName]: limit },
          wsId
        );

      } catch (error) {
        alert(
          'Could not update budget: ' + error.message
        );
        return false;
      }

      setMonthlyBudgets(prev => ({
        ...prev,
        [activeCycle]: {
          ...prev[activeCycle],
          [categoryName]: limit
        }
      }));

      return true;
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