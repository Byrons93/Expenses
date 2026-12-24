(function () {
  const { useState, createElement: e } = React;
  const { CATEGORIES } = window.AppConfig;

  function BudgetSection({ expenses, budgets, currentUser, onUpdateBudget }) {
    const [isEditing, setIsEditing] = useState(false);
    const canEditBudgets = currentUser.permissions.canEditBudgets;

    return e('section', { className: 'card' },
      e('div', { className: 'section-header' },
        e('h2', { className: 'section-title' }, 'Category Budgets'),
        canEditBudgets
          ? e('button', {
              className: 'btn btn-ghost',
              onClick: () => setIsEditing(!isEditing)
            }, isEditing ? 'Done Editing' : 'Edit Limits')
          : e('span', { style: { fontSize: '0.8rem', color: 'var(--text-muted)' } },
              'Admin required to edit limits'
            )
      ),
      e('div', { className: 'budgets-grid' },
        CATEGORIES.map((cat) => {
          const spent = expenses
            .filter((item) => item.category === cat)
            .reduce((sum, item) => sum + item.amount, 0);
          const limit = budgets[cat] || 1;
          const percentage = Math.min((spent / limit) * 100, 100);

          let barColor = 'var(--success)';
          if (spent > limit) barColor = 'var(--danger)';
          else if (percentage >= 80) barColor = 'var(--warning)';

          return e('div', { key: cat, className: 'budget-item' },
            e('div', { className: 'budget-top' },
              e('strong', null, cat),
              isEditing && canEditBudgets
                ? e('input', {
                    type: 'number',
                    value: budgets[cat],
                    onChange: (ev) => onUpdateBudget(cat, ev.target.value),
                    style: { width: '90px', padding: '4px 8px' }
                  })
                : e('span', null, `$${spent.toFixed(2)} / $${budgets[cat]}`)
            ),
            e('div', { className: 'progress-track' },
              e('div', {
                className: 'progress-fill',
                style: { width: `${percentage}%`, backgroundColor: barColor }
              })
            )
          );
        })
      )
    );
  }

  window.AppComponents.BudgetSection = BudgetSection;
})();
