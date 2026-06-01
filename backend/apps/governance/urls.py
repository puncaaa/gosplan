from django.urls import path
from .views import ApprovalInboxView, ApprovalDetailView

urlpatterns = [
    path('inbox/', ApprovalInboxView.as_view(), name='approval_inbox'),
    path('detail/<int:pk>/', ApprovalDetailView.as_view(), name='approval_detail'),
]
