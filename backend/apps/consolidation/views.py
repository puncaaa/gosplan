from django.views.generic import ListView
from apps.core.models import Project
from django.db.models import Sum, Count, F, Q
from apps.companies.models import Company
from apps.finance.models import FinanceEntry

class ConsolidationDashboardView(ListView):
    model = Company
    template_name = 'consolidation/dashboard.html'
    context_object_name = 'company_stats'
    paginate_by = 5
    
    def get_queryset(self):
        user = self.request.user
        qs = Company.objects.annotate(
            project_count=Count('core_projects', filter=Q(core_projects__created_by=user) if user.role == 'INITIATOR' else Q()),
            total_budget=Sum('core_projects__total_budget', filter=Q(core_projects__created_by=user) if user.role == 'INITIATOR' else Q()),
            total_actual=Sum('core_projects__finance_entries__amount_actual', filter=Q(core_projects__created_by=user) if user.role == 'INITIATOR' else Q())
        ).filter(project_count__gt=0)
        return qs.order_by('-total_budget')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        user = self.request.user
        
        # Portfolio Summary
        projects = Project.objects.all()
        if user.role == 'INITIATOR':
            projects = projects.filter(created_by=user)
            
        context['total_projects'] = projects.count()
        context['total_budget'] = projects.aggregate(Sum('total_budget'))['total_budget__sum'] or 0
        context['approved_projects'] = projects.filter(status='APPROVED').count()
        
        # Global Actual Spend
        finance_qs = FinanceEntry.objects.all()
        if user.role == 'INITIATOR':
            finance_qs = finance_qs.filter(project__created_by=user)
            
        finance_summary = finance_qs.aggregate(
            actual=Sum('amount_actual'),
            planned=Sum('amount_planned')
        )
        context['total_actual'] = finance_summary['actual'] or 0
        if finance_summary['planned'] and finance_summary['planned'] > 0:
            context['execution_percent'] = (finance_summary['actual'] / finance_summary['planned']) * 100
        else:
            context['execution_percent'] = 0
        
        # Chart Data: Budget by Company
        chart_qs = Company.objects.annotate(
            total_budget=Sum('core_projects__total_budget', filter=Q(core_projects__created_by=user) if user.role == 'INITIATOR' else Q())
        ).filter(total_budget__gt=0).order_by('-total_budget')[:10]
        
        context['chart_labels'] = [c.short_name or c.name for c in chart_qs]
        context['chart_data'] = [float(c.total_budget or 0) for c in chart_qs]
        
        # Chart Data: Status Distribution
        status_stats = projects.values('status').annotate(count=Count('id'))
        context['status_labels'] = [s['status'] for s in status_stats]
        context['status_data'] = [s['count'] for s in status_stats]
        
        # Recent activity
        context['recent_projects'] = projects.order_by('-created_at')[:5]
        
        return context
