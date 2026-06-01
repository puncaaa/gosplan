from django.urls import path
from .views import InitiativeListView, InitiativeCreateView, InitiativeDetailView, ReviewerDashboardView

urlpatterns = [
    path('', InitiativeListView.as_view(), name='initiative_list'),
    path('new/', InitiativeCreateView.as_view(), name='initiative_create'),
    path('<int:pk>/', InitiativeDetailView.as_view(), name='initiative_detail'),
    path('dashboard/', ReviewerDashboardView.as_view(), name='reviewer_dashboard'),
]
