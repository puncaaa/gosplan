from django.db import models
from django.conf import settings
from django.utils import timezone

class WorkflowTemplate(models.Model):
    name = models.CharField(max_length=100)
    description = models.TextField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

class ApprovalMatrix(models.Model):
    template = models.ForeignKey(WorkflowTemplate, on_delete=models.CASCADE, related_name='steps')
    step_order = models.IntegerField()
    role_required = models.CharField(max_length=50) # e.g. 'CEO', 'CFO', 'IT_DIRECTOR'
    min_amount = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    max_amount = models.DecimalField(max_digits=20, decimal_places=2, null=True, blank=True)
    condition_expression = models.CharField(max_length=255, blank=True, help_text="Python-like expression for complex logic")
    
    sla_hours = models.IntegerField(default=48)
    
    def __str__(self):
        return f"{self.template.name} - Step {self.step_order}"

class WorkflowInstance(models.Model):
    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='workflow_instances')
    template = models.ForeignKey(WorkflowTemplate, on_delete=models.PROTECT)
    current_step = models.IntegerField(default=1)
    status = models.CharField(max_length=20, default='IN_PROGRESS')
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

class WorkflowStepInstance(models.Model):
    workflow = models.ForeignKey(WorkflowInstance, on_delete=models.CASCADE, related_name='step_instances')
    matrix_step = models.ForeignKey(ApprovalMatrix, on_delete=models.PROTECT)
    approver = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    status = models.CharField(max_length=20, default='PENDING') # PENDING, APPROVED, REJECTED, ESCALATED
    due_date = models.DateTimeField()
    comments = models.TextField(blank=True)
    action_at = models.DateTimeField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if not self.due_date:
            self.due_date = timezone.now() + timezone.timedelta(hours=self.matrix_step.sla_hours)
        super().save(*args, **kwargs)
