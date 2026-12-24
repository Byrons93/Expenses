const { useState, useEffect, useMemo, createElement: e } = React;
const { DEFAULT_BUDGETS, USERS: DEFAULT_USERS } = window.AppConfig;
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
  ManageUsersModal
} = window.AppComponents;

function App() {
  // Theme state ('light' or 'dark') persisted in localStorage
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('tracker_theme') || 'light';
  });

  // Users list persisted in localStorage
  const [users, setUsers] = useState(() => {
    const savedUsers = localStorage.getItem('tracker_users');
    return savedUsers ? JSON.parse(savedUsers) : DEFAULT_USERS;
  });

  // Active authenticated user
  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser = sessionStorage.getItem('tracker_active_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  // Expenses state
  const [expenses, setExpenses] = useState(() => {
    const saved = localStorage.getItem('tracker_expenses');
    return saved ? JSON.parse(saved) : [];
  });

  // Budgets state
  const [budgets, setBudgets] = useState(() => {
    const saved = localStorage.getItem('tracker_budgets');
    return saved ? JSON.parse(saved) : DEFAULT_BUDGETS;
  });

  // Modification & deletion audit logs
  const [auditLogs, setAuditLogs] = useState(() => {
    const saved = localStorage.getItem('tracker_audit_logs');
    return saved ? JSON.parse(saved) : [];
  });

  // Modals state
  const [editingExpense, setEditingExpense] = useState(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isChangePinOpen, setIsChangePinOpen] = useState(false);
  const [isManageUsersOpen, setIsManageUsersOpen] = useState(false);
  const [selectedExpenseHistoryId, setSelectedExpenseHistoryId] = useState(null);

  // Apply data-theme attribute to <html> root element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('tracker_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('tracker_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem('tracker_expenses', JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem('tracker_budgets', JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    localStorage.setItem('tracker_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleLogin = (user) => {
    setCurrentUser(user);
    sessionStorage.setItem('tracker_active_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    sessionStorage.removeItem('tracker_active_user');
  };

  // Admin-only: Create a new user with custom permissions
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

  // Admin-only: Toggle canDelete permission for an existing non-admin user
  const handleToggleUserDeletePerm = (targetUserId) => {
    if (!currentUser || currentUser.role !== 'admin') return;

    let toggledUser = null;
    const updatedUsers = users.map((u) => {
      if (u.id === targetUserId && u.role !== 'admin') {
        toggledUser = {
          ...u,
          permissions: {
            ...u.permissions,
            canDelete: !u.permissions.canDelete
          }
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

  // Admin-only: Remove a user account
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

  // Update PIN in users state
  const handleUpdateUserPin = (targetUserId, newPin) => {
    const updatedUsers = users.map((u) =>
      u.id === targetUserId ? { ...u, pin: newPin } : u
    );
    setUsers(updatedUsers);

    if (currentUser && currentUser.id === targetUserId) {
      const updatedActive = { ...currentUser, pin: newPin };
      setCurrentUser(updatedActive);
      sessionStorage.setItem('tracker_active_user', JSON.stringify(updatedActive));
    }
  };

  const handleAddExpense = (newExpense) => {
    setExpenses([newExpense, ...expenses]);
  };

  // Save edited expense and record exact field diffs in auditLogs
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

  // Permission check before deleting expenses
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

  const handleUpdateBudget = (category, newValue) => {
    if (!currentUser.permissions.canEditBudgets) return;
    setBudgets({
      ...budgets,
      [category]: Math.max(0, Number(newValue))
    });
  };

  const totalSpent = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses]
  );

  const totalBudget = useMemo(
    () => Object.values(budgets).reduce((sum, val) => sum + val, 0),
    [budgets]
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
    e(DonutChart, { expenses, totalSpent }),
    e(BudgetSection, {
      expenses,
      budgets,
      currentUser,
      onUpdateBudget: handleUpdateBudget
    }),
    e(ExpenseForm, {
      currentUser,
      onAddExpense: handleAddExpense
    }),
    e(ExpenseTable, {
      expenses,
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
      : null
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(e(App));