from django.urls import path
from .views import (
    BudgetItemUpdateView, PaymentScheduleUpdateView, PlanFactView, 
    FactReceiverView, BudgetItemCreateView, BudgetCellUpdateAPIView,
    BudgetExecutionStatsAPIView, BudgetFactListCreateAPIView,
    BudgetFactDetailAPIView, BudgetFactDownloadAPIView,
    BudgetExportAPIView, BudgetRedistributionAPIView,
    BudgetFactImportAPIView
)

urlpatterns = [
    path('stats/', BudgetExecutionStatsAPIView.as_view(), name='budget_stats'),
    path('item/cell-update/<int:item_id>/', BudgetCellUpdateAPIView.as_view(), name='budget_cell_update'),
    path('item/add/<int:project_id>/', BudgetItemCreateView.as_view(), name='budget_item_create'),
    path('item/<int:pk>/update/', BudgetItemUpdateView.as_view(), name='budget_item_update'),
    path('schedule/<int:project_id>/update/', PaymentScheduleUpdateView.as_view(), name='payment_schedule_update'),
    path('plan-fact/<int:pk>/', PlanFactView.as_view(), name='project_plan_fact'),
    path('fact-receiver/', FactReceiverView.as_view(), name='fact_receiver'),
    path('facts/', BudgetFactListCreateAPIView.as_view(), name='budget_fact_list_create'),
    path('facts/<int:pk>/', BudgetFactDetailAPIView.as_view(), name='budget_fact_detail'),
    path('facts/<int:pk>/download/', BudgetFactDownloadAPIView.as_view(), name='budget_fact_download'),
    path('facts/import/', BudgetFactImportAPIView.as_view(), name='budget_fact_import'),
    path('export/', BudgetExportAPIView.as_view(), name='budget_export'),
    path('redistribute/', BudgetRedistributionAPIView.as_view(), name='budget_redistribute'),
]

