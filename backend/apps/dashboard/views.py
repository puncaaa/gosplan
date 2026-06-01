from django.views.generic import TemplateView
from django.contrib.auth.mixins import LoginRequiredMixin
from apps.projects.models import Project
from apps.analytics.services import AnalyticsService
import json
from apps.finance.models import FinanceEntry
from django.db.models import Sum, Count

class DashboardView(LoginRequiredMixin, TemplateView):
    template_name = "dashboard/index.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        from apps.platform.models import DashboardWidget
        from apps.platform.services import DashboardService
        
        # Real Analytics Aggregates
        stats = AnalyticsService.recalculate_portfolio_kpis()
        context['stats'] = stats
        
        # Динамические виджеты
        dynamic_widgets = DashboardWidget.objects.filter(is_active=True).order_by('position')
        processed_widgets = []
        for w in dynamic_widgets:
            processed_widgets.append({
                'instance': w,
                'data': DashboardService.get_widget_data(w)
            })
        context['dynamic_widgets'] = processed_widgets
        
        # 4. Chart Data (Last 6 months/quarters)
        # For demo, we'll aggregate by fiscal_quarter
        finance_data = FinanceEntry.objects.values('fiscal_year', 'fiscal_quarter').annotate(
            total_planned=Sum('amount_planned'),
            total_actual=Sum('amount_actual')
        ).order_by('fiscal_year', 'fiscal_quarter')
        
        context['budget_labels'] = [f"Q{d['fiscal_quarter']} {d['fiscal_year']}" for d in finance_data]
        context['budget_planned'] = [float(d['total_planned']) for d in finance_data]
        context['budget_actual'] = [float(d['total_actual']) for d in finance_data]
        
        # 5. Status Distribution for Pie Chart
        status_data = Project.objects.values('status').annotate(count=Count('id'))
        context['status_labels'] = [d['status'] for d in status_data]
        context['status_values'] = [d['count'] for d in status_data]

        context['recent_projects'] = Project.objects.order_by('-created_at')[:5]
        return context
