from django.db import models
from django.contrib.contenttypes.models import ContentType

class EntitySchema(models.Model):
    """
    Defines the metadata for a system entity (e.g., Project, Subsidiary).
    """
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    base_content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    
    version = models.IntegerField(default=1)
    is_active = models.BooleanField(default=True)
    
    config = models.JSONField(default=dict, help_text="Global UI/Behavior config for this entity")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} (v{self.version})"

class FieldSchema(models.Model):
    """
    Defines a dynamic field within an entity.
    """
    class FieldType(models.TextChoices):
        TEXT = 'text', 'Text'
        TEXTAREA = 'textarea', 'Text Area'
        NUMBER = 'number', 'Number'
        CURRENCY = 'currency', 'Currency'
        DATE = 'date', 'Date'
        DATETIME = 'datetime', 'Date Time'
        BOOLEAN = 'boolean', 'Boolean'
        SELECT = 'select', 'Select'
        MULTISELECT = 'multiselect', 'Multi-Select'
        FILE = 'file', 'File'
        RICHTEXT = 'richtext', 'Rich Text'
        RELATION = 'relation', 'Relation'

    entity = models.ForeignKey(EntitySchema, on_delete=models.CASCADE, related_name='fields')
    name = models.CharField(max_length=100)
    label = models.CharField(max_length=100)
    field_type = models.CharField(max_length=20, choices=FieldType.choices)
    
    is_required = models.BooleanField(default=False)
    is_visible = models.BooleanField(default=True)
    is_readonly = models.BooleanField(default=False)
    
    default_value = models.JSONField(null=True, blank=True)
    options = models.JSONField(default=list, blank=True, help_text="Options for select/multiselect")
    validation_rules = models.JSONField(default=dict, blank=True)
    
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ['order']
        unique_together = ('entity', 'name')

    def __str__(self):
        return f"{self.entity.name}.{self.name}"

class DynamicValue(models.Model):
    """
    Stores the actual data for dynamic fields.
    """
    entity_id = models.PositiveIntegerField()
    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    
    field = models.ForeignKey(FieldSchema, on_delete=models.CASCADE)
    value = models.JSONField()

    class Meta:
        unique_together = ('content_type', 'entity_id', 'field')

class BusinessRule(models.Model):
    """
    Defines a business automation rule (e.g., 'If Budget > 10M -> Set High Priority').
    """
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    entity = models.ForeignKey(EntitySchema, on_delete=models.CASCADE, related_name='rules')
    
    is_active = models.BooleanField(default=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

class RuleCondition(models.Model):
    """
    A single condition for a business rule.
    """
    rule = models.ForeignKey(BusinessRule, on_delete=models.CASCADE, related_name='conditions')
    field_name = models.CharField(max_length=100) # Can be base field or dynamic field
    operator = models.CharField(max_length=20, choices=[
        ('eq', 'Equals'),
        ('gt', 'Greater Than'),
        ('lt', 'Less Than'),
        ('contains', 'Contains'),
        ('regex', 'Matches Regex'),
    ])
    value = models.JSONField()

class RuleAction(models.Model):
    """
    Action to perform if conditions are met.
    """
    rule = models.ForeignKey(BusinessRule, on_delete=models.CASCADE, related_name='actions')
    action_type = models.CharField(max_length=50, choices=[
        ('set_field', 'Set Field Value'),
        ('send_notification', 'Send Notification'),
        ('trigger_workflow', 'Trigger Workflow'),
        ('flag_project', 'Flag Project'),
    ])
    config = models.JSONField(default=dict)

class DashboardWidget(models.Model):
    """
    Динамический виджет для дашборда.
    """
    class WidgetType(models.TextChoices):
        METRIC = 'metric', 'Карточка показателя'
        BAR = 'bar', 'Столбчатая диаграмма'
        PIE = 'pie', 'Круговая диаграмма'
        TABLE = 'table', 'Таблица данных'

    title = models.CharField(max_length=100)
    widget_type = models.CharField(max_length=20, choices=WidgetType.choices)
    
    datasource = models.ForeignKey(EntitySchema, on_delete=models.CASCADE, related_name='widgets')
    configuration = models.JSONField(default=dict, help_text="Настройки агрегации, полей и фильтров")
    
    position = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['position']

    def __str__(self):
        return f"{self.title} ({self.get_widget_type_display()})"
