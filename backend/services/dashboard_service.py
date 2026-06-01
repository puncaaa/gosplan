from django.db.models import Sum, Count, Q
from apps.projects.models import Project
from apps.finance.models import FinanceEntry

class DashboardService:
    @staticmethod
    def get_portfolio_summary(company_id=None):
        queryset = Project.objects.all()
        if company_id:
            queryset = queryset.filter(subsidiary_id=company_id)

        stats = queryset.aggregate(
            total_projects=Count('id'),
            total_budget=Sum('total_budget'),
            total_spent=Sum('actual_spent'),
            avg_completion=Sum('completion_percent') / Count('id') if queryset.exists() else 0
        )

        # Status distribution
        status_dist = queryset.values('status').annotate(count=Count('id'))

        # Finance variance
        finance_qs = FinanceEntry.objects.all()
        if company_id:
            finance_qs = finance_qs.filter(project__subsidiary_id=company_id)
        
        finance_summary = finance_qs.aggregate(
            total_planned=Sum('amount_planned'),
            total_actual=Sum('amount_actual')
        )

        return {
            'stats': stats,
            'status_distribution': list(status_dist),
            'finance_summary': finance_summary
        }
