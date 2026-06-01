from django.db import models

class ValidationRule(models.Model):
    class RuleType(models.TextChoices):
        MATH = 'MATH', 'Mathematical Equation'
        REQUIRED = 'REQUIRED', 'Required Field'
        TRU_CHECK = 'TRU_CHECK', 'TRU Dictionary Match'
        THRESHOLD = 'THRESHOLD', 'Budget Threshold'

    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=255)
    description = models.TextField()
    rule_type = models.CharField(max_length=20, choices=RuleType.choices)
    is_active = models.BooleanField(default=True)
    
    def __str__(self):
        return self.name

class ValidationErrorLog(models.Model):
    project = models.ForeignKey('core.Project', on_delete=models.CASCADE, related_name='validation_errors')
    rule = models.ForeignKey(ValidationRule, on_delete=models.CASCADE)
    context_data = models.JSONField(help_text="Details of the failure (e.g. expected 100, got 90)")
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    is_resolved = models.BooleanField(default=False)

    def __str__(self):
        return f"Error: {self.rule.code} on {self.project.unique_code}"
