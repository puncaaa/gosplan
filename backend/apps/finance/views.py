from django.views.generic import ListView
from django.contrib.auth.mixins import LoginRequiredMixin
from .models import FinanceEntry

class FinanceListView(LoginRequiredMixin, ListView):
    model = FinanceEntry
    template_name = "finance/list.html"
    context_object_name = "entries"

    def get_queryset(self):
        user = self.request.user
        if user.role == 'ADMIN':
            return FinanceEntry.objects.all().order_by('-fiscal_year', '-fiscal_quarter')
        return FinanceEntry.objects.filter(project__subsidiary=user.company).order_by('-fiscal_year', '-fiscal_quarter')
