from django import forms
from .models import Project

class ProjectForm(forms.ModelForm):
    class Meta:
        model = Project
        fields = ['title', 'unique_code', 'full_description', 'subsidiary', 'total_budget', 'start_date', 'planned_finish_date']
        widgets = {
            'title': forms.TextInput(attrs={'class': 'form-control bg-dark text-white border-secondary'}),
            'unique_code': forms.TextInput(attrs={'class': 'form-control bg-dark text-white border-secondary'}),
            'full_description': forms.Textarea(attrs={'class': 'form-control bg-dark text-white border-secondary', 'rows': 4}),
            'subsidiary': forms.Select(attrs={'class': 'form-select bg-dark text-white border-secondary'}),
            'total_budget': forms.NumberInput(attrs={'class': 'form-control bg-dark text-white border-secondary'}),
            'start_date': forms.DateInput(attrs={'class': 'form-control bg-dark text-white border-secondary', 'type': 'date'}),
            'planned_finish_date': forms.DateInput(attrs={'class': 'form-control bg-dark text-white border-secondary', 'type': 'date'}),
        }
