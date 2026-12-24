(function () {
  const e = React.createElement;
  const { formatMonthLabel } = window.AppConfig;

  const VIEW_META = {
    comparison: {
      icon: '⚖️',
      title: 'Month-over-Month Expense Comparison',
      subtitle: 'Compare spending and budget performance between two monthly cycles.',
      description: 'This workspace is ready for Step 2: comparing any two cycles (e.g., Current Month vs. Previous Month) across all categories with dollar and percentage variance indicators.'
    },
    annual: {
      icon: '📈',
      title: 'Annual Expense & Budget Report',
      subtitle: 'Full 12-month overview, category matrix, and yearly totals.',
      description: 'This workspace is ready for Step 3: aggregating all monthly cycles of a selected year into a 12-month bar chart, monthly averages, and annual category breakdown.'
    },
    print: {
      icon: '🖨️',
      title: 'Printable & Exportable Report',
      subtitle: 'Clean print-ready layout and CSV/Excel export tools.',
      description: 'This workspace is ready for Step 4: generating a formatted report for the selected cycle or full year with clean print styling (@media print) and CSV download.'
    }
  };

  function ReportPlaceholderView({ viewKey, activeCycle, onBackToDashboard }) {
    const meta = VIEW_META[viewKey] || VIEW_META.comparison;

    return e('div', { className: 'container' },
      e('div', { className: 'view-banner' },
        e('div', null,
          e('h2', null, meta.title),
          e('p', null, `${meta.subtitle} — Active Cycle: ${formatMonthLabel(activeCycle)}`)
        ),
        e('button', {
          className: 'btn btn-secondary no-print',
          onClick: onBackToDashboard
        }, '← Back to Dashboard')
      ),

      e('section', { className: 'card' },
        e('div', { className: 'placeholder-box' },
          e('div', { className: 'placeholder-icon' }, meta.icon),
          e('h3', null, `${meta.title} — Layout Ready`),
          e('p', null, meta.description),
          e('button', {
            className: 'btn btn-primary no-print',
            onClick: onBackToDashboard,
            style: { marginTop: '8px' }
          }, 'Return to Dashboard')
        )
      )
    );
  }

  window.AppComponents.ReportPlaceholderView = ReportPlaceholderView;
})();
