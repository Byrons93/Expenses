(function () {
  const { storageService } = window.AppServices;

  function useExpenses({
    currentUser,
    expenses,
    setExpenses,
    activeCycle,
    setActiveCycle,
    auditLogs,
    setAuditLogs,
    setEditingExpense
  }) {
    const handleAddExpense = async (newExpense) => {
      const nextExpenses = [newExpense, ...expenses];
      setExpenses(nextExpenses);
      await storageService.saveExpenses(nextExpenses);
      if (newExpense.date && newExpense.date.length >= 7) {
        const expMonth = newExpense.date.slice(0, 7);
        if (expMonth !== activeCycle) setActiveCycle(expMonth);
      }
    };

    const handleSaveEditedExpense = async (original, updatedFields, reason) => {
      if (!currentUser.permissions.canEdit) return;
      const changes = [];
      if (original.description !== updatedFields.description) changes.push(`Description: "${original.description}" -> "${updatedFields.description}"`);
      if (original.amount !== updatedFields.amount) changes.push(`Amount: $${original.amount.toFixed(2)} -> $${updatedFields.amount.toFixed(2)}`);
      if (original.category !== updatedFields.category) changes.push(`Category: ${original.category} -> ${updatedFields.category}`);
      if (original.date !== updatedFields.date) changes.push(`Date: ${original.date} -> ${updatedFields.date}`);

      if (changes.length === 0) { setEditingExpense(null); return; }

      const now = new Date().toLocaleString();
      const updatedExpense = { ...original, ...updatedFields, updatedBy: currentUser.name, updatedAt: now };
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

      const nextExpenses = expenses.map((item) => (item.id === original.id ? updatedExpense : item));
      const nextLogs = [newLogEntry, ...auditLogs];
      setExpenses(nextExpenses);
      setAuditLogs(nextLogs);
      setEditingExpense(null);
      await Promise.all([storageService.saveExpenses(nextExpenses), storageService.saveAuditLogs(nextLogs)]);
    };

    const handleDeleteExpense = async (expenseToDelete) => {
      if (!currentUser || !currentUser.permissions.canDelete) {
        alert('Access Denied: You do not have permission to delete expenses.');
        return;
      }
      const deleteLogEntry = {
        id: Date.now(),
        expenseId: expenseToDelete.id,
        action: 'DELETED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Removed "${expenseToDelete.description}" ($${expenseToDelete.amount.toFixed(2)} - ${expenseToDelete.category})`],
        reason: `Deleted by ${currentUser.name}`
      };
      const nextExpenses = expenses.filter((item) => item.id !== expenseToDelete.id);
      const nextLogs = [deleteLogEntry, ...auditLogs];
      setExpenses(nextExpenses);
      setAuditLogs(nextLogs);
      await Promise.all([storageService.saveExpenses(nextExpenses), storageService.saveAuditLogs(nextLogs)]);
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
