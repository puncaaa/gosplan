import uuid
from django.db import models
from django.conf import settings

class WorkflowBaseModel(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True, null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    
    class Meta:
        abstract = True

class WorkflowTemplate(WorkflowBaseModel):
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    version = models.PositiveIntegerField(default=1)
    is_active = models.BooleanField(default=True, db_index=True)
    is_deleted = models.BooleanField(default=False, db_index=True)
    
    # Configuration for dynamic routing
    routing_config = models.JSONField(default=dict, help_text="Global routing rules (budget, risk thresholds)")

    class Meta:
        verbose_name = "Workflow Template"
        unique_together = ['name', 'version']
        indexes = [
            models.Index(fields=['name', 'version']),
        ]

    def __str__(self):
        return f"{self.name} (v{self.version})"

class WorkflowStep(WorkflowBaseModel):
    template = models.ForeignKey(WorkflowTemplate, on_delete=models.CASCADE, related_name='steps', db_index=True)
    order = models.PositiveIntegerField()
    name = models.CharField(max_length=100)
    
    role_required = models.CharField(
        max_length=50, 
        choices=[
            ('INITIATOR', 'Initiator'),
            ('DEPARTMENT_HEAD', 'Department Head'),
            ('FINANCE_MANAGER', 'Finance Manager'),
            ('RISK_OFFICER', 'Risk Officer'),
            ('LEGAL_COUNSEL', 'Legal Counsel'),
            ('CFO', 'CFO'),
            ('CEO', 'CEO'),
            ('BOARD_MEMBER', 'Board Member'),
            ('ADMIN', 'Administrator')
        ],
        default='APPROVER'
    )
    
    # SLA & Escalation
    sla_hours = models.PositiveIntegerField(default=48, help_text="Time allocated for this step before SLA breach")
    escalation_role = models.CharField(max_length=50, blank=True, help_text="Role to escalate to if SLA is breached")
    
    # Conditional Logic
    condition_logic = models.JSONField(
        default=dict, 
        blank=True, 
        help_text="Step-specific conditions (e.g., skip if budget < 1M)"
    )
    
    can_edit_project = models.BooleanField(default=False)
    is_deleted = models.BooleanField(default=False, db_index=True)
    
    escalation_policy = models.ForeignKey('EscalationPolicy', on_delete=models.SET_NULL, null=True, blank=True)

    
    class Meta:
        ordering = ['order']
        unique_together = ['template', 'order']
        indexes = [
            models.Index(fields=['template', 'order']),
        ]

    def __str__(self):
        return f"{self.template.name} - Step {self.order}: {self.name}"

class Workflow(WorkflowBaseModel):
    class Status(models.TextChoices):
        DRAFT = 'DRAFT', 'Draft'
        IN_PROGRESS = 'IN_PROGRESS', 'In Progress'
        APPROVED = 'APPROVED', 'Approved'
        REJECTED = 'REJECTED', 'Rejected'
        CANCELLED = 'CANCELLED', 'Cancelled'
        SLA_BREACHED = 'SLA_BREACHED', 'SLA Breached'

    project = models.ForeignKey('core.Project', on_delete=models.CASCADE, related_name='workflows')
    template = models.ForeignKey(WorkflowTemplate, on_delete=models.PROTECT, db_index=True, null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT, db_index=True)
    current_step = models.ForeignKey(WorkflowStep, on_delete=models.SET_NULL, null=True, blank=True, db_index=True)
    
    initiator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='initiated_workflows', null=True, blank=True)

    is_parallel = models.BooleanField(default=False, help_text="True if approvals happen simultaneously")
    deadline = models.DateTimeField(null=True, blank=True)
    reminder_time = models.DateTimeField(null=True, blank=True)

    
    # Governance tracking
    is_priority = models.BooleanField(default=False)
    target_completion_date = models.DateTimeField(null=True, blank=True)
    
    last_step_start_at = models.DateTimeField(auto_now_add=True, null=True, blank=True, help_text="Timestamp when the current step was entered")
    sla_breach_at = models.DateTimeField(null=True, blank=True, help_text="Calculated timestamp when SLA will be breached")


    class Meta:

        indexes = [
            models.Index(fields=['status', 'created_at']),
        ]

    def __str__(self):
        return f"Workflow for {self.project.unique_code} ({self.status})"

class ApprovalHistory(WorkflowBaseModel):
    workflow = models.ForeignKey(Workflow, on_delete=models.CASCADE, related_name='history')
    step = models.ForeignKey(WorkflowStep, on_delete=models.SET_NULL, null=True, blank=True)
    approver = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    
    action = models.CharField(max_length=20, choices=[
        ('SUBMIT', 'Submit'),
        ('APPROVE', 'Approve'),
        ('REJECT', 'Reject'),
        ('REQUEST_CHANGES', 'Request Changes'),
        ('CANCEL', 'Cancel'),
        ('ESCALATE', 'Escalate')
    ], db_index=True, null=True, blank=True)

    
    comments = models.TextField(blank=True)
    
    # Compliance snapshot
    data_snapshot = models.JSONField(null=True, blank=True, help_text="Immutable snapshot of project data at time of approval")
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)

class EscalationPolicy(WorkflowBaseModel):
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name

class EscalationRule(WorkflowBaseModel):
    class ActionType(models.TextChoices):
        REASSIGN_TO_SUPERIOR = 'REASSIGN_TO_SUPERIOR', 'Reassign to Superior'
        REASSIGN_TO_ROLE = 'REASSIGN_TO_ROLE', 'Reassign to Role'
        REASSIGN_TO_DEPUTY = 'REASSIGN_TO_DEPUTY', 'Reassign to Deputy'
        NOTIFY_STAKEHOLDERS = 'NOTIFY_STAKEHOLDERS', 'Notify Stakeholders'
        EMERGENCY_OVERRIDE = 'EMERGENCY_OVERRIDE', 'Emergency Override'

    policy = models.ForeignKey(EscalationPolicy, on_delete=models.CASCADE, related_name='rules')
    order = models.PositiveIntegerField()
    
    delay_hours = models.PositiveIntegerField(help_text="Hours after SLA breach before this rule triggers")
    action_type = models.CharField(max_length=50, choices=ActionType.choices)
    
    target_role = models.CharField(max_length=50, blank=True, help_text="Used if action is REASSIGN_TO_ROLE")
    
    class Meta:
        ordering = ['order']
        unique_together = ['policy', 'order']

class EscalationExecutionLog(WorkflowBaseModel):
    workflow = models.ForeignKey(Workflow, on_delete=models.CASCADE, related_name='escalations')
    rule = models.ForeignKey(EscalationRule, on_delete=models.SET_NULL, null=True)
    
    previous_assignee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='escalated_from')
    new_assignee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='escalated_to')
    
    action_taken = models.CharField(max_length=100)
    rationale = models.TextField()
    
    executed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "Escalation execution logs"
        indexes = [
            models.Index(fields=['workflow', 'executed_at']),
        ]



class WorkflowStepAssignment(WorkflowBaseModel):
    workflow = models.ForeignKey(Workflow, on_delete=models.CASCADE, related_name='assignments')
    step = models.ForeignKey(WorkflowStep, on_delete=models.CASCADE)
    assignee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    
    status = models.CharField(max_length=20, choices=[
        ('PENDING', 'Pending'),
        ('IN_PROGRESS', 'In Progress'),
        ('COMPLETED', 'Completed'),
        ('SKIPPED', 'Skipped')
    ], default='PENDING')
    
    assigned_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ['workflow', 'step']
        ordering = ['step__order']

    def __str__(self):
        return f"{self.workflow.project.unique_code} - {self.step.name} -> {self.assignee}"
