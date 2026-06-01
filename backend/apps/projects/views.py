from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, extend_schema_view
from .models import Project
from .serializers import ProjectSerializer
from apps.accounts.permissions import IsOwnerOrAdmin

@extend_schema_view(
    list=extend_schema(description="List all investment projects for the current tenant", tags=["Portfolio"]),
    create=extend_schema(description="Register a new investment project", tags=["Portfolio"]),
    retrieve=extend_schema(description="Detailed project view including dynamic fields", tags=["Portfolio"]),
)
class ProjectViewSet(viewsets.ModelViewSet):
    queryset = Project.objects.all()
    serializer_class = ProjectSerializer
    permission_classes = [IsOwnerOrAdmin]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'current_phase', 'subsidiary']
    search_fields = ['title', 'unique_code']
    ordering_fields = ['created_at', 'total_budget']

    def get_queryset(self):
        user = self.request.user
        if user.role == 'ADMIN':
            return Project.objects.all()
        if hasattr(user, 'company') and user.company:
            # Hierarchical: show projects of this company AND all its subsidiaries
            descendant_companies = user.company.get_descendants(include_self=True)
            return Project.objects.filter(subsidiary__in=descendant_companies)
        return Project.objects.none()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'], url_path='submit')
    def submit_for_approval(self, request, pk=None):
        """
        Submits the project for approval using the designated workflow template.
        """
        project = self.get_object()
        template_id = request.data.get('template_id')
        
        from apps.workflow.models import WorkflowTemplate
        from apps.workflow.services import WorkflowService
        
        try:
            if template_id:
                template = WorkflowTemplate.objects.get(id=template_id, is_active=True)
            else:
                # Default fallback for demonstration
                template = WorkflowTemplate.objects.filter(is_active=True).first()
                
            if not template:
                return Response({"error": "No active workflow template found."}, status=status.HTTP_400_BAD_REQUEST)
                
            workflow = WorkflowService.initiate_workflow(project, template, request.user, request=request)
            return Response({
                "status": "Submitted for approval",
                "workflow_id": str(workflow.id),
                "current_step": workflow.current_step.name if workflow.current_step else "None"
            })

        except WorkflowTemplate.DoesNotExist:
            return Response({"error": "Template not found."}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


from django.views.generic import DetailView, ListView, CreateView, UpdateView
from django.contrib.auth.mixins import LoginRequiredMixin
from django.urls import reverse_lazy
from .forms import ProjectForm

class ProjectDetailView(LoginRequiredMixin, DetailView):
    model = Project
    template_name = "projects/detail.html"
    context_object_name = "project"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        from apps.platform.services import DynamicFormService
        context['dynamic_fields'] = DynamicFormService.get_dynamic_data(self.object)
        return context

class ProjectListView(LoginRequiredMixin, ListView):
    model = Project
    template_name = "projects/list.html"
    context_object_name = "projects"

    def get_queryset(self):
        user = self.request.user
        if user.role == 'ADMIN':
            return Project.objects.all().order_by('-created_at')
        return Project.objects.filter(subsidiary=user.company).order_by('-created_at')

class ProjectCreateView(LoginRequiredMixin, CreateView):
    model = Project
    form_class = ProjectForm
    template_name = "projects/form.html"
    success_url = reverse_lazy('project_list')

    def form_valid(self, form):
        form.instance.created_by = self.request.user
        return super().form_valid(form)

class ProjectUpdateView(LoginRequiredMixin, UpdateView):
    model = Project
    form_class = ProjectForm
    template_name = "projects/form.html"
    success_url = reverse_lazy('project_list')

class ProjectPrintView(LoginRequiredMixin, DetailView):
    model = Project
    template_name = "projects/print.html"
    context_object_name = "project"
