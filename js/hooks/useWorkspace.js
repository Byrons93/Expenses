(function () {
  const { useState, useEffect } = React;
  const { DEFAULT_CATEGORIES, DEFAULT_INCOME_SOURCES } = window.AppConfig;
  const { storageService } = window.AppServices;

  function useWorkspace() {
    const [loadedSessionKey, setLoadedSessionKey] = useState(null);
    const [loadError, setLoadError] = useState(null);
    const [theme, setTheme] = useState(() => storageService.getTheme());
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [activeView, setActiveView] = useState('dashboard');

    const [users, setUsers] = useState([]);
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
    // Load only the authenticated user's workspace, including restored sessions.
    const workspaceId = currentUser?.workspaceId || (currentUser ? 'ws_default' : null);
    const sessionKey = currentUser ? JSON.stringify([workspaceId, currentUser.id]) : null;
    const isLoadingData = Boolean(sessionKey && loadedSessionKey !== sessionKey && !loadError);

    const clearWorkspaceState = () => {
      setLoadedSessionKey(null);
      setLoadError(null);
      setUsers([]);
      setCategories(DEFAULT_CATEGORIES);
      setIncomeSources(DEFAULT_INCOME_SOURCES);
      setMonthlyBudgets({});
      setExpenses([]);
      setIncomes([]);
      setRecurringTemplates([]);
      setAuditLogs([]);
      setEditingExpense(null);
      setIsAuditModalOpen(false);
      setIsBackupModalOpen(false);
      setIsChangePinOpen(false);
      setIsManageUsersOpen(false);
      setIsNewCycleOpen(false);
      setIsRecurringOpen(false);
      setSelectedExpenseHistoryId(null);
    };

    useEffect(() => {
      if (!workspaceId || !sessionKey) return;
      let isMounted = true;
      setLoadError(null);
      storageService.loadAllInitialData(workspaceId).then((data) => {
        if (!isMounted) return;
        const member = data.users.find(user => user.id === currentUser.id);
        if (!member || member.isLocked) {
          throw new Error('The account is unavailable or locked. Please sign in again.');
        }
        // Refresh stale role/PIN/account data from the current workspace.
        storageService.saveActiveSession(member);
        setCurrentUser(member);
        setUsers(data.users);
        setCategories(data.categories);
        setIncomeSources(data.incomeSources || DEFAULT_INCOME_SOURCES);
        setMonthlyBudgets(data.monthlyBudgets);
        setExpenses(data.expenses);
        setIncomes(data.incomes || []);
        setRecurringTemplates(data.recurringTemplates || []);
        setAuditLogs(data.auditLogs);
        setLoadedSessionKey(sessionKey);
      }).catch((err) => {
        if (!isMounted) return;
        console.error('Workspace load failed:', err.message);
        setLoadError('Unable to load your workspace. Please sign out and try again.');
      });
      return () => { isMounted = false; };
    }, [workspaceId, sessionKey]);

    useEffect(() => {
      document.documentElement.setAttribute('data-theme', theme);
      storageService.saveTheme(theme);
    }, [theme]);

    useEffect(() => {
      storageService.saveActiveCycle(activeCycle);
    }, [activeCycle]);

    const handleToggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

    return {
      isLoadingData,
      loadError,
      clearWorkspaceState,
      theme,
      setTheme,
      isMobileMenuOpen,
      setIsMobileMenuOpen,
      activeView,
      setActiveView,
      users,
      setUsers,
      currentUser,
      setCurrentUser,
      categories,
      setCategories,
      incomeSources,
      setIncomeSources,
      activeCycle,
      setActiveCycle,
      monthlyBudgets,
      setMonthlyBudgets,
      expenses,
      setExpenses,
      incomes,
      setIncomes,
      recurringTemplates,
      setRecurringTemplates,
      auditLogs,
      setAuditLogs,
      editingExpense,
      setEditingExpense,
      isAuditModalOpen,
      setIsAuditModalOpen,
      isBackupModalOpen,
      setIsBackupModalOpen,
      isChangePinOpen,
      setIsChangePinOpen,
      isManageUsersOpen,
      setIsManageUsersOpen,
      isNewCycleOpen,
      setIsNewCycleOpen,
      isRecurringOpen,
      setIsRecurringOpen,
      selectedExpenseHistoryId,
      setSelectedExpenseHistoryId,
      handleToggleTheme
    };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useWorkspace = useWorkspace;
})();
