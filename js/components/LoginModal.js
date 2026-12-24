(function () {
  const { useState, createElement: e } = React;

  function LoginModal({ users, onLogin }) {
    const [selectedUsername, setSelectedUsername] = useState(users[0].username);
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = (event) => {
      event.preventDefault();
      const matchedUser = users.find(
        (u) => u.username === selectedUsername && u.pin === pin.trim()
      );

      if (!matchedUser) {
        setError('Invalid PIN. Please try again.');
        return;
      }

      setError('');
      onLogin(matchedUser);
    };

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-box' },
        e('div', { className: 'modal-header' },
          e('h2', { className: 'section-title' }, 'Sign In to Expense Tracker')
        ),
        e('form', { className: 'form-stack', onSubmit: handleSubmit },
          e('div', { className: 'form-group' },
            e('label', null, 'Select User Account'),
            e('select', {
              value: selectedUsername,
              onChange: (ev) => {
                setSelectedUsername(ev.target.value);
                setError('');
              }
            },
              users.map((user) =>
                e('option', { key: user.id, value: user.username },
                  `${user.name} (${user.role.toUpperCase()})`
                )
              )
            )
          ),
          e('div', { className: 'form-group' },
            e('label', null, 'Security PIN'),
            e('input', {
              type: 'password',
              placeholder: 'Enter your PIN',
              value: pin,
              onChange: (ev) => setPin(ev.target.value),
              required: true,
              autoFocus: true
            })
          ),
          error ? e('div', { className: 'error-banner' }, error) : null,
          e('button', { type: 'submit', className: 'btn btn-primary' }, 'Access Dashboard'),
          e('p', { style: { fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' } },
            'Default PINs — Admin: 1234 | Analyst: 0000'
          )
        )
      )
    );
  }

  window.AppComponents.LoginModal = LoginModal;
})();
