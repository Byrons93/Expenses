(function () {
  window.AppConfig = {
    // 1. REPLACE WITH YOUR SUPABASE PROJECT CREDENTIALS
    SUPABASE_URL: 'https://ewfjjnlfsdgbevghxulg.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_9dsifpf1l3dTWuXW1ingdA_QprpgtPg',

    // Default Expense Categories
    DEFAULT_CATEGORIES: [
      { name: 'Food', budget: 400, color: '#4f46e5' },
      { name: 'Transport', budget: 150, color: '#0ea5e9' },
      { name: 'Utilities', budget: 200, color: '#f59e0b' },
      { name: 'Entertainment', budget: 100, color: '#10b981' }
    ],

    // Default Income Types
    DEFAULT_INCOME_SOURCES: [
      'Salary',
      'Freelance / Bonus',
      'Investments',
      'Sales',
      'Other'
    ],

    // Extra colors for custom categories
    EXTRA_COLORS: [
      '#ec4899',
      '#8b5cf6',
      '#14b8a6',
      '#f97316',
      '#6366f1',
      '#84cc16',
      '#06b6d4',
      '#e11d48'
    ],

    // Predefined users with role-based permissions
    USERS: [
      {
        id: 'u1',
        username: 'admin',
        pin: '1234',
        name: 'Administrator',
        role: 'admin',
        failedAttempts: 0,
        isLocked: false,
        permissions: {
          canCreate: true,
          canEdit: true,
          canDelete: true,
          canEditBudgets: true
        }
      },
      {
        id: 'u2',
        username: 'analyst',
        pin: '0000',
        name: 'Finance Analyst',
        role: 'editor',
        failedAttempts: 0,
        isLocked: false,
        permissions: {
          canCreate: true,
          canEdit: true,
          canDelete: false,
          canEditBudgets: false
        }
      }
    ],

    // Sanitize numeric decimal input (allows digits and up to 2 decimal places)
    sanitizeDecimalInput(rawValue) {
      let cleaned = String(rawValue).replace(/,/g, '.').replace(/[^0-9.]/g, '');
      const parts = cleaned.split('.');
      if (parts.length > 2) {
        cleaned = parts[0] + '.' + parts.slice(1).join('');
      }
      if (parts.length === 2 && parts[1].length > 2) {
        cleaned = parts[0] + '.' + parts[1].slice(0, 2);
      }
      return cleaned;
    },
        // Sanitize numeric decimal input (allows digits and up to 2 decimal places)
    sanitizeDecimalInput(rawValue) {
      let cleaned = String(rawValue).replace(/,/g, '.').replace(/[^0-9.]/g, '');
      const parts = cleaned.split('.');
      if (parts.length > 2) {
        cleaned = parts[0] + '.' + parts.slice(1).join('');
      }
      if (parts.length === 2 && parts[1].length > 2) {
        cleaned = parts[0] + '.' + parts[1].slice(0, 2);
      }
      return cleaned;
    },

    // Validate positive monetary amount (> 0 and finite)
    isValidPositiveAmount(val) {
      const num = parseFloat(val);
      return !isNaN(num) && isFinite(num) && num > 0;
    },

    // Helper: Get current YYYY-MM key
    getCurrentMonthKey() {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      return `${y}-${m}`;
    },

    // Helper: Get next YYYY-MM key from a given cycle
    getNextMonthKey(cycleKey) {
      const [yStr, mStr] = cycleKey.split('-');
      let year = parseInt(yStr, 10);
      let month = parseInt(mStr, 10) + 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
      return `${year}-${String(month).padStart(2, '0')}`;
    },

    // Helper: Format YYYY-MM to readable label (e.g., "December 2026")
    formatMonthLabel(cycleKey) {
      if (!cycleKey || !cycleKey.includes('-')) return cycleKey;
      const [yStr, mStr] = cycleKey.split('-');
      const dateObj = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, 1);
      return dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
  };

  window.AppComponents = window.AppComponents || {};
})();
