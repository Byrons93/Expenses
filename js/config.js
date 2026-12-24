// Shared configuration, default categories, colors, roles, and numeric helpers
window.AppConfig = {
  // Default categories with initial monthly budgets and chart colors
  DEFAULT_CATEGORIES: [
    { name: 'Food', budget: 400, color: '#4f46e5' },
    { name: 'Transport', budget: 150, color: '#0ea5e9' },
    { name: 'Utilities', budget: 200, color: '#f59e0b' },
    { name: 'Entertainment', budget: 100, color: '#10b981' }
  ],
    DEFAULT_INCOME_SOURCES: [
    'Salary',
    'Freelance / Bonus',
    'Investments',
    'Sales',
    'Other'
  ],

  // Color palette used automatically when creating new custom categories
  EXTRA_COLORS: [
    '#ec4899', '#8b5cf6', '#14b8a6', '#f97316',
    '#06b6d4', '#84cc16', '#e11d48', '#6366f1'
  ],

  // Predefined users with role-based permissions
  USERS: [
    {
      id: 'u1',
      username: 'admin',
      pin: '1234',
      name: 'Administrator',
      role: 'admin',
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
      permissions: {
        canCreate: true,
        canEdit: true,
        canDelete: false,
        canEditBudgets: false
      }
    }
  ],

  // Returns current YYYY-MM string (e.g., "2026-12")
  getCurrentMonthKey: function () {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  },

  // Formats "2026-12" into readable label like "December 2026"
  formatMonthLabel: function (monthKey) {
    if (!monthKey || !monthKey.includes('-')) return monthKey;
    const [year, month] = monthKey.split('-').map(Number);
    const dateObj = new Date(year, month - 1, 1);
    return dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  },

  // Returns next YYYY-MM key from a given monthKey
  getNextMonthKey: function (monthKey) {
    const [year, month] = monthKey.split('-').map(Number);
    const nextDate = new Date(year, month, 1);
    const y = nextDate.getFullYear();
    const m = String(nextDate.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  },

  // Strict decimal input sanitizer: allows only digits and up to 2 decimal places
  sanitizeDecimalInput: function (rawValue) {
    if (rawValue === null || rawValue === undefined) return '';
    let cleaned = String(rawValue).replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      cleaned = parts[0] + '.' + parts.slice(1).join('');
    }
    const finalParts = cleaned.split('.');
    if (finalParts[1] && finalParts[1].length > 2) {
      cleaned = finalParts[0] + '.' + finalParts[1].slice(0, 2);
    }
    return cleaned;
  },

  isValidPositiveAmount: function (value) {
    if (value === '' || value === '.' || value === null || value === undefined) return false;
    const num = Number(value);
    return Number.isFinite(num) && num > 0;
  },

  isValidBudgetLimit: function (value) {
    if (value === '' || value === '.' || value === null || value === undefined) return false;
    const num = Number(value);
    return Number.isFinite(num) && num >= 0;
  }
};

window.AppComponents = {};
