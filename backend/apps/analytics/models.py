from django.db import models

class ProjectSnapshot(models.Model):
    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='snapshots')
    snapshot_date = models.DateField(auto_now_add=True)
    
    # Snapshot of key metrics
    total_budget = models.DecimalField(max_digits=20, decimal_places=2)
    actual_spent = models.DecimalField(max_digits=20, decimal_places=2)
    completion_percent = models.IntegerField()
    status = models.CharField(max_length=20)
    risk_score = models.FloatField()
    
    # JSON blob for historical trend analysis
    raw_data = models.JSONField()

    class Meta:
        unique_together = ('project', 'snapshot_date')
        ordering = ['-snapshot_date']

class KPIDashboard(models.Model):
    name = models.CharField(max_length=100)
    metric_key = models.CharField(max_length=50) # e.g. 'total_capex'
    value = models.DecimalField(max_digits=20, decimal_places=2)
    last_updated = models.DateTimeField(auto_now=True)
    tenant = models.ForeignKey('companies.Company', on_delete=models.CASCADE)
