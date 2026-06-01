from django.contrib import admin
from django.urls import path, include, re_path
from django.views.generic import TemplateView
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView
import os
from django.conf import settings
from django.views.static import serve

urlpatterns = [
    path('admin/', admin.site.core_urls if hasattr(admin.site, 'core_urls') else admin.site.urls),
    
    # API v1
    path('api/v1/auth/', include('apps.accounts.urls')),
    path('api/v1/companies/', include('apps.companies.urls')),
    path('api/v1/core/', include('apps.core.urls')),
    path('api/v1/budget/', include('apps.budget.urls')),
    path('api/v1/workflow/', include('apps.workflow.urls')),
    path('api/v1/consolidation/', include('apps.consolidation.urls')),
    path('api/v1/initiatives/', include('apps.initiatives.urls')),
    path('api/v1/governance-monitoring/', include('apps.governance_monitoring.urls')),
    path('api/v1/notifications/', include('apps.notifications.urls')),
    
    # Documentation
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
    
    # Web Authentication
    path('accounts/', include('django.contrib.auth.urls')),
    
    # Catch-all to serve frontend
    re_path(r'^assets/(?P<path>.*)$', serve, {'document_root': os.path.join(settings.BASE_DIR.parent, 'frontend', 'dist', 'assets')}),
    re_path(r'^(?!api|admin|accounts|assets).*$', TemplateView.as_view(template_name='index.html')),
]
