(function () {
  const { useState, createElement: e } = React;
  const { CATEGORIES } = window.AppConfig;

  function ExpenseForm({ currentUser, onAddExpense }) {
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('Food');
    const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

    const handleSubmit = (event) => {
      event.preventDefault();
      if (!description.trim() || !amount) return;

      onAddExpense({
        id: Date.now(),
        description: description.trim(),
        amount: parseFloat(amount),
        category,
        date,
        createdBy: currentUser.name,
        updatedBy: null,
        updatedAt: null
      });

      setDescription('');
      setAmount('');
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
          type: 'number',
          step: '0.01',
          placeholder: 'Amount ($)',
          value: amount,
          onChange: (ev) => setAmount(ev.target.value),
          required: true
        }),
        e('select', {
          value: category,
          onChange: (ev) => setCategory(ev.target.value)
        },
          CATEGORIES.map((cat) => e('option', { key: cat, value: cat }, cat))
        ),
        e('input', {
          type: 'date',
          value: date,
          onChange: (ev) => setDate(ev.target.value),
          required: true
        }),
        e('button', { type: 'submit', className: 'btn btn-primary' }, '+ Add')
      )
    );
  }

  window.AppComponents.ExpenseForm = ExpenseForm;
})();
