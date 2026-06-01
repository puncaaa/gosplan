from django.views.generic import TemplateView
from django.contrib.auth.mixins import LoginRequiredMixin

class AnalyticsDashboardView(LoginRequiredMixin, TemplateView):
    template_name = "analytics/dashboard.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        # Add deep analytics logic here if needed
        return context
