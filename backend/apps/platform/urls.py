from django.urls import path
from .views import (
    AdminStudioDashboardView, FormBuilderView, WorkflowDesignerView, 
    RuleEngineListView, DashboardStudioView, WidgetBuilderView
)

urlpatterns = [
    path('studio/', AdminStudioDashboardView.as_view(), name='admin_studio'),
    path('studio/builder/<int:pk>/', FormBuilderView.as_view(), name='form_builder'),
    path('studio/workflow/', WorkflowDesignerView.as_view(), name='workflow_designer'),
    path('studio/rules/', RuleEngineListView.as_view(), name='rule_engine'),
    path('studio/dashboard/', DashboardStudioView.as_view(), name='dashboard_studio'),
    path('studio/widget-builder/<int:pk>/', WidgetBuilderView.as_view(), name='widget_builder'),
]
