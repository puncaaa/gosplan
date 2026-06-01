from django.views import View
from django.shortcuts import get_object_or_404, redirect
from django.contrib.auth.mixins import LoginRequiredMixin
from apps.core.models import Project
from apps.workflow.models import Workflow
from .service import WorkflowService

class StartWorkflowView(LoginRequiredMixin, View):
    def post(self, request, project_id):
        project = get_object_or_404(Project, pk=project_id)
        WorkflowService.start_workflow(project, request.user)
        return redirect('project_detail', pk=project_id)

class WorkflowActionView(LoginRequiredMixin, View):
    def post(self, request, workflow_id):
        workflow = get_object_or_404(Workflow, pk=workflow_id)
        action = request.POST.get('action')
        comments = request.POST.get('comments', '')
        
        if action == 'APPROVE':
            WorkflowService.approve_step(workflow, request.user, comments)
        elif action == 'REJECT':
            WorkflowService.reject_step(workflow, request.user, comments)
        elif action == 'RETURN':
            WorkflowService.return_to_revision(workflow, request.user, comments)
        
        return redirect('project_detail', pk=workflow.project.pk)
