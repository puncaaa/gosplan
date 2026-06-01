from django.db.models import Sum
from apps.projects.models import Project
from apps.analytics.models import KPIDashboard

class AnalyticsService:
    @staticmethod
    def recalculate_portfolio_kpis(company=None):
        """
        Aggregates project data into fast-access KPI tables.
        """
        projects = Project.objects.all()
        if company:
            projects = projects.filter(subsidiary=company)
        
        # 1. Total Portfolio Budget
        total_budget = projects.aggregate(total=Sum('total_budget'))['total'] or 0
        
        # 2. Total Actual Spent
        total_spent = projects.aggregate(total=Sum('actual_spent'))['total'] or 0
        
        # 3. Budget Utilization Rate
        utilization = (total_spent / total_budget * 100) if total_budget > 0 else 0
        
        # Save to KPIDashboard for the tenant (or global admin)
        # For demo, we'll just return these values
        return {
            'total_budget': total_budget,
            'total_spent': total_spent,
            'utilization': utilization,
            'project_count': projects.count()
        }
