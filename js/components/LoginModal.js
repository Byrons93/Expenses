(function () {
  const { useState, createElement: e } = React;
  const { storageService } = window.AppServices;

  function LoginModal({ onLoginSuccess, onAccountLocked }) {
    const [mode, setMode] = useState('login'); // 'login' | 'register'
    const [username, setUsername] = useState('');
    const [pin, setPin] = useState('');
    const [fullName, setFullName] = useState('');
    const [workspaceName, setWorkspaceName] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleLoginSubmit = async (ev) => {
      ev.preventDefault();
      setError('');
      setIsSubmitting(true);

      try {
        const matchedUser = await storageService.findUserByUsername(username);
        if (!matchedUser) {
          setError('User not found.');
          setIsSubmitting(false);
          return;
        }

        if (matchedUser.isLocked) {
          setError('Account locked after 3 failed attempts. Contact your Workspace Administrator.');
          setIsSubmitting(false);
          return;
        }

        if (matchedUser.pin == null) {
          setError('This account has no valid PIN configured. Contact your Workspace Administrator.');
          setIsSubmitting(false);
          return;
        }

        if (String(matchedUser.pin).trim() !== pin.trim()) {
          const nextAttempts = (matchedUser.failedAttempts || 0) + 1;
          const willLock = nextAttempts >= 3;
          const updatedUser = {
            ...matchedUser,
            failedAttempts: nextAttempts,
            isLocked: willLock
          };
          await storageService.updateSingleUser(updatedUser);
          if (willLock && onAccountLocked) onAccountLocked(updatedUser);

          setError(
            willLock
              ? 'Account locked due to 3 consecutive failed PIN attempts.'
              : `Invalid PIN. ${3 - nextAttempts} attempt(s) remaining before lockout.`
          );
          setIsSubmitting(false);
          return;
        }

        const cleanUser = {
          ...matchedUser,
          failedAttempts: 0,
          isLocked: false
        };
        await storageService.updateSingleUser(cleanUser);
        setIsSubmitting(false);
        await onLoginSuccess(cleanUser);
      } catch (err) {
        setError('Connection error while verifying credentials.');
        setIsSubmitting(false);
      }
    };

    const handleRegisterSubmit = async (ev) => {
      ev.preventDefault();
      setError('');

      if (username.trim().length < 3) {
        setError('Username must be at least 3 characters.');
        return;
      }
      if (pin.trim().length < 4) {
        setError('PIN must be at least 4 digits/characters.');
        return;
      }

      setIsSubmitting(true);
      try {
        const newAdminUser = await storageService.createNewWorkspace({
          workspaceName: workspaceName.trim() || `${fullName || username}'s Space`,
          fullName: fullName.trim() || username.trim(),
          username: username.trim().toLowerCase(),
          pin: pin.trim()
        });
        setIsSubmitting(false);
        await onLoginSuccess(newAdminUser);
      } catch (err) {
        setError(err.message || 'Could not create workspace.');
        setIsSubmitting(false);
      }
    };

    return e('div', { className: 'modal-backdrop' },
      e('div', { className: 'modal-card', style: { maxWidth: '420px' } },
        e('div', { style: { display: 'flex', gap: '8px', marginBottom: '16px' } },
          e('button', {
            type: 'button',
            className: mode === 'login' ? 'btn btn-primary' : 'btn btn-ghost',
            style: { flex: 1 },
            onClick: () => { setMode('login'); setError(''); }
          }, 'Sign In'),
          e('button', {
            type: 'button',
            className: mode === 'register' ? 'btn btn-primary' : 'btn btn-ghost',
            style: { flex: 1 },
            onClick: () => { setMode('register'); setError(''); }
          }, '+ New Private Space')
        ),

        mode === 'login'
          ? e('form', { className: 'form-stack', onSubmit: handleLoginSubmit },
              e('div', null,
                e('h2', { className: 'section-title' }, 'Expense & Budget Login'),
                e('p', { style: { fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '4px' } },
                  'Sign in to access your isolated workspace.'
                )
              ),
              e('div', null,
                e('label', null, 'Username'),
                e('input', {
                  type: 'text',
                  placeholder: 'Enter your username',
                  value: username,
                  onChange: (ev) => setUsername(ev.target.value),
                  required: true
                })
              ),
              e('div', null,
                e('label', null, 'Security PIN'),
                e('input', {
                  type: 'password',
                  placeholder: 'Enter your PIN',
                  value: pin,
                  onChange: (ev) => setPin(ev.target.value),
                  required: true
                })
              ),
              error ? e('div', { className: 'error-text' }, error) : null,
              e('button', {
                type: 'submit',
                className: 'btn btn-primary',
                disabled: isSubmitting
              }, isSubmitting ? 'Signing in...' : 'Sign In')
            )
          : e('form', { className: 'form-stack', onSubmit: handleRegisterSubmit },
              e('div', null,
                e('h2', { className: 'section-title' }, 'Create Isolated Workspace'),
                e('p', { style: { fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '4px' } },
                  'Creates a brand new private database space. Only users you add inside Manage Users will share this data.'
                )
              ),
              e('div', null,
                e('label', null, 'Workspace / Group Name'),
                e('input', {
                  type: 'text',
                  placeholder: 'e.g. Personal Finances or Family Budget',
                  value: workspaceName,
                  onChange: (ev) => setWorkspaceName(ev.target.value),
                  required: true
                })
              ),
              e('div', null,
                e('label', null, 'Your Full Name'),
                e('input', {
                  type: 'text',
                  placeholder: 'e.g. Byron',
                  value: fullName,
                  onChange: (ev) => setFullName(ev.target.value),
                  required: true
                })
              ),
              e('div', null,
                e('label', null, 'Admin Username'),
                e('input', {
                  type: 'text',
                  placeholder: 'Choose a unique username',
                  value: username,
                  onChange: (ev) => setUsername(ev.target.value),
                  required: true
                })
              ),
              e('div', null,
                e('label', null, 'Security PIN (min 4 chars)'),
                e('input', {
                  type: 'password',
                  placeholder: 'Create a PIN',
                  value: pin,
                  onChange: (ev) => setPin(ev.target.value),
                  required: true
                })
              ),
              error ? e('div', { className: 'error-text' }, error) : null,
              e('button', {
                type: 'submit',
                className: 'btn btn-primary',
                disabled: isSubmitting
              }, isSubmitting ? 'Creating Workspace...' : 'Create My Private Space')
            )
      )
    );
  }

  window.AppComponents.LoginModal = LoginModal;
})();
