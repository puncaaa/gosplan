from django.db import models
from django.conf import settings

class Project(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'DRAFT', 'Draft'
        IN_REVIEW = 'IN_REVIEW', 'In Review'
        REVISION = 'REVISION', 'Revision Needed'
        APPROVED = 'APPROVED', 'Approved'
        REJECTED = 'REJECTED', 'Rejected'
        ACTIVE = 'ACTIVE', 'Active'
        COMPLETED = 'COMPLETED', 'Completed'

    class Priority(models.TextChoices):
        HIGH = 'HIGH', 'High'
        MEDIUM = 'MEDIUM', 'Medium'
        LOW = 'LOW', 'Low'

    unique_code = models.CharField(max_length=50, unique=True)
    title = models.CharField(max_length=255)
    description = models.TextField()
    justification = models.TextField(blank=True)
    expected_results = models.TextField(blank=True)
    risks = models.TextField(blank=True)
    
    project_type = models.CharField(max_length=100, default='IT Investment')
    priority = models.CharField(max_length=10, choices=Priority.choices, null=True, blank=True)
    
    # Enterprise Metadata
    initiation_year = models.IntegerField(default=2025)
    execution_type = models.CharField(max_length=50, default='Внутренние ресурсы')
    financing_type = models.CharField(max_length=50, default='Внутреннее')
    currency = models.CharField(max_length=10, default='Тенге')
    
    company = models.ForeignKey('companies.Company', on_delete=models.CASCADE, related_name='core_projects')
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    
    # Financial & BI Metadata
    total_budget = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    capex_amount = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    opex_amount = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    npv_value = models.DecimalField(max_digits=20, decimal_places=2, null=True, blank=True)
    irr_percent = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    payback_period = models.IntegerField(help_text="In months", null=True, blank=True)
    
    # IT & Infrastructure
    infrastructure_type = models.CharField(max_length=50, choices=[('CLOUD', 'Cloud'), ('ON_PREM', 'On-Prem'), ('HYBRID', 'Hybrid')], default='ON_PREM')
    security_level = models.CharField(max_length=50, choices=[('PUBLIC', 'Public'), ('INTERNAL', 'Internal Use Only'), ('CONFIDENTIAL', 'Confidential')], default='INTERNAL')
    tech_stack = models.TextField(blank=True, help_text="List of technologies/frameworks")
    
    # Legal & Compliance
    legal_basis = models.CharField(max_length=255, blank=True, help_text="Decree, Order, or Strategy reference")
    local_content_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    compliance_checked = models.BooleanField(default=False)
    
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    
    # E-Signature NCALayer Mock
    is_signed = models.BooleanField(default=False)
    signature_hash = models.CharField(max_length=255, null=True, blank=True)
    
    initiator = models.CharField(max_length=255, blank=True, null=True)
    responsible = models.CharField(max_length=255, blank=True, null=True)
    sponsor = models.CharField(max_length=255, blank=True, null=True)
    
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.unique_code} - {self.title}"

    @property
    def risk_index(self):
        # Calculate a 0-100 risk score based on active risks
        total_risks = self.project_risks.count()
        if total_risks == 0: return 0
        
        score_map = {'LOW': 10, 'MEDIUM': 25, 'HIGH': 50, 'CRITICAL': 80}
        total_score = sum(score_map.get(r.impact, 25) + score_map.get(r.probability, 25) for r in self.project_risks.all())
        # Normalize to 100
        return min(100, int(total_score / total_risks))

class ProjectVersion(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='versions')
    version_number = models.IntegerField()
    snapshot_data = models.JSONField(help_text="Immutable JSON snapshot of the project at this version")
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)

    class Meta:
        unique_together = ('project', 'version_number')

    def __str__(self):
        return f"{self.project.unique_code} - v{self.version_number}"

class ProjectDocument(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='documents')
    file = models.FileField(upload_to='project_docs/%Y/%m/')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    
    uploaded_at = models.DateTimeField(auto_now_add=True)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)

    def __str__(self):
        return self.title

class Risk(models.Model):
    class Level(models.TextChoices):
        LOW = 'LOW', 'Low'
        MEDIUM = 'MEDIUM', 'Medium'
        HIGH = 'HIGH', 'High'
        CRITICAL = 'CRITICAL', 'Critical'

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='project_risks')
    title = models.CharField(max_length=255)
    description = models.TextField()
    probability = models.CharField(max_length=10, choices=Level.choices, default=Level.MEDIUM)
    impact = models.CharField(max_length=10, choices=Level.choices, default=Level.MEDIUM)
    mitigation_plan = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Risk: {self.title} ({self.project.unique_code})"

    @property
    def numerical_score(self):
        score_map = {'LOW': 1, 'MEDIUM': 2, 'HIGH': 3, 'CRITICAL': 4}
        return score_map.get(self.probability, 2) * score_map.get(self.impact, 2)

class Shareholding(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='shareholders')
    company_name = models.CharField(max_length=255)
    share_percent = models.DecimalField(max_digits=5, decimal_places=2)

    def __str__(self):
        return f"{self.company_name}: {self.share_percent}%"

class ProjectKPI(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='kpis')
    title = models.CharField(max_length=255)
    target_value = models.CharField(max_length=100)
    current_value = models.CharField(max_length=100, default='0')
    unit = models.CharField(max_length=50)
    
    def __str__(self):
        return f"{self.title}: {self.target_value}"

from .models_collaboration import Comment, ActivityLog

class NotificationSubscriber(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='subscribers')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    notify_on_stage_change = models.BooleanField(default=True)
    notify_on_comment = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.user.email} -> {self.project.unique_code}"

class CommercialOffer(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='offers')
    vendor_name = models.CharField(max_length=255)
    number = models.CharField(max_length=100)
    date = models.DateField(null=True, blank=True)
    currency = models.CharField(max_length=10, default='KZT')
    amount = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Offer {self.number} from {self.vendor_name}"

class PaymentCondition(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='payment_conditions')
    object_name = models.CharField(max_length=255)
    payment_type = models.CharField(max_length=100)
    percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    amount = models.DecimalField(max_digits=20, decimal_places=2, default=0)
    term = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.payment_type} ({self.percent}%) for {self.object_name}"

class LayoutSettings(models.Model):
    """Stores drag-and-drop dashboard layout JSON per user/role."""
    class LayoutScope(models.TextChoices):
        USER = 'USER', 'Per User'
        ROLE = 'ROLE', 'Per Role'
        GLOBAL = 'GLOBAL', 'Global Default'

    scope = models.CharField(max_length=10, choices=LayoutScope.choices, default=LayoutScope.USER)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        null=True, blank=True, related_name='layout_settings'
    )
    role = models.CharField(max_length=50, blank=True, help_text="Role name if scope=ROLE")
    page_key = models.CharField(max_length=100, default='portfolio_dashboard',
                                 help_text="Unique key identifying which page/dashboard this layout is for")
    layout_json = models.JSONField(default=dict, help_text="react-grid-layout layout array")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('scope', 'user', 'page_key')
        ordering = ['-updated_at']

    def __str__(self):
        return f"Layout [{self.page_key}] scope={self.scope} user={self.user_id}"
