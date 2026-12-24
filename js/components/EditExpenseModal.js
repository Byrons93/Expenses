(function () {
  const { useState, createElement: e } = React;
  const { sanitizeDecimalInput, isValidPositiveAmount } = window.AppConfig;

  function EditExpenseModal({ expense, categories, onSave, onClose }) {
    const [description, setDescription] = useState(expense.description);
    const [amount, setAmount] = useState(String(expense.amount));
    const [category, setCategory] = useState(expense.category);
    const [date, setDate] = useState(expense.date);
    const [reason, setReason] = useState('');
    const [error, setError] = useState('');

    // Include legacy category name if the category was deleted later
    const categoryOptions = categories.some((c) => c.name === expense.category)
      ? categories
      : [{ name: expense.category }, ...categories];

    const handleAmountChange = (ev) => {
      const sanitized = sanitizeDecimalInput(ev.target.value);
      setAmount(sanitized);
      if (error) setError('');
    };

    const handleSubmit = (event) => {
      event.preventDefault();
      if (!description.trim() || !reason.trim()) {
        setError('Description and modification reason are required.');
        return;
      }

      if (!isValidPositiveAmount(amount)) {
        setError('Please enter a valid positive number (e.g., 25 or 25.99).');
        return;
      }

      const parsedAmount = Math.round(parseFloat(amount) * 100) / 100;

      onSave(
        expense,
        {
          description: description.trim(),
          amount: parsedAmount,
          category,
          date
        },
        reason.trim()
      );
    };

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box' },
        e('div', { className: 'modal-header' },
          e('h2', { className: 'section-title' }, 'Edit Expense Record'),
          e('button', { className: 'btn btn-ghost', onClick: onClose }, 'Close')
        ),
        e('form', { className: 'form-stack', onSubmit: handleSubmit },
          e('div', { className: 'form-group' },
            e('label', null, 'Description'),
            e('input', {
              type: 'text',
              value: description,
              onChange: (ev) => setDescription(ev.target.value),
              required: true
            })
          ),
          e('div', { className: 'form-group' },
            e('label', null, 'Amount ($0.00)'),
            e('input', {
              type: 'text',
              inputMode: 'decimal',
              placeholder: '0.00',
              value: amount,
              onChange: handleAmountChange,
              required: true
            })
          ),
          e('div', { className: 'form-group' },
            e('label', null, 'Category'),
            e('select', {
              value: category,
              onChange: (ev) => setCategory(ev.target.value)
            },
              categoryOptions.map((catObj) =>
                e('option', { key: catObj.name, value: catObj.name }, catObj.name)
              )
            )
          ),
          e('div', { className: 'form-group' },
            e('label', null, 'Date'),
            e('input', {
              type: 'date',
              value: date,
              onChange: (ev) => setDate(ev.target.value),
              required: true
            })
          ),
          e('div', { className: 'form-group' },
            e('label', null, 'Modification Reason (Required for Audit Log)'),
            e('input', {
              type: 'text',
              placeholder: 'e.g., Corrected receipt amount',
              value: reason,
              onChange: (ev) => setReason(ev.target.value),
              required: true
            })
          ),
          error ? e('div', { className: 'error-banner' }, error) : null,
          e('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' } },
            e('button', { type: 'button', className: 'btn btn-secondary', onClick: onClose }, 'Cancel'),
            e('button', { type: 'submit', className: 'btn btn-primary' }, 'Save Changes')
          )
        )
      )
    );
  }

  window.AppComponents.EditExpenseModal = EditExpenseModal;
})();
