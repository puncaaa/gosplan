from django.db import models

class TenantManager(models.Manager):
    def get_queryset(self):
        # In a real app, we'd use a thread-local to get current tenant ID
        return super().get_queryset()

class BaseTenantModel(models.Model):
    tenant = models.ForeignKey('companies.Company', on_delete=models.CASCADE)

    class Meta:
        abstract = True

    objects = TenantManager()
