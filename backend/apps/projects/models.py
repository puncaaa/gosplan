from django.db import models
from django.conf import settings
from django.core.serializers.json import DjangoJSONEncoder

class ProjectType(models.Model):
    name = models.CharField(max_length=100)
    schema = models.JSONField(help_text="JSON Schema for dynamic fields")
    
    def __str__(self):
        return self.name

class Project(models.Model):
    class Phase(models.TextChoices):
        CP_1 = 'CP_1', 'CP_1'
        CP_10 = 'CP_10', 'CP_10'
        CP_20 = 'CP_20', 'CP_20'
        CP_30 = 'CP_30', 'CP_30'
        CP_40 = 'CP_40', 'CP_40'

    class Status(models.TextChoices):
        PLANNING = 'PLANNING', 'Planning'
        DRAFT = 'DRAFT', 'Draft'
        IN_REVIEW = 'IN_REVIEW', 'In Review'
        APPROVED = 'APPROVED', 'Approved'
        ACTIVE = 'ACTIVE', 'Active'
        DELAYED = 'DELAYED', 'Delayed'
        SUSPENDED = 'SUSPENDED', 'Suspended'
        COMPLETED = 'COMPLETED', 'Completed'
        ARCHIVED = 'ARCHIVED', 'Archived'

    unique_code = models.CharField(max_length=50, unique=True)
    title = models.CharField(max_length=255)
    short_description = models.TextField(blank=True)
    full_description = models.TextField()
    subsidiary = models.ForeignKey('companies.Company', on_delete=models.CASCADE, related_name='projects')
    current_phase = models.CharField(max_length=10, choices=Phase.choices, default=Phase.CP_1)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PLANNING)
    
    total_budget = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    approved_budget = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    actual_spent = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    forecast_budget = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    
    start_date = models.DateField()
    planned_finish_date = models.DateField()
    actual_finish_date = models.DateField(null=True, blank=True)
    
    project_type = models.ForeignKey(ProjectType, on_delete=models.SET_NULL, null=True)
    dynamic_data = models.JSONField(default=dict, encoder=DjangoJSONEncoder)
    
    # Risk summary (denormalized for analytics)
    risk_score = models.FloatField(default=0.0)
    
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='created_projects')
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='updated_projects')
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.unique_code} - {self.title}"

class ProjectMilestone(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='milestones')
    task_code = models.CharField(max_length=20) # PH_001 etc
    task_name = models.CharField(max_length=255)
    
    planned_start = models.DateField()
    actual_start = models.DateField(null=True, blank=True)
    planned_finish = models.DateField()
    actual_finish = models.DateField(null=True, blank=True)
    
    responsible_person = models.CharField(max_length=255)
    progress_percent = models.IntegerField(default=0)
    reason_of_difference = models.TextField(blank=True)
    notes = models.TextField(blank=True)

    @property
    def difference_month(self):
        if self.actual_finish and self.planned_finish:
            diff = (self.actual_finish.year - self.planned_finish.year) * 12 + (self.actual_finish.month - self.planned_finish.month)
            return diff
        return 0

    @property
    def delay_status(self):
        if self.actual_finish and self.planned_finish and self.actual_finish > self.planned_finish:
            return "Delayed"
        return "On Track"
