(function () {
  const e = React.createElement;

  function KpiCards({ totalIncome, totalBudget, totalSpent, remainingBudget, netCashFlow }) {
    const savingsRate = totalIncome > 0 ? (netCashFlow / totalIncome) * 100 : null;

    return e('section', { className: 'kpi-grid' },
      e('div', { className: 'kpi-card' },
        e('div', { className: 'kpi-label' }, 'Total Income'),
        e('div', { className: 'kpi-value', style: { color: 'var(--success)' } },
          `$${totalIncome.toFixed(2)}`
        )
      ),
      e('div', { className: 'kpi-card' },
        e('div', { className: 'kpi-label' }, 'Total Spent'),
        e('div', { className: 'kpi-value', style: { color: 'var(--primary)' } },
          `$${totalSpent.toFixed(2)}`
        ),
        e('div', { style: { fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' } },
          `Budget: $${totalBudget.toFixed(2)} (${remainingBudget >= 0 ? `$${remainingBudget.toFixed(2)} left` : `$${Math.abs(remainingBudget).toFixed(2)} over`})`
        )
      ),
      e('div', { className: 'kpi-card' },
        e('div', { className: 'kpi-label' }, 'Net Balance (Income - Spent)'),
        e('div', {
          className: 'kpi-value',
          style: { color: netCashFlow < 0 ? 'var(--danger)' : 'var(--success)' }
        }, `${netCashFlow < 0 ? '-' : ''}$${Math.abs(netCashFlow).toFixed(2)}`),
        savingsRate !== null
          ? e('div', {
              style: {
                fontSize: '0.78rem',
                color: savingsRate < 0 ? 'var(--danger)' : 'var(--text-muted)',
                marginTop: '4px'
              }
            }, `Savings Rate: ${savingsRate.toFixed(1)}%`)
          : null
      )
    );
  }

  window.AppComponents.KpiCards = KpiCards;
})();

