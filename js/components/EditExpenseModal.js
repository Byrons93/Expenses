(function () {
  const { useState, createElement: e } = React;
  const { CATEGORIES } = window.AppConfig;

  function EditExpenseModal({ expense, onSave, onClose }) {
    const [description, setDescription] = useState(expense.description);
    const [amount, setAmount] = useState(expense.amount);
    const [category, setCategory] = useState(expense.category);
    const [date, setDate] = useState(expense.date);
    const [reason, setReason] = useState('');

    const handleSubmit = (event) => {
      event.preventDefault();
      if (!description.trim() || !amount || !reason.trim()) return;

      onSave(
        expense,
        {
          description: description.trim(),
          amount: parseFloat(amount),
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
            e('label', null, 'Amount ($)'),
            e('input', {
              type: 'number',
              step: '0.01',
              value: amount,
              onChange: (ev) => setAmount(ev.target.value),
              required: true
            })
          ),
          e('div', { className: 'form-group' },
            e('label', null, 'Category'),
            e('select', {
              value: category,
              onChange: (ev) => setCategory(ev.target.value)
            },
              CATEGORIES.map((cat) => e('option', { key: cat, value: cat }, cat))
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