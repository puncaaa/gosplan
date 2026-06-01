from django.urls import path
from .views import StartWorkflowView, WorkflowActionView

urlpatterns = [
    path('start/<int:project_id>/', StartWorkflowView.as_view(), name='workflow_start'),
    path('action/<uuid:workflow_id>/', WorkflowActionView.as_view(), name='workflow_action'),
]
