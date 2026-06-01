from django.core.management.base import BaseCommand
from apps.workflow.models import WorkflowTemplate, WorkflowStep

class Command(BaseCommand):
    help = 'Seeds default workflow templates for enterprise governance'

    def handle(self, *args, **options):
        template, created = WorkflowTemplate.objects.get_or_create(
            name='Стандартный инвест-проект',
            defaults={
                'description': 'Стандартный маршрут согласования инвестиционных проектов холдинга.',
                'routing_config': {'min_budget': 1000000}
            }
        )
        
        if created:
            self.stdout.write("Created Standard Workflow Template.")
            
            steps = [
                (1, 'Инициация', 'INITIATOR'),
                (2, 'Финансовая экспертиза', 'FINANCE_MANAGER'),
                (3, 'Риск-анализ', 'RISK_OFFICER'),
                (4, 'Юридическая экспертиза', 'LEGAL_COUNSEL'),
                (5, 'Утверждение CFO', 'CFO'),
                (6, 'Финальное решение (Правление)', 'BOARD_MEMBER'),
            ]
            
            for order, name, role in steps:
                WorkflowStep.objects.create(
                    template=template,
                    order=order,
                    name=name,
                    role_required=role
                )
                self.stdout.write(f"  Added step {order}: {name} ({role})")
        else:
            self.stdout.write("Workflow Template already exists.")
