from django.db import models

class RiskCategory(models.Model):
    name = models.CharField(max_length=100) # Technical, Financial, External, etc.
    description = models.TextField(blank=True)

    def __str__(self):
        return self.name

class ProjectRisk(models.Model):
    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='risks')
    category = models.ForeignKey(RiskCategory, on_delete=models.PROTECT)
    title = models.CharField(max_length=255)
    description = models.TextField()
    
    probability = models.IntegerField(choices=[(1, 'Very Low'), (2, 'Low'), (3, 'Medium'), (4, 'High'), (5, 'Very High')])
    impact = models.IntegerField(choices=[(1, 'Minimal'), (2, 'Minor'), (3, 'Moderate'), (4, 'Significant'), (5, 'Catastrophic')])
    
    mitigation_plan = models.TextField()
    residual_risk_level = models.IntegerField(null=True, blank=True)
    
    status = models.CharField(max_length=20, default='ACTIVE') # ACTIVE, MITIGATED, OCCURRED, CLOSED
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def risk_score(self):
        return self.probability * self.impact
