(function () {
  const { useState, createElement: e } = React;
  const { sanitizeDecimalInput, formatMonthLabel } = window.AppConfig;

  function RecurringModal({
    currentUser,
    activeCycle,
    categories,
    recurringTemplates,
    cycleExpenses,
    onAddTemplate,
    onToggleTemplateActive,
    onDeleteTemplate,
    onApplyToActiveCycle,
    onClose
  }) {
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState(categories[0] ? categories[0].name : 'Utilities');
    const [dayOfMonth, setDayOfMonth] = useState('1');
    const [error, setError] = useState('');
    const [feedbackMsg, setFeedbackMsg] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const canEditBudgets = currentUser && currentUser.permissions && currentUser.permissions.canEditBudgets;

    const handleCreate = async (event) => {
      event.preventDefault();

      if (isSaving) return;

      setError('');
      setFeedbackMsg('');

      const cleanDesc = description.trim();
      const numericAmount = parseFloat(amount);

      const parsedDay = Math.min(
        28,
        Math.max(1, parseInt(dayOfMonth, 10) || 1)
      );

      if (!cleanDesc) {
        setError('Please enter a description for the recurring expense.');
        return;
      }

      if (!amount || isNaN(numericAmount) || numericAmount <= 0) {
        setError('Please enter a valid positive amount.');
        return;
      }

      setIsSaving(true);

      try {
        const saved = await onAddTemplate({
          id: 'rec_' + Date.now(),
          description: cleanDesc,
          amount: Math.round(numericAmount * 100) / 100,
          category,
          dayOfMonth: parsedDay,
          isActive: true,
          createdBy: currentUser.name
        });

        if (!saved) {
          setError('Could not save recurring template.');
          return;
        }

        setDescription('');
        setAmount('');
        setDayOfMonth('1');

        setFeedbackMsg(
          `Recurring template "${cleanDesc}" added.`
        );

      } finally {
        setIsSaving(false);
      }
    };

    const handleApplyNow = async () => {

      if (isSaving) return;

      setError('');
      setFeedbackMsg('');
      setIsSaving(true);

      try {
        const addedCount = await onApplyToActiveCycle(
          activeCycle
        );

        if (addedCount === null) {

          setError('Could not import recurring expenses.');

        } else if (addedCount > 0) {

          setFeedbackMsg(
            `Applied ${addedCount} recurring expense(s) to ${formatMonthLabel(activeCycle)}.`
          );

        } else {

          setFeedbackMsg(
            `All active recurring expenses are already recorded in ${formatMonthLabel(activeCycle)}.`
          );
        }

      } finally {
        setIsSaving(false);
      }
    };

    const activeTemplatesCount = recurringTemplates.filter((t) => t.isActive).length;
    const totalMonthlyFixed = recurringTemplates
      .filter((t) => t.isActive)
      .reduce((sum, t) => sum + t.amount, 0);

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box modal-wide' },
        e('div', { className: 'modal-header' },
          e('div', null,
            e('h2', { className: 'section-title' }, 'Recurring Expenses & Subscriptions'),
            e('p', { style: { fontSize: '0.82rem', color: 'var(--text-muted)' } },
              `Active Monthly Fixed Total: $${totalMonthlyFixed.toFixed(2)} (${activeTemplatesCount} active)`
            )
          ),
          e('button', { className: 'btn btn-ghost', onClick: onClose }, 'Close')
        ),

        // Quick Apply Banner
        e('div', {
          style: {
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            padding: '12px 14px',
            marginBottom: '16px',
            borderRadius: '10px',
            border: '1px solid var(--border)',
            background: 'var(--bg-subtle)'
          }
        },
          e('div', { style: { fontSize: '0.86rem' } },
            e('strong', null, `Current Cycle: ${formatMonthLabel(activeCycle)}`),
            e('div', { style: { color: 'var(--text-muted)', fontSize: '0.8rem' } },
              'Import all active templates into this month (skips duplicates automatically).'
            )
          ),
          e('button', {
            type: 'submit',
            className: 'btn btn-primary',
            disabled: isSaving
          }, '+ Save')
        ),

        // Add New Recurring Template Form
        e('form', {
          onSubmit: handleCreate,
          style: {
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1.2fr 0.8fr auto',
            gap: '10px',
            marginBottom: '16px'
          }
        },
          e('input', {
            type: 'text',
            placeholder: 'e.g., Internet, Rent, Gym',
            value: description,
            onChange: (ev) => setDescription(ev.target.value),
            required: true
          }),
          e('input', {
            type: 'text',
            inputMode: 'decimal',
            placeholder: 'Amount ($)',
            value: amount,
            onChange: (ev) => setAmount(sanitizeDecimalInput(ev.target.value)),
            required: true
          }),
          e('select', {
            value: category,
            onChange: (ev) => setCategory(ev.target.value)
          },
            categories.map((c) => e('option', { key: c.name, value: c.name }, c.name))
          ),
          e('input', {
            type: 'number',
            min: '1',
            max: '28',
            title: 'Billing day of month (1-28)',
            placeholder: 'Day',
            value: dayOfMonth,
            onChange: (ev) => setDayOfMonth(ev.target.value),
            required: true
          }),
          e('button', { type: 'submit', className: 'btn btn-primary' }, '+ Save')
        ),

        error ? e('div', { className: 'error-banner', style: { marginBottom: '12px' } }, error) : null,
        feedbackMsg
          ? e('div', {
            style: {
              background: '#dcfce7',
              color: '#166534',
              padding: '8px 12px',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: '600',
              marginBottom: '12px'
            }
          }, feedbackMsg)
          : null,

        // Templates List Table
        e('div', { className: 'table-wrapper' },
          e('table', { style: { minWidth: '500px' } },
            e('thead', null,
              e('tr', null,
                e('th', null, 'Description'),
                e('th', null, 'Category'),
                e('th', { className: 'text-center' }, 'Day'),
                e('th', { className: 'text-right' }, 'Amount'),
                e('th', { className: 'text-center' }, 'Status'),
                e('th', { className: 'text-center' }, 'Actions')
              )
            ),
            e('tbody', null,
              recurringTemplates.length === 0
                ? e('tr', null,
                  e('td', {
                    colSpan: 6,
                    className: 'text-center',
                    style: { color: 'var(--text-muted)', padding: '20px' }
                  }, 'No recurring expenses configured yet.')
                )
                : recurringTemplates.map((tpl) => {
                  const alreadyInCycle = cycleExpenses.some(
                    (exp) => exp.recurringId === tpl.id
                  );

                  return e('tr', { key: tpl.id, style: { opacity: tpl.isActive ? 1 : 0.6 } },
                    e('td', null,
                      e('strong', null, tpl.description),
                      alreadyInCycle
                        ? e('span', {
                          style: {
                            marginLeft: '8px',
                            fontSize: '0.72rem',
                            padding: '2px 6px',
                            borderRadius: '6px',
                            background: '#e0e7ff',
                            color: '#3730a3',
                            fontWeight: '600'
                          }
                        }, 'Applied this month')
                        : null
                    ),
                    e('td', null, e('span', { className: 'category-pill' }, tpl.category)),
                    e('td', { className: 'text-center' }, `Day ${tpl.dayOfMonth}`),
                    e('td', { className: 'text-right' }, e('strong', null, `$${tpl.amount.toFixed(2)}`)),
                    e('td', { className: 'text-center' },
                      e('button', {
                        type: 'button',
                        className: 'btn btn-ghost',
                        style: {
                          fontSize: '0.78rem',
                          color: tpl.isActive ? 'var(--success)' : 'var(--text-muted)'
                        },
                        onClick: () => onToggleTemplateActive(tpl.id)
                      }, tpl.isActive ? 'Active' : 'Paused')
                    ),
                    e('td', { className: 'text-center' },
                      canEditBudgets || tpl.createdBy === currentUser.name
                        ? e('button', {
                          type: 'button',
                          className: 'btn btn-danger',
                          onClick: () => onDeleteTemplate(tpl.id)
                        }, 'Remove')
                        : e('span', { className: 'locked-badge' }, 'Locked')
                    )
                  );
                })
            )
          )
        )
      )
    );
  }

  window.AppComponents.RecurringModal = RecurringModal;
})();
