(function () {
  const { useState, useEffect, createElement: e } = React;
  const { sanitizeDecimalInput, isValidBudgetLimit, formatMonthLabel } = window.AppConfig;

  function BudgetSection({
    activeCycle,
    expenses,
    categories,
    budgets,
    currentUser,
    onUpdateBudget,
    onAddCategory,
    onDeleteCategory
  }) {
    const [isEditing, setIsEditing] = useState(false);
    const [isAddingCat, setIsAddingCat] = useState(false);
    const [newCatName, setNewCatName] = useState('');
    const [newCatBudget, setNewCatBudget] = useState('');
    const [catError, setCatError] = useState('');
    const [draftBudgets, setDraftBudgets] = useState({});

    const canEditBudgets = currentUser.permissions.canEditBudgets;

    useEffect(() => {
      const initialDrafts = {};
      categories.forEach((catObj) => {
        initialDrafts[catObj.name] = String(budgets[catObj.name] ?? 0);
      });
      setDraftBudgets(initialDrafts);
    }, [budgets, categories, isEditing]);

    const handleBudgetInput = (catName, rawValue) => {
      const sanitized = sanitizeDecimalInput(rawValue);
      setDraftBudgets((prev) => ({
        ...prev,
        [catName]: sanitized
      }));

      if (isValidBudgetLimit(sanitized)) {
        const numericVal = Math.round(parseFloat(sanitized) * 100) / 100;
        onUpdateBudget(catName, numericVal);
      } else if (sanitized === '') {
        onUpdateBudget(catName, 0);
      }
    };

    const handleBlur = (catName) => {
      const currentDraft = draftBudgets[catName];
      const validVal = isValidBudgetLimit(currentDraft)
        ? Math.round(parseFloat(currentDraft) * 100) / 100
        : 0;
      setDraftBudgets((prev) => ({
        ...prev,
        [catName]: String(validVal)
      }));
      onUpdateBudget(catName, validVal);
    };

    const handleCreateCategory = (ev) => {
      ev.preventDefault();
      setCatError('');
      const cleanName = newCatName.trim();
      if (!cleanName) {
        setCatError('Category name is required.');
        return;
      }
      if (categories.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
        setCatError(`Category "${cleanName}" already exists.`);
        return;
      }
      const parsedBudget = isValidBudgetLimit(newCatBudget)
        ? Math.round(parseFloat(newCatBudget) * 100) / 100
        : 0;

      onAddCategory(cleanName, parsedBudget);
      setNewCatName('');
      setNewCatBudget('');
      setIsAddingCat(false);
    };

    return e('section', { className: 'card' },
      e('div', { className: 'section-header' },
        e('div', null,
          e('h2', { className: 'section-title' }, `Category Budgets (${formatMonthLabel(activeCycle)})`)
        ),
        canEditBudgets
          ? e('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
              e('button', {
                className: 'btn btn-secondary',
                style: { padding: '5px 12px', fontSize: '0.82rem' },
                onClick: () => {
                  setIsAddingCat(!isAddingCat);
                  setCatError('');
                }
              }, isAddingCat ? 'Cancel' : '+ New Category'),
              e('button', {
                className: 'btn btn-ghost',
                onClick: () => setIsEditing(!isEditing)
              }, isEditing ? 'Done Editing' : 'Edit Limits')
            )
          : e('span', { style: { fontSize: '0.8rem', color: 'var(--text-muted)' } },
              'Admin required to manage categories & limits'
            )
      ),

      // Inline Add Category Form
      isAddingCat && canEditBudgets
        ? e('form', {
            onSubmit: handleCreateCategory,
            style: {
              display: 'grid',
              gridTemplateColumns: '2fr 1fr auto',
              gap: '10px',
              background: 'var(--bg-page)',
              padding: '14px',
              borderRadius: '10px',
              marginBottom: '16px',
              border: '1px solid var(--border)'
            }
          },
            e('input', {
              type: 'text',
              placeholder: 'Category name (e.g., Healthcare, Subscriptions)',
              value: newCatName,
              onChange: (ev) => setNewCatName(ev.target.value),
              required: true
            }),
            e('input', {
              type: 'text',
              inputMode: 'decimal',
              placeholder: 'Monthly Budget ($0.00)',
              value: newCatBudget,
              onChange: (ev) => setNewCatBudget(sanitizeDecimalInput(ev.target.value))
            }),
            e('button', { type: 'submit', className: 'btn btn-primary' }, 'Add Category'),
            catError
              ? e('div', { className: 'error-banner', style: { gridColumn: '1 / -1' } }, catError)
              : null
          )
        : null,

      e('div', { className: 'budgets-grid' },
        categories.map((catObj) => {
          const catName = catObj.name;
          const spent = expenses
            .filter((item) => item.category === catName)
            .reduce((sum, item) => sum + item.amount, 0);
          const limit = budgets[catName] ?? 0;
          const percentage = limit > 0 ? Math.min((spent / limit) * 100, 100) : (spent > 0 ? 100 : 0);

          let barColor = 'var(--success)';
          if (spent > limit) barColor = 'var(--danger)';
          else if (percentage >= 80) barColor = 'var(--warning)';

          return e('div', { key: catName, className: 'budget-item' },
            e('div', { className: 'budget-top' },
              e('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
                e('span', {
                  className: 'legend-dot',
                  style: { backgroundColor: catObj.color }
                }),
                e('strong', null, catName)
              ),
              isEditing && canEditBudgets
                ? e('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
                    e('input', {
                      type: 'text',
                      inputMode: 'decimal',
                      placeholder: '0.00',
                      value: draftBudgets[catName] ?? '',
                      onChange: (ev) => handleBudgetInput(catName, ev.target.value),
                      onBlur: () => handleBlur(catName),
                      style: { width: '90px', padding: '4px 8px', textAlign: 'right' }
                    }),
                    categories.length > 1
                      ? e('button', {
                          type: 'button',
                          className: 'btn btn-danger',
                          title: 'Delete category',
                          onClick: () => onDeleteCategory(catName)
                        }, '×')
                      : null
                  )
                : e('span', null, `$${spent.toFixed(2)} / $${Number(limit).toFixed(2)}`)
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
