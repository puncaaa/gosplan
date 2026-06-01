from django.views.generic import ListView, CreateView, DetailView, TemplateView
from django.contrib.auth.mixins import LoginRequiredMixin
from django.shortcuts import redirect
from django.urls import reverse_lazy
from django.db.models import Sum, Count
from .models import ITInitiative, InitiativeApprovalHistory

class InitiativeListView(LoginRequiredMixin, ListView):
    model = ITInitiative
    template_name = "initiatives/list.html"
    context_object_name = "initiatives"

    def get_queryset(self):
        user = self.request.user
        if user.role == 'ADMIN' or user.groups.filter(name='Reviewers').exists():
            return ITInitiative.objects.all().order_by('-created_at')
        return ITInitiative.objects.filter(company=user.company).order_by('-created_at')

class InitiativeCreateView(LoginRequiredMixin, CreateView):
    model = ITInitiative
    template_name = "initiatives/form.html"
    success_url = reverse_lazy('initiative_list')

    def get_form_class(self):
        from django import forms
        user = self.request.user
        class InitiativeForm(forms.ModelForm):
            class Meta:
                model = ITInitiative
                fields = ['title', 'description', 'justification', 'budget_total', 'expected_results']
                if not user.company:
                    fields.append('company')
        return InitiativeForm

    def form_valid(self, form):
        form.instance.created_by = self.request.user
        if self.request.user.company:
            form.instance.company = self.request.user.company
        return super().form_valid(form)


class InitiativeDetailView(LoginRequiredMixin, DetailView):
    model = ITInitiative
    template_name = "initiatives/detail.html"
    context_object_name = "initiative"

    def post(self, request, *args, **kwargs):
        initiative = self.get_object()
        action = request.POST.get('action')
        comment = request.POST.get('comment', '')
        
        if action in ['APPROVE', 'REJECT', 'REVISION']:
            status_map = {
                'APPROVE': ITInitiative.Status.APPROVED,
                'REJECT': ITInitiative.Status.REJECTED,
                'REVISION': ITInitiative.Status.UNDER_REVISION
            }
            old_status = initiative.status
            initiative.status = status_map[action]
            initiative.save()
            
            InitiativeApprovalHistory.objects.create(
                initiative=initiative,
                user=request.user,
                status_from=old_status,
                status_to=initiative.status,
                comments=comment
            )
        return redirect('initiative_detail', pk=initiative.pk)

class ReviewerDashboardView(LoginRequiredMixin, TemplateView):
    template_name = "initiatives/reviewer_dashboard.html"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        initiatives = ITInitiative.objects.all()
        
        context['total_budget'] = initiatives.filter(status='APPROVED').aggregate(Sum('budget_total'))['budget_total__sum'] or 0
        context['pending_budget'] = initiatives.filter(status='PENDING').aggregate(Sum('budget_total'))['budget_total__sum'] or 0
        
        context['by_company'] = initiatives.values('company__short_name').annotate(count=Count('id'))
        context['pending_count'] = initiatives.filter(status='PENDING').count()
        
        return context
