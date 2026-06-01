import openpyxl
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from django.contrib.auth import get_user_model
from apps.companies.models import Company
from apps.core.models import Project
from apps.budget.models import BudgetItem, MonthlyAllocation

class Command(BaseCommand):
    help = 'Ingests legacy financial data into the new Domain-Driven architecture'

    def handle(self, *args, **options):
        path = "/app/legacy_data.xlsx"
        self.stdout.write(f"Starting ingestion from {path} into Domain Models...")
        
        try:
            wb = openpyxl.load_workbook(path, data_only=True)
        except FileNotFoundError:
            self.stdout.write(self.style.ERROR(f"File not found: {path}"))
            return

        User = get_user_model()
        admin_user = User.objects.filter(is_superuser=True).first()

        with transaction.atomic():
            self._ingest_subsidiaries(wb[" Разрез по компаниям"])
            self._ingest_it_budgets(wb["Внедрение ИС"], category=BudgetItem.Category.CAPEX, user=admin_user)
            self._ingest_it_budgets(wb["Сопровождение ИС"], category=BudgetItem.Category.OPEX, user=admin_user)
            
        self.stdout.write(self.style.SUCCESS("Successfully migrated legacy data to new Domains."))

    def _get_or_create_company(self, name):
        import hashlib
        name_hash = hashlib.md5(str(name).encode()).hexdigest()
        bin_placeholder = name_hash[:12]
        code_placeholder = f"LEG_{name_hash[:8]}"
        
        company, _ = Company.objects.get_or_create(
            name=name,
            defaults={
                'short_name': str(name)[:50],
                'code': code_placeholder,
                'industry': 'General',
                'bin': bin_placeholder
            }
        )
        return company

    def _ingest_subsidiaries(self, sheet):
        self.stdout.write("Mapping Subsidiaries...")
        for row in sheet.iter_rows(min_row=6, values_only=True):
            name = row[0]
            if not name or name == 'Итог': continue
            self._get_or_create_company(name)

    def _ingest_it_budgets(self, sheet, category, user):
        self.stdout.write(f"Mapping IT Budgets ({category}) to core.Project and budget.BudgetItem...")
        years = [2016, 2017, 2018, 2019]
        for row in sheet.iter_rows(min_row=4, values_only=True):
            subsidiary_name = row[0]
            if not subsidiary_name or subsidiary_name == 'Итог': continue
            
            company = self._get_or_create_company(subsidiary_name)
            
            # Create/Get the Core Project for this company
            title_str = f"Инвестиционный портфель {category} - {subsidiary_name}"
            project, created = Project.objects.get_or_create(
                unique_code=f"PRJ-{company.id:03d}-{category}",
                defaults={
                    'title': title_str[:255],
                    'description': f"Автоматически мигрированный портфель {category} из legacy Excel.",
                    'company': company,
                    'status': Project.Status.APPROVED,
                    'project_type': 'Legacy Migration',
                    'created_by': user
                }
            )
            
            # Create a BudgetItem for this project
            budget_item = BudgetItem.objects.create(
                project=project,
                tru_code=f"TRU-{category}-LEGACY",
                category=category,
                vendor_name="Legacy Source",
                total_amount=0 # Will update below
            )
            
            running_total = Decimal('0')
            for i, year in enumerate(years):
                amount = row[i+1]
                if amount is not None and str(amount).strip():
                    val = Decimal(str(amount))
                    running_total += val
                    # Map year data to January of that year for simplified DDD structure
                    MonthlyAllocation.objects.create(
                        budget_item=budget_item,
                        year=year,
                        month=1,
                        amount_planned=val,
                        amount_actual=val
                    )
            
            budget_item.total_amount = running_total
            budget_item.save()
            
            project.total_budget += running_total
            project.save()
