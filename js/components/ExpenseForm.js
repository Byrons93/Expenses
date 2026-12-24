(function () {
  const { useState, useEffect, createElement: e } = React;
  const { sanitizeDecimalInput, isValidPositiveAmount, getCurrentMonthKey } = window.AppConfig;

  function ExpenseForm({ currentUser, activeCycle, categories, onAddExpense }) {
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState(categories[0]?.name || 'Food');
    const [date, setDate] = useState(() => {
      const today = new Date().toISOString().split('T')[0];
      return today.startsWith(activeCycle) ? today : `${activeCycle}-01`;
    });
    const [error, setError] = useState('');

    // Keep default date aligned with activeCycle when user switches months
    useEffect(() => {
      const today = new Date().toISOString().split('T')[0];
      if (activeCycle === getCurrentMonthKey()) {
        setDate(today);
      } else {
        setDate(`${activeCycle}-01`);
      }
    }, [activeCycle]);

    // Ensure selected category stays valid if categories change
    useEffect(() => {
      if (categories.length > 0 && !categories.some((c) => c.name === category)) {
        setCategory(categories[0].name);
      }
    }, [categories, category]);

    const handleAmountChange = (ev) => {
      const sanitized = sanitizeDecimalInput(ev.target.value);
      setAmount(sanitized);
      if (error) setError('');
    };

    const handleSubmit = (event) => {
      event.preventDefault();
      if (!description.trim()) {
        setError('Description is required.');
        return;
      }

      if (!isValidPositiveAmount(amount)) {
        setError('Please enter a valid positive amount (e.g., 15 or 15.50).');
        return;
      }

      const parsedAmount = Math.round(parseFloat(amount) * 100) / 100;

      onAddExpense({
        id: Date.now(),
        description: description.trim(),
        amount: parsedAmount,
        category,
        date,
        createdBy: currentUser.name,
        updatedBy: null,
        updatedAt: null
      });

      setDescription('');
      setAmount('');
      setError('');
    };

    return e('section', { className: 'card' },
      e('div', { className: 'section-header' },
        e('h2', { className: 'section-title' }, 'Add New Expense')
      ),
      e('form', { className: 'expense-form', onSubmit: handleSubmit },
        e('input', {
          type: 'text',
          placeholder: 'Description (e.g., Supermarket)',
          value: description,
          onChange: (ev) => setDescription(ev.target.value),
          required: true
        }),
        e('input', {
          type: 'text',
          inputMode: 'decimal',
          placeholder: 'Amount ($0.00)',
          value: amount,
          onChange: handleAmountChange,
          required: true
        }),
        e('select', {
          value: category,
          onChange: (ev) => setCategory(ev.target.value)
        },
          categories.map((catObj) =>
            e('option', { key: catObj.name, value: catObj.name }, catObj.name)
          )
        ),
        e('input', {
          type: 'date',
          value: date,
          onChange: (ev) => setDate(ev.target.value),
          required: true
        }),
        e('button', { type: 'submit', className: 'btn btn-primary' }, '+ Add')
      ),
      error
        ? e('div', { className: 'error-banner', style: { marginTop: '12px' } }, error)
        : null
    );
  }

  window.AppComponents.ExpenseForm = ExpenseForm;
})();
