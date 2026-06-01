import random
from django.core.management.base import BaseCommand
from django.contrib.contenttypes.models import ContentType
from apps.platform.models import EntitySchema, FieldSchema, BusinessRule, RuleCondition, RuleAction, DashboardWidget, DynamicValue
from apps.projects.models import Project

class Command(BaseCommand):
    help = 'Seeds the platform with initial metadata schemas'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding platform metadata...')
        
        project_ct = ContentType.objects.get_for_model(Project)
        
        # 1. Project Entity Schema
        project_schema, _ = EntitySchema.objects.get_or_create(
            name='Project Core',
            defaults={
                'description': 'Main investment project entity schema',
                'base_content_type': project_ct
            }
        )
        
        # 2. Add Dynamic Fields
        fields = [
            ('esg_score', 'ESG Compliance Score', FieldSchema.FieldType.NUMBER, 1),
            ('technical_readiness', 'Technical Readiness Level (TRL)', FieldSchema.FieldType.SELECT, 2),
            ('innovation_flag', 'Innovation Project', FieldSchema.FieldType.BOOLEAN, 3),
            ('strategic_alignment', 'Strategic Alignment (1-10)', FieldSchema.FieldType.NUMBER, 4),
        ]
        
        for name, label, ftype, order in fields:
            FieldSchema.objects.get_or_create(
                entity=project_schema,
                name=name,
                defaults={
                    'label': label,
                    'field_type': ftype,
                    'order': order,
                    'options': ['Low', 'Medium', 'High'] if ftype == FieldSchema.FieldType.SELECT else []
                }
            )

        # 3. Add Demo Rules
        high_budget_rule, _ = BusinessRule.objects.get_or_create(
            name='High Budget Scrutiny',
            entity=project_schema,
            defaults={'description': 'Auto-flag projects with budget exceeding 50M KZT'}
        )
        RuleCondition.objects.get_or_create(
            rule=high_budget_rule,
            field_name='total_budget',
            operator='gt',
            value=50000000
        )
        RuleAction.objects.get_or_create(
            rule=high_budget_rule,
            action_type='flag_project'
        )

        # 4. Add Demo Widgets
        DashboardWidget.objects.get_or_create(
            title='Бюджет по Дочерним организациям (ДЗО)',
            widget_type='bar',
            datasource=project_schema,
            defaults={
                'configuration': {
                    'group_by': 'subsidiary__name',
                    'metric_field': 'total_budget',
                    'aggregation': 'sum'
                },
                'position': 1
            }
        )

        # 5. Add Dynamic Values for first 5 projects
        projects = Project.objects.all()[:5]
        for proj in projects:
            for field in project_schema.fields.all():
                val = random.choice([True, False]) if field.field_type == 'boolean' else random.randint(1, 100)
                DynamicValue.objects.get_or_create(
                    content_type=project_ct,
                    entity_id=proj.id,
                    field=field,
                    defaults={'value': val}
                )

        self.stdout.write(self.style.SUCCESS('Successfully seeded platform metadata!'))
