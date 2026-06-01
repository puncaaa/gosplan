from django.core.management.base import BaseCommand
from apps.projects.models import Project
from apps.companies.models import Company
from apps.initiatives.models import ITInitiative
from apps.workflow.models import Workflow

class Command(BaseCommand):
    help = 'Cleans up all sample data, leaving only the imported legacy data.'

    def handle(self, *args, **options):
        self.stdout.write("Starting sample data cleanup...")

        # 1. Initiatives
        initiatives_count = ITInitiative.objects.count()
        ITInitiative.objects.all().delete()
        self.stdout.write(self.style.SUCCESS(f"Deleted {initiatives_count} Initiatives."))


        # 2. Projects (will cascade delete related Workflows, Finance Entries, Staffing, etc.)
        # Keep only legacy projects
        sample_projects = Project.objects.exclude(unique_code__startswith='LEG-').exclude(unique_code='HQ-STAFF-LEGACY')
        projects_count = sample_projects.count()
        sample_projects.delete()
        self.stdout.write(self.style.SUCCESS(f"Deleted {projects_count} Sample Projects (and related data)."))

        # 3. Companies
        # Keep only legacy companies
        sample_companies = Company.objects.exclude(code__startswith='LEG_').exclude(code='HQ')
        companies_count = sample_companies.count()
        sample_companies.delete()
        self.stdout.write(self.style.SUCCESS(f"Deleted {companies_count} Sample Companies."))

        # 4. Workflows (just in case any orphaned ones remain)
        workflows = Workflow.objects.all()
        workflows_count = workflows.count()
        if workflows_count > 0:
            workflows.delete()
            self.stdout.write(self.style.SUCCESS(f"Deleted {workflows_count} remaining Workflows."))

        self.stdout.write(self.style.SUCCESS("Cleanup complete. Only legacy Excel data remains."))
