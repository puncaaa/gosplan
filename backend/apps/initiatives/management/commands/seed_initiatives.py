import random
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from apps.companies.models import Company
from apps.initiatives.models import ITInitiative, InitiativeApprovalHistory

User = get_user_model()

class Command(BaseCommand):
    help = 'Seeds IT initiatives'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding IT initiatives...')
        
        companies = Company.objects.all()
        admin_user = User.objects.filter(role='ADMIN').first()
        
        if not admin_user:
            self.stdout.write(self.style.ERROR('Admin user not found. Please seed accounts first.'))
            return

        initiatives_data = [
            ("Внедрение ИИ-чата", "Разработка чат-бота для техподдержки", 15000000, "Снижение нагрузки на 30%"),
            ("Обновление парка ПК", "Замена устаревшего оборудования в ДЗО", 45000000, "Повышение производительности"),
            ("Миграция в Облако", "Перенос серверов из On-prem в Cloud", 25000000, "Оптимизация OPEX"),
            ("Кибербезопасность v2", "Внедрение системы мониторинга угроз", 35000000, "Защита активов Холдинга"),
            ("Автоматизация HR", "Разработка портала самообслуживания", 12000000, "Ускорение найма"),
        ]

        for title, desc, budget, results in initiatives_data:
            company = random.choice(companies)
            status = random.choice(['PENDING', 'APPROVED', 'REVISION'])
            
            initiative, created = ITInitiative.objects.get_or_create(
                title=title,
                defaults={
                    'description': desc,
                    'justification': "Обосновано стратегией цифровизации",
                    'budget_total': budget,
                    'expected_results': results,
                    'status': status,
                    'company': company,
                    'created_by': admin_user
                }
            )
            
            if created and status == 'APPROVED':
                InitiativeApprovalHistory.objects.create(
                    initiative=initiative,
                    user=admin_user,
                    status_from='PENDING',
                    status_to='APPROVED',
                    comments="Соответствует стандартам Холдинга"
                )

        self.stdout.write(self.style.SUCCESS('Successfully seeded IT initiatives!'))
