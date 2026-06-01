from django.db import models

class ConsolidationGroup(models.Model):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    # The parent holding company that owns this group
    holding_company = models.ForeignKey('companies.Company', on_delete=models.CASCADE, related_name='consolidations')

    def __str__(self):
        return self.name

class ConsolidationLink(models.Model):
    group = models.ForeignKey(ConsolidationGroup, on_delete=models.CASCADE, related_name='links')
    budget_item = models.ForeignKey('budget.BudgetItem', on_delete=models.CASCADE, related_name='consolidation_links')
    
    added_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ('group', 'budget_item')

    def __str__(self):
        return f"{self.group.name} -> {self.budget_item.tru_code}"
