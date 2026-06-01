from django.views.generic import ListView, DetailView
from django.contrib.auth.mixins import LoginRequiredMixin
from django.shortcuts import redirect
from .models import WorkflowStepInstance, WorkflowInstance
from .services import WorkflowEngine
from django.utils import timezone

class ApprovalInboxView(LoginRequiredMixin, ListView):
    model = WorkflowStepInstance
    template_name = "governance/inbox.html"
    context_object_name = "pending_approvals"

    def get_queryset(self):
        # In real app, filter by user role/delegation
        return WorkflowStepInstance.objects.filter(status='PENDING').order_by('due_date')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['now'] = timezone.now()
        return context

class ApprovalDetailView(LoginRequiredMixin, DetailView):
    model = WorkflowStepInstance
    template_name = "governance/detail.html"
    context_object_name = "step"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['project'] = self.object.workflow.project
        context['history'] = self.object.workflow.step_instances.all().order_by('matrix_step__step_order')
        return context

    def post(self, request, *args, **kwargs):
        self.object = self.get_object()
        action = request.POST.get('action')
        comments = request.POST.get('comments', '')
        
        if action in ['approve', 'reject', 'return']:
            WorkflowEngine.transition(self.object, action, request.user, comments)
            
        if request.headers.get('HX-Request'):
            # If HTMX, return a success message or redirect via HX-Redirect
            return redirect('approval_inbox')
            
        return redirect('approval_inbox')
