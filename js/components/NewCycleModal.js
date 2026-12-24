(function () {
  const { useState, useEffect, createElement: e } = React;
  const { getNextMonthKey, formatMonthLabel, sanitizeDecimalInput } = window.AppConfig;

  function NewCycleModal({
    activeCycle,
    availableCycles,
    categories,
    currentCycleBudgets,
    recurringTemplates,
    onStartNewCycle,
    onClose
  }) {
    const [targetMonth, setTargetMonth] = useState(() => getNextMonthKey(activeCycle));
    const [draftBudgets, setDraftBudgets] = useState({});
    const [autoImportRecurring, setAutoImportRecurring] = useState(true);

    const activeTemplates = (recurringTemplates || []).filter((t) => t.isActive);

    useEffect(() => {
      const initial = {};
      categories.forEach((cat) => {
        const val =
          currentCycleBudgets[cat.name] !== undefined
            ? currentCycleBudgets[cat.name]
            : cat.budget;
        initial[cat.name] = String(val);
      });
      setDraftBudgets(initial);
    }, [categories, currentCycleBudgets]);

    const handleCopyPrevious = () => {
      const copied = {};
      categories.forEach((cat) => {
        const val =
          currentCycleBudgets[cat.name] !== undefined
            ? currentCycleBudgets[cat.name]
            : cat.budget;
        copied[cat.name] = String(val);
      });
      setDraftBudgets(copied);
    };

    const handleResetDefaults = () => {
      const defaults = {};
      categories.forEach((cat) => {
        defaults[cat.name] = String(cat.budget);
      });
      setDraftBudgets(defaults);
    };

    const handleInputChange = (catName, rawValue) => {
      setDraftBudgets({
        ...draftBudgets,
        [catName]: sanitizeDecimalInput(rawValue)
      });
    };

    const handleSubmit = (event) => {
      event.preventDefault();
      if (!targetMonth) return;

      const finalBudgets = {};
      categories.forEach((cat) => {
        const parsed = parseFloat(draftBudgets[cat.name]);
        finalBudgets[cat.name] = isNaN(parsed) ? 0 : Math.round(parsed * 100) / 100;
      });

      onStartNewCycle(targetMonth, finalBudgets, autoImportRecurring);
    };

    const totalDraftBudget = Object.values(draftBudgets).reduce((sum, val) => {
      const num = parseFloat(val);
      return sum + (isNaN(num) ? 0 : num);
    }, 0);

    const cycleExists = availableCycles.includes(targetMonth);

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box modal-wide' },
        e('div', { className: 'modal-header' },
          e('h2', { className: 'section-title' }, 'Start New Monthly Cycle'),
          e('button', { className: 'btn btn-ghost', onClick: onClose }, 'Cancel')
        ),

        e('form', { onSubmit: handleSubmit, className: 'form-stack' },
          e('div', { className: 'form-group' },
            e('label', null, 'Select Target Month & Year'),
            e('input', {
              type: 'month',
              value: targetMonth,
              onChange: (ev) => setTargetMonth(ev.target.value),
              required: true
            }),
            cycleExists
              ? e('span', { style: { fontSize: '0.8rem', color: 'var(--warning)', fontWeight: '600' } },
                  `Note: ${formatMonthLabel(targetMonth)} already exists. Saving will update its budget limits.`
                )
              : null
          ),

          // Quick preset buttons
          e('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between', alignItems: 'center' } },
            e('span', { style: { fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-muted)' } },
              `Category Budgets for ${formatMonthLabel(targetMonth)}:`
            ),
            e('div', { style: { display: 'flex', gap: '8px' } },
              e('button', {
                type: 'button',
                className: 'btn btn-ghost',
                onClick: handleCopyPrevious
              }, `Copy from ${formatMonthLabel(activeCycle)}`),
              e('button', {
                type: 'button',
                className: 'btn btn-ghost',
                onClick: handleResetDefaults
              }, 'Use Default Limits')
            )
          ),

          // Category budget inputs grid
          e('div', {
            style: {
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '10px',
              maxHeight: '240px',
              overflowY: 'auto',
              padding: '4px'
            }
          },
            categories.map((cat) =>
              e('div', {
                key: cat.name,
                style: {
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '10px',
                  background: 'var(--bg-subtle)'
                }
              },
                e('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' } },
                  e('span', {
                    style: {
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      backgroundColor: cat.color
                    }
                  }),
                  e('strong', { style: { fontSize: '0.88rem' } }, cat.name)
                ),
                e('input', {
                  type: 'text',
                  inputMode: 'decimal',
                  placeholder: '0.00',
                  value: draftBudgets[cat.name] !== undefined ? draftBudgets[cat.name] : '',
                  onChange: (ev) => handleInputChange(cat.name, ev.target.value)
                })
              )
            )
          ),

          // Option to auto-import recurring expenses into the new month
          activeTemplates.length > 0
            ? e('label', {
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-subtle)',
                  fontSize: '0.86rem',
                  cursor: 'pointer'
                }
              },
                e('input', {
                  type: 'checkbox',
                  checked: autoImportRecurring,
                  onChange: (ev) => setAutoImportRecurring(ev.target.checked),
                  style: { width: 'auto' }
                }),
                e('span', null,
                  `Auto-import ${activeTemplates.length} active recurring expense(s) into ${formatMonthLabel(targetMonth)}`
                )
              )
            : null,

          e('div', {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingTop: '10px',
              borderTop: '1px solid var(--border)'
            }
          },
            e('div', null,
              e('span', { style: { fontSize: '0.85rem', color: 'var(--text-muted)' } }, 'Total Planned Budget: '),
              e('strong', { style: { fontSize: '1.1rem', color: 'var(--primary)' } }, `$${totalDraftBudget.toFixed(2)}`)
            ),
            e('div', { className: 'modal-actions', style: { marginTop: 0 } },
              e('button', { type: 'button', className: 'btn btn-ghost', onClick: onClose }, 'Cancel'),
              e('button', { type: 'submit', className: 'btn btn-primary' }, 'Initialize Month')
            )
          )
        )
      )
    );
  }

  window.AppComponents.NewCycleModal = NewCycleModal;
})();
