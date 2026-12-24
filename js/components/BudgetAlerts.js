(function () {
  const { useState, useMemo, createElement: e } = React;
  const { getCurrentMonthKey, formatMonthLabel } = window.AppConfig;

  function BudgetAlerts({ activeCycle, expenses, categories, budgets }) {
    const [isCollapsed, setIsCollapsed] = useState(false);

    const analysis = useMemo(() => {
      const alerts = [];
      let totalBudget = 0;
      let totalSpent = 0;

      categories.forEach((catObj) => {
        const catName = catObj.name;
        const limit = Number(budgets[catName] || 0);
        const spent = expenses
          .filter((item) => item.category === catName)
          .reduce((sum, item) => sum + item.amount, 0);

        totalBudget += limit;
        totalSpent += spent;

        if (limit > 0) {
          const pct = (spent / limit) * 100;
          if (spent > limit) {
            alerts.push({
              id: `over_${catName}`,
              severity: 'danger',
              category: catName,
              title: `${catName} exceeded its budget`,
              detail: `Spent $${spent.toFixed(2)} of $${limit.toFixed(2)} (${pct.toFixed(0)}%) — Over by $${(spent - limit).toFixed(2)}`
            });
          } else if (pct >= 80) {
            alerts.push({
              id: `warn_${catName}`,
              severity: 'warning',
              category: catName,
              title: `${catName} is nearing its limit`,
              detail: `Spent $${spent.toFixed(2)} of $${limit.toFixed(2)} (${pct.toFixed(0)}%) — $${(limit - spent).toFixed(2)} remaining`
            });
          }
        } else if (spent > 0) {
          alerts.push({
            id: `unbudgeted_${catName}`,
            severity: 'warning',
            category: catName,
            title: `Unbudgeted spending in ${catName}`,
            detail: `Spent $${spent.toFixed(2)} with a $0.00 budget limit assigned`
          });
        }
      });

      // Calculate daily safe spending pace if viewing the current calendar month
      const currentKey = getCurrentMonthKey();
      let dailyPaceMessage = null;

      if (activeCycle === currentKey && totalBudget > 0) {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const currentDay = now.getDate();
        const remainingDays = Math.max(1, daysInMonth - currentDay + 1);
        const remainingBalance = totalBudget - totalSpent;

        if (remainingBalance > 0) {
          const safeDaily = remainingBalance / remainingDays;
          dailyPaceMessage = `Safe daily spending pace for the remaining ${remainingDays} day(s) of ${formatMonthLabel(activeCycle)}: $${safeDaily.toFixed(2)}/day`;
        } else {
          dailyPaceMessage = `Total monthly budget for ${formatMonthLabel(activeCycle)} is exhausted ($${Math.abs(remainingBalance).toFixed(2)} over limit).`;
        }
      }

      // Sort danger alerts before warning alerts
      alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'danger' ? -1 : 1));

      return { alerts, dailyPaceMessage };
    }, [activeCycle, expenses, categories, budgets]);

    if (analysis.alerts.length === 0 && !analysis.dailyPaceMessage) {
      return null;
    }

    const dangerCount = analysis.alerts.filter((a) => a.severity === 'danger').length;
    const warningCount = analysis.alerts.filter((a) => a.severity === 'warning').length;

    return e('section', {
      className: 'card',
      style: {
        borderLeft: `4px solid ${
          dangerCount > 0 ? 'var(--danger)' : warningCount > 0 ? 'var(--warning)' : 'var(--success)'
        }`
      }
    },
      e('div', { className: 'section-header', style: { marginBottom: isCollapsed ? 0 : '12px' } },
        e('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
          e('h2', { className: 'section-title' }, 'Budget Alerts & Pace'),
          dangerCount > 0
            ? e('span', {
                style: {
                  background: '#fee2e2',
                  color: '#991b1b',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '0.75rem',
                  fontWeight: '700'
                }
              }, `${dangerCount} Over Limit`)
            : null,
          warningCount > 0
            ? e('span', {
                style: {
                  background: '#fef3c7',
                  color: '#92400e',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '0.75rem',
                  fontWeight: '700'
                }
              }, `${warningCount} Warning`)
            : null,
          analysis.alerts.length === 0
            ? e('span', {
                style: {
                  background: '#dcfce7',
                  color: '#166534',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '0.75rem',
                  fontWeight: '700'
                }
              }, 'All Categories On Track')
            : null
        ),
        e('button', {
          type: 'button',
          className: 'btn btn-ghost',
          onClick: () => setIsCollapsed(!isCollapsed)
        }, isCollapsed ? 'Show Details' : 'Minimize')
      ),

      !isCollapsed
        ? e('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
            analysis.alerts.map((alert) => {
              const isDanger = alert.severity === 'danger';
              return e('div', {
                key: alert.id,
                style: {
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: isDanger ? '#fef2f2' : '#fffbeb',
                  border: `1px solid ${isDanger ? '#fecaca' : '#fde68a'}`,
                  color: isDanger ? '#991b1b' : '#92400e',
                  fontSize: '0.86rem'
                }
              },
                e('strong', null, `${isDanger ? '🚨' : '⚠️'} ${alert.title}`),
                e('span', null, alert.detail)
              );
            }),

            analysis.dailyPaceMessage
              ? e('div', {
                  style: {
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    fontSize: '0.85rem',
                    color: 'var(--text-main)',
                    fontWeight: '500'
                  }
                }, `💡 ${analysis.dailyPaceMessage}`)
              : null
          )
        : null
    );
  }

  window.AppComponents.BudgetAlerts = BudgetAlerts;
})();
