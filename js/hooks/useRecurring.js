(function () {
  const { storageService } = window.AppServices;
  const { formatMonthLabel } = window.AppConfig;

  function useRecurring({
    currentUser,
    recurringTemplates,
    setRecurringTemplates,
    expenses,
    setExpenses,
    setAuditLogs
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
          'Recurring operation saved, but audit failed: '
          + error.message
        );
      }
    };

    // CREATE TEMPLATE
    const handleAddRecurringTemplate = async (newTemplate) => {

      if (!currentUser || !currentUser.permissions.canCreate) {
        return false;
      }

      const wsId = currentUser.workspaceId || 'ws_default';

      try {
        await storageService.createRecurringTemplate(
          newTemplate,
          wsId
        );

      } catch (error) {
        alert('Could not create template: ' + error.message);
        return false;
      }

      setRecurringTemplates(prev => [
        ...prev,
        newTemplate
      ]);

      await appendAudit({
        id: Date.now(),
        expenseId: null,
        action: 'RECURRING_ADDED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Added recurring template "${newTemplate.description}"`
        ],

        reason: 'Recurring expense configuration'
      }, wsId);

      return true;
    };

    // TOGGLE TEMPLATE STATUS
    const handleToggleRecurringActive = async (templateId) => {

      if (!currentUser || !currentUser.permissions.canEdit) {
        return false;
      }

      const target = recurringTemplates.find(
        t => t.id === templateId
      );

      if (!target) return false;

      const wsId = currentUser.workspaceId || 'ws_default';

      const isActive = !target.isActive;

      try {
        await storageService.setRecurringTemplateActive(
          templateId,
          isActive,
          wsId
        );

      } catch (error) {
        alert('Could not update template: ' + error.message);
        return false;
      }

      setRecurringTemplates(prev =>
        prev.map(t =>
          t.id === templateId
            ? { ...t, isActive }
            : t
        )
      );

      return true;
    };

    // DELETE TEMPLATE
    const handleDeleteRecurringTemplate = async (templateId) => {

      if (!currentUser) return false;

      const target = recurringTemplates.find(
        t => t.id === templateId
      );

      if (!target) return false;

      if (
        !currentUser.permissions.canEditBudgets &&
        target.createdBy !== currentUser.name
      ) {
        return false;
      }

      const wsId = currentUser.workspaceId || 'ws_default';

      try {
        await storageService.deleteRecurringTemplate(
          templateId,
          wsId
        );

      } catch (error) {
        alert('Could not delete template: ' + error.message);
        return false;
      }

      setRecurringTemplates(prev =>
        prev.filter(t => t.id !== templateId)
      );

      await appendAudit({
        id: Date.now(),
        expenseId: null,
        action: 'RECURRING_REMOVED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Removed recurring template "${target.description}"`
        ],

        reason: 'Recurring expense configuration'
      }, wsId);

      return true;
    };

    // BUILD RECURRING EXPENSES
    const buildRecurringExpensesForCycle = (
      targetMonthKey,
      existingExpensesList
    ) => {

      const activeTpls = recurringTemplates.filter(
        t => t.isActive
      );

      const importedIds = new Set(
        existingExpensesList
          .filter(exp =>
            exp.date?.startsWith(targetMonthKey) &&
            exp.recurringId != null
          )
          .map(exp => String(exp.recurringId))
      );

      const createdItems = [];

      const baseId =
        Date.now() + Math.floor(Math.random() * 1000);

      activeTpls.forEach((tpl, idx) => {

        const tplId = String(tpl.id);

        if (!importedIds.has(tplId)) {

          importedIds.add(tplId);

          const paddedDay =
            String(tpl.dayOfMonth).padStart(2, '0');

          createdItems.push({
            id: baseId + idx,
            recurringId: tplId,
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

    // APPLY RECURRING EXPENSES
    const handleApplyRecurringToCycle = async (targetMonthKey) => {

      if (!currentUser || !currentUser.permissions.canCreate) {
        return null;
      }

      const wsId = currentUser.workspaceId || 'ws_default';

      const newItems = buildRecurringExpensesForCycle(
        targetMonthKey,
        expenses
      );

      if (newItems.length === 0) return 0;

      try {
        await storageService.createExpenses(
          newItems,
          wsId
        );

      } catch (error) {
        alert(
          'Could not import recurring expenses: '
          + error.message
        );
        return null;
      }

      setExpenses(prev => [
        ...newItems,
        ...prev
      ]);

      const totalImported = newItems.reduce(
        (sum, item) => sum + item.amount,
        0
      );

      const auditEntry = {
        id: Date.now() + 999,
        expenseId: null,
        action: 'RECURRING_APPLIED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),

        changes: [
          `Imported ${newItems.length} recurring expense(s) totaling $${totalImported.toFixed(2)} into ${formatMonthLabel(targetMonthKey)}`
        ],

        reason: 'Recurring batch import'
      };

      await appendAudit(auditEntry, wsId);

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