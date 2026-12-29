(function () {
  const { storageService } = window.AppServices;

  function useAuth({
    clearWorkspaceState,
    setCurrentUser,
    setActiveView,
    setIsMobileMenuOpen
  }) {
    // LoginModal already verifies the PIN and updates attempt counters.
    // Never save the previously loaded list of users during sign-in.
    const handleLogin = (user) => {
      if (!user || user.isLocked || !user.workspaceId) {
        throw new Error('Invalid workspace session.');
      }
      storageService.saveActiveSession(user);
      clearWorkspaceState();
      setCurrentUser(user);
      setActiveView('dashboard');
      setIsMobileMenuOpen(false);
    };

    const handleLogout = () => {
      storageService.clearActiveSession();
      clearWorkspaceState();
      setCurrentUser(null);
      setActiveView('dashboard');
      setIsMobileMenuOpen(false);
    };

    return { handleLogin, handleLogout };
  }

  window.AppHooks = window.AppHooks || {};
  window.AppHooks.useAuth = useAuth;
})();
