(function () {
  const {
    getCurrentMonthKey
  } = window.AppConfig;

  const LOCAL_KEYS = {
    THEME: 'tracker_theme',
    ACTIVE_USER: 'tracker_active_user',
    ACTIVE_CYCLE: 'tracker_active_cycle'
  };

  const sessionService = {

    // Get the authenticated workspace
    getActiveWorkspaceId() {
      const saved = sessionStorage.getItem(
        LOCAL_KEYS.ACTIVE_USER
      );

      if (!saved) {
        throw new Error(
          'No active workspace session.'
        );
      }

      try {
        const parsed = JSON.parse(saved);

        return parsed.workspaceId || 'ws_default';
      } catch (_) {
        throw new Error(
          'Invalid active workspace session.'
        );
      }
    },

    // Theme preferences
    getTheme() {
      return localStorage.getItem(
        LOCAL_KEYS.THEME
      ) || 'light';
    },

    saveTheme(theme) {
      localStorage.setItem(
        LOCAL_KEYS.THEME,
        theme
      );
    },

    // User session
    getActiveSession() {
      const saved = sessionStorage.getItem(
        LOCAL_KEYS.ACTIVE_USER
      );

      if (!saved) return null;

      try {
        return JSON.parse(saved);
      } catch (_) {
        return null;
      }
    },

    saveActiveSession(user) {
      sessionStorage.setItem(
        LOCAL_KEYS.ACTIVE_USER,
        JSON.stringify(user)
      );
    },

    clearActiveSession() {
      sessionStorage.removeItem(
        LOCAL_KEYS.ACTIVE_USER
      );
    },

    // Active monthly cycle
    getActiveCycle() {
      return localStorage.getItem(
        LOCAL_KEYS.ACTIVE_CYCLE
      ) || getCurrentMonthKey();
    },

    saveActiveCycle(cycleKey) {
      localStorage.setItem(
        LOCAL_KEYS.ACTIVE_CYCLE,
        cycleKey
      );
    }
  };

  window.AppServices = window.AppServices || {};

  window.AppServices.sessionService = sessionService;
})();