from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CompanyViewSet, VendorViewSet

router = DefaultRouter()
router.register(r'orgs', CompanyViewSet)
router.register(r'vendors', VendorViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
