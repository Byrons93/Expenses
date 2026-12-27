const { useState, useEffect, useMemo, createElement: e } = React;
const {
  DEFAULT_CATEGORIES,
  DEFAULT_INCOME_SOURCES,
  EXTRA_COLORS,
  USERS: DEFAULT_USERS,
  formatMonthLabel
} = window.AppConfig;
const { storageService } = window.AppServices;
const {
  LoginModal,
  Sidebar,
  Header,
  BudgetAlerts,
  KpiCards,
  IncomeSection,
  DonutChart,
  BudgetSection,
  ExpenseForm,
  ExpenseTable,
  MonthComparisonView,
  AnnualReportView,
  PrintReportView,
  EditExpenseModal,
  AuditLogModal,
  ChangePinModal,
  ManageUsersModal,
  NewCycleModal,
  RecurringModal,
  BackupModal
} = window.AppComponents;

function App() {
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [theme, setTheme] = useState(() => storageService.getTheme());
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeView, setActiveView] = useState('dashboard');

  const [users, setUsers] = useState(DEFAULT_USERS);
  const [currentUser, setCurrentUser] = useState(() => storageService.getActiveSession());
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [incomeSources, setIncomeSources] = useState(DEFAULT_INCOME_SOURCES);
  const [activeCycle, setActiveCycle] = useState(() => storageService.getActiveCycle());
  const [monthlyBudgets, setMonthlyBudgets] = useState({});
  const [expenses, setExpenses] = useState([]);
  const [incomes, setIncomes] = useState([]);
  const [recurringTemplates, setRecurringTemplates] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [editingExpense, setEditingExpense] = useState(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isChangePinOpen, setIsChangePinOpen] = useState(false);
  const [isManageUsersOpen, setIsManageUsersOpen] = useState(false);
  const [isNewCycleOpen, setIsNewCycleOpen] = useState(false);
  const [isRecurringOpen, setIsRecurringOpen] = useState(false);
  const [selectedExpenseHistoryId, setSelectedExpenseHistoryId] = useState(null);
  useEffect(() => {
    let isMounted = true;
    storageService.loadAllInitialData().then((data) => {
      if (!isMounted) return;
      setUsers(data.users);
      setCategories(data.categories);
      setIncomeSources(data.incomeSources || DEFAULT_INCOME_SOURCES);
      setMonthlyBudgets(data.monthlyBudgets);
      setExpenses(data.expenses);
      setIncomes(data.incomes || []);
      setRecurringTemplates(data.recurringTemplates || []);
      setAuditLogs(data.auditLogs);
      setIsLoadingData(false);
    });
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    storageService.saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    storageService.saveActiveCycle(activeCycle);
  }, [activeCycle]);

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
  const handleToggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const handleFailedLoginAttempt = async (targetUserId) => {
    let outcome = { locked: false, remaining: 3 };
    let lockedAccount = null;

    const updatedUsers = users.map((u) => {
      if (u.id === targetUserId) {
        const nextAttempts = (u.failedAttempts || 0) + 1;
        const shouldLock = nextAttempts >= 3;
        outcome = { locked: shouldLock, remaining: Math.max(0, 3 - nextAttempts) };
        if (shouldLock && !u.isLocked) lockedAccount = u;
        return { ...u, failedAttempts: nextAttempts, isLocked: shouldLock };
      }
      return u;
    });

    setUsers(updatedUsers);
    await storageService.saveUsers(updatedUsers);

    if (lockedAccount) {
      const lockLog = {
        id: Date.now(),
        expenseId: null,
        action: 'ACCOUNT_LOCKED',
        userName: lockedAccount.name,
        userRole: lockedAccount.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Account "${lockedAccount.name}" (@${lockedAccount.username}) locked after 3 failed PIN attempts`],
        reason: 'Security lockout policy'
      };
      const updatedLogs = [lockLog, ...auditLogs];
      setAuditLogs(updatedLogs);
      await storageService.saveAuditLogs(updatedLogs);
    }
    return outcome;
  };

  const handleLogin = async (user) => {
    if (user.isLocked) return;
    const cleanUser = { ...user, failedAttempts: 0, isLocked: false };
    const updatedUsers = users.map((u) => (u.id === user.id ? cleanUser : u));
    setUsers(updatedUsers);
    await storageService.saveUsers(updatedUsers);
    setCurrentUser(cleanUser);
    setActiveView('dashboard');
    storageService.saveActiveSession(cleanUser);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsMobileMenuOpen(false);
    storageService.clearActiveSession();
  };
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
  const handleSeedDemoData = async () => {
    if (!currentUser || currentUser.role !== 'admin') return 0;

    const sampleCatalog = [
      { desc: 'Weekly Groceries', min: 65, max: 130, cat: 'Food' },
      { desc: 'Lunch & Coffee', min: 15, max: 40, cat: 'Food' },
      { desc: 'Gas & Commute', min: 30, max: 65, cat: 'Transport' },
      { desc: 'City Transit Pass', min: 25, max: 45, cat: 'Transport' },
      { desc: 'Electricity & Water Bill', min: 70, max: 120, cat: 'Utilities' },
      { desc: 'Fiber Internet', min: 50, max: 65, cat: 'Utilities' },
      { desc: 'Cinema & Dining Out', min: 35, max: 85, cat: 'Entertainment' },
      { desc: 'Streaming & Books', min: 15, max: 35, cat: 'Entertainment' }
    ];

    const availableCatNames = categories.map((c) => c.name);
    const fallbackCat = availableCatNames[0] || 'Food';
    const baseDate = new Date();
    const generatedExpenses = [];
    const generatedIncomes = [];
    const nextMonthlyBudgets = { ...monthlyBudgets };

    for (let offset = 0; offset < 6; offset++) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - offset, 1);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const cycleKey = `${year}-${month}`;

      if (!nextMonthlyBudgets[cycleKey]) {
        const defaultMap = {};
        categories.forEach((c) => { defaultMap[c.name] = c.budget; });
        nextMonthlyBudgets[cycleKey] = defaultMap;
      }

      generatedIncomes.push({
        id: 'inc_demo_' + offset + '_' + Date.now(),
        source: incomeSources[0] || 'Salary',
        description: 'Monthly Net Salary',
        amount: 1450.00,
        date: `${cycleKey}-01`,
        createdBy: `${currentUser.name} (Sample)`
      });

      sampleCatalog.forEach((item, idx) => {
        const targetCategory = availableCatNames.includes(item.cat) ? item.cat : fallbackCat;
        const rawVal = item.min + Math.random() * (item.max - item.min);
        const roundedAmount = Math.round(rawVal * 100) / 100;
        const day = String(Math.min(28, 3 + idx * 3)).padStart(2, '0');

        generatedExpenses.push({
          id: Date.now() + offset * 1000 + idx,
          description: item.desc,
          amount: roundedAmount,
          category: targetCategory,
          date: `${cycleKey}-${day}`,
          createdBy: `${currentUser.name} (Sample)`
        });
      });
    }

    const nextExpenses = [...generatedExpenses, ...expenses];
    const nextIncomes = [...generatedIncomes, ...incomes];
    const auditEntry = {
      id: Date.now() + 99999,
      expenseId: null,
      action: 'DEMO_DATA_SEEDED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: new Date().toLocaleString(),
      changes: [`Generated ${generatedExpenses.length} sample expenses and ${generatedIncomes.length} salary entries across 6 months`],
      reason: 'Sample dataset generated by Administrator'
    };

    const nextLogs = [auditEntry, ...auditLogs];
    setExpenses(nextExpenses);
    setIncomes(nextIncomes);
    setMonthlyBudgets(nextMonthlyBudgets);
    setAuditLogs(nextLogs);

    await Promise.all([
      storageService.saveExpenses(nextExpenses),
      storageService.saveIncomes(nextIncomes),
      storageService.saveMonthlyBudgets(nextMonthlyBudgets),
      storageService.saveAuditLogs(nextLogs)
    ]);
    return generatedExpenses.length;
  };

  const handleRestoreBackup = async (backupData, sourceFileName) => {
    if (!currentUser || currentUser.role !== 'admin') return;

    const restoredExpenses = Array.isArray(backupData.expenses) ? backupData.expenses : [];
    const restoredIncomes = Array.isArray(backupData.incomes) ? backupData.incomes : [];
    const restoredCategories = Array.isArray(backupData.categories) && backupData.categories.length > 0
      ? backupData.categories
      : DEFAULT_CATEGORIES;
    const restoredIncomeSources = Array.isArray(backupData.incomeSources) && backupData.incomeSources.length > 0
      ? backupData.incomeSources
      : DEFAULT_INCOME_SOURCES;
    const restoredMonthlyBudgets = backupData.monthlyBudgets || {};
    const restoredRecurring = Array.isArray(backupData.recurringTemplates)
      ? backupData.recurringTemplates
      : [];
    const restoredUsers = Array.isArray(backupData.users) && backupData.users.length > 0
      ? backupData.users.map((u) => ({
          ...u,
          failedAttempts: u.failedAttempts || 0,
          isLocked: Boolean(u.isLocked)
        }))
      : users;
    const priorLogs = Array.isArray(backupData.auditLogs) ? backupData.auditLogs : [];

    const restoreLog = {
      id: Date.now(),
      expenseId: null,
      action: 'BACKUP_RESTORED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: new Date().toLocaleString(),
      changes: [`Restored data from "${sourceFileName}" (${restoredExpenses.length} expenses, ${restoredIncomes.length} incomes)`],
      reason: 'Full JSON backup restoration by Administrator'
    };

    const nextLogs = [restoreLog, ...priorLogs];
    await storageService.restoreFullSnapshot({
      expenses: restoredExpenses,
      incomes: restoredIncomes,
      categories: restoredCategories,
      incomeSources: restoredIncomeSources,
      monthlyBudgets: restoredMonthlyBudgets,
      users: restoredUsers,
      recurringTemplates: restoredRecurring,
      auditLogs: nextLogs
    });

    setExpenses(restoredExpenses);
    setIncomes(restoredIncomes);
    setCategories(restoredCategories);
    setIncomeSources(restoredIncomeSources);
    setMonthlyBudgets(restoredMonthlyBudgets);
    setRecurringTemplates(restoredRecurring);
    setUsers(restoredUsers);
    setAuditLogs(nextLogs);
  };
    const handleFactoryReset = async () => {
    if (!currentUser || currentUser.role !== 'admin') return;

    const currentMonthKey = window.AppConfig.getCurrentMonthKey();
    const freshBudgetsMap = {};
    DEFAULT_CATEGORIES.forEach((c) => { freshBudgetsMap[c.name] = c.budget; });
    const freshMonthlyBudgets = { [currentMonthKey]: freshBudgetsMap };

    // Keep current admin's PIN if customized, reset other accounts to defaults
    const freshUsers = DEFAULT_USERS.map((defUser) =>
      defUser.id === currentUser.id
        ? { ...defUser, pin: currentUser.pin, failedAttempts: 0, isLocked: false }
        : { ...defUser, failedAttempts: 0, isLocked: false }
    );

    const resetAuditLog = [
      {
        id: Date.now(),
        expenseId: null,
        action: 'DATABASE_FACTORY_RESET',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: ['Wiped all expenses, incomes, custom categories, recurring templates, and historical budgets to clean defaults'],
        reason: 'Factory reset executed by Administrator'
      }
    ];

    await storageService.restoreFullSnapshot({
      expenses: [],
      incomes: [],
      categories: DEFAULT_CATEGORIES,
      incomeSources: DEFAULT_INCOME_SOURCES,
      monthlyBudgets: freshMonthlyBudgets,
      users: freshUsers,
      recurringTemplates: [],
      auditLogs: resetAuditLog
    });

    setExpenses([]);
    setIncomes([]);
    setCategories(DEFAULT_CATEGORIES);
    setIncomeSources(DEFAULT_INCOME_SOURCES);
    setMonthlyBudgets(freshMonthlyBudgets);
    setRecurringTemplates([]);
    setUsers(freshUsers);
    setAuditLogs(resetAuditLog);
    setActiveCycle(currentMonthKey);
    setActiveView('dashboard');
  };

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

  const handleUnlockUser = async (targetUserId) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const target = users.find((u) => u.id === targetUserId);
    if (!target) return;

    const updatedUsers = users.map((u) =>
      u.id === targetUserId ? { ...u, failedAttempts: 0, isLocked: false } : u
    );
    setUsers(updatedUsers);
    await storageService.saveUsers(updatedUsers);

    const unlockLog = {
      id: Date.now(),
      expenseId: null,
      action: 'ACCOUNT_UNLOCKED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: new Date().toLocaleString(),
      changes: [`Unlocked account "${target.name}" (@${target.username}) and reset failed attempts`],
      reason: 'Account unlocked by Administrator'
    };
    const nextLogs = [unlockLog, ...auditLogs];
    setAuditLogs(nextLogs);
    await storageService.saveAuditLogs(nextLogs);
  };

  const handleCreateUser = async (newUser) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const auditEntry = {
      id: Date.now(),
      expenseId: null,
      action: 'USER_CREATED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: new Date().toLocaleString(),
      changes: [`Created account "${newUser.name}" (@${newUser.username}) | Role: ${newUser.role.toUpperCase()} | Can Delete: ${newUser.permissions.canDelete ? 'YES' : 'NO'}`],
      reason: 'User provisioning by Administrator'
    };
    const nextUsers = [...users, newUser];
    const nextLogs = [auditEntry, ...auditLogs];
    setUsers(nextUsers);
    setAuditLogs(nextLogs);
    await Promise.all([storageService.saveUsers(nextUsers), storageService.saveAuditLogs(nextLogs)]);
  };

  const handleToggleUserDeletePerm = async (targetUserId) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    let toggledUser = null;
    const updatedUsers = users.map((u) => {
      if (u.id === targetUserId && u.role !== 'admin') {
        toggledUser = { ...u, permissions: { ...u.permissions, canDelete: !u.permissions.canDelete } };
        return toggledUser;
      }
      return u;
    });

    if (toggledUser) {
      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'PERMISSION_CHANGED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: new Date().toLocaleString(),
        changes: [`Updated "${toggledUser.name}" (@${toggledUser.username}): Can Delete Expenses = ${toggledUser.permissions.canDelete ? 'ENABLED' : 'DISABLED'}`],
        reason: 'Permission updated by Administrator'
      };
      const nextLogs = [auditEntry, ...auditLogs];
      setUsers(updatedUsers);
      setAuditLogs(nextLogs);
      await Promise.all([storageService.saveUsers(updatedUsers), storageService.saveAuditLogs(nextLogs)]);
    }
  };

  const handleDeleteUser = async (targetUserId) => {
    if (!currentUser || currentUser.role !== 'admin' || targetUserId === currentUser.id || targetUserId === 'u1') return;
    const target = users.find((u) => u.id === targetUserId);
    if (!target) return;

    const auditEntry = {
      id: Date.now(),
      expenseId: null,
      action: 'USER_REMOVED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: new Date().toLocaleString(),
      changes: [`Removed user account "${target.name}" (@${target.username})`],
      reason: 'User removed by Administrator'
    };
    const nextUsers = users.filter((u) => u.id !== targetUserId);
    const nextLogs = [auditEntry, ...auditLogs];
    setUsers(nextUsers);
    setAuditLogs(nextLogs);
    await Promise.all([storageService.saveUsers(nextUsers), storageService.saveAuditLogs(nextLogs)]);
  };

  const handleUpdateUserPin = async (targetUserId, newPin) => {
    const updatedUsers = users.map((u) =>
      u.id === targetUserId ? { ...u, pin: newPin, failedAttempts: 0, isLocked: false } : u
    );
    setUsers(updatedUsers);
    await storageService.saveUsers(updatedUsers);

    if (currentUser && currentUser.id === targetUserId) {
      const updatedActive = { ...currentUser, pin: newPin, failedAttempts: 0, isLocked: false };
      setCurrentUser(updatedActive);
      storageService.saveActiveSession(updatedActive);
    }
  };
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

  const totalSpent = useMemo(() => cycleExpenses.reduce((sum, item) => sum + item.amount, 0), [cycleExpenses]);
  const totalIncome = useMemo(() => cycleIncomes.reduce((sum, item) => sum + item.amount, 0), [cycleIncomes]);
  const totalBudget = useMemo(() => Object.values(currentCycleBudgets).reduce((sum, val) => sum + val, 0), [currentCycleBudgets]);
  const remainingBudget = totalBudget - totalSpent;
  const netCashFlow = totalIncome - totalSpent;

  if (isLoadingData) {
    return e('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', color: 'var(--text-muted)', fontWeight: '600' }
    }, 'Loading workspace data...');
  }

  if (!currentUser) {
    return e(LoginModal, { users, onFailedAttempt: handleFailedLoginAttempt, onLogin: handleLogin });
  }

  const visibleLogs = selectedExpenseHistoryId
    ? auditLogs.filter((log) => log.expenseId === selectedExpenseHistoryId)
    : auditLogs;

    const renderActiveView = () => {
    if (activeView === 'comparison') {
      return e(MonthComparisonView, { availableCycles, activeCycle, expenses, monthlyBudgets, categories, onBackToDashboard: () => setActiveView('dashboard') });
    }
    if (activeView === 'annual') {
      return e(AnnualReportView, { availableCycles, activeCycle, expenses, incomes, monthlyBudgets, categories, onBackToDashboard: () => setActiveView('dashboard') });
    }
    if (activeView === 'print') {
      return e(PrintReportView, { activeCycle, expenses: cycleExpenses, incomes: cycleIncomes, budgets: currentCycleBudgets, categories, currentUser, onBackToDashboard: () => setActiveView('dashboard') });
    }
    return e(React.Fragment, null,
      e(BudgetAlerts, { activeCycle, expenses: cycleExpenses, categories, budgets: currentCycleBudgets }),
      e(KpiCards, { totalIncome, totalBudget, totalSpent, remainingBudget, netCashFlow }),
      e(IncomeSection, {
        currentUser,
        activeCycle,
        incomes: cycleIncomes,
        incomeSources,
        onAddIncome: handleAddIncome,
        onDeleteIncome: handleDeleteIncome,
        onAddIncomeSource: handleAddIncomeSource,
        onRenameIncomeSource: handleRenameIncomeSource,
        onDeleteIncomeSource: handleDeleteIncomeSource
      }),
      e(DonutChart, { expenses: cycleExpenses, totalSpent, categories }),
      e(BudgetSection, { activeCycle, expenses: cycleExpenses, categories, budgets: currentCycleBudgets, currentUser, onUpdateBudget: handleUpdateBudget, onAddCategory: handleAddCategory, onDeleteCategory: handleDeleteCategory }),
      e(ExpenseForm, { currentUser, activeCycle, categories, onAddExpense: handleAddExpense }),
      e(ExpenseTable, {
        activeCycle,
        expenses: cycleExpenses,
        categories,
        currentUser,
        onStartEdit: (item) => setEditingExpense(item),
        onDeleteExpense: handleDeleteExpense,
        onViewItemHistory: (expenseId) => { setSelectedExpenseHistoryId(expenseId); setIsAuditModalOpen(true); }
      })
    );
  };

  return e('div', { className: 'app-shell' },
    e(Sidebar, {
      currentUser,
      activeView,
      onSelectView: setActiveView,
      lockedUsersCount,
      recurringCount: activeRecurringCount,
      auditCount: auditLogs.length,
      isMobileOpen: isMobileMenuOpen,
      onCloseMobile: () => setIsMobileMenuOpen(false),
      onOpenNewCycle: () => setIsNewCycleOpen(true),
      onOpenRecurring: () => setIsRecurringOpen(true),
      onOpenAuditLog: () => { setSelectedExpenseHistoryId(null); setIsAuditModalOpen(true); },
      onOpenBackup: () => setIsBackupModalOpen(true),
      onOpenChangePin: () => setIsChangePinOpen(true),
      onOpenManageUsers: () => setIsManageUsersOpen(true)
    }),

    e('main', { className: 'main-area' },
      e('div', { className: 'container' },
        e(Header, {
          currentUser,
          theme,
          onToggleTheme: handleToggleTheme,
          availableCycles,
          activeCycle,
          onSelectCycle: setActiveCycle,
          onOpenMobileMenu: () => setIsMobileMenuOpen(true),
          onLogout: handleLogout
        }),
        renderActiveView()
      )
    ),

    editingExpense ? e(EditExpenseModal, { expense: editingExpense, categories, onSave: handleSaveEditedExpense, onClose: () => setEditingExpense(null) }) : null,
    isAuditModalOpen ? e(AuditLogModal, { auditLogs: visibleLogs, onClose: () => { setIsAuditModalOpen(false); setSelectedExpenseHistoryId(null); } }) : null,
    isBackupModalOpen ? e(BackupModal, {
      currentUser,
      expenses,
      incomes,
      monthlyBudgets,
      categories,
      incomeSources,
      users,
      recurringTemplates,
      auditLogs,
      onRestoreBackup: handleRestoreBackup,
      onSeedDemoData: handleSeedDemoData,
      onFactoryReset: handleFactoryReset,
      onClose: () => setIsBackupModalOpen(false)
    }) : null,

    isChangePinOpen ? e(ChangePinModal, { currentUser, users, onUpdateUserPin: handleUpdateUserPin, onClose: () => setIsChangePinOpen(false) }) : null,
    isManageUsersOpen && currentUser.role === 'admin' ? e(ManageUsersModal, { currentUser, users, onCreateUser: handleCreateUser, onToggleUserDeletePerm: handleToggleUserDeletePerm, onUnlockUser: handleUnlockUser, onDeleteUser: handleDeleteUser, onClose: () => setIsManageUsersOpen(false) }) : null,
    isNewCycleOpen ? e(NewCycleModal, { activeCycle, availableCycles, categories, currentCycleBudgets, recurringTemplates, onStartNewCycle: handleStartNewCycle, onClose: () => setIsNewCycleOpen(false) }) : null,
    isRecurringOpen ? e(RecurringModal, { currentUser, activeCycle, categories, recurringTemplates, cycleExpenses, onAddTemplate: handleAddRecurringTemplate, onToggleTemplateActive: handleToggleRecurringActive, onDeleteTemplate: handleDeleteRecurringTemplate, onApplyToActiveCycle: handleApplyRecurringToCycle, onClose: () => setIsRecurringOpen(false) }) : null
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(e(App));
