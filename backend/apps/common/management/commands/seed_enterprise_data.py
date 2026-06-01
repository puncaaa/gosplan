import random
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from faker import Faker
from apps.accounts.models import User
from apps.companies.models import Company
from apps.projects.models import Project, ProjectType, ProjectMilestone
from apps.finance.models import FinanceEntry
from apps.risk.models import ProjectRisk, RiskCategory
from apps.governance.models import WorkflowTemplate, ApprovalMatrix, WorkflowInstance, WorkflowStepInstance

fake = Faker()

class Command(BaseCommand):
    help = 'Seeds the database with realistic enterprise demo data'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding data...')

        # 1. Create Roles/Users
        self.stdout.write('Creating users...')
        admin_user = User.objects.create_superuser(email='admin@gosplan.kz', password='adminpassword')
        
        # 2. Create Subsidiaries (25)
        self.stdout.write('Creating 25 subsidiaries...')
        industries = ['Oil & Gas', 'Mining', 'Telecom', 'Logistics', 'Energy', 'Chemicals']
        companies = []
        for i in range(25):
            company = Company.objects.create(
                name=f"{fake.company()} {random.choice(['Group', 'Holdings', 'JSC'])}",
                short_name=f"DZO_{i+1}",
                code=f"COMP_{i+1:03d}",
                industry=random.choice(industries),
                bin=f"{random.randint(100000000000, 999999999999)}",
                address=fake.address(),
                is_active=True
            )
            companies.append(company)

        # 3. Create Project Types & Workflows
        self.stdout.write('Creating project types and workflows...')
        it_type = ProjectType.objects.create(name='IT Infrastructure', schema={})
        capex_type = ProjectType.objects.create(name='CAPEX Construction', schema={})
        
        wf_template = WorkflowTemplate.objects.create(name='Standard Investment Approval', description='3-stage approval')
        ApprovalMatrix.objects.create(template=wf_template, step_order=1, role_required='Department Head', sla_hours=48)
        ApprovalMatrix.objects.create(template=wf_template, step_order=2, role_required='CFO', sla_hours=72, min_amount=1000000)
        ApprovalMatrix.objects.create(template=wf_template, step_order=3, role_required='Board', sla_hours=120, min_amount=5000000)

        # 4. Create Risks Categories
        risk_cats = [RiskCategory.objects.create(name=name) for name in ['Financial', 'Technical', 'Operational', 'Political']]

        # 5. Create Projects (500)
        self.stdout.write('Creating 500 projects with financial history...')
        for i in range(500):
            subsidiary = random.choice(companies)
            start_date = timezone.now().date() - timedelta(days=random.randint(30, 365))
            project = Project.objects.create(
                unique_code=f"P.{random.randint(1000, 9999)}/{random.randint(10, 99)}",
                title=f"{random.choice(['Modernization', 'Expansion', 'Upgrade', 'Development'])} of {fake.catch_phrase()}",
                short_description=fake.text(max_nb_chars=200),
                full_description=fake.paragraph(),
                subsidiary=subsidiary,
                current_phase=random.choice(Project.Phase.choices)[0],
                status=random.choice(Project.Status.choices)[0],
                total_budget=random.randint(1000000, 100000000),
                approved_budget=random.randint(1000000, 100000000),
                actual_spent=random.randint(500000, 50000000),
                start_date=start_date,
                planned_finish_date=start_date + timedelta(days=random.randint(180, 730)),
                created_by=admin_user
            )

            # Milestones
            for m_idx in range(1, 6):
                ProjectMilestone.objects.create(
                    project=project,
                    task_code=f"PH_00{m_idx}",
                    task_name=f"Milestone {m_idx}",
                    planned_start=start_date + timedelta(days=m_idx*30),
                    planned_finish=start_date + timedelta(days=m_idx*60),
                    responsible_person=fake.name(),
                    progress_percent=random.randint(0, 100)
                )

            # Finance History
            for year in [2023, 2024]:
                for q in range(1, 5):
                    FinanceEntry.objects.create(
                        project=project,
                        fiscal_year=year,
                        fiscal_quarter=q,
                        category=random.choice(['CAPEX', 'OPEX']),
                        subcategory='Equipment',
                        amount_planned=random.randint(100000, 1000000),
                        amount_actual=random.randint(90000, 1100000)
                    )

            # Risks
            if random.random() > 0.7:
                ProjectRisk.objects.create(
                    project=project,
                    category=random.choice(risk_cats),
                    title=f"Potential {fake.word()} Risk",
                    description=fake.sentence(),
                    probability=random.randint(1, 5),
                    impact=random.randint(1, 5),
                    mitigation_plan=fake.sentence()
                )

            # Workflows (Active)
            if project.status == 'IN_REVIEW':
                wf_instance = WorkflowInstance.objects.create(
                    project=project,
                    template=wf_template,
                    status='IN_PROGRESS'
                )
                matrix_step = wf_template.steps.first()
                WorkflowStepInstance.objects.create(
                    workflow=wf_instance,
                    matrix_step=matrix_step,
                    status='PENDING',
                    due_date=timezone.now() + timedelta(hours=matrix_step.sla_hours)
                )

        self.stdout.write(self.style.SUCCESS('Successfully seeded 25 companies and 500 projects!'))
