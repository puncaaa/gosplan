from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ProjectViewSet, ProjectDetailView, ProjectListView, ProjectCreateView, ProjectUpdateView, ProjectPrintView

router = DefaultRouter()
router.register(r'api', ProjectViewSet, basename='project-api')

urlpatterns = [
    path('api/', include(router.urls)),
    path('', ProjectListView.as_view(), name='project_list'),
    path('create/', ProjectCreateView.as_view(), name='project_create'),
    path('<int:pk>/', ProjectDetailView.as_view(), name='project_detail'),
    path('<int:pk>/edit/', ProjectUpdateView.as_view(), name='project_update'),
    path('<int:pk>/export/', ProjectPrintView.as_view(), name='project_print'),
]
