import uuid
from django.db import models

class FinanceEntry(models.Model):
    class Category(models.TextChoices):

        CAPEX = 'CAPEX', 'CAPEX'
        OPEX = 'OPEX', 'OPEX'

    project = models.ForeignKey('core.Project', on_delete=models.CASCADE, related_name='finance_entries')
    fiscal_year = models.IntegerField()
    fiscal_quarter = models.IntegerField(choices=[(1, 'Q1'), (2, 'Q2'), (3, 'Q3'), (4, 'Q4')])
    
    category = models.CharField(max_length=10, choices=Category.choices)
    subcategory = models.CharField(max_length=50) # IT, Infrastructure, etc.
    
    amount_planned = models.DecimalField(max_digits=20, decimal_places=2)
    amount_actual = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, default='KZT')
    comment = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True, null=True, blank=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)



    @property
    def variance(self):
        return self.amount_planned - self.amount_actual

    @property
    def variance_percent(self):
        if self.amount_planned != 0:
            return (self.variance / self.amount_planned) * 100
        return 0
