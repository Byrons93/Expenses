(function () {
  const { useState, createElement: e } = React;

  function LoginModal({ users, onFailedAttempt, onLogin }) {
    const [selectedUsername, setSelectedUsername] = useState(users[0]?.username || '');
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');

    const selectedUser = users.find((u) => u.username === selectedUsername);
    const isLocked = Boolean(selectedUser && selectedUser.isLocked);
    const failedAttempts = selectedUser ? (selectedUser.failedAttempts || 0) : 0;

    const handleUserSelect = (ev) => {
      setSelectedUsername(ev.target.value);
      setPin('');
      setError('');
    };

    const handleSubmit = (event) => {
      event.preventDefault();
      if (!selectedUser) return;

      // Prevent login immediately if account is already locked
      if (selectedUser.isLocked) {
        setError('This account is locked due to 3 failed PIN attempts. Please contact an Administrator to unlock it.');
        return;
      }

      if (selectedUser.pin !== pin.trim()) {
        const result = onFailedAttempt(selectedUser.id);
        setPin('');

        if (result && result.locked) {
          setError('Account locked after 3 failed attempts. Please request an Administrator to unlock your account.');
        } else {
          const remaining = result ? result.remaining : Math.max(0, 2 - failedAttempts);
          setError(`Invalid PIN. Warning: ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before account lockout.`);
        }
        return;
      }

      setError('');
      setPin('');
      onLogin(selectedUser);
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
              onChange: handleUserSelect
            },
              users.map((user) =>
                e('option', { key: user.id, value: user.username },
                  `${user.name} (${user.role.toUpperCase()})${user.isLocked ? ' — [LOCKED]' : ''}`
                )
              )
            )
          ),

          isLocked
            ? e('div', {
                className: 'error-banner',
                style: { padding: '12px', fontWeight: '600', lineHeight: '1.4' }
              },
                '🔒 Account Locked: Maximum failed PIN attempts (3/3) reached. An Administrator must unlock this account from "Manage Users".'
              )
            : e(React.Fragment, null,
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
                e('button', { type: 'submit', className: 'btn btn-primary' }, 'Access Dashboard')
              ),

          e('p', { style: { fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' } },
            'Security Policy: Accounts lock automatically after 3 consecutive failed PIN attempts.'
          )
        )
      )
    );
  }

  window.AppComponents.LoginModal = LoginModal;
})();
