from django.shortcuts import redirect, get_object_or_404
from django.views import View
from django.views.generic import DetailView, ListView, UpdateView, CreateView
from django.contrib.auth.mixins import LoginRequiredMixin, UserPassesTestMixin
from django.urls import reverse
from django.db.models import Sum, Q
from django.db import transaction
from django.http import JsonResponse
from django.db import models
import json
from datetime import timedelta
from django.utils import timezone
from .models import Project, ProjectDocument, ProjectVersion, Risk, NotificationSubscriber, Comment, ActivityLog, ProjectKPI, CommercialOffer, PaymentCondition
# pyrefly: ignore [missing-import]
from apps.companies.models import Company
from apps.budget.models import BudgetItem, MonthlyAllocation
from apps.validation.service import ProjectValidationService
from apps.workflow.models import Workflow, WorkflowTemplate, WorkflowStep, WorkflowStepAssignment

from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework import status
from django.contrib.auth import get_user_model

User = get_user_model()

class UserListAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        users = User.objects.all().order_by('last_name', 'first_name')
        data = [{
            'id': user.id,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'full_name': user.get_full_name() or user.email,
            'role': user.role if hasattr(user, 'role') else 'USER',
            'email': user.email
        } for user in users]
        return Response(data)

    def post(self, request):
        if request.user.role != 'ADMIN':
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)
            
        email = request.data.get('email')
        password = request.data.get('password')
        first_name = request.data.get('first_name', '')
        last_name = request.data.get('last_name', '')
        role = request.data.get('role', 'INITIATOR')
        
        if not email or not password:
            return Response({'error': 'Email and password are required'}, status=status.HTTP_400_BAD_REQUEST)
            
        if User.objects.filter(email__iexact=email).exists():
            return Response({'error': 'User with this email already exists'}, status=status.HTTP_400_BAD_REQUEST)
            
        user = User.objects.create_user(
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            role=role
        )
        return Response({
            'id': user.id,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'full_name': user.get_full_name() or user.email,
            'role': user.role,
            'email': user.email
        }, status=status.HTTP_201_CREATED)

class UserDetailAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        if request.user.role != 'ADMIN' and request.user.id != user.id:
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

        email = request.data.get('email')
        if email and email.lower() != user.email.lower():
            if User.objects.filter(email__iexact=email).exists():
                return Response({'error': 'User with this email already exists'}, status=status.HTTP_400_BAD_REQUEST)
            user.email = email

        if 'first_name' in request.data:
            user.first_name = request.data['first_name']
        if 'last_name' in request.data:
            user.last_name = request.data['last_name']
        if 'role' in request.data:
            user.role = request.data['role']
        if 'password' in request.data and request.data['password']:
            user.set_password(request.data['password'])

        user.save()
        return Response({
            'id': user.id,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'full_name': user.get_full_name() or user.email,
            'role': user.role,
            'email': user.email
        })

    def delete(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

        if request.user.role != 'ADMIN':
            return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

        if request.user.id == user.id:
            return Response({'error': 'Cannot delete yourself'}, status=status.HTTP_400_BAD_REQUEST)

        user.delete()
        return Response({'status': 'deleted'}, status=status.HTTP_204_NO_CONTENT)

class DashboardStatsAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        from apps.workflow.models import WorkflowStepAssignment
        from apps.core.models import ActivityLog, ProjectDocument
        from datetime import date
        
        # 1. Real Tasks
        tasks_data = []
        assignments = WorkflowStepAssignment.objects.filter(
            assignee=request.user,
            status__in=['PENDING', 'IN_PROGRESS']
        ).select_related('workflow__project', 'step')
        
        for assignee in assignments:
            tasks_data.append({
                'id': f"SYS-{assignee.id}",
                'name': f"Согласовать ({assignee.workflow.project.title})",
                'project': assignee.workflow.project.unique_code,
                'project_code': assignee.workflow.project.unique_code,
                'date': timezone.localtime(assignee.assigned_at).strftime('%d.%m.%Y') if assignee.assigned_at else "---",
                'priority': assignee.workflow.project.priority,
                'status': 'В работе' if assignee.status == 'IN_PROGRESS' else 'Ожидание'
            })
            
        personal_tasks = ActivityLog.objects.filter(
            user=request.user,
            action__startswith="Создана задача:"
        ).select_related('project').order_by('-created_at')
        
        for task in personal_tasks:
            task_name = task.action.replace("Создана задача: ", "")
            details = task.details or ""
            due = "Не задано"
            priority = "MEDIUM"
            if "Срок: " in details:
                parts = details.split("Срок: ")
                if len(parts) > 1:
                    due = parts[1].split(",")[0].strip()
            if "Приоритет: " in details:
                parts = details.split("Приоритет: ")
                if len(parts) > 1:
                    priority = parts[1].strip()
            tasks_data.append({
                'id': f"USR-{task.id}",
                'name': task_name,
                'project': task.project.unique_code if task.project else "Личное",
                'project_code': task.project.unique_code if task.project else "LCH",
                'date': due,
                'priority': 'Высокий' if priority == 'HIGH' else ('Средний' if priority == 'MEDIUM' else 'Низкий'),
                'status': 'В работе'
            })

        # 2. Real Notifications from ActivityLog (excluding duplicate task creation logs)
        recent_logs = ActivityLog.objects.filter(
            Q(user=request.user) | Q(user__isnull=True)
        ).exclude(action__startswith="Создана задача:").order_by('-created_at')[:4]
        notifications_data = []
        for log in recent_logs:
            icon_type = 'info'
            if "утвержден" in log.action.lower() or "согласован" in log.action.lower():
                icon_type = 'success'
            elif "доработк" in log.action.lower():
                icon_type = 'warning'
            elif "комментар" in log.action.lower():
                icon_type = 'comment'
            
            notifications_data.append({
                'id': log.id,
                'title': log.action,
                'time': timezone.localtime(log.created_at).strftime('%d.%m %H:%M'),
                'type': icon_type,
                'project': log.project.unique_code if log.project else 'Система'
            })

        # 3. Counts & Favorites
        projects = Project.objects.all()
        if request.user.role == 'INITIATOR':
            full_name = request.user.get_full_name().strip() if request.user.get_full_name() else ""
            first_name = request.user.first_name.strip() if request.user.first_name else ""
            last_name = request.user.last_name.strip() if request.user.last_name else ""
            email = request.user.email.strip() if request.user.email else ""
            
            q_filter = Q(created_by=request.user) | Q(workflows__assignments__assignee=request.user)
            
            if full_name:
                q_filter |= Q(initiator__icontains=full_name) | Q(responsible__icontains=full_name) | Q(sponsor__icontains=full_name)
            if email:
                q_filter |= Q(initiator__icontains=email) | Q(responsible__icontains=email) | Q(sponsor__icontains=email)
            if last_name:
                q_filter |= Q(initiator__icontains=last_name) | Q(responsible__icontains=last_name) | Q(sponsor__icontains=last_name)
            if first_name:
                q_filter |= Q(initiator__icontains=first_name) | Q(responsible__icontains=first_name) | Q(sponsor__icontains=first_name)
                
            projects = projects.filter(q_filter).distinct()

        favorites_count = projects.filter(priority='HIGH').count()
        recent_favorites = projects.filter(priority='HIGH')[:4]
        favorites_data = []
        for proj in recent_favorites:
            favorites_data.append({
                'id': proj.id,
                'name': f"Проект {proj.unique_code}",
                'sub': proj.title
            })

        today = date.today()
        events_today = projects.filter(start_date=today).count() + projects.filter(end_date=today).count()
        
        projects_this_month = projects.filter(
            start_date__year=today.year, start_date__month=today.month
        ) | projects.filter(
            end_date__year=today.year, end_date__month=today.month
        )
        calendar_days = set()
        for p in projects_this_month:
            if p.start_date and p.start_date.month == today.month:
                calendar_days.add(p.start_date.day)
            if p.end_date and p.end_date.month == today.month:
                calendar_days.add(p.end_date.day)

        # Include system tasks in calendar too? Yes, but maybe skip for simplicity and performance.
        from apps.workflow.models import WorkflowStepAssignment
        assignments_this_month = WorkflowStepAssignment.objects.filter(
            assignee=request.user,
            status='PENDING',
            assigned_at__year=today.year,
            assigned_at__month=today.month
        )
        for a in assignments_this_month:
            if a.assigned_at:
                calendar_days.add(a.assigned_at.day)
        
        counts = {
            'tasks_count': len(tasks_data),
            'notifications_count': ActivityLog.objects.filter(
                Q(user=request.user) | Q(user__isnull=True)
            ).exclude(action__startswith="Создана задача:").count(),
            'calendar_count': events_today,
            'favorites_count': favorites_count
        }

        # 4. Recent docs
        recent_docs = ProjectDocument.objects.select_related('project', 'uploaded_by').order_by('-uploaded_at')[:5]
        docs_data = []
        for doc in recent_docs:
            try:
                name = doc.file.name.split('/')[-1] if doc.file else doc.title
            except:
                name = doc.title or "Документ"
            docs_data.append({
                'id': doc.id,
                'name': name,
                'type': 'Документ',
                'project': doc.project.unique_code if doc.project else "---",
                'project_id': doc.project.id if doc.project else None,
                'date': timezone.localtime(doc.uploaded_at).strftime('%d.%m.%Y %H:%M'),
                'author': doc.uploaded_by.get_full_name() if doc.uploaded_by else 'Система',
                'url': request.build_absolute_uri(doc.file.url) if doc.file else None
            })

        return Response({
            'stats': {
                'total_projects': projects.count(),
                'draft_projects': projects.filter(status='DRAFT').count(),
                'in_review': projects.filter(status='IN_REVIEW').count(),
                'approved': projects.filter(status='APPROVED').count(),
            },
            'tasks': tasks_data[:5],
            'notifications': notifications_data,
            'counts': counts,
            'recent_docs': docs_data,
            'recent_favorites': favorites_data,
            'calendar_days': list(calendar_days)
        })

def find_user_by_string(user_str, fallback=None):
    if not user_str:
        return fallback
    user_str = user_str.strip().lower()
    
    # 1. Try to find by exact email
    user = User.objects.filter(email__iexact=user_str).first()
    if user:
        return user
        
    # 2. Try role mapping
    if user_str in ['инициатор', 'initiator']:
        user = User.objects.filter(role='INITIATOR').first()
        if user: return user
    elif user_str in ['админ', 'admin', 'администратор', 'administrator']:
        user = User.objects.filter(role='ADMIN').first()
        if user: return user
    elif user_str in ['согласующий', 'approver', 'boss']:
        user = User.objects.filter(role='APPROVER').first()
        if user: return user
        
    # 3. Try match of email or first name or last name
    user = User.objects.filter(
        Q(email__icontains=user_str) | Q(first_name__icontains=user_str) | Q(last_name__icontains=user_str)
    ).first()
    if user:
        return user
        
    # 4. Try components split (e.g. "Мадина Рахинжанова")
    parts = user_str.split()
    if len(parts) >= 2:
        user = User.objects.filter(
            (Q(first_name__icontains=parts[0]) & Q(last_name__icontains=parts[1])) |
            (Q(first_name__icontains=parts[1]) & Q(last_name__icontains=parts[0]))
        ).first()
        if user:
            return user
            
    # 5. Try individual components split search
    for part in parts:
        if len(part) >= 2: # ignore single letters
            user = User.objects.filter(
                Q(first_name__icontains=part) | Q(last_name__icontains=part)
            ).first()
            if user:
                return user
                
    return fallback

class ProjectFullCreateAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    @transaction.atomic
    def post(self, request):
        try:
            data = request.data
            project_data = data.get('project', {})
            budget_items = data.get('budgetItems', [])
            risks_data = data.get('risks', [])
            
            # 1. Create or Update Project
            unique_code = project_data.get('unique_code')
            project = Project.objects.filter(unique_code=unique_code).first()
            
            if project:
                project.title = project_data.get('title')
                project.project_type = project_data.get('project_type', 'Корпоративный')
                project.priority = project_data.get('priority', 'MEDIUM')
                project.initiation_year = project_data.get('initiation_year', 2026)
                project.execution_type = project_data.get('execution_type', 'Внутренний')
                project.financing_type = project_data.get('financing', 'Собственные средства')
                project.currency = project_data.get('currency', 'RUB')
                project.description = project_data.get('description', '')
                project.expected_results = project_data.get('goal', '')
                project.start_date = project_data.get('start_date') or None
                project.end_date = project_data.get('end_date') or None
                project.initiator = project_data.get('initiator')
                project.responsible = project_data.get('responsible')
                project.sponsor = project_data.get('sponsor')
                project.save()
                
                # Clean up relations to recreate them
                project.budget_items.all().delete()
                project.project_risks.all().delete()
                project.offers.all().delete()
                project.payment_conditions.all().delete()
                project.kpis.all().delete()
                project.documents.all().delete()
                project.workflows.all().delete()
            else:
                company_val = project_data.get('company')
                company = None
                if company_val:
                    if str(company_val).isdigit():
                        company = Company.objects.filter(id=company_val).first()
                    else:
                        company = Company.objects.filter(name__iexact=company_val).first()
                        
                if not company:
                    company = Company.objects.first()
                    
                if not company:
                    company = Company.objects.create(
                        name=company_val if company_val and not str(company_val).isdigit() else "ПК Энерго",
                        short_name="PKE",
                        code="PKE",
                        industry="Energy",
                        bin="123456789012",
                        address="г. Алматы"
                    )

                project = Project.objects.create(
                    unique_code=unique_code,
                    title=project_data.get('title'),
                    company=company,
                    project_type=project_data.get('project_type', 'Корпоративный'),
                    priority=project_data.get('priority', 'MEDIUM'),
                    initiation_year=project_data.get('initiation_year', 2026),
                    execution_type=project_data.get('execution_type', 'Внутренний'),
                    financing_type=project_data.get('financing', 'Собственные средства'),
                    currency=project_data.get('currency', 'RUB'),
                    description=project_data.get('description', ''),
                    expected_results=project_data.get('goal', ''),
                    start_date=project_data.get('start_date') or None,
                    end_date=project_data.get('end_date') or None,
                    initiator=project_data.get('initiator'),
                    responsible=project_data.get('responsible'),
                    sponsor=project_data.get('sponsor'),
                    created_by=request.user,
                    status='DRAFT'
                )
            
            # 2. Create Budget Items
            total_budget = 0
            capex_amount = 0
            opex_amount = 0
            for item in budget_items:
                amount = float(item.get('amount', 0) or 0)
                cat1 = item.get('category1', 'Other')
                
                # Map to standard choices
                if cat1 in ['Инфраструктура', 'Hardware', 'CAPEX']:
                    cat_mapped = 'Hardware'
                elif cat1 in ['ПО', 'Software']:
                    cat_mapped = 'Software'
                elif cat1 in ['Услуги', 'IT Services', 'OPEX']:
                    cat_mapped = 'IT Services'
                else:
                    cat_mapped = 'Other'
                
                total_budget += amount
                if cat_mapped in ['Hardware', 'Software']:
                    capex_amount += amount
                else:
                    opex_amount += amount
                    
                bi = BudgetItem.objects.create(
                    project=project,
                    category=cat_mapped,
                    tru_code=item.get('category2', 'Article'),
                    total_amount=amount,
                    vendor_name=item.get('vendor', '')
                )
                
                # Initialize monthly allocations for the initiation year
                year_init = project.initiation_year or 2025
                for month in range(1, 13):
                    MonthlyAllocation.objects.get_or_create(
                        budget_item=bi,
                        year=year_init,
                        month=month,
                        defaults={'amount_planned': amount / 12}
                    )
            
            project.total_budget = total_budget
            project.capex_amount = capex_amount
            project.opex_amount = opex_amount
            project.save()
                
            # 3. Create Risks
            for risk in risks_data:
                Risk.objects.create(
                    project=project,
                    title=risk.get('description', 'Untitled Risk'),
                    probability=risk.get('probability', 'MEDIUM'),
                    impact=risk.get('impact', 'MEDIUM')
                )

            # 3.5 Create Offers and Payment Conditions
            offers_data = data.get('offers', [])
            for offer in offers_data:
                CommercialOffer.objects.create(
                    project=project,
                    vendor_name=offer.get('vendor', ''),
                    number=offer.get('number', ''),
                    date=offer.get('date') or None,
                    currency=offer.get('currency', 'KZT'),
                    amount=offer.get('amount', 0)
                )

            payments_data = data.get('paymentConditions', [])
            for payment in payments_data:
                PaymentCondition.objects.create(
                    project=project,
                    object_name=payment.get('object', ''),
                    payment_type=payment.get('type', ''),
                    percent=payment.get('percent', 0),
                    amount=payment.get('amount', 0),
                    term=payment.get('term', '')
                )

            # 3.7 Create Key Results (KPIs) and Documents
            kpis_data = data.get('kpis', [])
            for k in kpis_data:
                ProjectKPI.objects.create(
                    project=project,
                    title=k.get('title', ''),
                    target_value=k.get('target_value', '0'),
                    current_value=k.get('current_value', '0'),
                    unit=k.get('unit', '')
                )

            documents_data = data.get('documents', [])
            for doc in documents_data:
                ProjectDocument.objects.create(
                    project=project,
                    title=doc.get('name', 'Документ'),
                    uploaded_by=request.user
                )
            
            # 4. Create Workflow & Steps (if routeSteps provided)
            route_steps = data.get('routeSteps', [])
            is_parallel = project_data.get('approvalOrder') == 'Параллельно'
            deadline_str = project_data.get('approvalDeadline')
            reminder_str = project_data.get('approvalReminder')
            
            from dateutil.parser import parse as parse_date
            deadline = parse_date(deadline_str) if deadline_str else None
            reminder_time = parse_date(reminder_str) if reminder_str else None

            if route_steps:
                # Get or create the unique template for this project's individual route
                template = WorkflowTemplate.objects.filter(name=f"Маршрут проекта {project.unique_code}").first()
                if template:
                    template.steps.all().delete()
                else:
                    template = WorkflowTemplate.objects.create(
                        name=f"Маршрут проекта {project.unique_code}",
                        description=f"Индивидуальный маршрут для проекта {project.title}"
                    )
                
                wf = Workflow.objects.create(
                    project=project,
                    template=template,
                    status='IN_PROGRESS',
                    initiator=request.user,
                    is_parallel=is_parallel,
                    deadline=deadline,
                    reminder_time=reminder_time
                )
                
                is_first = True
                for step_data in route_steps:
                    assignee_user = find_user_by_string(step_data.get('user'), fallback=request.user)

                    step = WorkflowStep.objects.create(
                        template=template,
                        order=step_data.get('id', 1),
                        name=step_data.get('role', 'Согласующий'),
                        role_required='APPROVER'
                    )
                    
                    # Sequential step status setting
                    step_status = 'IN_PROGRESS' if (is_parallel or is_first) else 'PENDING'
                    
                    WorkflowStepAssignment.objects.create(
                        workflow=wf,
                        step=step,
                        assignee=assignee_user,
                        status=step_status
                    )
                    is_first = False
                    
                    # Notify every assignee!
                    ActivityLog.objects.create(
                        project=project,
                        user=assignee_user,
                        action="Новая задача на согласование",
                        details=f"Вы назначены согласующим проекта {project.unique_code}"
                    )
                
                # Check for dynamic routing by share_percentage
                if project.company and project.company.share_percentage < 50:
                    risk_user = User.objects.filter(is_superuser=True).first() or request.user
                    risk_step = WorkflowStep.objects.create(
                        template=template,
                        order=len(route_steps) + 1,
                        name="Комитет по рискам (Авто)",
                        role_required='RISK_OFFICER'
                    )
                    WorkflowStepAssignment.objects.create(
                        workflow=wf,
                        step=risk_step,
                        assignee=risk_user,
                        status='IN_PROGRESS' if is_parallel else 'PENDING'
                    )
                    ActivityLog.objects.create(
                        project=project,
                        user=risk_user,
                        action="Новая задача на согласование",
                        details=f"Вы автоматически назначены в Комитет по рискам проекта {project.unique_code}"
                    )

                # Set first step
                wf.current_step = template.steps.order_by('order').first()
                wf.save()
                
                # Update project status
                project.status = 'IN_REVIEW'
                project.save()
            
            # 5. Log Activity
            ActivityLog.objects.create(
                project=project,
                user=request.user,
                action="Создание проекта",
                details=f"Проект {project.unique_code} создан и отправлен на согласование."
            )
                
            return Response({
                'status': 'success',
                'project_id': project.id,
                'unique_code': project.unique_code
            }, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({
                'status': 'error',
                'message': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)

class ProjectCreateView(LoginRequiredMixin, CreateView):
    model = Project
    fields = [
        'unique_code', 'title', 'company', 'project_type', 'priority',
        'initiation_year', 'execution_type', 'financing_type', 'currency',
        'description', 'justification', 'expected_results',
        'start_date', 'end_date', 'total_budget',
        'capex_amount', 'opex_amount', 'npv_value', 'irr_percent', 'payback_period',
        'infrastructure_type', 'security_level', 'tech_stack',
        'legal_basis', 'local_content_percent', 'compliance_checked'
    ]
    template_name = 'initiatives/project_form.html'
    
    def form_valid(self, form):
        form.instance.created_by = self.request.user
        return super().form_valid(form)
    
    def get_success_url(self):
        return reverse('project_detail', kwargs={'pk': self.object.pk})

class ProjectUpdateView(LoginRequiredMixin, UserPassesTestMixin, UpdateView):
    model = Project
    fields = [
        'title', 'project_type', 'priority',
        'initiation_year', 'execution_type', 'financing_type', 'currency',
        'description', 'justification', 'expected_results',
        'start_date', 'end_date',
        'capex_amount', 'opex_amount', 'npv_value', 'irr_percent', 'payback_period',
        'infrastructure_type', 'security_level', 'tech_stack',
        'legal_basis', 'local_content_percent', 'compliance_checked'
    ]
    template_name = 'initiatives/project_form.html'
    
    def test_func(self):
        project = self.get_object()
        # Admin can edit anything, others only their own projects in DRAFT status
        if self.request.user.role == 'ADMIN':
            return True
        return project.created_by == self.request.user and project.status == 'DRAFT'

    def get_success_url(self):
        return reverse('project_detail', kwargs={'pk': self.object.pk})

class ProjectDocumentUploadView(LoginRequiredMixin, UserPassesTestMixin, CreateView):
    model = ProjectDocument
    fields = ['file', 'title', 'description']
    
    def test_func(self):
        project = get_object_or_404(Project, pk=self.kwargs.get('project_id'))
        if self.request.user.role == 'ADMIN':
            return True
        return project.created_by == self.request.user and project.status == 'DRAFT'
    
    def form_valid(self, form):
        form.instance.project_id = self.kwargs.get('project_id')
        form.instance.uploaded_by = self.request.user
        return super().form_valid(form)
        
    def get_success_url(self):
        return reverse('project_detail', kwargs={'pk': self.kwargs.get('project_id')})

class ProjectVersionCreateView(LoginRequiredMixin, View):
    def post(self, request, pk):
        old_project = Project.objects.get(pk=pk)
        from budget.models import BudgetItem, MonthlyAllocation
        
        # Clone project
        new_project = Project.objects.get(pk=pk)
        new_project.pk = None
        import uuid
        new_project.unique_code = f"{old_project.unique_code.split('-V')[0]}-V{uuid.uuid4().hex[:4].upper()}"
        new_project.title = f"{old_project.title} (Копия от {old_project.created_at.strftime('%Y%m%d')})"
        new_project.status = 'DRAFT'
        new_project.save()
        
        # Clone Budget Items & Allocations
        for item in old_project.budget_items.all():
            old_allocations = list(item.monthly_allocations.all())
            item.pk = None
            item.project = new_project
            item.save()
            
            for alloc in old_allocations:
                alloc.pk = None
                alloc.budget_item = item
                alloc.save()
                
        return redirect('project_detail', pk=new_project.pk)

class ProjectTransitionView(LoginRequiredMixin, View):
    def post(self, request, pk):
        project = Project.objects.get(pk=pk)
        from workflow.models import Workflow, WorkflowTemplate, WorkflowStep, WorkflowStepAssignment, ApprovalHistory
        from django.contrib.auth import get_user_model
        User = get_user_model()
        
        if project.status == 'DRAFT':
            # 1. Initiator/Admin sends for review with assignees
            if project.created_by != request.user and request.user.role != 'ADMIN':
                from django.core.exceptions import PermissionDenied
                raise PermissionDenied("Только инициатор может запустить маршрут согласования")
                
            project.status = 'IN_REVIEW'
            template, _ = WorkflowTemplate.objects.get_or_create(name="Стандартный маршрут")
            wf = Workflow.objects.create(
                project=project, 
                template=template, 
                status='IN_PROGRESS', 
                initiator=request.user
            )
            
            # Create Steps and Assignments
            # In a real system, we'd loop through template steps
            roles = [
                ('1', 'DEPARTMENT_HEAD', 'assignee_1'),
                ('2', 'FINANCE_MANAGER', 'assignee_2'),
                ('3', 'CEO', 'assignee_3'),
            ]
            
            for order, role, field in roles:
                user_id = request.POST.get(field)
                if user_id:
                    assignee = User.objects.get(id=user_id)
                    step, _ = WorkflowStep.objects.get_or_create(
                        template=template, 
                        order=order, 
                        defaults={'name': f"Этап {order}", 'role_required': role}
                    )
                    WorkflowStepAssignment.objects.create(
                        workflow=wf,
                        step=step,
                        assignee=assignee,
                        status='PENDING'
                    )
            
            # Set first step as current
            wf.current_step = template.steps.first()
            if wf.current_step:
                first_assignment = wf.assignments.filter(step=wf.current_step).first()
                if first_assignment:
                    first_assignment.status = 'IN_PROGRESS'
                    first_assignment.save()
            wf.save()
            
        elif project.status == 'IN_REVIEW':
            action = request.POST.get('action', 'APPROVE')
            wf = project.workflows.filter(status='IN_PROGRESS').first()
            
            if action == 'REJECT':
                project.status = 'REJECTED'
                if wf: 
                    wf.status = 'REJECTED'
                    wf.save()
                project.save()
                return redirect('project_detail', pk=pk)
                
            if action == 'REVISION':
                project.status = 'DRAFT'
                if wf:
                    wf.status = 'CANCELLED'
                    wf.save()
                project.save()
                return redirect('project_detail', pk=pk)

            # Sequential Approval Logic
            if not wf or not wf.current_step:
                project.status = 'APPROVED'
                project.save()
                return redirect('project_detail', pk=pk)
            
            current_assignment = wf.assignments.filter(step=wf.current_step, status='IN_PROGRESS').first()
            if not current_assignment or (current_assignment.assignee != request.user and request.user.role != 'ADMIN'):
                from django.core.exceptions import PermissionDenied
                raise PermissionDenied("Вы не являетесь текущим согласующим")
            
            ApprovalHistory.objects.create(
                workflow=wf,
                step=wf.current_step,
                approver=request.user,
                action='APPROVE',
                comments=request.POST.get('comments', 'Согласовано')
            )
            
            current_assignment.status = 'COMPLETED'
            import django.utils.timezone as tz
            current_assignment.completed_at = tz.now()
            current_assignment.save()
            
            next_step = wf.template.steps.filter(order__gt=wf.current_step.order).order_by('order').first()
            if next_step:
                wf.current_step = next_step
                next_assignment = wf.assignments.filter(step=next_step).first()
                if next_assignment:
                    next_assignment.status = 'IN_PROGRESS'
                    next_assignment.save()
                wf.save()
            else:
                wf.status = 'APPROVED'
                wf.save()
                project.status = 'APPROVED'
                project.save()
                
        project.save()
        return redirect('project_detail', pk=pk)

class ProjectSubscriberCreateView(LoginRequiredMixin, CreateView):
    model = NotificationSubscriber
    fields = ['user']
    
    def form_valid(self, form):
        form.instance.project_id = self.kwargs.get('project_id')
        return super().form_valid(form)
        
    def get_success_url(self):
        return reverse('project_detail', kwargs={'pk': self.kwargs.get('project_id')})

class ProjectWorkspaceView(LoginRequiredMixin, DetailView):
    model = Project
    template_name = 'initiatives/detail.html'
    context_object_name = 'project'

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        project = self.object
        
        # Financial Data: Monthly Matrix
        budget_items = project.budget_items.all().prefetch_related('monthly_allocations')
        for item in budget_items:
            # Create a list of 12 values (Jan-Dec) for the template
            allocs = {a.month: a.amount_planned for a in item.monthly_allocations.all()}
            item.monthly_data = [allocs.get(m, 0) for m in range(1, 13)]
        
        context['budget_items'] = budget_items
        context['documents'] = project.documents.all().order_by('-uploaded_at')
        context['shareholders'] = project.shareholders.all()
        context['subscribers'] = project.subscribers.all()
        context['project_risks'] = project.project_risks.all().order_by('-created_at')
        context['kpis'] = project.kpis.all()
        from django.contrib.auth import get_user_model
        context['all_users'] = get_user_model().objects.all()
        
        # Live validation
        validation_errors = ProjectValidationService.validate_project(project)
        context['validation_errors'] = validation_errors
        context['can_start_workflow'] = not any(e['level'] == 'danger' for e in validation_errors)
        
        # Real Workflow Data
        workflow = project.workflows.filter(status='IN_PROGRESS').first() or project.workflows.order_by('-created_at').first()
        context['current_workflow'] = workflow
        if workflow:
            context['workflow_steps'] = workflow.template.steps.all().order_by('order')
            assignments = workflow.assignments.all().select_related('step', 'assignee').order_by('step__order')
            context['workflow_assignments'] = assignments
            context['approval_history'] = workflow.history.all().order_by('-created_at')
            
            # Helper for the approval button
            current_assignment = assignments.filter(status='IN_PROGRESS').first()
            context['current_assignment'] = current_assignment
            context['is_current_approver'] = (current_assignment and current_assignment.assignee == self.request.user) or self.request.user.role == 'ADMIN'
        
        # Collaboration Data
        context['comments'] = project.comments.all().order_by('created_at')
        context['activity_logs'] = project.activity_logs.all().order_by('-created_at')
        
        return context

class ProjectPrintView(LoginRequiredMixin, DetailView):
    model = Project
    template_name = 'projects/print.html'
    context_object_name = 'project'
    
    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        project = self.object
        context['actual_spent'] = project.facts.aggregate(Sum('amount_actual'))['amount_actual__sum'] or 0
        return context

class ProjectListView(LoginRequiredMixin, ListView):
    model = Project
    template_name = 'initiatives/list.html'
    context_object_name = 'projects'
    paginate_by = 15

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['status_choices'] = Project.Status.choices
        return context

    def get_queryset(self):
        qs = super().get_queryset().select_related('company', 'created_by')
        user = self.request.user
        
        if user.company:
            descendants = user.company.get_descendants(include_self=True)
            qs = qs.filter(company__in=descendants)

        # Mandatory isolation for Initiators
        if user.role == 'INITIATOR':
            qs = qs.filter(created_by=user)
        
        # Optional filters for Admins/Approvers
        status = self.request.GET.get('status')
        if status:
            qs = qs.filter(status=status)
            
        return qs.order_by('-created_at')

class ProjectCompareView(LoginRequiredMixin, ListView):
    model = Project
    template_name = 'initiatives/compare.html'
    context_object_name = 'projects'

    def get_queryset(self):
        ids = self.request.GET.getlist('ids')
        if ids:
            return Project.objects.filter(id__in=ids)
        return Project.objects.all()[:5] # Default to first 5 for demo

class ProjectApprovalListView(LoginRequiredMixin, ListView):
    model = Project
    template_name = 'initiatives/approval_list.html'
    context_object_name = 'projects'

    def get_queryset(self):
        # In a real system, filter by projects where user is the current assignee
        # For demo, we show all in-review projects
        return Project.objects.filter(status='IN_REVIEW').select_related('company').order_by('-created_at')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        qs = self.get_queryset()
        
        # Dashboard Stats
        context['pending_count'] = qs.count()
        context['total_value'] = qs.aggregate(Sum('total_budget'))['total_budget__sum'] or 0
        context['urgent_count'] = qs.filter(priority='HIGH').count()
        
        # Risk Distribution (Mock logic for scoring)
        context['high_risk_count'] = qs.filter(security_level='HIGH').count()
        
        return context

class RiskListView(LoginRequiredMixin, ListView):
    model = Risk
    template_name = 'core/risk_list.html'
    context_object_name = 'risks'

from django.http import JsonResponse

class ProjectRiskCreateView(LoginRequiredMixin, CreateView):
    model = Risk
    fields = ['title', 'probability', 'impact', 'mitigation_plan']
    
    def form_valid(self, form):
        form.instance.project_id = self.kwargs.get('pk')
        return super().form_valid(form)
    
    def get_success_url(self):
        return reverse('project_detail', kwargs={'pk': self.kwargs.get('pk')})

class ProjectKPICreateView(LoginRequiredMixin, CreateView):
    model = ProjectKPI
    fields = ['title', 'target_value', 'unit']
    
    def form_valid(self, form):
        form.instance.project_id = self.kwargs.get('pk')
        return super().form_valid(form)
    
    def get_success_url(self):
        return reverse('project_detail', kwargs={'pk': self.kwargs.get('pk')})

class GlobalSearchView(LoginRequiredMixin, View):
    def get(self, request):
        query = request.GET.get('q', '')
        if len(query) < 2:
            return JsonResponse({'results': []})
            
        from budget.models import BudgetItem
        from django.db.models import Q
        
        projects = Project.objects.filter(
            Q(unique_code__icontains=query) | 
            Q(title__icontains=query)
        )[:5]
        
        trus = BudgetItem.objects.filter(
            tru_code__icontains=query
        )[:5]
        
        results = []
        for p in projects:
            results.append({
                'type': 'Проект',
                'title': p.title,
                'code': p.unique_code,
                'url': reverse('project_detail', kwargs={'pk': p.pk})
            })
        for t in trus:
            results.append({
                'type': 'ТРУ',
                'title': t.tru_code,
                'code': t.category,
                'url': reverse('project_detail', kwargs={'pk': t.project.pk}) + '#budget'
            })
            
        return JsonResponse({'results': results})

class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Exclude task creation audit logs to prevent duplicate toast alerts/feed items
        logs = ActivityLog.objects.filter(
            Q(user=request.user) | Q(user__isnull=True)
        ).exclude(action__startswith="Создана задача:").order_by('-created_at')[:50]
        results = []
        for log in logs:
            details_text = log.details or log.action
            task_id = None
            task_type = None
            
            if details_text.strip().startswith('{') and details_text.strip().endswith('}'):
                try:
                    js = json.loads(details_text)
                    if 'text' in js:
                        details_text = js['text']
                        task_id = js.get('task_id')
                        task_type = js.get('task_type')
                    elif 'description' in js:
                        desc = js.get('description') or 'Без описания'
                        due = js.get('due')
                        priority = js.get('priority')
                        prio_map = {'HIGH': 'Высокий', 'MEDIUM': 'Средний', 'LOW': 'Низкий'}
                        prio_str = prio_map.get(priority, priority)
                        
                        details_text = f"{desc}"
                        if due and due != 'Не задано':
                            try:
                                from datetime import datetime
                                dt = datetime.strptime(due, '%Y-%m-%d')
                                due_fmt = dt.strftime('%d.%m.%Y')
                            except Exception:
                                due_fmt = due
                            details_text += f" (Срок: {due_fmt})"
                        if priority:
                            details_text += f", Приоритет: {prio_str}"
                    else:
                        details_text = js.get('text', details_text)
                except Exception:
                    pass

            results.append({
                'id': log.id,
                'action': log.action,
                'details': details_text,
                'project': log.project.unique_code if log.project else 'Система',
                'project_id': log.project.id if log.project else None,
                'task_id': task_id,
                'task_type': task_type,
                'user': log.user.get_full_name() if log.user else 'Системный агент',
                'time': timezone.localtime(log.created_at).strftime("%d.%m %H:%M")
            })
        return Response({'notifications': results})

class NotificationDetailAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def delete(self, request, pk):
        log = get_object_or_404(ActivityLog, pk=pk)
        log.delete()
        return Response({'success': True})

class NotificationClearAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        ActivityLog.objects.all().delete()
        return Response({'success': True})

class CommentCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, project_id):
        project = get_object_or_404(Project, pk=project_id)
        text = request.data.get('text', '').strip()
        if text:
            comment = Comment.objects.create(
                project=project,
                user=request.user,
                text=text
            )
            return Response({
                'status': 'success',
                'user': request.user.email[0].upper(),
                'text': comment.text,
                'time': 'Только что'
            }, status=status.HTTP_201_CREATED)
        return Response({'status': 'error', 'message': 'Text is empty'}, status=status.HTTP_400_BAD_REQUEST)
import json

class MyTasksAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        data = []
        try:
            # 1. System Assignments
            assignments = WorkflowStepAssignment.objects.filter(
                assignee=request.user,
                status__in=['PENDING', 'IN_PROGRESS']
            ).select_related('workflow__project', 'step', 'assignee')
            
            for assignee in assignments:
                try:
                    data.append({
                        'id': assignee.id,
                        'display_id': f"SYS-{str(assignee.id)[:4].upper()}",
                        'name': f"Согласовать ({assignee.workflow.project.title})",
                        'project': assignee.workflow.project.title,
                        'project_code': assignee.workflow.project.unique_code,
                        'project_id': assignee.workflow.project.id,
                        'due': assignee.assigned_at.strftime('%d.%m.%Y') if assignee.assigned_at else "---",
                        'priority': assignee.workflow.project.priority,
                        'status': 'В работе' if assignee.status == 'IN_PROGRESS' else 'Ожидание',
                        'type': 'system',
                        'description': 'Системное задание в рамках процесса согласования проекта.',
                        'links': [],
                        'documents': [],
                        'assignees': [{
                            'id': assignee.assignee.id,
                            'full_name': assignee.assignee.get_full_name() or assignee.assignee.email,
                            'email': assignee.assignee.email
                        }]
                    })
                except Exception as e:
                    print(f"Error parsing assignment {assignee.id}: {e}")
            
            # 2. Personal Tasks (from ActivityLog)
            personal_tasks = ActivityLog.objects.filter(
                user=request.user,
                action__startswith="Создана задача:"
            ).select_related('project').order_by('-created_at')
            
            for task in personal_tasks:
                try:
                    # Extract name and details
                    task_name = task.action.replace("Создана задача: ", "")
                    details = task.details or ""
                    
                    # Robust parsing
                    due = "Не задано"
                    priority = "MEDIUM"
                    status_val = "В работе"
                    description = ""
                    links = []
                    documents = []
                    assignees = []
                    
                    if details.strip().startswith('{') and details.strip().endswith('}'):
                        try:
                            js = json.loads(details)
                            due = js.get('due', 'Не задано')
                            priority = js.get('priority', 'MEDIUM')
                            status_val = js.get('status', 'В работе')
                            description = js.get('description', '')
                            links = js.get('links', [])
                            documents = js.get('documents', [])
                            assignees = js.get('assignees', [])
                        except Exception as e:
                            print(f"JSON parsing failed for task {task.id}: {e}")
                    else:
                        if "Срок: " in details:
                            parts = details.split("Срок: ")
                            if len(parts) > 1:
                                due = parts[1].split(",")[0].strip()
                        
                        if "Приоритет: " in details:
                            parts = details.split("Приоритет: ")
                            if len(parts) > 1:
                                priority = parts[1].split(",")[0].strip()

                        if "Статус: " in details:
                            parts = details.split("Статус: ")
                            if len(parts) > 1:
                                status_val = parts[1].strip()
                        
                    data.append({
                        'id': task.id,
                        'display_id': f"USR-{str(task.id)[:4].upper()}",
                        'name': task_name,
                        'project': task.project.title if task.project else "Личное",
                        'project_code': task.project.unique_code if task.project else "LCH",
                        'project_id': task.project.id if task.project else None,
                        'due': due,
                        'priority': priority,
                        'status': status_val,
                        'description': description,
                        'links': links,
                        'documents': documents,
                        'assignees': assignees,
                        'type': 'personal'
                    })
                except Exception as e:
                    print(f"Error parsing task {task.id}: {e}")
                    
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
        return Response(data)

    def post(self, request):
        name = request.data.get('name')
        project_id = request.data.get('project_id')
        due_date = request.data.get('due_date')
        priority = request.data.get('priority', 'MEDIUM')
        description = request.data.get('description', '')
        links = request.data.get('links', [])
        documents = request.data.get('documents', [])
        assignees = request.data.get('assignees', [])
        
        if not name:
            return Response({'error': 'Name is required'}, status=status.HTTP_400_BAD_REQUEST)
            
        project = get_object_or_404(Project, pk=project_id) if project_id else None
        
        # 1. Create personal task with JSON payload
        details_data = {
            'due': due_date or 'Не задано',
            'priority': priority,
            'status': 'В работе',
            'description': description,
            'links': links,
            'documents': documents,
            'assignees': assignees
        }
        
        task = ActivityLog.objects.create(
            user=request.user,
            project=project,
            action=f"Создана задача: {name}",
            details=json.dumps(details_data, ensure_ascii=False)
        )
        
        # 2. Create notification alert so it appears in the notifications feed immediately!
        notification_details = {
            'text': f"Вам назначена новая задача '{name}'. Срок до: {due_date or 'Не задано'}.",
            'task_id': task.id,
            'task_type': 'personal'
        }
        ActivityLog.objects.create(
            user=request.user,
            project=project,
            action="Новая задача",
            details=json.dumps(notification_details, ensure_ascii=False)
        )
        
        return Response({'status': 'Task created and logged', 'id': task.id}, status=status.HTTP_201_CREATED)

class TaskDetailAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        task_type = request.query_params.get('type', 'personal')
        if task_type == 'system':
            return Response({'status': 'System tasks cannot be edited directly'})

        task_log = get_object_or_404(ActivityLog, pk=int(pk), user=request.user)
        name = request.data.get('name')
        due_date = request.data.get('due_date')
        priority = request.data.get('priority')
        status_val = request.data.get('status')
        description = request.data.get('description')
        links = request.data.get('links')
        documents = request.data.get('documents')
        assignees = request.data.get('assignees')

        # Parse old details if not provided to preserve them
        old_details = task_log.details or ""
        details_data = {
            'due': 'Не задано',
            'priority': 'MEDIUM',
            'status': 'В работе',
            'description': '',
            'links': [],
            'documents': [],
            'assignees': []
        }

        if old_details.strip().startswith('{') and old_details.strip().endswith('}'):
            try:
                details_data.update(json.loads(old_details))
            except Exception:
                pass
        else:
            if "Срок: " in old_details:
                parts = old_details.split("Срок: ")
                if len(parts) > 1:
                    details_data['due'] = parts[1].split(",")[0].strip()
            if "Приоритет: " in old_details:
                parts = old_details.split("Приоритет: ")
                if len(parts) > 1:
                    details_data['priority'] = parts[1].split(",")[0].strip()
            if "Статус: " in old_details:
                parts = old_details.split("Статус: ")
                if len(parts) > 1:
                    details_data['status'] = parts[1].strip()

        old_status = details_data.get('status', 'В работе')

        if due_date is not None:
            details_data['due'] = due_date or 'Не задано'
        if priority is not None:
            details_data['priority'] = priority
        if status_val is not None:
            details_data['status'] = status_val
        if description is not None:
            details_data['description'] = description
        if links is not None:
            details_data['links'] = links
        if documents is not None:
            details_data['documents'] = documents
        if assignees is not None:
            details_data['assignees'] = assignees

        if name:
            task_log.action = f"Создана задача: {name}"
        else:
            name = task_log.action.replace("Создана задача: ", "")

        task_log.details = json.dumps(details_data, ensure_ascii=False)
        task_log.save()

        # If status became completed, trigger notification
        final_status = details_data.get('status', 'В работе')
        if final_status == 'Завершено' and old_status != 'Завершено':
            notification_details = {
                'text': f"Задача '{name}' успешно завершена.",
                'task_id': task_log.id,
                'task_type': 'personal'
            }
            ActivityLog.objects.create(
                user=request.user,
                project=task_log.project,
                action="Задача выполнена",
                details=json.dumps(notification_details, ensure_ascii=False)
            )
        elif final_status == 'Просрочено' and old_status != 'Просрочено':
            notification_details = {
                'text': f"Внимание! Истек срок выполнения задачи '{name}'.",
                'task_id': task_log.id,
                'task_type': 'personal'
            }
            ActivityLog.objects.create(
                user=request.user,
                project=task_log.project,
                action="Просрочена задача",
                details=json.dumps(notification_details, ensure_ascii=False)
            )

        return Response({'status': 'Task updated successfully'})

    def delete(self, request, pk):
        task_type = request.query_params.get('type', 'personal')
        if task_type == 'system':
            assignment = get_object_or_404(WorkflowStepAssignment, pk=pk, assignee=request.user)
            assignment.delete()
        else:
            task_log = get_object_or_404(ActivityLog, pk=pk, user=request.user)
            task_log.delete()
        return Response({'status': 'Task deleted successfully'})

class ProjectListAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        projects = Project.objects.all().order_by('-created_at')
        if request.user.company and request.user.role != 'ADMIN':
            descendants = request.user.company.get_descendants(include_self=True)
            # Users should also see projects they created or are assigned to, even if outside their company hierarchy
            from django.db.models import Q
            projects = projects.filter(Q(company__in=descendants) | Q(created_by=request.user) | Q(workflows__assignments__assignee=request.user)).distinct()
            
        if request.user.role == 'INITIATOR':
            from django.db.models import Q
            full_name = request.user.get_full_name().strip() if request.user.get_full_name() else ""
            first_name = request.user.first_name.strip() if request.user.first_name else ""
            last_name = request.user.last_name.strip() if request.user.last_name else ""
            email = request.user.email.strip() if request.user.email else ""
            
            q_filter = Q(created_by=request.user) | Q(workflows__assignments__assignee=request.user)
            
            if full_name:
                q_filter |= Q(initiator__icontains=full_name) | Q(responsible__icontains=full_name) | Q(sponsor__icontains=full_name)
            if email:
                q_filter |= Q(initiator__icontains=email) | Q(responsible__icontains=email) | Q(sponsor__icontains=email)
            if last_name:
                q_filter |= Q(initiator__icontains=last_name) | Q(responsible__icontains=last_name) | Q(sponsor__icontains=last_name)
            if first_name:
                q_filter |= Q(initiator__icontains=first_name) | Q(responsible__icontains=first_name) | Q(sponsor__icontains=first_name)
                
            projects = projects.filter(q_filter).distinct()
        data = [{
            'id': p.id,
            'unique_code': p.unique_code,
            'title': p.title,
            'status': p.status,
            'initiation_year': p.initiation_year,
            'total_budget': p.total_budget,
            'priority': p.priority,
            'company_name': p.company.name if p.company else None
        } for p in projects]
        return Response(data)

class ProjectUpdateAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def patch(self, request, pk):
        project = get_object_or_404(Project, pk=pk)
        if request.user.role == 'INITIATOR' and project.created_by != request.user:
            return Response({'detail': 'У вас нет прав для изменения этого проекта.'}, status=status.HTTP_403_FORBIDDEN)
        data = request.data
        
        # Simple field updates
        if 'title' in data: project.title = data['title']
        if 'status' in data: project.status = data['status']
        if 'priority' in data: project.priority = data['priority']
        if 'description' in data: project.description = data['description']
        if 'expected_results' in data: project.expected_results = data['expected_results']
        if 'goal' in data: project.expected_results = data['goal']
        if 'initiation_year' in data: project.initiation_year = int(data['initiation_year'])
        if 'project_type' in data: project.project_type = data['project_type']
        if 'initiator' in data: project.initiator = data['initiator']
        if 'responsible' in data: project.responsible = data['responsible']
        if 'sponsor' in data: project.sponsor = data['sponsor']
        
        project.save()

        # Update budget, risks, offers, payments relations
        from apps.core.models import Risk, CommercialOffer, PaymentCondition
        from apps.budget.models import BudgetItem

        if 'budgetItems' in data:
            project.budget_items.all().delete()
            for item in data['budgetItems']:
                BudgetItem.objects.create(
                    project=project,
                    category=item.get('category1', 'Other'),
                    tru_code=item.get('category2', 'Article'),
                    total_amount=item.get('amount', 0),
                    vendor_name=item.get('vendor', '')
                )

        if 'risks' in data:
            project.risks.all().delete()
            for risk in data['risks']:
                Risk.objects.create(
                    project=project,
                    title=risk.get('description', 'Untitled Risk'),
                    probability=risk.get('probability', 'MEDIUM'),
                    impact=risk.get('impact', 'MEDIUM')
                )

        if 'offers' in data:
            project.offers.all().delete()
            for offer in data['offers']:
                CommercialOffer.objects.create(
                    project=project,
                    vendor_name=offer.get('vendor', ''),
                    number=offer.get('number', ''),
                    date=offer.get('date') or None,
                    currency=offer.get('currency', 'KZT'),
                    amount=offer.get('amount', 0)
                )

        if 'paymentConditions' in data:
            project.payment_conditions.all().delete()
            for payment in data['paymentConditions']:
                PaymentCondition.objects.create(
                    project=project,
                    object_name=payment.get('object', ''),
                    payment_type=payment.get('type', ''),
                    percent=payment.get('percent', 0),
                    amount=payment.get('amount', 0),
                    term=payment.get('term', '')
                )

        # Update route steps if provided
        if 'routeSteps' in data:
            route_steps = data.get('routeSteps', [])
            is_parallel = data.get('is_parallel', False)
            project.workflows.all().delete()
            if route_steps:
                # Get or create the unique template for this project's individual route
                template = WorkflowTemplate.objects.filter(name=f"Маршрут проекта {project.unique_code}").first()
                if template:
                    template.steps.all().delete()
                else:
                    template = WorkflowTemplate.objects.create(
                        name=f"Маршрут проекта {project.unique_code}",
                        description=f"Индивидуальный маршрут для проекта {project.title}"
                    )
                
                wf = Workflow.objects.create(
                    project=project,
                    template=template,
                    status='DRAFT',
                    initiator=request.user,
                    is_parallel=is_parallel
                )
                
                is_first = True
                for step_data in route_steps:
                    assignee_user = find_user_by_string(step_data.get('user'), fallback=request.user)

                    step = WorkflowStep.objects.create(
                        template=template,
                        order=step_data.get('id', 1),
                        name=step_data.get('role', 'Согласующий'),
                        role_required='APPROVER'
                    )
                    
                    # Sequential step status setting
                    step_status = 'IN_PROGRESS' if (is_parallel or is_first) else 'PENDING'
                    
                    WorkflowStepAssignment.objects.create(
                        workflow=wf,
                        step=step,
                        assignee=assignee_user,
                        status=step_status
                    )
                    is_first = False
                    
                    # Notify assignee!
                    ActivityLog.objects.create(
                        project=project,
                        user=assignee_user,
                        action="Новая задача на согласование",
                        details=f"Вы назначены согласующим проекта {project.unique_code}"
                    )
                
                wf.current_step = template.steps.order_by('order').first()
                wf.save()
        
        # Log activity
        ActivityLog.objects.create(
            user=request.user,
            project=project,
            action="Обновление проекта",
            details=f"Обновлены поля: {', '.join(data.keys())}"
        )
        
        return Response({'status': 'Project updated'})

class ProjectDetailAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request, pk):
        project = get_object_or_404(Project, pk=pk)
        if request.user.role == 'INITIATOR' and project.created_by != request.user:
            full_name = request.user.get_full_name().strip().lower() if request.user.get_full_name() else ""
            first_name = request.user.first_name.strip().lower() if request.user.first_name else ""
            last_name = request.user.last_name.strip().lower() if request.user.last_name else ""
            email = request.user.email.strip().lower() if request.user.email else ""
            
            is_role_user = False
            for role_field in [project.initiator, project.responsible, project.sponsor]:
                if role_field:
                    val = role_field.strip().lower()
                    if (full_name and full_name in val) or (email and email in val) or (last_name and last_name in val) or (first_name and first_name in val):
                        is_role_user = True
                        break
            
            is_approver = project.workflows.filter(assignments__assignee=request.user).exists()
            if not (is_role_user or is_approver):
                return Response({'detail': 'У вас нет прав для просмотра этого проекта.'}, status=status.HTTP_403_FORBIDDEN)
        # Basic serialization
        data = {
            'id': project.id,
            'unique_code': project.unique_code,
            'title': project.title,
            'status': project.status,
            'company_name': project.company.name if project.company else None,
            'initiation_year': project.initiation_year,
            'total_budget': project.total_budget,
            'capex_amount': project.capex_amount,
            'opex_amount': project.opex_amount,
            'priority': project.priority,
            'project_type': project.project_type,
            'risk_index': project.risk_index,
            'risks_count': project.project_risks.count(),
            'kpis_count': project.kpis.count(),
            'description': project.description,
            'expected_results': project.expected_results,
            'initiator': project.initiator,
            'responsible': project.responsible,
            'sponsor': project.sponsor,
            'comments': [],
            'files': [],
            'route_steps': [],
            'budget_items': [],
            'project_risks': [],
            'offers': [],
            'payment_conditions': [],
            'versions': []
        }

        # Serialize Budget Items
        for b in project.budget_items.all():
            data['budget_items'].append({
                'id': b.id,
                'category': b.category,
                'tru_code': b.tru_code,
                'total_amount': b.total_amount,
                'vendor_name': b.vendor_name
            })

        # Serialize Risks
        for r in project.project_risks.all():
            data['project_risks'].append({
                'id': r.id,
                'title': r.title,
                'probability': r.get_probability_display(),
                'impact': r.get_impact_display()
            })

        # Serialize Offers
        for o in project.offers.all():
            data['offers'].append({
                'id': o.id,
                'vendor_name': o.vendor_name,
                'number': o.number,
                'date': o.date.strftime('%Y-%m-%d') if o.date else '',
                'currency': o.currency,
                'amount': o.amount
            })

        # Serialize Payment Conditions
        for p in project.payment_conditions.all():
            data['payment_conditions'].append({
                'id': p.id,
                'object_name': p.object_name,
                'payment_type': p.payment_type,
                'percent': p.percent,
                'amount': p.amount,
                'term': p.term
            })

        # Serialize Comments
        for c in project.comments.all().order_by('-created_at'):
            data['comments'].append({
                'id': c.id,
                'user': c.user.get_full_name() or c.user.email,
                'role': getattr(c.user, 'role', 'Пользователь'),
                'text': c.text,
                'created_at': timezone.localtime(c.created_at).strftime('%d.%m.%Y %H:%M')
            })

        # Serialize Files
        for d in project.documents.all():
            try:
                size_str = f"{int(d.file.size / 1024)} КБ" if d.file else "0 КБ"
            except:
                size_str = "0 КБ"
                
            data['files'].append({
                'id': d.id,
                'name': d.title or (d.file.name.split('/')[-1] if d.file else "Файл"),
                'size': size_str,
                'date': timezone.localtime(d.uploaded_at).strftime('%d.%m.%Y %H:%M'),
                'user': d.uploaded_by.get_full_name() if d.uploaded_by else 'Система',
                'url': request.build_absolute_uri(d.file.url) if d.file else None
            })

        # Serialize Workflow Steps
        active_wf = project.workflows.order_by('-created_at').first()
        if active_wf:
            for assignment in active_wf.assignments.all().order_by('step__order'):
                if assignment.status == 'COMPLETED':
                    status_text = 'Согласовано'
                elif assignment.status == 'IN_PROGRESS':
                    status_text = 'На согласовании'
                else:
                    status_text = 'Ожидает согласования'

                data['route_steps'].append({
                    'id': str(assignment.step.id),
                    'step_order': assignment.step.order,
                    'name': assignment.step.name,
                    'user': assignment.assignee.get_full_name() or assignment.assignee.email,
                    'user_email': assignment.assignee.email,
                    'status': status_text,
                    'date': timezone.localtime(assignment.completed_at).strftime('%d.%m.%Y %H:%M') if assignment.completed_at else None,
                    'is_current': assignment.status == 'IN_PROGRESS',
                    'is_done': assignment.status == 'COMPLETED',
                })

        # Serialize Versions
        for v in project.versions.all().order_by('-version_number'):
            data['versions'].append({
                'id': v.id,
                'version_number': v.version_number,
                'created_at': timezone.localtime(v.created_at).isoformat() if v.created_at else None,
                'created_by': v.created_by.get_full_name() if v.created_by else 'Система',
                'snapshot_data': v.snapshot_data
            })

        return Response(data)

    def delete(self, request, pk):
        project = get_object_or_404(Project, pk=pk)
        project.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

class CalendarEventsAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        try:
            # 1. Projects
            projects = Project.objects.filter(created_by=request.user) | Project.objects.filter(status='ACTIVE')
            events = []
            for p in projects:
                try:
                    if p.start_date:
                        events.append({
                            'id': f"start-{p.id}",
                            'title': f"🚀 Старт: {p.title}",
                            'date': p.start_date.strftime('%Y-%m-%d'),
                            'type': 'milestone',
                            'project': p.title,
                            'project_id': p.id
                        })
                    if p.end_date:
                        events.append({
                            'id': f"end-{p.id}",
                            'title': f"🏁 Финиш: {p.title}",
                            'date': p.end_date.strftime('%Y-%m-%d'),
                            'type': 'deadline',
                            'project': p.title,
                            'project_id': p.id
                        })
                except Exception as e:
                    print(f"Error parsing project calendar info {p.id}: {e}")
            
            # 2. System Assignments
            from apps.workflow.models import WorkflowStepAssignment
            from django.utils import timezone
            
            assignments = WorkflowStepAssignment.objects.filter(
                assignee=request.user
            ).select_related('workflow__project', 'step')
            
            today_date = timezone.now().date()
            
            for assignee in assignments:
                try:
                    # Determine target date
                    # Prefer deadline, otherwise fallback to assigned_at
                    target_dt = assignee.workflow.deadline if assignee.workflow.deadline else assignee.assigned_at
                    if not target_dt:
                        continue
                        
                    date_obj = target_dt.date() if hasattr(target_dt, 'date') else target_dt
                    
                    is_active = assignee.status in ['PENDING', 'IN_PROGRESS']
                    
                    if is_active and date_obj < today_date:
                        # Overdue task - force it to today so user sees it in current month
                        date_str = today_date.strftime('%Y-%m-%d')
                        title = f"⚠️ Просрочено: согласовать ({assignee.workflow.project.title})"
                        ev_type = 'deadline'
                    else:
                        date_str = date_obj.strftime('%Y-%m-%d')
                        title = f"📝 Согласовать ({assignee.workflow.project.title})"
                        ev_type = 'meeting'
                        
                    events.append({
                        'id': f"sys-{assignee.id}",
                        'title': title,
                        'date': date_str,
                        'type': ev_type,
                        'project': assignee.workflow.project.title,
                        'project_id': assignee.workflow.project.id
                    })
                except Exception as e:
                    print(f"Error parsing assignment calendar info {assignee.id}: {e}")

            # 3. Personal Tasks and manual events
            personal_items = ActivityLog.objects.filter(
                user=request.user
            ).select_related('project')
            
            for item in personal_items:
                try:
                    details = item.details or ""
                    
                    # If it's a personal task
                    if item.action.startswith("Создана задача:"):
                        task_name = item.action.replace("Создана задача: ", "")
                        due_date = ""
                        
                        if details.strip().startswith('{') and details.strip().endswith('}'):
                            try:
                                js = json.loads(details)
                                due_date = js.get('due', '')
                            except: pass
                        else:
                            if "Срок: " in details:
                                parts = details.split("Срок: ")
                                if len(parts) > 1:
                                    due_date = parts[1].split(",")[0].strip()
                        
                        # Standardize date format to YYYY-MM-DD
                        if due_date and due_date != 'Не задано':
                            # If date is DD.MM.YYYY
                            if '.' in due_date:
                                try:
                                    day, month, year = due_date.split('.')
                                    due_date = f"{year}-{month}-{day}"
                                except: pass
                            
                            if len(due_date) >= 10:
                                events.append({
                                    'id': f"task-{item.id}",
                                    'title': f"📌 {task_name}",
                                    'date': due_date[:10],
                                    'type': 'milestone',
                                    'project': item.project.title if item.project else "Личное",
                                    'project_id': item.project.id if item.project else None
                                })
                                
                    # If it's a calendar event
                    elif item.action.startswith("Новое событие:"):
                        title = item.action.replace("Новое событие: ", "")
                        date_str = ""
                        event_type = "meeting"
                        
                        if "Дата: " in details:
                            parts = details.split("Дата: ")
                            if len(parts) > 1:
                                date_str = parts[1].split(",")[0].strip()
                        if "Тип: " in details:
                            parts = details.split("Тип: ")
                            if len(parts) > 1:
                                event_type = parts[1].strip()
                                
                        if date_str and len(date_str) >= 10:
                            events.append({
                                'id': f"event-{item.id}",
                                'title': f"📅 {title}",
                                'date': date_str[:10],
                                'type': event_type,
                                'project': item.project.title if item.project else "Личное",
                                'project_id': item.project.id if item.project else None
                            })
                except Exception as e:
                    print(f"Error parsing log item {item.id}: {e}")

            return Response(events)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def post(self, request):
        title = request.data.get('title')
        date = request.data.get('date')
        project_id = request.data.get('project_id')
        event_type = request.data.get('type', 'milestone')
        
        if not title or not date:
            return Response({'error': 'Title and Date are required'}, status=status.HTTP_400_BAD_REQUEST)
            
        project = get_object_or_404(Project, pk=project_id) if project_id else None
        
        ActivityLog.objects.create(
            user=request.user,
            project=project,
            action=f"Новое событие: {title}",
            details=f"Дата: {date}, Тип: {event_type}"
        )
        
        return Response({'status': 'Event created and logged'}, status=status.HTTP_201_CREATED)

class ProjectStartApprovalAPIView(APIView):
    permission_classes = [IsAuthenticated]
 
    def post(self, request, pk):
        project = get_object_or_404(Project, pk=pk)
        if request.user.role == 'INITIATOR' and project.created_by != request.user:
            return Response({'detail': 'Вы можете отправлять на согласование только свои проекты.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Find if there is an existing workflow for this project (either typical or individual)
        wf = project.workflows.first()
        
        # Enforce approval route check: if no workflow is configured, return 400 Bad Request
        if not wf or not wf.template or wf.template.steps.count() == 0:
            return Response(
                {'detail': 'Невозможно отправить проект на согласование, так как для него не настроен маршрут согласования.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Start the workflow
        project.status = 'IN_REVIEW'
        
        # Check for signature
        sig_hash = request.data.get('signature_hash')
        if sig_hash:
            project.is_signed = True
            project.signature_hash = sig_hash
            
        project.save()
        
        wf.status = 'IN_PROGRESS'
        # Reset step assignments: set all to IN_PROGRESS so tasks are active immediately!
        assignments = wf.assignments.all().order_by('step__order')
        for i, assignment in enumerate(assignments):
            assignment.status = 'IN_PROGRESS'
            assignment.save()
            
            # Send notification to all assignees immediately!
            ActivityLog.objects.create(
                project=project,
                user=assignment.assignee,
                action="Новая задача на согласование",
                details=f"Вы назначены согласующим проекта {project.unique_code}"
            )
            
        wf.current_step = wf.template.steps.order_by('order').first()
        wf.save()
        
        # Emit step entry event
        try:
            from apps.workflow.services import bus
            from apps.workflow.events import WorkflowStepEntered
            bus.emit(WorkflowStepEntered(workflow=wf, step=wf.current_step))
        except:
            pass
        
        # Log activity
        ActivityLog.objects.create(
            user=request.user,
            project=project,
            action="Отправка на согласование",
            details="Проект отправлен на согласование"
        )
        
        return Response({'status': 'Workflow started successfully'})

class ProjectReturnRevisionAPIView(APIView):
    permission_classes = [IsAuthenticated]
 
    def post(self, request, pk):
        project = get_object_or_404(Project, pk=pk)
        if request.user.role == 'INITIATOR':
            return Response({'detail': 'Инициатор не имеет прав возвращать проекты на доработку.'}, status=status.HTTP_403_FORBIDDEN)
        
        # Update Project Status
        project.status = 'REVISION'
        project.save()

from apps.audit.models import CellAuditLog

class ProjectCellAuditListAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        project = get_object_or_404(Project, pk=pk)
        audits = CellAuditLog.objects.filter(project=project).select_related('user').order_by('-timestamp')
        
        data = []
        for a in audits:
            data.append({
                'id': a.id,
                'user': a.user.get_full_name() if a.user else 'Система',
                'table_name': a.table_name,
                'row_id': a.row_id,
                'column_name': a.column_name,
                'old_value': a.old_value,
                'new_value': a.new_value,
                'timestamp': a.timestamp.isoformat()
            })
            
        return Response(data)

        # Update Workflow Status
        active_wf = project.workflows.filter(status__in=['IN_PROGRESS', 'DRAFT']).first()
        if active_wf:
            active_wf.status = 'DRAFT'
            active_wf.save()
            active_wf.assignments.all().update(status='PENDING', completed_at=None)

        # Log Activity
        ActivityLog.objects.create(
            user=request.user,
            project=project,
            action="Возврат на доработку",
            details="Проект возвращен на доработку инициатору."
        )

        return Response({'status': 'Project returned for revision'})

class ProjectApproveStepAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def post(self, request, pk):
        project = get_object_or_404(Project, pk=pk)
        comments = request.data.get('comments', 'Согласовано')
        
        from apps.workflow.models import Workflow, WorkflowStepAssignment, ApprovalHistory
        
        wf = project.workflows.filter(status='IN_PROGRESS').first()
        if not wf:
            return Response({'detail': 'Для этого проекта нет активного процесса согласования.'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Find assignment for this user
        if wf.is_parallel:
            assignment = wf.assignments.filter(assignee=request.user, status='IN_PROGRESS').first()
        else:
            if not wf.current_step:
                return Response({'detail': 'Текущий этап согласования не определен.'}, status=status.HTTP_400_BAD_REQUEST)
            assignment = wf.assignments.filter(step=wf.current_step, assignee=request.user, status='IN_PROGRESS').first()
        
        if not assignment and request.user.role != 'ADMIN':
            return Response({'detail': 'Вы не являетесь текущим согласующим для данного этапа.'}, status=status.HTTP_403_FORBIDDEN)
        
        # If admin is approving on behalf of someone
        if not assignment and request.user.role == 'ADMIN':
            if wf.is_parallel:
                assignment = wf.assignments.filter(status='IN_PROGRESS').first()
            else:
                assignment = wf.assignments.filter(step=wf.current_step, status='IN_PROGRESS').first()
                
        if not assignment:
            return Response({'detail': 'Нет активного назначения для согласования.'}, status=status.HTTP_400_BAD_REQUEST)
            
        # Complete assignment
        import django.utils.timezone as tz
        assignment.status = 'COMPLETED'
        assignment.completed_at = tz.now()
        assignment.save()
        
        # Record history
        ApprovalHistory.objects.create(
            workflow=wf,
            step=assignment.step,
            approver=request.user,
            action='APPROVE',
            comments=comments
        )
        
        # Check for signature
        sig_hash = request.data.get('signature_hash')
        if sig_hash:
            project.is_signed = True
            project.signature_hash = sig_hash
            project.save()

        # Transition logic
        if wf.is_parallel:
            # Check if all assignments are completed
            remaining_active = wf.assignments.filter(status__in=['PENDING', 'IN_PROGRESS']).exists()
            if not remaining_active:
                wf.status = 'APPROVED'
                wf.save()
                project.status = 'APPROVED'
                project.save()
        else:
            # Sequential: advance to next step
            next_step = wf.template.steps.filter(order__gt=wf.current_step.order).order_by('order').first()
            if next_step:
                wf.current_step = next_step
                next_assignment = wf.assignments.filter(step=next_step).first()
                if next_assignment:
                    next_assignment.status = 'IN_PROGRESS'
                    next_assignment.save()
                    
                    # Send notification to the next assignee!
                    ActivityLog.objects.create(
                        project=project,
                        user=next_assignment.assignee,
                        action="Новая задача на согласование",
                        details=f"Вы назначены согласующим проекта {project.unique_code}"
                    )
                wf.save()
            else:
                # No more steps: fully approved!
                wf.status = 'APPROVED'
                wf.save()
                project.status = 'APPROVED'
                project.save()
                
        # Notify project creator, initiator, sponsor, and all associated participants!
        recipients = set()
        if project.created_by:
            recipients.add(project.created_by)
        for a in wf.assignments.all():
            if a.assignee:
                recipients.add(a.assignee)
                
        for r in recipients:
            ActivityLog.objects.create(
                project=project,
                user=r,
                action="Проект согласован",
                details=f"Пользователь {request.user.get_full_name() or request.user.email} согласовал этап {assignment.step.name}"
            )
            
        return Response({'status': 'Step approved successfully'})

class MyApprovalsAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        from apps.workflow.models import WorkflowStepAssignment
        
        assignments = WorkflowStepAssignment.objects.filter(
            assignee=request.user
        ).select_related('workflow__project', 'step').order_by('-assigned_at')
        
        data = []
        for a in assignments:
            data.append({
                'id': a.id,
                'project_id': a.workflow.project.id,
                'project_title': a.workflow.project.title,
                'project_code': a.workflow.project.unique_code,
                'step_name': a.step.name,
                'step_order': a.step.order,
                'assigned_at': timezone.localtime(a.assigned_at).strftime('%d.%m.%Y %H:%M') if a.assigned_at else '---',
                'completed_at': timezone.localtime(a.completed_at).strftime('%d.%m.%Y %H:%M') if a.completed_at else '---',
                'status': a.status,
                'is_parallel': a.workflow.is_parallel,
                'project_status': a.workflow.project.status,
                'priority': a.workflow.project.priority,
                'total_budget': float(a.workflow.project.total_budget)
            })
        return Response(data)

class ActivityLogAPIView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        logs = ActivityLog.objects.select_related('project', 'user').order_by('-created_at')[:50]
        data = []
        for log in logs:
            data.append({
                'id': log.id,
                'action': log.action,
                'details': log.details,
                'user': (log.user.get_full_name() or log.user.email) if log.user else 'Система',
                'project': log.project.title if log.project else None,
                'project_id': log.project.id if log.project else None,
                'date': timezone.localtime(log.created_at).strftime('%d.%m.%Y %H:%M')
            })
        return Response(data)

from apps.core.utils.tru_cluster import cluster_tru_items

class TRUClusterAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        items = request.data.get('items', [])
        threshold = request.data.get('threshold', 75.0)
        
        clusters = cluster_tru_items(items, threshold=threshold)
        return Response({'clusters': clusters})

class OmniSearchAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        query = request.GET.get('q', '').strip()
        if not query or len(query) < 2:
            return Response({'results': []})
            
        results = []
        
        # 1. Поиск по проектам
        projects = Project.objects.filter(Q(title__icontains=query) | Q(unique_code__icontains=query))[:5]
        for p in projects:
            results.append({
                'id': p.id,
                'title': p.title,
                'subtitle': f"Проект • {p.unique_code}",
                'type': 'project',
                'url': f'/projects/{p.id}'
            })
            
        # 2. Поиск по компаниям
        companies = Company.objects.filter(Q(name__icontains=query) | Q(short_name__icontains=query))[:3]
        for c in companies:
            results.append({
                'id': c.id,
                'title': c.short_name,
                'subtitle': f"Компания • {c.name}",
                'type': 'company',
                'url': '/companies'
            })
            
        # 3. Поиск по статьям затрат (ТРУ)
        budget_items = BudgetItem.objects.filter(Q(tru_code__icontains=query) | Q(vendor_name__icontains=query)).select_related('project')[:3]
        for b in budget_items:
            results.append({
                'id': b.id,
                'title': b.tru_code,
                'subtitle': f"Бюджет ({b.category}) • {b.project.title}",
                'type': 'budget',
                'url': f'/projects/{b.project.id}?tab=budget'
            })
            
        # 4. Поиск по пользователям
        users = User.objects.filter(Q(first_name__icontains=query) | Q(last_name__icontains=query) | Q(email__icontains=query))[:3]
        for u in users:
            results.append({
                'id': u.id,
                'title': u.get_full_name() or u.email,
                'subtitle': f"Пользователь • {u.role}",
                'type': 'user',
                'url': '/admin/users'
            })
            
        return Response({'results': results})

from django.template.loader import render_to_string
from django.http import HttpResponse

class ProjectPrintHTMLAPIView(APIView):
    # Разрешаем доступ без токена для простоты открытия в новом окне, 
    # либо передаем токен в URL. Для безопасности лучше проверять токен из GET параметра.
    permission_classes = [AllowAny]
    
    def get(self, request, pk):
        # В реальной системе здесь должна быть валидация токена из GET параметра
        project = get_object_or_404(Project, pk=pk)
        
        budget_items = BudgetItem.objects.filter(project=project)
        risks = Risk.objects.filter(project=project)
        
        context = {
            'project': project,
            'budget_items': budget_items,
            'risks': risks,
            'current_date': timezone.now().strftime('%d.%m.%Y %H:%M')
        }
        
        html = render_to_string('core/pdf_project.html', context)
        return HttpResponse(html)


# ============================================================
# Feature 3: Layout Settings API (Drag-and-Drop Dashboard)
# ============================================================
class LayoutSettingsAPIView(APIView):
    """GET/POST layout JSON for the current user's dashboard."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        page_key = request.query_params.get('page_key', 'portfolio_dashboard')
        from .models import LayoutSettings
        # Priority: user-specific → global default
        layout = LayoutSettings.objects.filter(
            user=request.user, page_key=page_key
        ).first()
        if not layout:
            layout = LayoutSettings.objects.filter(
                scope='GLOBAL', page_key=page_key
            ).first()
        if layout:
            return Response({'layout': layout.layout_json, 'page_key': page_key})
        return Response({'layout': None, 'page_key': page_key})

    def post(self, request):
        page_key = request.data.get('page_key', 'portfolio_dashboard')
        layout_json = request.data.get('layout')
        if layout_json is None:
            return Response({'error': 'layout is required'}, status=400)
        from .models import LayoutSettings
        obj, created = LayoutSettings.objects.update_or_create(
            user=request.user,
            page_key=page_key,
            defaults={
                'scope': 'USER',
                'layout_json': layout_json,
            }
        )
        return Response({'status': 'saved', 'created': created})


# ============================================================
# Feature 6: Consolidation Analyze-Items API (with RapidFuzz)
# ============================================================
class ConsolidationAnalyzeAPIView(APIView):
    """Analyze active budget items for duplicates using RapidFuzz."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.budget.models import BudgetItem
        from apps.core.utils.tru_cluster import cluster_tru_items

        user = request.user
        if user.role == 'ADMIN':
            items_qs = BudgetItem.objects.select_related('project', 'project__subsidiary').filter(
                project__status__in=['PLANNING', 'DRAFT', 'IN_REVIEW', 'APPROVED', 'ACTIVE']
            )
        elif hasattr(user, 'company') and user.company:
            descendants = user.company.get_descendants(include_self=True)
            items_qs = BudgetItem.objects.select_related('project', 'project__subsidiary').filter(
                project__subsidiary__in=descendants,
                project__status__in=['PLANNING', 'DRAFT', 'IN_REVIEW', 'APPROVED', 'ACTIVE']
            )
        else:
            return Response({'clusters': []})

        items_data = []
        for item in items_qs:
            items_data.append({
                'id': item.id,
                'tru_code': getattr(item, 'tru_code', ''),
                'name': getattr(item, 'vendor_name', '') or getattr(item, 'tru_code', ''),
                'type': 'budget_item',
                'total_amount': float(getattr(item, 'total_amount', 0) or 0),
                'project_id': item.project_id,
                'project_title': item.project.title,
                'company': item.project.subsidiary.name if item.project.subsidiary else '',
            })

        clusters = cluster_tru_items(items_data, threshold=75.0)
        return Response({'clusters': clusters, 'total_items': len(items_data)})


# ============================================================
# Feature 8: Excel Import Validator API
# ============================================================
class ExcelImportValidateAPIView(APIView):
    """
    Validates an uploaded Excel file for budget fact import.
    Returns row-level errors without saving anything.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        import openpyxl
        from apps.budget.models import BudgetItem

        file = request.FILES.get('file')
        if not file:
            return Response({'error': 'No file provided'}, status=400)

        errors = []
        valid_rows = []

        try:
            wb = openpyxl.load_workbook(file, data_only=True)
            ws = wb.active
            headers = [str(cell.value).strip() if cell.value else '' for cell in ws[1]]

            required_columns = {'tru_code', 'amount', 'date'}
            header_lower = {h.lower() for h in headers}
            missing = required_columns - header_lower
            if missing:
                return Response({
                    'valid': False,
                    'errors': [{'row': 1, 'error': f'Отсутствуют обязательные колонки: {", ".join(missing)}'}],
                    'valid_rows': []
                })

            col_map = {h.lower(): i for i, h in enumerate(headers)}

            for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
                if not any(row):
                    continue
                row_errors = []

                # Validate date
                date_val = row[col_map.get('date', -1)] if 'date' in col_map else None
                if date_val is None:
                    row_errors.append(f'Строка {row_idx}: поле "date" пустое')

                # Validate amount
                amount_val = row[col_map.get('amount', -1)] if 'amount' in col_map else None
                try:
                    if amount_val is not None:
                        float(str(amount_val).replace(' ', '').replace(',', '.'))
                    else:
                        row_errors.append(f'Строка {row_idx}: поле "amount" пустое')
                except (ValueError, TypeError):
                    row_errors.append(f'Строка {row_idx}: поле "amount" = "{amount_val}" — не число')

                # Validate tru_code exists
                tru_val = row[col_map.get('tru_code', -1)] if 'tru_code' in col_map else None
                if tru_val:
                    exists = BudgetItem.objects.filter(tru_code=str(tru_val).strip()).exists()
                    if not exists:
                        row_errors.append(f'Строка {row_idx}: Код ТРУ "{tru_val}" не найден в справочнике системы')
                else:
                    row_errors.append(f'Строка {row_idx}: поле "tru_code" пустое')

                if row_errors:
                    for err in row_errors:
                        errors.append({'row': row_idx, 'error': err})
                else:
                    valid_rows.append({'row': row_idx, 'tru_code': tru_val, 'amount': amount_val, 'date': str(date_val)})

        except Exception as e:
            return Response({'valid': False, 'errors': [{'row': 0, 'error': f'Ошибка чтения файла: {str(e)}'}], 'valid_rows': []}, status=400)

        return Response({
            'valid': len(errors) == 0,
            'errors': errors,
            'valid_rows': valid_rows,
            'total_rows': len(valid_rows) + len(errors)
        })
