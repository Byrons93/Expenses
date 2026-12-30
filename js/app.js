const { createElement: e } = React;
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
const {
  useWorkspace,
  useReports,
  useAuth,
  useIncomes,
  useRecurring,
  useBackup,
  useBudgets,
  useUsers,
  useExpenses
} = window.AppHooks;

function App() {
  const workspace = useWorkspace();
  const {
    isLoadingData,
    loadError,
    theme,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    activeView,
    setActiveView,
    users,
    currentUser,
    categories,
    incomeSources,
    activeCycle,
    setActiveCycle,
    monthlyBudgets,
    expenses,
    incomes,
    recurringTemplates,
    auditLogs,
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
  } = workspace;

  const {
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
  } = useReports(workspace);

  const {
    handleLogin,
    handleLogout
  } = useAuth(workspace);

  const {
    handleAddIncomeSource,
    handleRenameIncomeSource,
    handleDeleteIncomeSource,
    handleAddIncome,
    handleDeleteIncome
  } = useIncomes(workspace);

  const {
    handleAddRecurringTemplate,
    handleToggleRecurringActive,
    handleDeleteRecurringTemplate,
    buildRecurringExpensesForCycle,
    handleApplyRecurringToCycle
  } = useRecurring(workspace);

  const {
    handleSeedDemoData,
    handleRestoreBackup,
    handleFactoryReset
  } = useBackup(workspace);

  const {
    handleStartNewCycle,
    handleAddCategory,
    handleDeleteCategory,
    handleUpdateBudget
  } = useBudgets({ ...workspace, currentCycleBudgets, buildRecurringExpensesForCycle });

  const {
    handleUnlockUser,
    handleCreateUser,
    handleUpdateUserProfile,
    handleToggleUserDeletePerm,
    handleDeleteUser,
    handleUpdateUserPin
  } = useUsers(workspace);

  const {
    handleAddExpense,
    handleSaveEditedExpense,
    handleDeleteExpense
  } = useExpenses(workspace);

  if (loadError) {
    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-card' },
        e('p', { role: 'alert', className: 'error-text' }, loadError),
        e('button', { className: 'btn btn-primary', onClick: handleLogout }, 'Sign Out')
      )
    );
  }

  if (isLoadingData) {
    return e('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', color: 'var(--text-muted)', fontWeight: '600' }
    }, 'Loading workspace data...');
  }

  if (!currentUser) {
    return e(LoginModal, { onLoginSuccess: handleLogin });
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
    isManageUsersOpen && currentUser.role === 'admin' ? e(ManageUsersModal, { currentUser, users, onCreateUser: handleCreateUser, onUpdateUserProfile: handleUpdateUserProfile, onToggleUserDeletePerm: handleToggleUserDeletePerm, onUnlockUser: handleUnlockUser, onDeleteUser: handleDeleteUser, onClose: () => setIsManageUsersOpen(false) }) : null,
    isNewCycleOpen ? e(NewCycleModal, { activeCycle, availableCycles, categories, currentCycleBudgets, recurringTemplates, onStartNewCycle: handleStartNewCycle, onClose: () => setIsNewCycleOpen(false) }) : null,
    isRecurringOpen ? e(RecurringModal, { currentUser, activeCycle, categories, recurringTemplates, cycleExpenses, onAddTemplate: handleAddRecurringTemplate, onToggleTemplateActive: handleToggleRecurringActive, onDeleteTemplate: handleDeleteRecurringTemplate, onApplyToActiveCycle: handleApplyRecurringToCycle, onClose: () => setIsRecurringOpen(false) }) : null
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(e(App));
