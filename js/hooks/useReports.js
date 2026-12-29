(function () {
  const { useMemo } = React;

  function useReports({
    activeCycle,
    monthlyBudgets,
    expenses,
    incomes,
    categories,
    users,
    recurringTemplates
  }) {
    const availableCycles = useMemo(() => {
      const cycleSet = new Set([activeCycle, ...Object.keys(monthlyBudgets)]);
      expenses.forEach((exp) => {
        if (exp.date && exp.date.length >= 7) cycleSet.add(exp.date.slice(0, 7));
      });
      incomes.forEach((inc) => {
        if (inc.date && inc.date.length >= 7) cycleSet.add(inc.date.slice(0, 7));
      });
      return Array.from(cycleSet).sort((a, b) => b.localeCompare(a));
    }, [activeCycle, monthlyBudgets, expenses, incomes]);

    const currentCycleBudgets = useMemo(() => {
      const storedForCycle = monthlyBudgets[activeCycle] || {};
      const resolved = {};
      categories.forEach((catObj) => {
        resolved[catObj.name] =
          storedForCycle[catObj.name] !== undefined ? storedForCycle[catObj.name] : catObj.budget;
      });
      return resolved;
    }, [monthlyBudgets, activeCycle, categories]);

    const cycleExpenses = useMemo(
      () => expenses.filter((exp) => exp.date && exp.date.startsWith(activeCycle)),
      [expenses, activeCycle]
    );

    const cycleIncomes = useMemo(
      () => incomes.filter((inc) => inc.date && inc.date.startsWith(activeCycle)),
      [incomes, activeCycle]
    );

    const lockedUsersCount = useMemo(() => users.filter((u) => u.isLocked).length, [users]);
    const activeRecurringCount = useMemo(() => recurringTemplates.filter((t) => t.isActive).length, [recurringTemplates]);

    const totalSpent = useMemo(() => cycleExpenses.reduce((sum, item) => sum + item.amount, 0), [cycleExpenses]);
    const totalIncome = useMemo(() => cycleIncomes.reduce((sum, item) => sum + item.amount, 0), [cycleIncomes]);
    const totalBudget = useMemo(() => Object.values(currentCycleBudgets).reduce((sum, val) => sum + val, 0), [currentCycleBudgets]);
    const remainingBudget = totalBudget - totalSpent;
    const netCashFlow = totalIncome - totalSpent;

    return {
      availableCycles,
      currentCycleBudgets,
      cycleExpenses,
      cycleIncomes,
      lockedUsersCount,
      activeRecurringCount,
      totalSpent,
      totalIncome,
      totalBudget,
      remainingBudget,
      netCashFlow
    };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useReports = useReports;
})();
