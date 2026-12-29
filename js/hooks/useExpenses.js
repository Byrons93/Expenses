(function () {
  const { storageService } = window.AppServices;

  function useExpenses({
    currentUser,
    setExpenses,
    activeCycle,
    setActiveCycle,
    setAuditLogs,
    setEditingExpense
  }) {

    // AUDIT HELPER
    const appendAudit = async (entry, wsId) => {
      try {
        await storageService.appendAuditLog(entry, wsId);

        setAuditLogs(prev => [
          entry,
          ...prev
        ]);

      } catch (error) {
        alert(
          'Expense operation succeeded, but audit log failed: '
          + error.message
        );
      }
    };

    // CREATE EXPENSE
    const handleAddExpense = async (newExpense) => {
      if (!currentUser || !currentUser.permissions.canCreate) {
        return false;
      }

      const wsId = currentUser.workspaceId || 'ws_default';

      try {
        await storageService.createExpense(
          newExpense,
          wsId
        );

      } catch (error) {
        alert('Could not save expense: ' + error.message);
        return false;
      }

      setExpenses(prev => [
        newExpense,
        ...prev
      ]);

      if (newExpense.date && newExpense.date.length >= 7) {
        const expMonth = newExpense.date.slice(0, 7);

        if (expMonth !== activeCycle) {
          setActiveCycle(expMonth);
        }
      }

      return true;
    };

    // UPDATE EXPENSE
    const handleSaveEditedExpense = async (
      original,
      updatedFields,
      reason
    ) => {

      if (!currentUser || !currentUser.permissions.canEdit) {
        return false;
      }

      const changes = [];

      if (original.description !== updatedFields.description) {
        changes.push(
          `Description: "${original.description}" -> "${updatedFields.description}"`
        );
      }

      if (original.amount !== updatedFields.amount) {
        changes.push(
          `Amount: $${original.amount.toFixed(2)} -> $${updatedFields.amount.toFixed(2)}`
        );
      }

      if (original.category !== updatedFields.category) {
        changes.push(
          `Category: ${original.category} -> ${updatedFields.category}`
        );
      }

      if (original.date !== updatedFields.date) {
        changes.push(
          `Date: ${original.date} -> ${updatedFields.date}`
        );
      }

      if (changes.length === 0) {
        setEditingExpense(null);
        return true;
      }

      const now = new Date().toLocaleString();

      const updatedExpense = {
        ...original,
        ...updatedFields,
        id: original.id,
        updatedBy: currentUser.name,
        updatedAt: now
      };

      const newLogEntry = {
        id: Date.now(),
        expenseId: original.id,
        action: 'MODIFIED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: now,
        changes,
        reason
      };

      const wsId = currentUser.workspaceId || 'ws_default';

      try {
        await storageService.updateExpense(
          updatedExpense,
          wsId
        );

      } catch (error) {
        alert('Could not update expense: ' + error.message);
        return false;
      }

      setExpenses(prev =>
        prev.map(item =>
          item.id === original.id
            ? updatedExpense
            : item
        )
      );

      setEditingExpense(null);

      await appendAudit(newLogEntry, wsId);

      return true;
    };

    // DELETE EXPENSE
    const handleDeleteExpense = async (expenseToDelete) => {
      if (!currentUser || !currentUser.permissions.canDelete) {
        alert(
          'Access Denied: You do not have permission to delete expenses.'
        );

        return false;
      }

      const deleteLogEntry = {
        id: Date.now(),
        expenseId: expenseToDelete.id,
        action: 'DELETED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Removed "${expenseToDelete.description}" ($${expenseToDelete.amount.toFixed(2)} - ${expenseToDelete.category})`
        ],

        reason: `Deleted by ${currentUser.name}`
      };

      const wsId = currentUser.workspaceId || 'ws_default';

      try {
        await storageService.deleteExpense(
          expenseToDelete.id,
          wsId
        );

      } catch (error) {
        alert('Could not delete expense: ' + error.message);
        return false;
      }

      setExpenses(prev =>
        prev.filter(item =>
          item.id !== expenseToDelete.id
        )
      );

      await appendAudit(deleteLogEntry, wsId);

      return true;
    };

    return {
      handleAddExpense,
      handleSaveEditedExpense,
      handleDeleteExpense
    };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useExpenses = useExpenses;
})();