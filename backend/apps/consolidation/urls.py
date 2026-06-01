from django.urls import path
from .views import ConsolidationDashboardView

urlpatterns = [
    path('', ConsolidationDashboardView.as_view(), name='consolidation_dashboard'),
]
