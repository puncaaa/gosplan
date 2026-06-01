import openpyxl
from decimal import Decimal
from django.core.management.base import BaseCommand
from django.db import transaction
from apps.companies.models import Company
from apps.projects.models import Project
from apps.finance.models import FinanceEntry
from apps.staffing.models import StaffingRecord

class Command(BaseCommand):
    help = 'Ingests legacy financial data from Excel'

    def handle(self, *args, **options):
        path = "/app/legacy_data.xlsx"
        self.stdout.write(f"Starting ingestion from {path}...")
        
        wb = openpyxl.load_workbook(path, data_only=True)
        
        with transaction.atomic():
            self._ingest_subsidiaries(wb[" Разрез по компаниям"])
            self._ingest_it_budgets(wb["Внедрение ИС"], category=FinanceEntry.Category.CAPEX)
            self._ingest_it_budgets(wb["Сопровождение ИС"], category=FinanceEntry.Category.OPEX)
            self._ingest_staffing(wb["Штатка (печ)"])
            
        self.stdout.write(self.style.SUCCESS("Successfully ingested legacy data."))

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
        self.stdout.write("Ingesting Subsidiaries...")
        # Data starts from row 6
        for row in sheet.iter_rows(min_row=6, values_only=True):
            name = row[0]
            if not name or name == 'Итог': continue
            self._get_or_create_company(name)

    def _ingest_it_budgets(self, sheet, category):
        self.stdout.write(f"Ingesting IT Budgets ({category})...")
        # Header at row 3, data starts from row 4
        years = [2016, 2017, 2018, 2019]
        for row in sheet.iter_rows(min_row=4, values_only=True):
            subsidiary_name = row[0]
            if not subsidiary_name or subsidiary_name == 'Итог': continue
            
            company = self._get_or_create_company(subsidiary_name)
            
            # Create a placeholder project for this legacy data
            project, _ = Project.objects.get_or_create(
                unique_code=f"LEG-{category}-{company.id}"[:20],
                defaults={
                    'title': f"Legacy IT {category} - {subsidiary_name}",
                    'subsidiary': company,
                    'status': Project.Status.APPROVED,
                    'start_date': '2016-01-01',
                    'planned_finish_date': '2020-12-31'
                }
            )
            
            for i, year in enumerate(years):
                amount = row[i+1]
                if amount is not None and str(amount).strip():
                    FinanceEntry.objects.create(
                        project=project,
                        fiscal_year=year,
                        fiscal_quarter=1, # Default to Q1
                        category=category,
                        subcategory='Legacy Migration',
                        amount_planned=Decimal(str(amount)),
                        amount_actual=Decimal(str(amount)),
                        currency='KZT'
                    )

    def _ingest_staffing(self, sheet):
        self.stdout.write("Ingesting Staffing Baseline...")
        # Header at row 2, data starts from row 3
        # Generic project for staffing
        company_hq = self._get_or_create_company("Samruk-Kazyna HQ")
        project_hq, _ = Project.objects.get_or_create(
            unique_code="HQ-STAFF-LEGACY",
            defaults={
                'title': "Corporate Staffing Baseline",
                'subsidiary': company_hq,
                'status': Project.Status.ACTIVE,
                'start_date': '2016-01-01',
                'planned_finish_date': '2030-12-31'
            }
        )

        for row in sheet.iter_rows(min_row=3, values_only=True):
            dept = row[1]
            pos = row[2]
            count = row[3]
            salary = row[4]
            
            if not dept or not pos: continue
            
            StaffingRecord.objects.create(
                project=project_hq,
                department=str(dept),
                position_name=str(pos),
                headcount=int(count) if count else 1,
                monthly_salary=Decimal(str(salary)) if salary else 0
            )

