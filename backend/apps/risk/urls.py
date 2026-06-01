from django.urls import path
from .views import RiskDashboardView

urlpatterns = [
    path('', RiskDashboardView.as_view(), name='risk_dashboard'),
]
