from django.db import models

class BudgetItem(models.Model):
    class Category(models.TextChoices):
        IT_SERVICES = 'IT Services', 'IT Услуги'
        HARDWARE = 'Hardware', 'Оборудование'
        SOFTWARE = 'Software', 'Лицензии ПО'
        OTHER = 'Other', 'Прочее'
        CAPEX = 'CAPEX', 'CAPEX'
        OPEX = 'OPEX', 'OPEX'

    project = models.ForeignKey('core.Project', on_delete=models.CASCADE, related_name='budget_items')
    tru_code = models.CharField(max_length=100, help_text="Код ТРУ из Справочника")
    category = models.CharField(max_length=20, choices=Category.choices)
    vendor_name = models.CharField(max_length=255, blank=True)
    
    total_amount = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, default='KZT')
    
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.tru_code} ({self.category}) - {self.total_amount}"

class MonthlyAllocation(models.Model):
    budget_item = models.ForeignKey(BudgetItem, on_delete=models.CASCADE, related_name='monthly_allocations')
    year = models.IntegerField()
    month = models.IntegerField(choices=[(i, i) for i in range(1, 13)])
    
    amount_planned = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    amount_actual = models.DecimalField(max_digits=20, decimal_places=2, default=0)

    class Meta:
        unique_together = ('budget_item', 'year', 'month')

class PaymentSchedule(models.Model):
    project = models.OneToOneField('core.Project', on_delete=models.CASCADE, related_name='payment_schedule')
    prepayment_percent = models.IntegerField(default=0)
    intermediate_percent = models.IntegerField(default=0)
    final_percent = models.IntegerField(default=0)

    @property
    def is_valid(self):
        return (self.prepayment_percent + self.intermediate_percent + self.final_percent) == 100

class BudgetFact(models.Model):
    project = models.ForeignKey('core.Project', on_delete=models.CASCADE, related_name='facts')
    budget_item = models.ForeignKey(BudgetItem, on_delete=models.SET_NULL, null=True, blank=True)
    
    amount_actual = models.DecimalField(max_digits=20, decimal_places=2)
    transaction_date = models.DateField()
    description = models.TextField(blank=True)
    
    source_system = models.CharField(max_length=50, default='ERP')
    external_id = models.CharField(max_length=100, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Fact: {self.amount_actual} for {self.project.unique_code}"
