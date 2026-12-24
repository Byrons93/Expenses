(function () {
  const {
    DEFAULT_CATEGORIES,
    DEFAULT_INCOME_SOURCES,
    USERS: DEFAULT_USERS,
    getCurrentMonthKey
  } = window.AppConfig;

  const STORAGE_KEYS = {
    THEME: 'tracker_theme',
    USERS: 'tracker_users',
    ACTIVE_USER: 'tracker_active_user',
    CATEGORIES: 'tracker_categories',
    INCOME_SOURCES: 'tracker_income_sources',
    ACTIVE_CYCLE: 'tracker_active_cycle',
    MONTHLY_BUDGETS: 'tracker_monthly_budgets',
    LEGACY_BUDGETS: 'tracker_budgets',
    EXPENSES: 'tracker_expenses',
    INCOMES: 'tracker_incomes',
    RECURRING: 'tracker_recurring_templates',
    AUDIT_LOGS: 'tracker_audit_logs'
  };

  const storageService = {
    getTheme() { return localStorage.getItem(STORAGE_KEYS.THEME) || 'light'; },
    saveTheme(theme) { localStorage.setItem(STORAGE_KEYS.THEME, theme); },

    getActiveSession() {
      const saved = sessionStorage.getItem(STORAGE_KEYS.ACTIVE_USER);
      return saved ? JSON.parse(saved) : null;
    },
    saveActiveSession(user) { sessionStorage.setItem(STORAGE_KEYS.ACTIVE_USER, JSON.stringify(user)); },
    clearActiveSession() { sessionStorage.removeItem(STORAGE_KEYS.ACTIVE_USER); },

    async getUsers() {
      const saved = localStorage.getItem(STORAGE_KEYS.USERS);
      const parsed = saved ? JSON.parse(saved) : DEFAULT_USERS;
      return parsed.map((u) => ({
        ...u,
        failedAttempts: u.failedAttempts || 0,
        isLocked: Boolean(u.isLocked)
      }));
    },
    async saveUsers(users) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      return users;
    },

    async getCategories() {
      const saved = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
    },
    async saveCategories(categories) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
      return categories;
    },

    async getIncomeSources() {
      const saved = localStorage.getItem(STORAGE_KEYS.INCOME_SOURCES);
      return saved ? JSON.parse(saved) : DEFAULT_INCOME_SOURCES;
    },
    async saveIncomeSources(sources) {
      localStorage.setItem(STORAGE_KEYS.INCOME_SOURCES, JSON.stringify(sources));
      return sources;
    },

    getActiveCycle() { return localStorage.getItem(STORAGE_KEYS.ACTIVE_CYCLE) || getCurrentMonthKey(); },
    saveActiveCycle(cycleKey) { localStorage.setItem(STORAGE_KEYS.ACTIVE_CYCLE, cycleKey); },

    async getMonthlyBudgets() {
      const savedMonthly = localStorage.getItem(STORAGE_KEYS.MONTHLY_BUDGETS);
      if (savedMonthly) return JSON.parse(savedMonthly);

      const legacyBudgets = localStorage.getItem(STORAGE_KEYS.LEGACY_BUDGETS);
      const initialCycle = getCurrentMonthKey();
      if (legacyBudgets) return { [initialCycle]: JSON.parse(legacyBudgets) };

      const defaultMap = {};
      DEFAULT_CATEGORIES.forEach((c) => { defaultMap[c.name] = c.budget; });
      return { [initialCycle]: defaultMap };
    },
    async saveMonthlyBudgets(monthlyBudgets) {
      localStorage.setItem(STORAGE_KEYS.MONTHLY_BUDGETS, JSON.stringify(monthlyBudgets));
      return monthlyBudgets;
    },

    async getExpenses() {
      const saved = localStorage.getItem(STORAGE_KEYS.EXPENSES);
      return saved ? JSON.parse(saved) : [];
    },
    async saveExpenses(expenses) {
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
      return expenses;
    },

    async getIncomes() {
      const saved = localStorage.getItem(STORAGE_KEYS.INCOMES);
      return saved ? JSON.parse(saved) : [];
    },
    async saveIncomes(incomes) {
      localStorage.setItem(STORAGE_KEYS.INCOMES, JSON.stringify(incomes));
      return incomes;
    },

    async getRecurringTemplates() {
      const saved = localStorage.getItem(STORAGE_KEYS.RECURRING);
      return saved ? JSON.parse(saved) : [];
    },
    async saveRecurringTemplates(templates) {
      localStorage.setItem(STORAGE_KEYS.RECURRING, JSON.stringify(templates));
      return templates;
    },

    async getAuditLogs() {
      const saved = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      return saved ? JSON.parse(saved) : [];
    },
    async saveAuditLogs(auditLogs) {
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(auditLogs));
      return auditLogs;
    },

    async loadAllInitialData() {
      const [users, categories, incomeSources, monthlyBudgets, expenses, incomes, recurringTemplates, auditLogs] =
        await Promise.all([
          this.getUsers(),
          this.getCategories(),
          this.getIncomeSources(),
          this.getMonthlyBudgets(),
          this.getExpenses(),
          this.getIncomes(),
          this.getRecurringTemplates(),
          this.getAuditLogs()
        ]);

      return { users, categories, incomeSources, monthlyBudgets, expenses, incomes, recurringTemplates, auditLogs };
    },

    async restoreFullSnapshot(snapshot) {
      await Promise.all([
        this.saveExpenses(snapshot.expenses),
        this.saveIncomes(snapshot.incomes || []),
        this.saveCategories(snapshot.categories),
        this.saveIncomeSources(snapshot.incomeSources || DEFAULT_INCOME_SOURCES),
        this.saveMonthlyBudgets(snapshot.monthlyBudgets),
        this.saveUsers(snapshot.users),
        this.saveRecurringTemplates(snapshot.recurringTemplates || []),
        this.saveAuditLogs(snapshot.auditLogs)
      ]);
      return true;
    }
  };

  window.AppServices = window.AppServices || {};
  window.AppServices.storageService = storageService;
})();
