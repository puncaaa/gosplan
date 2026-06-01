from django.db import models

class StaffingRecord(models.Model):
    project = models.ForeignKey('projects.Project', on_delete=models.CASCADE, related_name='staffing_records')
    department = models.CharField(max_length=100)
    position_name = models.CharField(max_length=255)
    headcount = models.IntegerField(default=1)
    monthly_salary = models.DecimalField(max_digits=12, decimal_places=2)
    bonuses = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    taxes = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    
    @property
    def total_monthly_cost(self):
        return (self.monthly_salary + self.bonuses + self.taxes) * self.headcount

    @property
    def yearly_cost(self):
        return self.total_monthly_cost * 12
