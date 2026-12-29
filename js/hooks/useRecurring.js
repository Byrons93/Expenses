(function () {
  const { storageService } = window.AppServices;
  const { formatMonthLabel } = window.AppConfig;

  function useRecurring({
    currentUser,
    recurringTemplates,
    setRecurringTemplates,
    expenses,
    setExpenses,
    auditLogs,
    setAuditLogs
  }) {
    const handleAddRecurringTemplate = async (newTemplate) => {
      const nextTemplates = [...recurringTemplates, newTemplate];
      setRecurringTemplates(nextTemplates);
      await storageService.saveRecurringTemplates(nextTemplates);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'RECURRING_ADDED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Added recurring template "${newTemplate.description}" ($${newTemplate.amount.toFixed(2)} - ${newTemplate.category}, Day ${newTemplate.dayOfMonth})`],
        reason: 'Recurring expense configuration'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    const handleToggleRecurringActive = async (templateId) => {
      const nextTemplates = recurringTemplates.map((t) =>
        t.id === templateId ? { ...t, isActive: !t.isActive } : t
      );
      setRecurringTemplates(nextTemplates);
      await storageService.saveRecurringTemplates(nextTemplates);
    };

    const handleDeleteRecurringTemplate = async (templateId) => {
      const target = recurringTemplates.find((t) => t.id === templateId);
      if (!target) return;
      const nextTemplates = recurringTemplates.filter((t) => t.id !== templateId);
      setRecurringTemplates(nextTemplates);
      await storageService.saveRecurringTemplates(nextTemplates);

      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'RECURRING_REMOVED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Removed recurring template "${target.description}"`],
        reason: 'Recurring expense configuration'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      await storageService.saveAuditLogs(nextLogs);
    };

    const buildRecurringExpensesForCycle = (targetMonthKey, existingExpensesList) => {
      const activeTpls = recurringTemplates.filter((t) => t.isActive);
      const createdItems = [];
      activeTpls.forEach((tpl, idx) => {
        const alreadyExists = existingExpensesList.some(
          (exp) => exp.date && exp.date.startsWith(targetMonthKey) && exp.recurringId === tpl.id
        );
        if (!alreadyExists) {
          const paddedDay = String(tpl.dayOfMonth).padStart(2, '0');
          createdItems.push({
            id: Date.now() + idx + Math.floor(Math.random() * 1000),
            recurringId: tpl.id,
            description: tpl.description,
            amount: tpl.amount,
            category: tpl.category,
            date: `${targetMonthKey}-${paddedDay}`,
            createdBy: `${currentUser.name} (Recurring)`
          });
        }
      });
      return createdItems;
    };

    const handleApplyRecurringToCycle = (targetMonthKey) => {
      const newItems = buildRecurringExpensesForCycle(targetMonthKey, expenses);
      if (newItems.length === 0) return 0;

      const nextExpenses = [...newItems, ...expenses];
      setExpenses(nextExpenses);
      storageService.saveExpenses(nextExpenses);

      const totalImported = newItems.reduce((sum, item) => sum + item.amount, 0);
      const auditEntry = {
        id: Date.now() + 999,
        expenseId: null,
        action: 'RECURRING_APPLIED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Imported ${newItems.length} recurring expense(s) totaling $${totalImported.toFixed(2)} into ${formatMonthLabel(targetMonthKey)}`],
        reason: 'Recurring batch import'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setAuditLogs(nextLogs);
      storageService.saveAuditLogs(nextLogs);
      return newItems.length;
    };

    return {
      handleAddRecurringTemplate,
      handleToggleRecurringActive,
      handleDeleteRecurringTemplate,
      buildRecurringExpensesForCycle,
      handleApplyRecurringToCycle
    };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useRecurring = useRecurring;
})();
