(function () {
  const e = React.createElement;

  function KpiCards({ totalBudget, totalSpent, remainingBudget }) {
    return e('section', { className: 'kpi-grid' },
      e('div', { className: 'kpi-card' },
        e('div', { className: 'kpi-label' }, 'Total Monthly Budget'),
        e('div', { className: 'kpi-value' }, `$${totalBudget.toFixed(2)}`)
      ),
      e('div', { className: 'kpi-card' },
        e('div', { className: 'kpi-label' }, 'Total Spent'),
        e('div', { className: 'kpi-value', style: { color: 'var(--primary)' } }, `$${totalSpent.toFixed(2)}`)
      ),
      e('div', { className: 'kpi-card' },
        e('div', { className: 'kpi-label' }, 'Remaining Balance'),
        e('div', {
          className: 'kpi-value',
          style: { color: remainingBudget < 0 ? 'var(--danger)' : 'var(--success)' }
        }, `$${remainingBudget.toFixed(2)}`)
      )
    );
  }

  window.AppComponents.KpiCards = KpiCards;
})();