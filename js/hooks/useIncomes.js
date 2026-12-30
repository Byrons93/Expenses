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
    const appendIncomeAudit = async (entry, wsId) => {
      try {
        await storageService.appendAuditLog(entry, wsId);

        setAuditLogs(prev => [
          entry,
          ...prev
        ]);

      } catch (error) {
        alert(
          'Income operation succeeded, but audit log failed: '
          + error.message
        );
      }
    };
    const handleAddIncomeSource = async (newSourceName) => {

      if (
        !currentUser ||
        !currentUser.permissions.canEditBudgets
      ) {
        return false;
      }

      const name = String(newSourceName).trim();

      if (!name || incomeSources.includes(name)) {
        return false;
      }

      const wsId =
        currentUser.workspaceId || 'ws_default';

      try {
        await storageService.createIncomeSource(
          name,
          wsId
        );

      } catch (error) {
        alert(
          'Could not create income source: ' + error.message
        );
        return false;
      }

      setIncomeSources(prev => [
        ...prev,
        name
      ]);

      await appendIncomeAudit({
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_TYPE_ADDED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Added income type "${name}"`
        ],

        reason: 'Income types configuration'

      }, wsId);

      return true;
    };

    const handleRenameIncomeSource = async (
      oldName,
      newName
    ) => {

      if (
        !currentUser ||
        !currentUser.permissions.canEditBudgets
      ) {
        return false;
      }

      const name = String(newName).trim();

      if (
        !name ||
        !incomeSources.includes(oldName) ||
        incomeSources.includes(name)
      ) {
        return false;
      }

      const wsId =
        currentUser.workspaceId || 'ws_default';

      try {
        await storageService.renameIncomeSource(
          oldName,
          name,
          wsId
        );

      } catch (error) {
        alert(
          'Could not rename income source: ' + error.message
        );
        return false;
      }

      setIncomeSources(prev =>
        prev.map(source =>
          source === oldName
            ? name
            : source
        )
      );

      setIncomes(prev =>
        prev.map(inc =>
          inc.source === oldName
            ? { ...inc, source: name }
            : inc
        )
      );

      await appendIncomeAudit({
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_TYPE_RENAMED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Renamed income type "${oldName}" -> "${name}"`
        ],

        reason: 'Income types configuration'

      }, wsId);

      return true;
    };

    const handleDeleteIncomeSource = async (sourceName) => {

      if (
        !currentUser ||
        !currentUser.permissions.canEditBudgets ||
        incomeSources.length <= 1 ||
        !incomeSources.includes(sourceName)
      ) {
        return false;
      }

      const wsId =
        currentUser.workspaceId || 'ws_default';

      try {
        await storageService.deleteIncomeSource(
          sourceName,
          wsId
        );

      } catch (error) {
        alert(
          'Could not delete income source: ' + error.message
        );
        return false;
      }

      setIncomeSources(prev =>
        prev.filter(source => source !== sourceName)
      );

      await appendIncomeAudit({
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_TYPE_REMOVED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Removed income type "${sourceName}"`
        ],

        reason: 'Income types configuration'

      }, wsId);

      return true;
    };

    const handleAddIncome = async (newIncome) => {

      if (!currentUser || !currentUser.permissions.canCreate) {
        return false;
      }

      const wsId = currentUser.workspaceId || 'ws_default';

      try {
        await storageService.createIncome(
          newIncome,
          wsId
        );

      } catch (error) {
        alert('Could not save income: ' + error.message);
        return false;
      }

      setIncomes(prev => [
        newIncome,
        ...prev
      ]);

      if (newIncome.date && newIncome.date.length >= 7) {
        const incMonth = newIncome.date.slice(0, 7);

        if (incMonth !== activeCycle) {
          setActiveCycle(incMonth);
        }
      }

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_ADDED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Recorded income "${newIncome.description}" (+$${newIncome.amount.toFixed(2)} - ${newIncome.source})`
        ],

        reason: 'Cash inflow recorded'
      };

      await appendIncomeAudit(auditEntry, wsId);

      return true;
    };

    const handleDeleteIncome = async (incomeToDelete) => {

      if (!currentUser || !currentUser.permissions.canDelete) {
        alert(
          'Access Denied: You do not have permission to delete records.'
        );

        return false;
      }

      const wsId = currentUser.workspaceId || 'ws_default';

      try {
        await storageService.deleteIncome(
          incomeToDelete.id,
          wsId
        );

      } catch (error) {
        alert('Could not delete income: ' + error.message);
        return false;
      }

      setIncomes(prev =>
        prev.filter(item =>
          item.id !== incomeToDelete.id
        )
      );

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'INCOME_DELETED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Removed income "${incomeToDelete.description}" ($${incomeToDelete.amount.toFixed(2)} - ${incomeToDelete.source})`
        ],

        reason: `Deleted by ${currentUser.name}`
      };

      await appendIncomeAudit(auditEntry, wsId);

      return true;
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
