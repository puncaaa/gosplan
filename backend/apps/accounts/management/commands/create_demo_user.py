from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from apps.companies.models import Company

User = get_user_model()

class Command(BaseCommand):
    help = 'Creates demo accounts for each role: Initiator, Approver, Admin'

    def handle(self, *args, **kwargs):
        company, _ = Company.objects.get_or_create(
            bin='123456789012',
            defaults={
                'name': 'АО «Самрук-Казына»',
                'short_name': 'SK',
                'code': 'SK001',
                'industry': 'Holding',
                'address': 'Astana, Kazakhstan'
            }
        )

        users_to_create = [
            {
                'email': 'initiator@sk.kz',
                'password': 'password',
                'first_name': 'Мадина',
                'last_name': 'Рахинжанова',
                'role': 'INITIATOR'
            },
            {
                'email': 'boss@sk.kz',
                'password': 'password',
                'first_name': 'Арман',
                'last_name': 'Утепов',
                'role': 'APPROVER'
            },
            {
                'email': 'admin@sk.kz',
                'password': 'password',
                'first_name': 'Администратор',
                'last_name': 'Системы',
                'role': 'ADMIN',
                'is_staff': True,
                'is_superuser': True
            }
        ]

        for u_data in users_to_create:
            email = u_data.pop('email')
            password = u_data.pop('password')
            
            user, created = User.objects.get_or_create(
                email=email,
                defaults={**u_data, 'company': company}
            )
            
            if created:
                user.set_password(password)
                user.save()
                self.stdout.write(self.style.SUCCESS(f'Created user: {email} ({u_data["role"]})'))
            else:
                # Update password and role if already exists to ensure demo works
                user.role = u_data['role']
                user.set_password(password)
                user.save()
                self.stdout.write(self.style.WARNING(f'Updated user: {email}'))
