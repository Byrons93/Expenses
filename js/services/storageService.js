(function () {
  const {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    DEFAULT_CATEGORIES,
    DEFAULT_INCOME_SOURCES,
    USERS: DEFAULT_USERS,
    getCurrentMonthKey
  } = window.AppConfig;

  const isSupabaseConfigured =
    typeof window.supabase !== 'undefined' &&
    SUPABASE_URL &&
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('YOUR_PROJECT_ID') &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_ANON_KEY.includes('YOUR_ANON_PUBLIC_KEY');

  const sb = isSupabaseConfigured
    ? window.supabase.createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim())
    : null;

  const LOCAL_KEYS = {
    THEME: 'tracker_theme',
    ACTIVE_USER: 'tracker_active_user',
    ACTIVE_CYCLE: 'tracker_active_cycle'
  };

  const mapUserFromDb = (row) => ({
    id: row.id,
    username: row.username,
    pin: row.pin,
    name: row.name,
    role: row.role,
    failedAttempts: row.failed_attempts || 0,
    isLocked: Boolean(row.is_locked),
    permissions: {
      canCreate: true,
      canEdit: true,
      canDelete: Boolean(row.can_delete),
      canEditBudgets: Boolean(row.can_edit_budgets)
    }
  });

  const mapUserToDb = (u) => ({
    id: u.id,
    username: u.username,
    pin: u.pin,
    name: u.name,
    role: u.role,
    can_delete: Boolean(u.permissions && u.permissions.canDelete),
    can_edit_budgets: Boolean(u.permissions && u.permissions.canEditBudgets),
    failed_attempts: u.failedAttempts || 0,
    is_locked: Boolean(u.isLocked)
  });

  const mapExpenseFromDb = (row) => ({
    id: Number(row.id),
    recurringId: row.recurring_id || undefined,
    description: row.description,
    amount: Number(row.amount),
    category: row.category,
    date: row.expense_date,
    createdBy: row.created_by,
    updatedBy: row.updated_by || undefined,
    updatedAt: row.updated_at || undefined
  });

  const mapExpenseToDb = (e) => ({
    id: Number(e.id),
    recurring_id: e.recurringId || null,
    description: e.description,
    amount: Number(e.amount),
    category: e.category,
    expense_date: e.date,
    created_by: e.createdBy || 'System',
    updated_by: e.updatedBy || null,
    updated_at: e.updatedAt || null
  });

  const mapIncomeFromDb = (row) => ({
    id: row.id,
    source: row.source,
    description: row.description,
    amount: Number(row.amount),
    date: row.income_date,
    createdBy: row.created_by
  });

  const mapIncomeToDb = (i) => ({
    id: String(i.id),
    source: i.source,
    description: i.description,
    amount: Number(i.amount),
    income_date: i.date,
    created_by: i.createdBy || 'System'
  });

  const mapRecurringFromDb = (row) => ({
    id: row.id,
    description: row.description,
    amount: Number(row.amount),
    category: row.category,
    dayOfMonth: Number(row.day_of_month),
    isActive: Boolean(row.is_active),
    createdBy: row.created_by
  });

  const mapRecurringToDb = (r) => ({
    id: String(r.id),
    description: r.description,
    amount: Number(r.amount),
    category: r.category,
    day_of_month: Number(r.dayOfMonth),
    is_active: Boolean(r.isActive),
    created_by: r.createdBy || 'System'
  });

  const mapAuditFromDb = (row) => ({
    id: Number(row.id),
    expenseId: row.expense_id ? Number(row.expense_id) : null,
    action: row.action,
    userName: row.user_name,
    userRole: row.user_role,
    timestamp: row.timestamp,
    changes: Array.isArray(row.changes) ? row.changes : [],
    reason: row.reason || ''
  });

  const mapAuditToDb = (a) => ({
    id: Number(a.id),
    expense_id: a.expenseId ? Number(a.expenseId) : null,
    action: a.action,
    user_name: a.userName,
    user_role: a.userRole,
    timestamp: a.timestamp,
    changes: a.changes || [],
    reason: a.reason || null
  });

  async function syncTableRows(tableName, primaryKeyCol, mappedRows) {
    if (!sb) return;
    const { data: existing, error: fetchErr } = await sb.from(tableName).select(primaryKeyCol);
    if (fetchErr) {
      console.error(`Supabase sync fetch error (${tableName}):`, fetchErr.message);
      return;
    }

    const incomingKeys = new Set(mappedRows.map((r) => String(r[primaryKeyCol])));
    const toDelete = (existing || [])
      .map((r) => r[primaryKeyCol])
      .filter((key) => !incomingKeys.has(String(key)));

    if (toDelete.length > 0) {
      await sb.from(tableName).delete().in(primaryKeyCol, toDelete);
    }

    if (mappedRows.length > 0) {
      const { error: upsertErr } = await sb.from(tableName).upsert(mappedRows);
      if (upsertErr) {
        console.error(`Supabase upsert error (${tableName}):`, upsertErr.message);
      }
    }
  }
  const storageService = {
    isCloudConnected() {
      return Boolean(sb);
    },

    getTheme() {
      return localStorage.getItem(LOCAL_KEYS.THEME) || 'light';
    },

    saveTheme(theme) {
      localStorage.setItem(LOCAL_KEYS.THEME, theme);
    },

    getActiveSession() {
      const saved = sessionStorage.getItem(LOCAL_KEYS.ACTIVE_USER);
      return saved ? JSON.parse(saved) : null;
    },

    saveActiveSession(user) {
      sessionStorage.setItem(LOCAL_KEYS.ACTIVE_USER, JSON.stringify(user));
    },

    clearActiveSession() {
      sessionStorage.removeItem(LOCAL_KEYS.ACTIVE_USER);
    },

    getActiveCycle() {
      return localStorage.getItem(LOCAL_KEYS.ACTIVE_CYCLE) || getCurrentMonthKey();
    },

    saveActiveCycle(cycleKey) {
      localStorage.setItem(LOCAL_KEYS.ACTIVE_CYCLE, cycleKey);
    },

    async getUsers() {
      if (!sb) return DEFAULT_USERS;
      const { data, error } = await sb.from('app_users').select('*');
      if (error || !data || data.length === 0) {
        await this.saveUsers(DEFAULT_USERS);
        return DEFAULT_USERS;
      }
      return data.map(mapUserFromDb);
    },

    async saveUsers(users) {
      if (!sb) return users;
      await syncTableRows('app_users', 'id', users.map(mapUserToDb));
      return users;
    },

    async getCategories() {
      if (!sb) return DEFAULT_CATEGORIES;
      const { data, error } = await sb.from('categories').select('*');
      if (error || !data || data.length === 0) {
        await this.saveCategories(DEFAULT_CATEGORIES);
        return DEFAULT_CATEGORIES;
      }
      return data.map((row) => ({
        name: row.name,
        budget: Number(row.budget),
        color: row.color
      }));
    },

    async saveCategories(categories) {
      if (!sb) return categories;
      const rows = categories.map((c) => ({
        name: c.name,
        budget: Number(c.budget),
        color: c.color
      }));
      await syncTableRows('categories', 'name', rows);
      return categories;
    },

    async getIncomeSources() {
      if (!sb) return DEFAULT_INCOME_SOURCES;
      const { data, error } = await sb.from('income_sources').select('*');
      if (error || !data || data.length === 0) {
        await this.saveIncomeSources(DEFAULT_INCOME_SOURCES);
        return DEFAULT_INCOME_SOURCES;
      }
      return data.map((row) => row.name);
    },

    async saveIncomeSources(sources) {
      if (!sb) return sources;
      const rows = sources.map((name) => ({ name }));
      await syncTableRows('income_sources', 'name', rows);
      return sources;
    },

    async getMonthlyBudgets() {
      const initialCycle = getCurrentMonthKey();
      const defaultMap = {};
      DEFAULT_CATEGORIES.forEach((c) => { defaultMap[c.name] = c.budget; });

      if (!sb) return { [initialCycle]: defaultMap };

      const { data, error } = await sb.from('monthly_budgets').select('*');
      if (error || !data || data.length === 0) {
        const initialObj = { [initialCycle]: defaultMap };
        await this.saveMonthlyBudgets(initialObj);
        return initialObj;
      }

      const grouped = {};
      data.forEach((row) => {
        if (!grouped[row.cycle_key]) grouped[row.cycle_key] = {};
        grouped[row.cycle_key][row.category_name] = Number(row.budget_limit);
      });
      return grouped;
    },

    async saveMonthlyBudgets(monthlyBudgets) {
      if (!sb) return monthlyBudgets;
      const flatRows = [];
      Object.entries(monthlyBudgets).forEach(([cycleKey, catsObj]) => {
        Object.entries(catsObj || {}).forEach(([catName, limit]) => {
          flatRows.push({
            cycle_key: cycleKey,
            category_name: catName,
            budget_limit: Number(limit)
          });
        });
      });

      await sb.from('monthly_budgets').delete().neq('cycle_key', '');
      if (flatRows.length > 0) {
        const { error } = await sb.from('monthly_budgets').insert(flatRows);
        if (error) console.error('Supabase monthly_budgets error:', error.message);
      }
      return monthlyBudgets;
    },
    async getExpenses() {
      if (!sb) return [];
      const { data, error } = await sb
        .from('expenses')
        .select('*')
        .order('expense_date', { ascending: false });
      if (error) {
        console.error('Supabase getExpenses error:', error.message);
        return [];
      }
      return (data || []).map(mapExpenseFromDb);
    },

    async saveExpenses(expenses) {
      if (!sb) return expenses;
      await syncTableRows('expenses', 'id', expenses.map(mapExpenseToDb));
      return expenses;
    },

    async getIncomes() {
      if (!sb) return [];
      const { data, error } = await sb
        .from('incomes')
        .select('*')
        .order('income_date', { ascending: false });
      if (error) {
        console.error('Supabase getIncomes error:', error.message);
        return [];
      }
      return (data || []).map(mapIncomeFromDb);
    },

    async saveIncomes(incomes) {
      if (!sb) return incomes;
      await syncTableRows('incomes', 'id', incomes.map(mapIncomeToDb));
      return incomes;
    },

    async getRecurringTemplates() {
      if (!sb) return [];
      const { data, error } = await sb.from('recurring_templates').select('*');
      if (error) {
        console.error('Supabase getRecurring error:', error.message);
        return [];
      }
      return (data || []).map(mapRecurringFromDb);
    },

    async saveRecurringTemplates(templates) {
      if (!sb) return templates;
      await syncTableRows('recurring_templates', 'id', templates.map(mapRecurringToDb));
      return templates;
    },

    async getAuditLogs() {
      if (!sb) return [];
      const { data, error } = await sb
        .from('audit_logs')
        .select('*')
        .order('id', { ascending: false });
      if (error) {
        console.error('Supabase getAuditLogs error:', error.message);
        return [];
      }
      return (data || []).map(mapAuditFromDb);
    },

    async saveAuditLogs(auditLogs) {
      if (!sb) return auditLogs;
      await syncTableRows('audit_logs', 'id', auditLogs.map(mapAuditToDb));
      return auditLogs;
    },

    async loadAllInitialData() {
      const [
        users,
        categories,
        incomeSources,
        monthlyBudgets,
        expenses,
        incomes,
        recurringTemplates,
        auditLogs
      ] = await Promise.all([
        this.getUsers(),
        this.getCategories(),
        this.getIncomeSources(),
        this.getMonthlyBudgets(),
        this.getExpenses(),
        this.getIncomes(),
        this.getRecurringTemplates(),
        this.getAuditLogs()
      ]);

      return {
        users,
        categories,
        incomeSources,
        monthlyBudgets,
        expenses,
        incomes,
        recurringTemplates,
        auditLogs
      };
    },

    async restoreFullSnapshot(snapshot) {
      await Promise.all([
        this.saveExpenses(snapshot.expenses || []),
        this.saveIncomes(snapshot.incomes || []),
        this.saveCategories(snapshot.categories || DEFAULT_CATEGORIES),
        this.saveIncomeSources(snapshot.incomeSources || DEFAULT_INCOME_SOURCES),
        this.saveMonthlyBudgets(snapshot.monthlyBudgets || {}),
        this.saveUsers(snapshot.users || DEFAULT_USERS),
        this.saveRecurringTemplates(snapshot.recurringTemplates || []),
        this.saveAuditLogs(snapshot.auditLogs || [])
      ]);
      return true;
    }
  };

  window.AppServices = window.AppServices || {};
  window.AppServices.storageService = storageService;
})();
