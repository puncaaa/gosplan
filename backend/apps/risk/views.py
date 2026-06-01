from django.views.generic import ListView
from django.contrib.auth.mixins import LoginRequiredMixin
from django.db.models import Count
from .models import ProjectRisk

class RiskDashboardView(LoginRequiredMixin, ListView):
    model = ProjectRisk
    template_name = "risk/dashboard.html"
    context_object_name = "risks"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        # Aggregate data for heatmap (probability x impact)
        heatmap_data = ProjectRisk.objects.values('probability', 'impact').annotate(count=Count('id'))
        
        # Initialize 5x5 matrix
        matrix = [[0 for _ in range(5)] for _ in range(5)]
        for item in heatmap_data:
            # probability and impact are 1-5, matrix is 0-4
            matrix[item['impact']-1][item['probability']-1] = item['count']
        
        context['heatmap_matrix'] = matrix
        return context
