(function () {
  const { useState, createElement: e } = React;
  const {
    getNextMonthKey,
    formatMonthLabel,
    sanitizeDecimalInput,
    isValidBudgetLimit
  } = window.AppConfig;

  function NewCycleModal({
    activeCycle,
    availableCycles,
    categories,
    currentCycleBudgets,
    currentUser,
    onStartNewCycle,
    onClose
  }) {
    const suggestedNext = getNextMonthKey(activeCycle);
    const [targetMonth, setTargetMonth] = useState(suggestedNext);
    const [budgetDrafts, setBudgetDrafts] = useState(() => {
      const initial = {};
      categories.forEach((c) => {
        initial[c.name] = String(currentCycleBudgets[c.name] ?? c.budget ?? 0);
      });
      return initial;
    });
    const [error, setError] = useState('');

    const isCycleAlreadyCreated = availableCycles.includes(targetMonth);

    const handleDraftChange = (catName, rawVal) => {
      setBudgetDrafts((prev) => ({
        ...prev,
        [catName]: sanitizeDecimalInput(rawVal)
      }));
    };

    const handleCopyPrevious = () => {
      const copied = {};
      categories.forEach((c) => {
        copied[c.name] = String(currentCycleBudgets[c.name] ?? c.budget ?? 0);
      });
      setBudgetDrafts(copied);
    };

    const handleResetDefaults = () => {
      const defaults = {};
      categories.forEach((c) => {
        defaults[c.name] = String(c.budget ?? 0);
      });
      setBudgetDrafts(defaults);
    };

    const handleSubmit = (event) => {
      event.preventDefault();
      setError('');

      if (!targetMonth) {
        setError('Please select a valid month and year.');
        return;
      }

      const finalBudgets = {};
      categories.forEach((c) => {
        const val = budgetDrafts[c.name];
        finalBudgets[c.name] = isValidBudgetLimit(val)
          ? Math.round(parseFloat(val) * 100) / 100
          : 0;
      });

      onStartNewCycle(targetMonth, finalBudgets);
    };

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box modal-wide' },
        e('div', { className: 'modal-header' },
          e('h2', { className: 'section-title' }, 'Start New Monthly Cycle'),
          e('button', { className: 'btn btn-ghost', onClick: onClose }, 'Close')
        ),
        e('form', { className: 'form-stack', onSubmit: handleSubmit },
          e('div', { className: 'form-group' },
            e('label', null, 'Select Month & Year for the New Cycle'),
            e('input', {
              type: 'month',
              value: targetMonth,
              onChange: (ev) => {
                setTargetMonth(ev.target.value);
                setError('');
              },
              required: true
            }),
            isCycleAlreadyCreated
              ? e('p', { style: { fontSize: '0.8rem', color: 'var(--warning)', marginTop: '4px' } },
                  `Note: ${formatMonthLabel(targetMonth)} already exists. Submitting will update its budget limits and switch to it.`
                )
              : e('p', { style: { fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' } },
                  `Previous months remain saved in history. Starting ${formatMonthLabel(targetMonth)} gives you a clean monthly tracker.`
                )
          ),

          e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' } },
            e('strong', { style: { fontSize: '0.9rem' } }, 'Set Monthly Budgets per Category'),
            e('div', { style: { display: 'flex', gap: '8px' } },
              e('button', {
                type: 'button',
                className: 'btn btn-secondary',
                style: { padding: '4px 10px', fontSize: '0.78rem' },
                onClick: handleCopyPrevious
              }, `Copy from ${formatMonthLabel(activeCycle)}`),
              e('button', {
                type: 'button',
                className: 'btn btn-secondary',
                style: { padding: '4px 10px', fontSize: '0.78rem' },
                onClick: handleResetDefaults
              }, 'Reset to Defaults')
            )
          ),

          e('div', {
            style: {
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '12px',
              background: 'var(--bg-page)',
              padding: '14px',
              borderRadius: '10px',
              border: '1px solid var(--border)'
            }
          },
            categories.map((catObj) =>
              e('div', { key: catObj.name, className: 'form-group' },
                e('label', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
                  e('span', { className: 'legend-dot', style: { backgroundColor: catObj.color } }),
                  catObj.name
                ),
                e('input', {
                  type: 'text',
                  inputMode: 'decimal',
                  placeholder: '0.00',
                  value: budgetDrafts[catObj.name] ?? '',
                  onChange: (ev) => handleDraftChange(catObj.name, ev.target.value)
                })
              )
            )
          ),

          error ? e('div', { className: 'error-banner' }, error) : null,

          e('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' } },
            e('button', { type: 'button', className: 'btn btn-secondary', onClick: onClose }, 'Cancel'),
            e('button', { type: 'submit', className: 'btn btn-primary' },
              `Start ${formatMonthLabel(targetMonth)} Cycle`
            )
          )
        )
      )
    );
  }

  window.AppComponents.NewCycleModal = NewCycleModal;
})();
