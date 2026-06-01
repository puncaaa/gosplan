from django.db import models
from mptt.models import MPTTModel, TreeForeignKey

class Company(MPTTModel):
    name = models.CharField(max_length=255)
    short_name = models.CharField(max_length=50)
    code = models.CharField(max_length=20, unique=True)
    industry = models.CharField(max_length=100)
    is_head = models.BooleanField(default=False, help_text="Является ли компания головной")
    parent = TreeForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='subsidiaries')
    parent_holding = models.CharField(max_length=255, default='Samruk-Kazyna') # Legacy, will be kept for backward compatibility if needed, but not actively used
    bin = models.CharField(max_length=12, unique=True)
    address = models.TextField()
    is_active = models.BooleanField(default=True)
    share_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=100.00, help_text="Доля владения акциями (%)")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

    class Meta:
        verbose_name_plural = "Companies"

class Vendor(models.Model):
    name = models.CharField(max_length=255)
    industry = models.CharField(max_length=100)
    bin = models.CharField(max_length=12, unique=True)
    location = models.CharField(max_length=100)
    assets_info = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
