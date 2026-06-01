from django.db import models
from django.conf import settings
from apps.companies.models import Company

class ITInitiative(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'DRAFT', 'Черновик'
        PENDING = 'PENDING', 'На рассмотрении'
        UNDER_REVISION = 'REVISION', 'На доработке'
        APPROVED = 'APPROVED', 'Одобрено'
        REJECTED = 'REJECTED', 'Отклонено'

    title = models.CharField(max_length=255, verbose_name="Название инициативы")
    description = models.TextField(verbose_name="Подробное описание")
    justification = models.TextField(verbose_name="Обоснование")
    
    budget_total = models.DecimalField(max_digits=18, decimal_places=2, verbose_name="Общий бюджет")
    budget_breakdown = models.JSONField(default=dict, blank=True, verbose_name="Расшифровка бюджета (CAPEX/OPEX)")
    
    expected_results = models.TextField(verbose_name="Ожидаемые результаты")
    
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT, verbose_name="Статус")
    
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='initiatives', verbose_name="ДЗО")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, verbose_name="Автор")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title} ({self.company.short_name})"

    class Meta:
        verbose_name = "IT Инициатива"
        verbose_name_plural = "IT Инициативы"

class InitiativeAttachment(models.Model):
    initiative = models.ForeignKey(ITInitiative, on_delete=models.CASCADE, related_name='attachments')
    file = models.FileField(upload_to='initiatives/attachments/')
    description = models.CharField(max_length=255, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

class InitiativeApprovalHistory(models.Model):
    initiative = models.ForeignKey(ITInitiative, on_delete=models.CASCADE, related_name='history')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    status_from = models.CharField(max_length=20)
    status_to = models.CharField(max_length=20)
    comments = models.TextField(blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)
