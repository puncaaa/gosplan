from django.views.generic import TemplateView, ListView, DetailView
from django.contrib.auth.mixins import LoginRequiredMixin
from .models import EntitySchema, FieldSchema, BusinessRule, DashboardWidget

class AdminStudioDashboardView(LoginRequiredMixin, TemplateView):
    template_name = "platform/studio/dashboard.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['entities'] = EntitySchema.objects.all()
        context['widgets_count'] = BusinessRule.objects.count() # Just for stats
        return context

class FormBuilderView(LoginRequiredMixin, DetailView):
    model = EntitySchema
    template_name = "platform/studio/form_builder.html"
    context_object_name = "entity"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['fields'] = self.object.fields.all()
        return context

class WorkflowDesignerView(LoginRequiredMixin, ListView):
    model = EntitySchema # Or WorkflowTemplate
    template_name = "platform/studio/workflow_designer.html"
    context_object_name = "templates"

    def get_queryset(self):
        from apps.governance.models import WorkflowTemplate
        return WorkflowTemplate.objects.all()

class RuleEngineListView(LoginRequiredMixin, ListView):
    model = BusinessRule
    template_name = "platform/studio/rule_list.html"
    context_object_name = "rules"

class DashboardStudioView(LoginRequiredMixin, ListView):
    model = DashboardWidget
    template_name = "platform/studio/dashboard_studio.html"
    context_object_name = "widgets"

class WidgetBuilderView(LoginRequiredMixin, DetailView):
    model = EntitySchema
    template_name = "platform/studio/widget_builder.html"
    context_object_name = "entity"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['fields'] = self.object.fields.all()
        return context
