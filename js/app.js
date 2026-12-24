const { useState, useEffect, useMemo, createElement: e } = React;
const {
  DEFAULT_CATEGORIES,
  EXTRA_COLORS,
  USERS: DEFAULT_USERS,
  getCurrentMonthKey,
  formatMonthLabel
} = window.AppConfig;
const {
  LoginModal,
  Header,
  KpiCards,
  DonutChart,
  BudgetSection,
  ExpenseForm,
  ExpenseTable,
  EditExpenseModal,
  AuditLogModal,
  ChangePinModal,
  ManageUsersModal,
  NewCycleModal
} = window.AppComponents;

function App() {
  // Theme state
  const [theme, setTheme] = useState(() => localStorage.getItem('tracker_theme') || 'light');

  // Users state
  const [users, setUsers] = useState(() => {
    const savedUsers = localStorage.getItem('tracker_users');
    return savedUsers ? JSON.parse(savedUsers) : DEFAULT_USERS;
  });

  // Active user session
  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser = sessionStorage.getItem('tracker_active_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  // Dynamic Categories list (default + custom categories added by Admin)
  const [categories, setCategories] = useState(() => {
    const savedCats = localStorage.getItem('tracker_categories');
    return savedCats ? JSON.parse(savedCats) : DEFAULT_CATEGORIES;
  });

  // Active Monthly Cycle key (YYYY-MM)
  const [activeCycle, setActiveCycle] = useState(() => {
    return localStorage.getItem('tracker_active_cycle') || getCurrentMonthKey();
  });

  // Per-month budgets dictionary: { "2026-12": { Food: 400, ... }, "2027-01": { Food: 450, ... } }
  const [monthlyBudgets, setMonthlyBudgets] = useState(() => {
    const savedMonthly = localStorage.getItem('tracker_monthly_budgets');
    if (savedMonthly) return JSON.parse(savedMonthly);

    // Migrate legacy single-month budgets if present
    const legacyBudgets = localStorage.getItem('tracker_budgets');
    const initialCycle = getCurrentMonthKey();
    if (legacyBudgets) {
      return { [initialCycle]: JSON.parse(legacyBudgets) };
    }

    const defaultMap = {};
    DEFAULT_CATEGORIES.forEach((c) => { defaultMap[c.name] = c.budget; });
    return { [initialCycle]: defaultMap };
  });

  // All expenses across all months
  const [expenses, setExpenses] = useState(() => {
    const saved = localStorage.getItem('tracker_expenses');
    return saved ? JSON.parse(saved) : [];
  });

  // Audit logs
  const [auditLogs, setAuditLogs] = useState(() => {
    const saved = localStorage.getItem('tracker_audit_logs');
    return saved ? JSON.parse(saved) : [];
  });

  // Modals state
  const [editingExpense, setEditingExpense] = useState(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isChangePinOpen, setIsChangePinOpen] = useState(false);
  const [isManageUsersOpen, setIsManageUsersOpen] = useState(false);
  const [isNewCycleOpen, setIsNewCycleOpen] = useState(false);
  const [selectedExpenseHistoryId, setSelectedExpenseHistoryId] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('tracker_theme', theme);
  }, [theme]);

  useEffect(() => { localStorage.setItem('tracker_users', JSON.stringify(users)); }, [users]);
  useEffect(() => { localStorage.setItem('tracker_categories', JSON.stringify(categories)); }, [categories]);
  useEffect(() => { localStorage.setItem('tracker_active_cycle', activeCycle); }, [activeCycle]);
  useEffect(() => { localStorage.setItem('tracker_monthly_budgets', JSON.stringify(monthlyBudgets)); }, [monthlyBudgets]);
  useEffect(() => { localStorage.setItem('tracker_expenses', JSON.stringify(expenses)); }, [expenses]);
  useEffect(() => { localStorage.setItem('tracker_audit_logs', JSON.stringify(auditLogs)); }, [auditLogs]);

  // All available cycles sorted newest first (includes cycles from budgets and expenses)
  const availableCycles = useMemo(() => {
    const cycleSet = new Set([activeCycle, ...Object.keys(monthlyBudgets)]);
    expenses.forEach((exp) => {
      if (exp.date && exp.date.length >= 7) {
        cycleSet.add(exp.date.slice(0, 7));
      }
    });
    return Array.from(cycleSet).sort((a, b) => b.localeCompare(a));
  }, [activeCycle, monthlyBudgets, expenses]);

  // Budgets for the currently selected cycle (falls back to category default budgets)
  const currentCycleBudgets = useMemo(() => {
    const storedForCycle = monthlyBudgets[activeCycle] || {};
    const resolved = {};
    categories.forEach((catObj) => {
      resolved[catObj.name] =
        storedForCycle[catObj.name] !== undefined ? storedForCycle[catObj.name] : catObj.budget;
    });
    return resolved;
  }, [monthlyBudgets, activeCycle, categories]);

  // Expenses belonging strictly to the active monthly cycle
  const cycleExpenses = useMemo(() => {
    return expenses.filter((exp) => exp.date && exp.date.startsWith(activeCycle));
  }, [expenses, activeCycle]);

  const handleToggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const handleLogin = (user) => {
    setCurrentUser(user);
    sessionStorage.setItem('tracker_active_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    sessionStorage.removeItem('tracker_active_user');
  };

  // Start a new monthly cycle with custom budgets
  const handleStartNewCycle = (targetMonthKey, newBudgetsMap) => {
    setMonthlyBudgets((prev) => ({
      ...prev,
      [targetMonthKey]: newBudgetsMap
    }));
    setActiveCycle(targetMonthKey);
    setIsNewCycleOpen(false);

    const now = new Date().toLocaleString();
    const totalNewBudget = Object.values(newBudgetsMap).reduce((s, v) => s + v, 0);
    const auditEntry = {
      id: Date.now(),
      expenseId: null,
      action: 'NEW_CYCLE',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: now,
      changes: [
        `Initialized monthly cycle "${formatMonthLabel(targetMonthKey)}" with total budget $${totalNewBudget.toFixed(2)}`
      ],
      reason: 'Monthly cycle setup'
    };
    setAuditLogs([auditEntry, ...auditLogs]);
  };

  // Add a new custom category (Admin only)
  const handleAddCategory = (categoryName, defaultBudget) => {
    if (!currentUser || !currentUser.permissions.canEditBudgets) return;

    const assignedColor = EXTRA_COLORS[categories.length % EXTRA_COLORS.length];
    const newCatObj = {
      name: categoryName,
      budget: defaultBudget,
      color: assignedColor
    };

    setCategories([...categories, newCatObj]);
    setMonthlyBudgets((prev) => ({
      ...prev,
      [activeCycle]: {
        ...(prev[activeCycle] || currentCycleBudgets),
        [categoryName]: defaultBudget
      }
    }));

    const now = new Date().toLocaleString();
    const auditEntry = {
      id: Date.now(),
      expenseId: null,
      action: 'CATEGORY_ADDED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: now,
      changes: [`Added category "${categoryName}" with default budget $${defaultBudget.toFixed(2)}`],
      reason: 'Category configuration'
    };
    setAuditLogs([auditEntry, ...auditLogs]);
  };

  // Remove a category (Admin only)
  const handleDeleteCategory = (categoryName) => {
    if (!currentUser || !currentUser.permissions.canEditBudgets) return;
    if (categories.length <= 1) return;

    setCategories(categories.filter((c) => c.name !== categoryName));

    const now = new Date().toLocaleString();
    const auditEntry = {
      id: Date.now(),
      expenseId: null,
      action: 'CATEGORY_REMOVED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: now,
      changes: [`Removed category "${categoryName}" from active list`],
      reason: 'Category configuration'
    };
    setAuditLogs([auditEntry, ...auditLogs]);
  };

  // Update budget limit for a category inside the active monthly cycle
  const handleUpdateBudget = (categoryName, newValue) => {
    if (!currentUser.permissions.canEditBudgets) return;
    const safeVal = Math.max(0, Number(newValue));

    setMonthlyBudgets((prev) => ({
      ...prev,
      [activeCycle]: {
        ...(prev[activeCycle] || currentCycleBudgets),
        [categoryName]: safeVal
      }
    }));
  };

  // User Management handlers (Admin only)
  const handleCreateUser = (newUser) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const now = new Date().toLocaleString();
    const auditEntry = {
      id: Date.now(),
      expenseId: null,
      action: 'USER_CREATED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: now,
      changes: [
        `Created account "${newUser.name}" (@${newUser.username}) | Role: ${newUser.role.toUpperCase()} | Can Delete: ${newUser.permissions.canDelete ? 'YES' : 'NO'}`
      ],
      reason: 'User provisioning by Administrator'
    };
    setUsers([...users, newUser]);
    setAuditLogs([auditEntry, ...auditLogs]);
  };

  const handleToggleUserDeletePerm = (targetUserId) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    let toggledUser = null;
    const updatedUsers = users.map((u) => {
      if (u.id === targetUserId && u.role !== 'admin') {
        toggledUser = {
          ...u,
          permissions: { ...u.permissions, canDelete: !u.permissions.canDelete }
        };
        return toggledUser;
      }
      return u;
    });

    if (toggledUser) {
      const now = new Date().toLocaleString();
      const auditEntry = {
        id: Date.now(),
        expenseId: null,
        action: 'PERMISSION_CHANGED',
        userName: currentUser.name,
        userRole: currentUser.role,
        timestamp: now,
        changes: [
          `Updated "${toggledUser.name}" (@${toggledUser.username}): Can Delete Expenses = ${toggledUser.permissions.canDelete ? 'ENABLED' : 'DISABLED'}`
        ],
        reason: 'Permission updated by Administrator'
      };
      setUsers(updatedUsers);
      setAuditLogs([auditEntry, ...auditLogs]);
    }
  };

  const handleDeleteUser = (targetUserId) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (targetUserId === currentUser.id || targetUserId === 'u1') return;
    const target = users.find((u) => u.id === targetUserId);
    if (!target) return;

    const now = new Date().toLocaleString();
    const auditEntry = {
      id: Date.now(),
      expenseId: null,
      action: 'USER_REMOVED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: now,
      changes: [`Removed user account "${target.name}" (@${target.username})`],
      reason: 'User removed by Administrator'
    };
    setUsers(users.filter((u) => u.id !== targetUserId));
    setAuditLogs([auditEntry, ...auditLogs]);
  };

  const handleUpdateUserPin = (targetUserId, newPin) => {
    const updatedUsers = users.map((u) => (u.id === targetUserId ? { ...u, pin: newPin } : u));
    setUsers(updatedUsers);
    if (currentUser && currentUser.id === targetUserId) {
      const updatedActive = { ...currentUser, pin: newPin };
      setCurrentUser(updatedActive);
      sessionStorage.setItem('tracker_active_user', JSON.stringify(updatedActive));
    }
  };

  const handleAddExpense = (newExpense) => {
    setExpenses([newExpense, ...expenses]);
    // Automatically switch to the expense's month cycle if different
    if (newExpense.date && newExpense.date.length >= 7) {
      const expMonth = newExpense.date.slice(0, 7);
      if (expMonth !== activeCycle) {
        setActiveCycle(expMonth);
      }
    }
  };

  const handleSaveEditedExpense = (original, updatedFields, reason) => {
    if (!currentUser.permissions.canEdit) return;

    const changes = [];
    if (original.description !== updatedFields.description) {
      changes.push(`Description: "${original.description}" -> "${updatedFields.description}"`);
    }
    if (original.amount !== updatedFields.amount) {
      changes.push(`Amount: $${original.amount.toFixed(2)} -> $${updatedFields.amount.toFixed(2)}`);
    }
    if (original.category !== updatedFields.category) {
      changes.push(`Category: ${original.category} -> ${updatedFields.category}`);
    }
    if (original.date !== updatedFields.date) {
      changes.push(`Date: ${original.date} -> ${updatedFields.date}`);
    }

    if (changes.length === 0) {
      setEditingExpense(null);
      return;
    }

    const now = new Date().toLocaleString();
    const updatedExpense = {
      ...original,
      ...updatedFields,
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

    setExpenses(expenses.map((item) => (item.id === original.id ? updatedExpense : item)));
    setAuditLogs([newLogEntry, ...auditLogs]);
    setEditingExpense(null);
  };

  const handleDeleteExpense = (expenseToDelete) => {
    if (!currentUser || !currentUser.permissions.canDelete) {
      alert('Access Denied: You do not have permission to delete expenses.');
      return;
    }

    const now = new Date().toLocaleString();
    const deleteLogEntry = {
      id: Date.now(),
      expenseId: expenseToDelete.id,
      action: 'DELETED',
      userName: currentUser.name,
      userRole: currentUser.role,
      timestamp: now,
      changes: [
        `Removed "${expenseToDelete.description}" ($${expenseToDelete.amount.toFixed(2)} - ${expenseToDelete.category})`
      ],
      reason: `Deleted by ${currentUser.name}`
    };

    setExpenses(expenses.filter((item) => item.id !== expenseToDelete.id));
    setAuditLogs([deleteLogEntry, ...auditLogs]);
  };

  const totalSpent = useMemo(
    () => cycleExpenses.reduce((sum, item) => sum + item.amount, 0),
    [cycleExpenses]
  );

  const totalBudget = useMemo(
    () => Object.values(currentCycleBudgets).reduce((sum, val) => sum + val, 0),
    [currentCycleBudgets]
  );

  const remainingBudget = totalBudget - totalSpent;

  if (!currentUser) {
    return e(LoginModal, { users, onLogin: handleLogin });
  }

  const visibleLogs = selectedExpenseHistoryId
    ? auditLogs.filter((log) => log.expenseId === selectedExpenseHistoryId)
    : auditLogs;

  return e('div', { className: 'container' },
    e(Header, {
      currentUser,
      theme,
      onToggleTheme: handleToggleTheme,
      availableCycles,
      activeCycle,
      onSelectCycle: setActiveCycle,
      onOpenNewCycle: () => setIsNewCycleOpen(true),
      auditCount: auditLogs.length,
      onOpenAuditLog: () => {
        setSelectedExpenseHistoryId(null);
        setIsAuditModalOpen(true);
      },
      onOpenChangePin: () => setIsChangePinOpen(true),
      onOpenManageUsers: () => setIsManageUsersOpen(true),
      onLogout: handleLogout
    }),
    e(KpiCards, { totalBudget, totalSpent, remainingBudget }),
    e(DonutChart, {
      expenses: cycleExpenses,
      totalSpent,
      categories
    }),
    e(BudgetSection, {
      activeCycle,
      expenses: cycleExpenses,
      categories,
      budgets: currentCycleBudgets,
      currentUser,
      onUpdateBudget: handleUpdateBudget,
      onAddCategory: handleAddCategory,
      onDeleteCategory: handleDeleteCategory
    }),
    e(ExpenseForm, {
      currentUser,
      activeCycle,
      categories,
      onAddExpense: handleAddExpense
    }),
    e(ExpenseTable, {
      activeCycle,
      expenses: cycleExpenses,
      categories,
      currentUser,
      onStartEdit: (item) => setEditingExpense(item),
      onDeleteExpense: handleDeleteExpense,
      onViewItemHistory: (expenseId) => {
        setSelectedExpenseHistoryId(expenseId);
        setIsAuditModalOpen(true);
      }
    }),
    editingExpense
      ? e(EditExpenseModal, {
          expense: editingExpense,
          categories,
          onSave: handleSaveEditedExpense,
          onClose: () => setEditingExpense(null)
        })
      : null,
    isAuditModalOpen
      ? e(AuditLogModal, {
          auditLogs: visibleLogs,
          onClose: () => {
            setIsAuditModalOpen(false);
            setSelectedExpenseHistoryId(null);
          }
        })
      : null,
    isChangePinOpen
      ? e(ChangePinModal, {
          currentUser,
          users,
          onUpdateUserPin: handleUpdateUserPin,
          onClose: () => setIsChangePinOpen(false)
        })
      : null,
    isManageUsersOpen && currentUser.role === 'admin'
      ? e(ManageUsersModal, {
          currentUser,
          users,
          onCreateUser: handleCreateUser,
          onToggleUserDeletePerm: handleToggleUserDeletePerm,
          onDeleteUser: handleDeleteUser,
          onClose: () => setIsManageUsersOpen(false)
        })
      : null,
    isNewCycleOpen
      ? e(NewCycleModal, {
          activeCycle,
          availableCycles,
          categories,
          currentCycleBudgets,
          currentUser,
          onStartNewCycle: handleStartNewCycle,
          onClose: () => setIsNewCycleOpen(false)
        })
      : null
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(e(App));